/* Veridellindo — the Wikimedia client.
 *
 * Everything Veridellindo knows comes from the public Wikimedia APIs. No keys.
 *
 * The reads go through the same-origin Pages Function at /api/wiki first, and
 * to the source only when our own reader fails (see wiki-proxy.js for why):
 * Wikipedia's robots.txt closes its API to every crawler, so a direct call is
 * refused inside Google's render, while a same-origin read has no preflight,
 * no robots refusal and one edge-cached answer for everyone.
 *
 *   Wikipedia Action API   search, parse, extracts, random, prefix search
 *   Wikipedia REST API     summaries, related, on-this-day, featured, pageviews
 *   Wikidata               entity data
 *   Wikimedia Commons      image licences and credits
 *
 * Every call goes through `get()` so caching, aborting and error shaping live
 * in one place.
 */

import { cleanUrl, stripTags } from './ui.js';
import { fetchSource } from './wiki-proxy.js';

// {project} lets the same client read Wikipedia's sister projects — Wikiquote,
// Wikisource, Wikinews and the rest — which share the API shape exactly.
const WIKI_API = 'https://{lang}.{project}.org/w/api.php';
const WIKI_REST = 'https://{lang}.{project}.org/api/rest_v1';
const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';

const DEFAULT_LANG = 'en';

/* Language codes become hostnames (`{lang}.wikipedia.org`), so only a real
 * language code is allowed through. See reconstruction/app.js safeLang(). */
const LANG_CODE_RE = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;
const safeLang = (value) =>
  LANG_CODE_RE.test(String(value || '')) ? String(value).toLowerCase() : DEFAULT_LANG;
/* The language code becomes a hostname label in every Wikimedia address, so it
 * passes two gates: safeLang() allows only a real language code, and the label
 * that reaches the URL is percent-encoded, so nothing it carries can add a
 * host, a path or a query. */
const langLabel = (value) => encodeURIComponent(safeLang(value));
const ARTICLE_CACHE_NAME = 'veridellindo-wiki-articles-v1';
const ARTICLE_CACHE_LIMIT = 12;
const ARTICLE_CACHE_STAMP = 'x-veridellindo-cached-at';
const TTL = {
  search: 5 * 60e3,
  summary: 30 * 60e3,
  article: 60 * 60e3,
  feed: 60 * 60e3,
  pageviews: 60 * 60e3,
  wikidata: 6 * 60 * 60e3,
  random: 0,
};

const cache = new Map(); // key -> { at, ttl, value }
const inflight = new Map(); // key -> Promise

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (hit.ttl && Date.now() - hit.at > hit.ttl) {
    cache.delete(key);
    return undefined;
  }
  return hit.value;
}

function cacheSet(key, value, ttl) {
  cache.set(key, { at: Date.now(), ttl, value });
  // Keep the map from growing without bound on a long session.
  if (cache.size > 400) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 100);
    for (const [k] of oldest) cache.delete(k);
  }
}

export class ApiError extends Error {
  constructor(message, { status = 0, url = '', cause } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.url = url;
    this.cause = cause;
  }
}

/**
 * One network request per URL, shared by every caller that wants it.
 *
 * Two views can ask for the same article at once, and the second should not
 * pay for a second download. But the *cancellation* must stay per caller: the
 * shared request used to be created with the first caller's AbortSignal, so
 * when that view unmounted it aborted the download the other view was still
 * waiting on — an intermittent blank page while moving quickly between
 * search and an article. The request now owns its own controller and is only
 * aborted once every caller has given up on it.
 */
async function get(url, { ttl = 0, signal, as = 'json', retries = 1, persist = false } = {}) {
  const key = `${as}:${url}`;
  const cached = cacheGet(key);
  if (cached !== undefined) return cached;

  let entry = inflight.get(key);
  if (!entry) {
    const controller = new AbortController();
    entry = { controller, subscribers: 0, promise: null };
    entry.promise = fetchJson(url, { as, retries, ttl, key, persist, signal: controller.signal })
      .finally(() => { if (inflight.get(key) === entry) inflight.delete(key); });
    inflight.set(key, entry);
  }

  entry.subscribers += 1;
  let released = false;
  const release = (aborted) => {
    if (released) return;
    released = true;
    entry.subscribers -= 1;
    // Only the last caller leaving stops the shared download.
    if (aborted && entry.subscribers <= 0) {
      /* Drop the entry as well as aborting it. It used to stay in the map until
       * the promise settled, so a caller arriving in that window joined a
       * request that was already rejecting and got an AbortError it never
       * asked for. */
      if (inflight.get(key) === entry) inflight.delete(key);
      entry.controller.abort();
    }
  };

  if (!signal) {
    try { return await entry.promise; } finally { release(false); }
  }
  if (signal.aborted) {
    /* release(true) aborts the shared request, so entry.promise rejects. With
     * no handler attached that surfaced as an unhandled rejection — noise that
     * error-report.js would happily ship off the site. */
    entry.promise.catch(() => {});
    release(true);
    throw new DOMException('Aborted', 'AbortError');
  }
  return await new Promise((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort);
      entry.promise.catch(() => {});
      release(true);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    entry.promise.then(
      (value) => { signal.removeEventListener('abort', onAbort); release(false); resolve(value); },
      (err) => { signal.removeEventListener('abort', onAbort); release(false); reject(err); },
    );
  });
}

/** Read a non-expired article response from CacheStorage, if available. */
async function readPersistentArticle(url, ttl) {
  try {
    if (!globalThis.caches?.open) return undefined;
    const store = await globalThis.caches.open(ARTICLE_CACHE_NAME);
    const response = await store.match(url);
    if (!response) return undefined;
    const cachedAt = Number(response.headers.get(ARTICLE_CACHE_STAMP)) || 0;
    if (!cachedAt || Date.now() - cachedAt > ttl) {
      await store.delete(url);
      return undefined;
    }
    return await response.json();
  } catch {
    // CacheStorage can be unavailable or over quota in private/restricted modes.
    return undefined;
  }
}

/** Store article API data with a bounded, oldest-entry eviction policy. */
async function writePersistentArticle(url, value) {
  try {
    if (!globalThis.caches?.open || typeof globalThis.Response !== 'function') return;
    const store = await globalThis.caches.open(ARTICLE_CACHE_NAME);
    const keys = await store.keys();
    const sameKey = keys.some((request) => request.url === url);
    if (!sameKey && keys.length >= ARTICLE_CACHE_LIMIT) {
      const entries = await Promise.all(keys.map(async (request) => {
        const response = await store.match(request);
        return {
          request,
          cachedAt: Number(response?.headers.get(ARTICLE_CACHE_STAMP)) || 0,
        };
      }));
      const oldest = entries
        .filter((entry) => entry.request.url !== url)
        .sort((a, b) => a.cachedAt - b.cachedAt)[0];
      if (oldest) await store.delete(oldest.request);
    }
    const response = new Response(JSON.stringify(value), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        [ARTICLE_CACHE_STAMP]: String(Date.now()),
      },
    });
    await store.put(url, response);
  } catch {
    // A quota error must never prevent the article itself from being shown.
  }
}

async function fetchJson(url, { as, retries, ttl, key, persist, signal }) {
  /* Full article responses can be large, so only article reads use the
     persistent browser cache. CacheStorage survives a reload; when a browser
     blocks it (or storage is full), this path quietly falls back to the
     existing in-memory cache and network request. */
  if (persist && ttl) {
    const stored = await readPersistentArticle(url, ttl);
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (stored !== undefined) {
      cacheSet(key, stored, ttl);
      return stored;
    }
  }
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchSource(url, {
        signal,
        headers: { Accept: as === 'json' ? 'application/json' : 'text/html' },
        referrerPolicy: 'no-referrer',
      });
      if (!res.ok) {
        // A 404 from a summary/parse endpoint is a real answer, not a fault.
        if (res.status === 404) throw new ApiError('not-found', { status: 404, url });
        if (res.status === 429) throw new ApiError('rate-limited', { status: 429, url });
        throw new ApiError(`HTTP ${res.status}`, { status: res.status, url });
      }
      const value = as === 'json' ? await res.json() : await res.text();
      if (ttl) cacheSet(key, value, ttl);
      if (persist && ttl) await writePersistentArticle(url, value);
      return value;
    } catch (err) {
      lastErr = err;
      if (err && err.name === 'AbortError') throw err;
      if (err instanceof ApiError && (err.status === 404 || err.status === 429)) throw err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
    }
  }
  throw lastErr instanceof ApiError
    ? lastErr
    : new ApiError('network', { url, cause: lastErr });
}

function actionUrl(lang, params, project = 'wikipedia') {
  const url = new URL(WIKI_API.replace('{lang}', langLabel(lang)).replace('{project}', project || 'wikipedia'));
  url.searchParams.set('format', 'json');
  url.searchParams.set('formatversion', '2');
  url.searchParams.set('origin', '*');
  for (const [k, v] of Object.entries(params)) {
    if (v != null) url.searchParams.set(k, v);
  }
  return url.toString();
}

function restUrl(lang, path, project = 'wikipedia') {
  return `${WIKI_REST.replace('{lang}', langLabel(lang)).replace('{project}', project || 'wikipedia')}${path}`;
}

/** Normalise a REST summary/related payload into the shape views expect. */
function normalisePage(page) {
  if (!page) return null;
  const thumb = page.thumbnail || page.originalimage || null;
  // The featured/related feeds sometimes hand back titles with underscores.
  const title = (page.title || page.normalizedtitle || '').replace(/_/g, ' ');
  return {
    title,
    displayTitle: (page.displaytitle || page.titles?.display || page.title || '').replace(/_/g, ' '),
    description: page.description || '',
    extract: page.extract || '',
    thumb: thumb ? { src: cleanUrl(thumb.source || thumb.url), width: thumb.width, height: thumb.height } : null,
    lang: page.lang || '',
    dir: page.dir || 'ltr',
    url: page.content_urls?.desktop?.page || '',
    wikidataId: page.wikibase_item || '',
    timestamp: page.timestamp || '',
  };
}

/* ------------------------------------------------------------------ search */

/** Full-text search. Returns [{ title, snippet, size, wordcount, timestamp }]. */
export async function search(lang, query, { limit = 12, signal } = {}) {
  const q = String(query || '').trim();
  if (!q) return [];
  const url = actionUrl(lang, {
    action: 'query', list: 'search', srsearch: q, srlimit: limit,
    srprop: 'snippet|wordcount|timestamp',
  });
  const data = await get(url, { ttl: TTL.search, signal });
  return (data.query?.search || []).map((row) => ({
    title: row.title,
    // `snippet` arrives as MediaWiki markup with <span class="searchmatch">
    // around each hit. It is rendered as text, so the tags were showing up
    // literally whenever a row fell back to it (no summary, or summaries
    // failed). Strip them here, where the markup enters the app.
    snippet: stripTags(row.snippet || ''),
    wordcount: row.wordcount || 0,
    timestamp: row.timestamp || '',
  }));
}

/** Type-ahead suggestions. Returns [{ title, description, thumb }]. */
export async function suggest(lang, query, { limit = 7, signal } = {}) {
  const q = String(query || '').trim();
  if (!q) return [];
  const url = actionUrl(lang, {
    action: 'query', generator: 'prefixsearch', gpssearch: q, gpslimit: limit,
    prop: 'pageimages|description', piprop: 'thumbnail', pithumbsize: 96,
    redirects: 1,
  });
  const data = await get(url, { ttl: TTL.search, signal });
  const pages = data.query?.pages || [];
  return pages.map((p) => ({
    title: p.title,
    description: p.description || '',
    thumb: p.thumbnail ? cleanUrl(p.thumbnail.source) : '',
  }));
}

/** Resolve a free-text query to the best matching article title. */
export async function resolveTitle(lang, query, { signal } = {}) {
  const q = String(query || '').trim();
  if (!q) return '';
  try {
    const exact = await get(actionUrl(lang, { action: 'query', titles: q, redirects: 1 }), { ttl: TTL.summary, signal });
    const page = exact.query?.pages?.[0];
    if (page && !page.missing && page.title) return page.title;
  } catch { /* fall through to search */ }
  const hits = await search(lang, q, { limit: 1, signal });
  return hits[0]?.title || q;
}

/* --------------------------------------------------------------- summaries */

export async function summary(lang, title, { signal, project = 'wikipedia' } = {}) {
  if (!title) return null;
  const url = restUrl(lang, `/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`, project);
  const data = await get(url, { ttl: TTL.summary, signal });
  return normalisePage(data);
}

/**
 * The article's own lead picture, at a size worth showing.
 *
 * `action=parse` does not carry a page image, and the picture a reader
 * expects at the top of an article is the one Wikipedia itself puts there.
 * This asks the query API for exactly that, with the File: name so the
 * reading view can tell it apart from the pictures inside the body.
 */
export async function pageImage(lang, title, { signal, project = 'wikipedia' } = {}) {
  if (!title) return null;
  const url = actionUrl(lang, {
    action: 'query', titles: title, redirects: 1,
    prop: 'pageimages', piprop: 'thumbnail|name', pithumbsize: 1200,
  }, project);
  const data = await get(url, { ttl: TTL.article, signal });
  const page = data.query?.pages?.[0];
  const thumb = page?.thumbnail;
  if (!thumb?.source) return null;
  return {
    src: cleanUrl(thumb.source),
    width: thumb.width || 0,
    height: thumb.height || 0,
    file: page.pageimage || '',
  };
}

/** Summaries for many titles at once (Action API), keyed by title. */
export async function summaries(lang, titles, { signal } = {}) {
  const list = [...new Set((titles || []).filter(Boolean))];
  if (!list.length) return new Map();
  const out = new Map();
  const CHUNK = 20;
  for (let i = 0; i < list.length; i += CHUNK) {
    const chunk = list.slice(i, i + CHUNK);
    const url = actionUrl(lang, {
      action: 'query', titles: chunk.join('|'), redirects: 1,
      prop: 'extracts|pageimages|description|info', exintro: 1, explaintext: 1,
      exchars: 320, piprop: 'thumbnail', pithumbsize: 500, inprop: 'url',
    });
    const data = await get(url, { ttl: TTL.summary, signal });
    for (const p of data.query?.pages || []) {
      if (p.missing) continue;
      out.set(p.title, {
        title: p.title,
        description: p.description || '',
        extract: p.extract || '',
        thumb: p.thumbnail ? {
          src: cleanUrl(p.thumbnail.source),
          width: Number(p.thumbnail.width) || 0,
          height: Number(p.thumbnail.height) || 0,
        } : null,
        url: p.fullurl || '',
      });
    }
  }
  return out;
}

/* ---------------------------------------------------------------- articles */

/**
 * The full article: parsed HTML, its section list and revision metadata.
 * One Action API call carries the table of contents and the body together.
 */
export async function article(lang, title, { signal, project = 'wikipedia' } = {}) {
  if (!title) return null;
  const url = actionUrl(lang, {
    action: 'parse', page: title, redirects: 1,
    prop: 'text|sections|displaytitle|revid|langlinks|images',
    disableeditsection: 1, disabletoc: 1, mobileformat: 0,
  }, project);
  const data = await get(url, { ttl: TTL.article, signal, persist: true });
  const parse = data.parse;
  if (!parse) throw new ApiError('not-found', { status: 404 });
  // With formatversion=2 `parse.text` is a plain string; older shapes nest it
  // under "*". Accept either so the body never silently comes back empty.
  const html = typeof parse.text === 'string' ? parse.text : (parse.text?.['*'] || '');
  return {
    title: parse.title,
    displayTitle: parse.displaytitle || parse.title,
    pageId: parse.pageid,
    revid: parse.revid,
    html,
    sections: (parse.sections || []).map((s) => ({
      id: s.anchor, line: s.line, level: Number(s.level) || 2, index: s.index,
      number: s.number || '',
    })),
    langlinks: (parse.langlinks || []).map((l) => ({ lang: l.lang, title: l.title || l['*'] || '' })).filter((l) => l.title),
    images: parse.images || [],
  };
}

/** Plain-text extract of a whole article, for the answer builder. */
export async function extract(lang, title, { signal } = {}) {
  const url = actionUrl(lang, {
    action: 'query', titles: title, redirects: 1,
    prop: 'extracts', explaintext: 1, exchars: 6000,
  });
  const data = await get(url, { ttl: TTL.article, signal });
  const page = data.query?.pages?.[0];
  if (!page || page.missing) return '';
  return page.extract || '';
}

/**
 * When a specific revision was saved, and the permalink that pins it (F-18).
 * The parse response gives the revision id; this turns it into a date and a
 * URL a reader can check later, and a link that still works after the article
 * has moved on.
 */
export async function revisionInfo(lang, revid, { signal, project = 'wikipedia' } = {}) {
  if (!revid) return null;
  try {
    const url = actionUrl(lang, {
      action: 'query', prop: 'revisions', revids: String(revid),
      rvprop: 'timestamp|ids|user|comment', format: 'json', formatversion: '2',
    }, project);
    const data = await get(url, { ttl: TTL.article, signal });
    const rev = data.query?.pages?.[0]?.revisions?.[0];
    if (!rev) return null;
    return {
      revid: rev.revid,
      timestamp: rev.timestamp,
      user: rev.user,
      comment: rev.comment,
      url: `https://${lang}.${project}.org/w/index.php?oldid=${rev.revid}`,
    };
  } catch {
    return null;
  }
}

/**
 * Articles related to a title.
 *
 * The REST `/page/related/` endpoint is convenient but does not send CORS
 * headers, so a browser cannot read it. The Action API's `morelike:` search
 * keyword gives the same thing and is CORS-enabled, so that is what we use.
 */
export async function related(lang, title, { signal, limit = 8 } = {}) {
  try {
    const url = actionUrl(lang, {
      action: 'query', list: 'search', srsearch: `morelike:${title}`, srlimit: limit + 1,
      srprop: 'snippet', srnamespace: 0,
    });
    const data = await get(url, { ttl: TTL.summary, signal });
    const rows = (data.query?.search || []).filter((r) => r.title !== title).slice(0, limit);
    if (!rows.length) return [];
    const found = await summaries(lang, rows.map((r) => r.title), { signal });
    return rows.map((r) => found.get(r.title)).filter(Boolean);
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ random */

export async function random(lang, { signal } = {}) {
  const url = actionUrl(lang, { action: 'query', list: 'random', rnnamespace: 0, rnlimit: 1 });
  const data = await get(url, { ttl: TTL.random, signal });
  return data.query?.random?.[0]?.title || '';
}

/* ------------------------------------------------------------------- feeds */

/** On this day: events, births, deaths, holidays for a month/day. */
export async function onThisDay(lang, month, day, { signal } = {}) {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const types = ['selected', 'events', 'births', 'deaths', 'holidays'];
  const results = await Promise.allSettled(
    types.map((type) => get(restUrl(lang, `/feed/onthisday/${type}/${mm}/${dd}`), { ttl: TTL.feed, signal })),
  );
  const out = {};
  types.forEach((type, i) => {
    const r = results[i];
    out[type] = r.status === 'fulfilled' ? (r.value[type] || []) : [];
  });
  return out;
}

/** The featured feed is calendar-day content, so use the reader's local day. */
export function featuredDatePath(date = new Date()) {
  const y = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${y}/${mm}/${dd}`;
}

/** Featured content for a day (article, most-read list, image). */
export async function featured(lang, date = new Date(), { signal } = {}) {
  // Not UTC: in India the UTC date changes at 05:30 local time, so the site
  // would show yesterday's feed for the first five and a half hours of a day.
  const datePath = featuredDatePath(date);
  try {
    const data = await get(restUrl(lang, `/feed/featured/${datePath}`), { ttl: TTL.feed, signal });
    // `image` is picture-of-the-day media, not a guaranteed article about the
    // same subject. Keep it in its own field; never promote it to `tfa`.
    const tfa = data.tfa || null;
    return {
      article: tfa ? normalisePage(tfa) : null,
      mostread: (data.mostread?.articles || []).map(normalisePage).filter(Boolean),
      image: data.image ? normalisePage(data.image) : null,
    };
  } catch {
    return { article: null, mostread: [], image: null };
  }
}

/**
 * The image URL at the size we want, always on `upload.wikimedia.org`.
 *
 * The picture of the day used to be requested through
 * `commons.wikimedia.org/wiki/Special:FilePath/<file>?width=…`, which renders
 * any size on demand. Wikimedia's own robots.txt disallows `/wiki/Special:FilePath/`
 * for every crawler, so Googlebot could not load the image: URL Inspection on
 * the home page reported "Googlebot blocked by robots.txt — Image 1/70 could
 * not be loaded" and pointed at exactly that URL.
 *
 * The feed already gives a thumbnail whose path carries the hash directory, so
 * the only part that needs changing is the `NNNpx-` segment. It is never
 * upscaled past the original, and a file the thumbnailer will not resize (an
 * SVG, a TIFF) keeps the size it came with.
 */
export function sizedThumb(thumb, full, want) {
  const src = cleanUrl(thumb?.source || full?.source || '');
  if (!src) return '';
  /* Any URL whose last segment is `<N>px-<file>` is a rendered thumbnail, on
   * upload.wikimedia.org or thumb.wikimedia.org alike — the size is the only
   * part that changes. */
  const m = src.match(/^(.*\/)(\d+)px-([^/]+)$/);
  if (!m) return src;
  const original = Number(full?.width || 0);
  const target = original ? Math.min(want, original) : want;
  if (!target || target <= Number(m[2])) return src;
  return `${m[1]}${target}px-${m[3]}`;
}

/**
 * The day's picture, with everything the licence requires to travel with it.
 *
 * `featured()` returns the image as a page (title, extract, thumb) because the
 * rest of the site only ever needed a picture; a picture of the day needs the
 * photographer, the licence and the file page, or publishing it breaks the
 * terms it is published under. So this reads the same feed — `get()` caches by
 * URL, so asking twice costs one request — and keeps those fields.
 *
 * The image URL matters as much as the credit. The feed's own thumbnail is
 * 960px wide at most, which is soft in a wide band on a phone with a dense
 * screen, while the original can be 8000px and ten megabytes. `sizedThumb()`
 * asks the thumbnailer for the size we want instead; `fallback` is the feed's
 * own thumbnail, used if that render is missing (an SVG, a TIFF, a file the
 * thumbnailer refuses).
 */
export async function pictureOfDay(lang, date = new Date(), { signal } = {}) {
  const datePath = featuredDatePath(date);
  try {
    const data = await get(restUrl(lang, `/feed/featured/${datePath}`), { ttl: TTL.feed, signal });
    const image = data.image;
    if (!image) return null;
    const thumb = image.thumbnail || null;
    const full = image.image || null;
    if (!thumb?.source && !full?.source) return null;

    // The file name, for the alt text and the caption. `title` is "File:Name.jpg".
    const fileTitle = String(image.title || '').replace(/^File:/i, '').replace(/_/g, ' ').trim();
    const ratio = thumb?.width && thumb?.height ? thumb.width / thumb.height : 0;
    const renderWidth = 1280;
    const render = sizedThumb(thumb, full, renderWidth);

    /* The width we ended up asking for — the file may be smaller than 1280, in
     * which case the URL keeps its own size and the record must say so. */
    const renderedWidth = Number((render.match(/\/(\d+)px-[^/]+$/) || [])[1]) || 0;
    const outWidth = renderedWidth || thumb?.width || renderWidth;

    return {
      title: fileTitle.replace(/\.[a-z0-9]{2,5}$/i, ''),
      description: stripTags(image.description?.text || ''),
      src: render,
      fallback: cleanUrl(thumb?.source || full?.source || ''),
      width: outWidth,
      height: ratio ? Math.round(outWidth / ratio) : 0,
      page: image.file_page || '',
      artist: stripTags(image.artist?.text || ''),
      credit: stripTags(image.credit?.text || ''),
      license: image.license ? { type: String(image.license.type || ''), url: image.license.url || '' } : null,
      datePath,
      lang,
    };
  } catch {
    return null;
  }
}

/**
 * Most-viewed articles for a day. The pageviews service lags by about a day,
 * so we walk back a few days until one answers.
 */
export async function mostRead(lang, { days = 4, signal } = {}) {
  for (let back = 2; back <= days + 1; back++) {
    const d = new Date(Date.now() - back * 864e5);
    const y = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    try {
      const data = await get(
        /* The language code is a hostname label on this path segment, so it goes
         * through langLabel() — the same two gates every other Wikimedia URL
         * uses — rather than into the template as it arrived. */
        `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${langLabel(lang)}.wikipedia/all-access/${y}/${mm}/${dd}`,
        { ttl: TTL.pageviews, signal },
      );
      const items = data.items?.[0]?.articles || [];
      const rows = items
        .filter((a) => !/^(Special:|Main_Page|Wikipedia:|Portal:|File:|Help:)/.test(a.article))
        /* A namespace prefix in any language ("Special:Search", "विशेष:खोज",
           "वार्ता:…") has no space after its colon; a real article title that
           contains one does ("Avengers: Doomsday"). The English-only list above
           let the localised ones through on every other language edition. */
        .filter((a) => !/:(?! )/.test(a.article.replace(/_/g, ' ')))
        .map((a) => ({ title: a.article.replace(/_/g, ' '), views: a.views }))
        .slice(0, 10);
      if (rows.length) return rows;
    } catch { /* try the previous day */ }
  }
  return [];
}

/* ---------------------------------------------------------------- wikidata */

export async function wikidata(id, { signal, lang = 'en' } = {}) {
  if (!id) return null;
  const url = new URL(WIKIDATA_API);
  url.searchParams.set('action', 'wbgetentities');
  url.searchParams.set('ids', id);
  url.searchParams.set('props', 'labels|descriptions|claims|sitelinks');
  /* The reader's own language first: this call used to ask for en|hi whatever
   * language the article was being read in. */
  url.searchParams.set('languages', [...new Set([lang, 'en'])].join('|'));
  url.searchParams.set('format', 'json');
  url.searchParams.set('origin', '*');
  const data = await get(url.toString(), { ttl: TTL.wikidata, signal });
  return data.entities?.[id] || null;
}

/* ----------------------------------------------------------------- commons */

