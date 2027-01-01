/**
 * Veridellindo — the Wikimedia reader, served from our own origin.
 *
 * Why this exists. Wikipedia closes its API to every crawler in its own
 * robots.txt:
 *
 *     User-agent: *
 *     Disallow: /w/
 *     Disallow: /api/
 *
 * Googlebot obeys that file. So a page that reads Wikipedia straight from the
 * browser arrives in Search with every one of those calls refused: URL
 * Inspection listed them under "Page resources — Googlebot blocked by
 * robots.txt", and the JavaScript console showed each one as a CORS failure.
 * A reader's browser was never blocked, which is why the fault only ever
 * showed up where it hurt — inside Google's render.
 *
 * Reading through this Function fixes it at the source. The request goes to
 * veridellindo.pages.dev, which our own robots.txt allows; the Wikipedia call
 * is made here, server-side, where robots.txt does not apply. Same origin also
 * means no preflight and no CORS at all, and one edge cache in front of the API
 * for every reader who asks the same question.
 *
 * What it refuses: anything but GET, anything that is not an https URL on an
 * allowlisted Wikimedia host, any path outside the read-only API surface, and a
 * body larger than a JSON answer needs. It is a reader, not a relay.
 */

import { json } from './_http.js';
import { createLimiter } from './_limit.js';

/* Language subdomains: en, hi, zh-min-nan, be-tarask … one optional label. */
const PROJECT_HOST =
  /^(?:[a-z0-9-]{2,20}\.)?(?:wikipedia|wiktionary|wikiquote|wikisource|wikinews|wikibooks|wikiversity|wikivoyage)\.org$/i;

/* Hosts that carry no language label. */
const FLAT_HOSTS = new Set([
  'wikidata.org',
  'www.wikidata.org',
  'commons.wikimedia.org',
  'wikimedia.org',
  'www.wikimedia.org',
]);

/* The read-only API surface the client actually uses: the Action API, the REST
 * API and the rest.php routes. Nothing that writes, nothing that logs in. */
const API_PATH = /^\/(?:w\/api\.php|api\.php|api\/rest_v1\/[A-Za-z0-9._~\-/%!*'(),;:@$&+=]+|w\/rest\.php\/[A-Za-z0-9._~\-/%!*'(),;:@$&+=]+)$/;

/* The Action API carries every MediaWiki action, including the ones that write.
 * The path allowlist alone therefore allowed a read-only proxy to fetch a CSRF
 * token and replay it into action=edit. Only these actions are reads, and they
 * are the ones the client actually issues (assets/js/api.js, sources.js). */
const READ_ACTIONS = new Set([
  'query',            // search, titles, extracts, revisions, pageimages, random
  'parse',            // rendered article text
  'opensearch',       // the type-ahead
  'querypage',        // special pages such as most-linked
  'wbsearchentities', // Wikidata entity search
  'wbgetentities',    // Wikidata entity read
]);

/* Percent-encoded dots and slashes survive `new URL()` unchanged, so
 * `%2e%2e%2f` walked past the path allowlist while the host stayed pinned.
 * Nothing the client sends needs a percent-encoded separator. */
const ENCODED_SEPARATOR = /%(?:2e|2f|5c)/i;

/* A token is the one thing a read never needs, and the one thing a write always
 * does. Asking for one through a reader is the signal to refuse. */
const WRITE_PARAMS = ['token', 'meta'];

const MAX_TARGET_LENGTH = 2048;
const MAX_BYTES = 3 * 1024 * 1024;

/* This route had no caller limit at all, so a loop could spend the site's own
 * Wikimedia User-Agent on someone else's traffic — and Wikimedia blocks by
 * User-Agent, which would take the reader down for everyone at once. Cached
 * reads are served before this counter runs, so ordinary reading is free. */
const WIKI_PER_MINUTE = 120;
const overLimit = createLimiter({ windowMs: 60_000, limit: WIKI_PER_MINUTE });
const TTL = 300;          // seconds the edge may keep one answer
const TIMEOUT = 8000;     // ms before the upstream is given up on

/* Wikimedia's robot policy refuses a request that arrives without a
 * User-Agent — it answers 403 "Please set a user-agent and respect our robot
 * policy". A Worker's subrequest carries none by default, so the first version
 * of this Function was refused by every Wikimedia API and surfaced as a 502.
 * The policy asks for a name and a way to make contact; this is both. */
const USER_AGENT = 'Veridellindo/1.0 (+https://veridellindo.pages.dev/; Wikimedia reader)';

/**
 * The one place a target URL is decided. Returns '' for anything that is not a
 * Wikimedia read on https, so the caller never has to re-check it.
 * Exported so the test suite can prove the refusals without a network.
 */
export function readTarget(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > MAX_TARGET_LENGTH) return '';
  let url;
  try {
    url = new URL(raw);
  } catch {
    return '';
  }
  if (url.protocol !== 'https:') return '';
  if (url.port && url.port !== '443') return '';
  if (url.username || url.password) return '';
  if (ENCODED_SEPARATOR.test(url.pathname)) return '';
  const host = url.hostname.toLowerCase();
  if (!PROJECT_HOST.test(host) && !FLAT_HOSTS.has(host)) return '';
  if (!API_PATH.test(url.pathname)) return '';
  /* The Action API must name an action this proxy is allowed to perform, and
   * must not ask for a token or for the token meta module. */
  if (/\/(?:w\/)?api\.php$/.test(url.pathname)) {
    /* Every occurrence, not the first: `searchParams.get` returns the first
     * value of a repeated parameter, while MediaWiki (PHP's parse_str) keeps
     * the last — so `?action=query&action=edit` passed this guard and then ran
     * `edit`. The allowlist has to read the same value the target will. */
    const actions = url.searchParams.getAll('action').map((value) => value.toLowerCase());
    if (!actions.length || actions.some((value) => !READ_ACTIONS.has(value))) return '';
    for (const name of url.searchParams.keys()) {
      /* Any parameter whose name mentions a token: token, intoken and
       * MediaWiki's rvtoken (revision tokens) all name one. Matching the
       * exact word left rvtoken through, and this proxy would then fetch a
       * rollback token on this deployment's User-Agent and hand it back. */
      if (/token/i.test(name)) return '';
    }
    for (const name of WRITE_PARAMS) {
      const values = url.searchParams.getAll(name);
      if (!values.length) continue;
      if (name === 'token') return '';
      if (values.some((value) => /tokens?/i.test(value))) return '';
    }
  }
  url.hash = '';
  return url.href;
}

export async function onRequestGet({ request }) {
  const target = readTarget(new URL(request.url).searchParams.get('u'));
  if (!target) {
    return json(
      { error: 'bad_target', message: 'Only https reads of the Wikimedia APIs are served here.' },
      400,
    );
  }

  /* Cloudflare's Cache API is absent outside a Worker, so a test or a static
   * preview still runs — it just runs uncached. */
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const cacheKey = new Request(target, { method: 'GET' });
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  /* Only a miss is counted: a cached answer costs Wikimedia nothing. */
  if (overLimit(request)) {
    return json(
      { error: 'rate_limited', message: 'Too many source reads in a minute. Give it a moment.' },
      429,
      { 'retry-after': String(overLimit.retryAfter(request)) },
    );
  }

  let upstream;
  try {
    upstream = await fetch(target, {
      headers: {
        accept: 'application/json',
        'user-agent': USER_AGENT,
        /* Wikimedia asks clients to say where the traffic comes from. */
        'api-user-agent': USER_AGENT,
      },
      /* A redirect used to be followed off the allowlist, carrying this site's
       * User-Agent to a host nobody vetted. Take one hop, and only to a target
       * that passes the same test as the first. */
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT),
      cf: { cacheTtl: TTL, cacheEverything: true },
    });
    if (upstream.status >= 300 && upstream.status < 400) {
      /* A same-host redirect from MediaWiki is a relative reference; it is
       * resolved against the target before the same test is applied, so a
       * legitimate hop is not answered with 502 bad_redirect. */
      const raw = upstream.headers.get('location') || '';
      let resolved = raw;
      try { resolved = new URL(raw, target).href; } catch { /* readTarget refuses it */ }
      const location = readTarget(resolved);
      if (!location) {
        return json({ error: 'bad_redirect', message: 'The source redirected somewhere this reader will not go.' }, 502);
      }
      upstream = await fetch(location, {
        headers: { accept: 'application/json', 'user-agent': USER_AGENT, 'api-user-agent': USER_AGENT },
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT),
        cf: { cacheTtl: TTL, cacheEverything: true },
      });
    }
  } catch {
    return json(
      { error: 'upstream_unreachable', message: 'The Wikimedia API did not answer in time.' },
      502,
    );
  }

  if (!upstream.ok) {
    /* Pass the rate limit through as itself: the client has its own message for
     * a 429 and retries with a backoff, which a 502 would hide. */
    const status = upstream.status === 429 ? 429 : 502;
    return json(
      { error: 'upstream_error', status: upstream.status, message: 'The Wikimedia API refused this read.' },
      status,
    );
  }

  /* Count bytes as they arrive. `arrayBuffer()` buffered the whole answer
   * before the cap was applied, which protected the reader's connection but not
   * the isolate's memory. */
  let buffer;
  try {
    const reader = upstream.body?.getReader();
    if (!reader) {
      buffer = await upstream.arrayBuffer();
    } else {
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BYTES) {
          await reader.cancel();
          return json({ error: 'too_large', message: 'That answer is too large to pass through.' }, 502);
        }
        chunks.push(value);
      }
      buffer = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        buffer.set(chunk, offset);
        offset += chunk.byteLength;
      }
    }
  } catch {
    return json({ error: 'upstream_unreadable', message: 'The source answer could not be read.' }, 502);
  }
  if (buffer.byteLength > MAX_BYTES) {
    return json({ error: 'too_large', message: 'That answer is too large to pass through.' }, 502);
  }

  const response = new Response(buffer, {
    status: 200,
    headers: {
      /* The client reads JSON only, so the answer is always typed as JSON
       * whatever the source said. Passing the upstream type through let a
       * Wikimedia endpoint that answers text/html (the REST page/html route,
       * or format=jsonfm) render as a document on this site's own origin. */
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${TTL}`,
      /* No access-control-allow-origin: this route exists so the site's own
       * pages can read Wikimedia without a third-party request, and a wildcard
       * here would let any page on the web spend this deployment's Wikimedia
       * quota and User-Agent reputation — the exact outcome the caller limit
       * above exists to prevent. A preview deployment is same-origin with
       * itself, so it needs no header either. */
      'x-content-type-options': 'nosniff',
      'x-veridellindo-source': 'wikimedia',
    },
  });

  if (cache) {
    try {
      await cache.put(cacheKey, response.clone());
    } catch {
      /* A cache that refuses the entry is not a reason to fail the read. */
    }
  }
  return response;
}
