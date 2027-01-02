/* Veridellindo 8 — reconstructed application entry.
 *
 * The previous visual layer and its many accumulated CSS systems are not used
 * by this entry point. The existing Wikimedia client and same-origin API
 * functions remain the data layer. Article HTML is fetched as a complete
 * document, sanitized, and laid out as a natural-flow encyclopaedia page.
 */
import * as wiki from '../api.js';
import { clean } from '../parse.js';
import { QUICK_CHIPS, CATEGORIES } from '../config.js';
import { resolveAotdArticle } from '../views/home.js';
import { SOURCE_LIST } from '../sources.js';
import { translateFragment } from '../article-translate.js';
import { WORLD_LANGS, INDIA_LANG_COUNT, isRtlLang, langRecord } from '../world-langs.js';

const ORIGIN = 'https://veridellindo.pages.dev';
const LANG_KEY = 'veridell:contentLang';
const THEME_KEY = 'veridell:theme';
const BOOKMARK_KEY = 'veridell:bookmarks';
const HISTORY_KEY = 'veridell:history';

/* A lang code arrives from the URL hash and is interpolated into a hostname,
 * so it is validated before it can name a host. Anything else is ignored. */
const LANG_CODE_RE = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;
const safeLang = (value, fallback) =>
  LANG_CODE_RE.test(String(value || '')) ? String(value).toLowerCase() : fallback;
const main = document.getElementById('main');
const langSelect = document.getElementById('contentLanguage');
const toastNode = document.getElementById('toast');
let language = safeStorage(LANG_KEY, 'en');
let activeAbort = null;
let activeObserver = null;
let toastTimer = 0;
let renderToken = 0;
let activeTranslationAbort = null;
const articleViewCache = new Map();
let activeArticleViewKey = '';

function safeStorage(key, fallback = '') {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function saveStorage(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage may be disabled */ }
}
function esc(value = '') {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function brandImageFallback() {
  const build = document.querySelector('meta[name="veridell-build"]')?.content || '';
  return '/assets/img/brand/logo-192.png' + (build ? '?v=' + encodeURIComponent(build) : '');
}
function decode(value = '') {
  try { return decodeURIComponent(value); } catch { return value; }
}
let lastRoute = { name: 'home', query: new URLSearchParams() };
function routeNow() {
  // Route hashes use '#/…'. Plain '#section' fragments belong to the article document
  // and must not be interpreted as application routes: once a reader clicks a
  // Contents link the hash is '#section-3', and treating that as "home" sent
  // them to the front page when they changed the content language.
  const hash = location.hash || '#/';
  if (!hash.startsWith('#/')) return lastRoute;
  const raw = hash.slice(1);
  const qAt = raw.indexOf('?');
  const path = (qAt < 0 ? raw : raw.slice(0, qAt)).replace(/\/+$/, '') || '/';
  const query = new URLSearchParams(qAt < 0 ? '' : raw.slice(qAt + 1));
  let route;
  /* A section link that reached the route as part of the title (a percent-encoded
   * #fragment, as 116 article links used to carry) names the article, not a
   * title with "#…" in it: the remainder is dropped, so the link still opens
   * the page instead of asking Wikipedia for a title that does not exist. */
  if (path.startsWith('/article/')) route = { name: 'article', title: decode(path.slice('/article/'.length)).split('#')[0].replace(/_/g, ' '), lang: safeLang(query.get('lang'), language), query };
  else if (path === '/ask') route = { name: 'ask', query };
  else if (path === '/search') route = { name: 'search', query };
  else route = { name: path.slice(1) || 'home', query };
  lastRoute = route;
  return route;
}
function go(path) {
  if (!path.startsWith('/')) path = `/${path}`;
  location.hash = `#${path}`;
}
function articleHref(title, lang = language) {
  return `#/article/${encodeURIComponent(String(title).replace(/ /g, '_'))}?lang=${encodeURIComponent(lang)}`;
}
function searchHref(query) { return `#/search?q=${encodeURIComponent(query)}`; }
function currentTheme() { return document.documentElement.dataset.theme || 'light'; }
function savedThemeMode() {
  const raw = safeStorage(THEME_KEY, 'auto');
  let value = raw;
  try { value = JSON.parse(raw); } catch { /* older builds stored plain strings */ }
  return ['auto', 'light', 'dark'].includes(value) ? value : 'auto';
}
function setTheme(mode, persist = true) {
  const theme = mode === 'auto'
    ? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : mode;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  if (persist) saveStorage(THEME_KEY, JSON.stringify(mode));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#111827' : '#f4f6fc');
}
function notify(message) {
  if (!toastNode) return;
  toastNode.textContent = message;
  toastNode.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastNode.classList.remove('is-visible'), 2300);
}
function updateMetadata(title, description) {
  document.title = title ? `${title} — Veridellindo` : 'Veridellindo — Explore knowledge beautifully';
  const desc = description || 'Explore and read source-linked encyclopaedia articles from Wikipedia and Wikimedia.';
  document.querySelector('meta[name="description"]')?.setAttribute('content', desc.slice(0, 300));
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', desc.slice(0, 300));
  document.querySelector('meta[name="twitter:title"]')?.setAttribute('content', document.title);
  document.querySelector('meta[name="twitter:description"]')?.setAttribute('content', desc.slice(0, 300));
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.href = `${ORIGIN}/`;
}
function teardown() {
  if (activeTranslationAbort) {
    traceArticleTranslation('route-teardown-abort', { hash: location.hash, articleKey: activeArticleViewKey });
    activeTranslationAbort.abort();
  }
  activeTranslationAbort = null;
  if (activeAbort) activeAbort.abort();
  activeAbort = null;
  if (activeObserver) activeObserver.disconnect();
  activeObserver = null;
  document.body.classList.remove('credits-page', 'support-page');
}
function setLoading(message = 'Loading…') {
  main.innerHTML = `<div class="loading-state" role="status">${esc(message)}</div>`;
}
function shellPage(kicker, title, description = '') {
  main.innerHTML = `<div class="page-heading"><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1>${description ? `<p>${esc(description)}</p>` : ''}</div>`;
  return main;
}
function setNavCurrent(name) {
  document.querySelectorAll('.primary-nav a, .mobile-nav a').forEach((link) => {
    const href = link.getAttribute('href') || '';
    const current = (name === 'home' && href === '/#/') || href.includes(`/${name}`) || (name === 'library' && href === '/articles/');
    if (current) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
}
function addHistory(title, lang) {
  try {
    const old = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    const next = [{ title, lang, visitedAt: new Date().toISOString() }, ...old.filter((item) => item.title !== title || item.lang !== lang)].slice(0, 80);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch { /* local history is optional */ }
}
function getBookmarks() {
  try { return JSON.parse(localStorage.getItem(BOOKMARK_KEY) || '[]'); } catch { return []; }
}
function toggleBookmark(title, lang) {
  const list = getBookmarks();
  const index = list.findIndex((row) => row.title === title && row.lang === lang);
  if (index >= 0) list.splice(index, 1); else list.unshift({ title, lang, savedAt: new Date().toISOString() });
  saveStorage(BOOKMARK_KEY, JSON.stringify(list.slice(0, 200)));
  return index < 0;
}
function searchForm(value = '', placeholder = 'Search Wikipedia articles') {
  return `<form class="search-box" data-search-form><input name="q" value="${esc(value)}" type="search" autocomplete="off" aria-label="Search Wikipedia" placeholder="${esc(placeholder)}" required><button type="submit">Search</button></form>`;
}
/* The hint strip that sits under the home page's search box. It is built once
 * and used wherever a search box is shown, so the search page and the ask page
 * carry the same row of suggested topics the home page does instead of an
 * empty box with nothing to start from. */
function searchHints() {
  return '<div class="search-hints"><span>Try exploring</span>' + QUICK_CHIPS.slice(0, 7).map((q) => '<a class="topic-chip" href="' + articleHref(q) + '">' + esc(q) + '</a>').join('') + '</div>';
}

/* The home page's service cards are whole-card links with one icon, a title
 * and one line of supporting copy. No detached arrow control is needed. */
const HOME_ICONS = {
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M8 7h8M8 11h6"/></svg>',
  compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
  question: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.2.9-1.2 1.7"/><path d="M12 17h.01"/></svg>',
  flask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v5.5L5.2 17a2 2 0 0 0 1.8 3h10a2 2 0 0 0 1.8-3L14 8.5V3"/><path d="M8.5 14h7"/></svg>',
};
function homeServiceCard(href, icon, title, note, extraClass) {
  return '<a class="u-service' + (extraClass ? ' ' + extraClass : '') + '" href="' + href + '">' +
    '<span class="u-service-icon" aria-hidden="true">' + HOME_ICONS[icon] + '</span>' +
    '<strong>' + esc(title) + '</strong>' +
    '<span class="u-service-note">' + esc(note) + '</span>' +
  '</a>';
}

async function renderHome(token) {
  updateMetadata('', 'Explore and read source-linked articles, discover today’s featured knowledge and use Amigo for deeper research.');
  main.innerHTML =
    '<section class="u-hero" aria-label="Welcome to Veridellindo">' +
      '<p class="u-eyebrow">Wikipedia articles with their sources attached</p>' +
      '<h1 class="u-hero-title">Read Wikipedia articles, <span>with every sentence sourced.</span></h1>' +
      '<p class="u-hero-lead">Every article keeps its original text, pictures and references. Follow a source, open a connected topic, or ask Amigo when you want a deeper explanation.</p>' +
      searchForm('', 'Search a person, place, event, science or idea') +
      searchHints() +
    '</section>' +

    '<section class="u-panel u-panel-lavender" aria-labelledby="homeStartTitle">' +
      '<div class="u-panel-head"><h2 id="homeStartTitle">Start here</h2><a class="u-btn-outline" href="/articles/">View all articles</a></div>' +
      '<div class="u-card-grid">' +
        homeServiceCard('/articles/', 'book', 'Article library', '22 complete, source-linked articles, from the Himalayas to the Unified Payments Interface.') +
        homeServiceCard('/topics/', 'compass', 'Topics', 'Science, history, geography, culture, mathematics and computing.') +
        homeServiceCard('/questions/', 'question', 'Popular questions', 'What people ask most, answered from the sources.') +
        homeServiceCard('/research/', 'flask', 'Research desk', 'Search a topic, read the original excerpts and compare references.') +
      '</div>' +
      '<div class="u-card-row">' +
        homeServiceCard('/amigo/', 'question', 'Amigo assistant', 'Ask a question and get an explanation with the evidence beside it.', 'u-service-soft') +
        homeServiceCard('/how-it-works/', 'compass', 'How it works', 'Where the answers come from, how sources are cited and what is stored.', 'u-service-soft') +
        '<a class="u-service u-service-green" href="/help/">' +
          '<strong>Need help?</strong>' +
          '<span class="u-big">Help &amp; FAQ</span>' +
          '<span class="u-service-note">Answers about reading, searching, translating, bookmarks and Amigo.</span>' +
        '</a>' +
      '</div>' +
    '</section>' +

    '<section class="u-panel" aria-labelledby="homeTodayTitle">' +
      '<div class="u-panel-head"><h2 id="homeTodayTitle">Today</h2><small>Fresh from Wikipedia and Wikimedia Commons</small></div>' +
      '<div class="home-editorial-grid" role="group" aria-label="Today’s editorial features">' +
        '<section class="home-editorial-panel" aria-labelledby="homeAotdTitle">' +
          '<div class="section-heading"><h3 id="homeAotdTitle">Article of the day</h3><small>Selected from Wikipedia</small></div>' +
          '<div id="homeArticleOfDay" class="home-feature-mount" aria-live="polite"><div class="home-feature-skeleton" role="status">Finding today’s featured article…</div></div>' +
        '</section>' +
        '<section class="home-editorial-panel" aria-labelledby="homePotdTitle">' +
          '<div class="section-heading"><h3 id="homePotdTitle">Picture of the day</h3><small>Wikimedia Commons</small></div>' +
          '<div id="homePictureOfDay" class="home-feature-mount" aria-live="polite"><div class="home-feature-skeleton" role="status">Loading today’s picture…</div></div>' +
        '</section>' +
      '</div>' +
    '</section>' +

    '<section class="u-panel u-panel-lavender" aria-labelledby="homeSubjectsTitle">' +
      '<div class="u-panel-head"><h2 id="homeSubjectsTitle">Explore by subject</h2><small>Choose a world to explore</small></div>' +
      '<div class="topic-grid">' + CATEGORIES.map((c) => '<a class="topic-card" href="#/search?q=' + encodeURIComponent(c.query) + '"><strong>' + esc(c.label) + '</strong><span>' + esc(c.note) + '</span></a>').join('') + '</div>' +
    '</section>' +

    '<section class="u-panel" aria-labelledby="homePopularTitle">' +
      '<div class="u-panel-head"><h2 id="homePopularTitle">Popular right now</h2><a class="u-btn-outline" href="/articles/">Explore the article library</a></div>' +
      '<div id="homePopular" class="article-grid-cards"><p class="loading-state">Finding popular articles…</p></div>' +
    '</section>' +

    '<section class="u-stats" aria-labelledby="homeStatsTitle">' +
      '<div class="u-stats-head"><h2 id="homeStatsTitle">A knowledge reader, in numbers</h2><a href="/articles/">Browse the library</a></div>' +
      '<div class="u-stats-row">' +
        '<div class="u-stat"><b>22</b><span>published articles</span></div>' +
        '<div class="u-stat"><b>117</b><span>languages to read in</span></div>' +
        '<div class="u-stat"><b>0</b><span>analytics scripts</span></div>' +
      '</div>' +
    '</section>' +

    '<section class="u-panel u-panel-mint" aria-labelledby="homeAmigoTitle">' +
      '<div class="u-panel-head"><h2 id="homeAmigoTitle">Go beyond the article</h2><small>Research, writing and ideas</small></div>' +
      '<a class="amigo-promo-card" href="/amigo/">' +
        '<span class="amigo-promo-mark" aria-hidden="true"><img src="/assets/img/brand/amigo-agent-mascot.webp" alt="" width="46" height="46" loading="lazy" decoding="async"></span>' +
        '<span class="amigo-promo-copy"><strong>Ask a question. Follow the evidence.</strong><span>Research a topic, shape an idea or get a clear explanation with sources you can open.</span></span>' +
        '<span class="amigo-promo-action">Start a chat</span>' +
      '</a>' +
    '</section>';
  const popular = document.getElementById('homePopular');
  renderHomeArticleOfDay(document.getElementById('homeArticleOfDay'), token);
  renderHomePictureOfDay(document.getElementById('homePictureOfDay'), token);

  try {
    const rows = (await wiki.mostRead(language, { days: 5 })).slice(0, 9);
    if (token !== renderToken || !popular?.isConnected) return;
    let found = new Map();
    try {
      const got = await wiki.summaries(language, rows.map((r) => r.title));
      if (got instanceof Map) found = got;
      else if (Array.isArray(got)) found = new Map(got.map((g) => [g.title, g]));
      else if (got && typeof got === 'object') found = new Map(Object.entries(got));
    } catch { /* summaries enhance the card, but do not gate the image */ }

    const imageRows = await Promise.all(rows.map(async (row) => {
      const summaryImage = found.get(row.title)?.thumb?.src || '';
      if (summaryImage) return [row.title, summaryImage];
      try {
        const image = await wiki.pageImage(language, row.title);
        return [row.title, image?.src || brandImageFallback()];
      } catch {
        return [row.title, brandImageFallback()];
      }
    }));
    if (token !== renderToken || !popular?.isConnected) return;
    const imageMap = new Map(imageRows);
    popular.innerHTML = rows.map((row) => {
      const page = found.get(row.title) || {};
      const thumb = imageMap.get(row.title) || brandImageFallback();
      /* When there is no photograph, the card shows the site's own mark. It is
         a stand-in for a picture, not a picture: the class keeps it at mark
         size instead of stretching it across the whole 16:9 well. */
      const standIn = thumb === brandImageFallback();
      const extract = (page.extract || '').replace(/\s+/g, ' ').trim();
      return '<a class="article-card" href="' + articleHref(row.title) + '">' +
        '<span class="article-card-media"><img' + (standIn ? ' class="article-card-mark"' : '') + ' src="' + esc(thumb) + '" alt="' + esc(row.title) + '" loading="lazy" decoding="async"></span>' +
        '<span class="article-card-body"><strong>' + esc(row.title) + '</strong>' +
        (extract ? '<span class="article-card-extract">' + esc(extract.slice(0, 150)) + (extract.length > 150 ? '…' : '') + '</span>' : '') +
        '<span class="article-card-meta">' + Number(row.views || 0).toLocaleString() + ' page views</span></span></a>';
    }).join('') || '<p class="empty-message">Popular article data is temporarily unavailable.</p>';
    /* image-fallback.js listens on the document in the capture phase, so it
     * has already swapped a failed image for the brand mark by the time an
     * element's own handler would run — the guard here always fired and the
     * body never did. One mechanism owns the fallback. */
  } catch {
    if (popular?.isConnected) popular.innerHTML = '<p class="empty-message">Popular article data is temporarily unavailable.</p>';
  }
}

async function renderHomeArticleOfDay(mount, token) {
  if (!mount) return;
  try {
    const article = await resolveAotdArticle({ api: wiki }, language);
    if (token !== renderToken || !mount.isConnected) return;
    if (!article?.title || !article.thumb?.src) {
      mount.innerHTML = '<div class="home-feature-empty"><img class="home-feature-fallback" src="' + brandImageFallback() + '" alt="Veridellindo logo" width="76" height="76"><strong>Today’s featured article is temporarily unavailable.</strong><p>Explore the complete curated collection in the article library.</p><a href="/articles/">Browse all articles</a></div>';
      return;
    }
    const href = articleHref(article.title);
    mount.innerHTML =
      '<article class="home-featured-article">' +
        '<a class="home-featured-media" href="' + href + '" aria-label="Read ' + esc(article.title) + '">' +
          '<img src="' + esc(article.thumb.src) + '" alt="' + esc(article.title) + '"' +
            (Number(article.thumb.width) > 0 && Number(article.thumb.height) > 0
              ? ' width="' + Number(article.thumb.width) + '" height="' + Number(article.thumb.height) + '"'
              : '') + ' loading="eager" decoding="async">' +
        '</a>' +
        '<div class="home-featured-copy">' +
          '<p class="home-featured-kicker">Today’s featured read</p>' +
          '<h3><a href="' + href + '">' + esc(article.title) + '</a></h3>' +
          (article.description ? '<p class="home-featured-description">' + esc(article.description) + '</p>' : '') +
          '<p class="home-featured-extract">' + esc((article.extract || '').replace(/\s+/g, ' ').trim().slice(0, 230)) + '</p>' +
          '<a class="home-featured-link" href="' + href + '">Read the article </a>' +
          '<p class="home-featured-credit">Source: Wikipedia · ' + esc(langRecord(language).name) + ' edition</p>' +
        '</div>' +
      '</article>';
    const image = mount.querySelector('img');
    image?.addEventListener('load', () => {
      const width = image.naturalWidth || Number(article.thumb.width);
      const height = image.naturalHeight || Number(article.thumb.height);
      if (width > 0 && height > 0) {
        image.width = width;
        image.height = height;
        image.style.aspectRatio = width + ' / ' + height;
      }
    }, { once: true });
    /* The failure path is image-fallback.js's; see the note above. */
  } catch {
    if (token === renderToken && mount.isConnected) {
      mount.innerHTML = '<div class="home-feature-empty"><img class="home-feature-fallback" src="' + brandImageFallback() + '" alt="Veridellindo logo" width="76" height="76"><strong>Today’s article could not be loaded.</strong><p>Please visit the article library while the featured feed is unavailable.</p><a href="/articles/">Browse all articles</a></div>';
    }
  }
}

async function renderHomePictureOfDay(mount, token) {
  if (!mount) return;
  try {
    const picture = await wiki.pictureOfDay(language, new Date());
    if (token !== renderToken || !mount.isConnected) return;
    if (!picture?.src) {
      mount.innerHTML = '<div class="home-feature-empty"><img class="home-feature-fallback" src="' + brandImageFallback() + '" alt="Veridellindo logo" width="76" height="76"><strong>Today’s picture is temporarily unavailable.</strong><p>The Commons picture feed can be checked again later.</p><a href="https://commons.wikimedia.org/wiki/Main_Page" target="_blank" rel="noopener noreferrer">Explore Wikimedia Commons</a></div>';
      return;
    }
    /* The Commons payload is data, not markup: an escaped `javascript:` URL is
       still an executable link, so both URLs go through the protocol check. */
    const safeLink = (value, fallback) => {
      try {
        const parsed = new URL(String(value || ''));
        return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : fallback;
      } catch { return fallback; }
    };
    const page = safeLink(picture.page, 'https://commons.wikimedia.org/wiki/Main_Page');
    const credit = (picture.artist || picture.credit || '').replace(/\s+/g, ' ').trim();
    const licence = picture.license ? { ...picture.license, url: safeLink(picture.license.url, page) } : null;
    mount.innerHTML =
      '<figure class="home-picture-card">' +
        '<a class="home-picture-media" href="' + esc(page) + '" target="_blank" rel="noopener noreferrer">' +
          '<img src="' + esc(picture.src) + '" alt="' + esc(picture.description || picture.title || 'Wikimedia picture of the day') + '" width="' + (Number(picture.width) || 1200) + '" height="' + (Number(picture.height) || 800) + '" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
        '</a>' +
        '<figcaption class="home-picture-caption">' +
          '<strong>' + esc(picture.title || 'Picture of the day') + '</strong>' +
          (picture.description ? '<span>' + esc(picture.description.slice(0, 180)) + '</span>' : '') +
          (credit || licence?.type ? '<small>' + (credit ? 'Photo: ' + esc(credit) : '') + (credit && licence?.type ? ' · ' : '') + (licence?.type ? '<a href="' + esc(licence.url || page) + '" target="_blank" rel="license noopener noreferrer">' + esc(licence.type) + '</a>' : '') + '</small>' : '') +
          '<a class="home-picture-source" href="' + esc(page) + '" target="_blank" rel="noopener noreferrer">View image &amp; attribution</a>' +
        '</figcaption>' +
      '</figure>';
    /* The failure path is image-fallback.js's; see the note above. */
  } catch {
    if (token === renderToken && mount.isConnected) {
      mount.innerHTML = '<div class="home-feature-empty"><img class="home-feature-fallback" src="' + brandImageFallback() + '" alt="Veridellindo logo" width="76" height="76"><strong>Picture of the day could not be loaded.</strong><p>Wikimedia Commons remains available to browse.</p><a href="https://commons.wikimedia.org/wiki/Main_Page" target="_blank" rel="noopener noreferrer">Browse Commons</a></div>';
    }
  }
}

async function renderSearch(route, token) {
  const query = (route.query.get('q') || '').trim();
  updateMetadata(query ? `Search: ${query}` : 'Search Wikipedia', `Wikipedia search results for ${query || 'your topic'}. Open the complete source article in Veridellindo.`);
  main.innerHTML = `<section class="search-page"><div class="page-heading"><div class="eyebrow">Wikimedia article search</div><h1>Search the encyclopaedia</h1><p>Search titles and excerpts, then open the original article in a responsive reading layout.</p></div>${searchForm(query)}${searchHints()}<div id="searchResults" aria-live="polite"><p class="loading-state">${query ? 'Searching Wikipedia…' : 'Enter a topic to search.'}</p></div></section>`;
  if (!query) return;
  const resultsNode = document.getElementById('searchResults');
  try {
    const rows = await wiki.search(language, query, { limit: 18 });
    if (token !== renderToken || !resultsNode?.isConnected) return;
    if (!rows.length) {
      resultsNode.innerHTML = '<div class="empty-message">No matching Wikipedia articles were found. Try another phrase or a shorter query.</div>';
      return;
    }
    resultsNode.innerHTML = `<p class="result-heading">${rows.length} results for “${esc(query)}”</p>${rows.map((row) => `<a class="result-row" href="${articleHref(row.title)}"><span class="result-url">${esc(language)}.wikipedia.org › ${esc(row.title)}</span><h2>${esc(row.title)}</h2><p>${esc(row.snippet || 'Open the full encyclopaedia article.')}</p></a>`).join('')}`;
  } catch (err) {
    if (resultsNode?.isConnected) resultsNode.innerHTML = `<div class="article-error">${esc(errorMessage(err))}<p>Check your connection and try again.</p><button class="primary-button" type="button" data-retry-search>Retry search</button></div>`;
  }
}
function errorMessage(err) {
  if (err?.status === 404 || err?.message === 'not-found') return 'This Wikipedia article could not be found.';
  if (err?.status === 429 || err?.message === 'rate-limited') return 'Wikipedia is receiving too many requests right now.';
  return 'The Wikimedia source could not be reached.';
}
function ensureSectionIds(root) {
  const headings = [...root.querySelectorAll('h2,h3,h4,h5')]
    .filter((heading) => !heading.closest('.infobox, .sidebar, .navbox, .gallery, .gallerybox, .metadata'));
  const used = new Set();
  headings.forEach((heading, i) => {
    let id = heading.id || heading.querySelector('[id]')?.id || '';
    if (!id) id = `section-${i + 1}`;
    id = id.replace(/[^\w:.-]+/g, '-');
    if (used.has(id)) id = `${id}-${i + 1}`;
    used.add(id);
    heading.id = id;
    heading.setAttribute('tabindex', '-1');
  });
  return headings;
}
function normaliseArticleDom(root) {
  // MediaWiki's modern parser wraps the document in one or more output divs.
  // Unwrap these so the original sequence of blocks remains the reading order.
  root.querySelectorAll('.mw-parser-output').forEach((wrapper) => {
    const parent = wrapper.parentNode;
    if (!parent) return;
    while (wrapper.firstChild) parent.insertBefore(wrapper.firstChild, wrapper);
    wrapper.remove();
  });
  root.querySelectorAll('table:not(.infobox)').forEach((table) => {
    if (table.closest('.table-scroll')) return;
    const holder = document.createElement('div');
    holder.className = 'table-scroll';
    holder.tabIndex = 0;
    table.parentNode.insertBefore(holder, table);
    holder.append(table);
  });
  root.querySelectorAll('img').forEach((img) => {
    if (!img.hasAttribute('alt')) img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
  });
  root.querySelectorAll('a[href^="http:"]').forEach((a) => {
    a.href = a.href.replace(/^http:/, 'https:');
  });
  // The parser lifts the reference entries into a dedicated end-matter list.
  // Remove the now-empty source headings to avoid duplicate References/Notes
  // headings in the table of contents.
  root.querySelectorAll('h2,h3,h4,h5,h6').forEach((heading) => {
    if (/^(references|notes|footnotes|citations|sources)$/i.test(heading.textContent.trim())) heading.remove();
  });
}
function headingSlug(text, index) {
  const value = String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return value || `heading-${index + 1}`;
}
function makeToc(headings) {
  const details = document.createElement('details');
  details.className = 'toc-panel';
  details.open = window.matchMedia('(min-width: 761px)').matches;
  const summary = document.createElement('summary');
  summary.textContent = `Contents · ${headings.length} sections`;
  details.append(summary);
  const nav = document.createElement('nav');
  nav.className = 'toc-list';
  nav.setAttribute('aria-label', 'Article contents');
  const top = document.createElement('a');
  top.href = '#article-top';
  top.textContent = 'Introduction';
  top.dataset.level = '2';
  nav.append(top);
  headings.forEach((heading) => {
    const a = document.createElement('a');
    a.href = `#${encodeURIComponent(heading.id)}`;
    a.textContent = heading.textContent.trim();
    a.dataset.level = heading.tagName.slice(1);
    nav.append(a);
  });
  const refs = document.createElement('a');
  refs.href = '#references';
  refs.textContent = 'References';
  refs.dataset.level = '2';
  nav.append(refs);
  details.append(nav);
  return { details, nav };
}
function makeEndmatter(refs, notes, wikiUrl, prose) {
  const end = document.createElement('div');
  end.className = 'article-endmatter';
  const addList = (id, title, records) => {
    const section = document.createElement('section');
    section.id = id;
    const h = document.createElement('h2');
    h.id = `${id}-heading`;
    h.textContent = title;
    section.setAttribute('aria-labelledby', h.id);
    section.append(h);
    if (!records.length) {
      const p = document.createElement('p');
      p.textContent = `This article has no ${title.toLowerCase()} to list here. Open the original Wikipedia article for its complete source list.`;
      section.append(p);
    } else {
      const prefix = id === 'notes' ? 'note' : 'ref';
      const list = document.createElement('ol');
      list.className = id === 'notes' ? 'reference-list note-list' : 'reference-list';
      list.setAttribute('role', 'list');
      records.forEach((record, index) => {
        const n = index + 1;
        const li = document.createElement('li');
        li.id = `${prefix}-${n}`;
        li.setAttribute('role', 'listitem');
        /* The number is real text, not a CSS counter. A counter scoped to the
           wrong ancestor printed 0 on every entry and a screen reader never
           hears generated content. */
        const num = document.createElement('span');
        num.className = 'ref-num';
        num.textContent = String(n);
        const text = document.createElement('span');
        text.className = 'ref-text';
        text.textContent = typeof record === 'string' ? record : String(record?.text || record || '');
        /* parse.js gives the first marker that cites this entry the id
           cite-ref-N (or cite-note-N). Link back to it when it is in the text;
           an entry no marker points at gets no back link. */
        if (prose && prose.querySelector(`#cite-${prefix}-${n}`)) {
          const back = document.createElement('a');
          back.className = 'ref-back';
          back.href = `#cite-${prefix}-${n}`;
          back.setAttribute('aria-label', `Back to citation ${n}`);
          back.textContent = '\u21a9';
          text.append(' ', back);
        }
        li.append(num, text);
        list.append(li);
      });
      section.append(list);
    }
    end.append(section);
  };
  addList('references', 'References', refs);
  if (notes.length) addList('notes', 'Notes', notes);
  const attribution = document.createElement('section');
  attribution.className = 'article-attribution';
  attribution.id = 'article-sources';
  attribution.innerHTML = `<p>Article text and reference markers are taken from the Wikimedia source listed below. Article text is available under the Creative Commons Attribution-ShareAlike licence (CC BY-SA 4.0).</p><p><a href="${esc(wikiUrl)}" target="_blank" rel="noopener noreferrer">Open the original Wikipedia article</a></p><p>Veridellindo is an independent reader and is not affiliated with or endorsed by the Wikimedia Foundation.</p>`;
  end.append(attribution);
  return end;
}
function articleViewKey(route) {
  return [route.lang || language, route.title || '', route.query?.toString?.() || ''].join('|');
}
function rememberArticleView() {
  if (!activeArticleViewKey) return;
  const page = main.querySelector('.article-page');
  // Cache only a complete article. An aborted request or error screen is not
  // a usable history entry and must be fetched again on the next visit.
  if (page?.querySelector('.wiki-prose')) {
    articleViewCache.delete(activeArticleViewKey);
    articleViewCache.set(activeArticleViewKey, { page, scrollY: window.scrollY });
    while (articleViewCache.size > 8) {
      const oldest = articleViewCache.keys().next().value;
      articleViewCache.delete(oldest);
    }
  }
  activeArticleViewKey = '';
}
function mountArticleReadingChrome(page) {

  activeObserver?.disconnect();
  activeObserver = null;
  const nav = page.querySelector('.toc-list');
  const headings = [...page.querySelectorAll('.wiki-prose h2, .wiki-prose h3, .wiki-prose h4, .wiki-prose h5')]
    .filter((heading) => heading.id);
  if (nav && headings.length && 'IntersectionObserver' in window) {
    const links = new Map([...nav.querySelectorAll('a[href^="#"]')].map((a) => [decode(a.hash.slice(1)), a]));
    activeObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        nav.querySelectorAll('a').forEach((a) => a.classList.remove('is-current'));
        const link = links.get(entry.target.id);
        link?.classList.add('is-current');
      }
    }, { rootMargin: '-90px 0px -70% 0px', threshold: 0 });
    headings.forEach((heading) => activeObserver.observe(heading));
  }
}
function restoreArticleView(route) {
  const key = articleViewKey(route);
  const cached = articleViewCache.get(key);
  if (!cached) return false;
  // Refresh the LRU position before mounting the existing node again.
  articleViewCache.delete(key);
  articleViewCache.set(key, cached);
  updateMetadata(route.title, 'Read the complete ' + route.title + ' article, its illustrations, tables, references and source links in Veridellindo.');
  main.innerHTML = '';
  main.append(cached.page);
  activeArticleViewKey = key;
  const bookmark = cached.page.querySelector('[data-bookmark]');
  if (bookmark) {
    const saved = getBookmarks().some((row) => row.title === route.title && row.lang === (route.lang || language));
    bookmark.textContent = saved ? '★ Saved' : '☆ Save';
  }
  mountArticleReadingChrome(cached.page);
  requestAnimationFrame(() => {
    window.scrollTo({
      top: cached.scrollY,
      behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto',
    });
  });
  return true;
}

function makeTranslatedArticleCopy(page, articleContent) {
  const translated = document.createElement('div');
  translated.className = 'translated-article';
  const heading = page.querySelector('.article-header')?.cloneNode(true);
  const tabs = page.querySelector('.article-tabs')?.cloneNode(true);
  const layout = articleContent.querySelector('.reader-layout')?.cloneNode(true);
  if (heading) translated.append(heading);
  if (tabs) translated.append(tabs);
  if (layout) translated.append(layout);

  // The infobox is a facts panel in the translated reading view. Keep its
  // original rows and media, but give it the semantic panel hook used by the
  // rest of the product.
  const infobox = translated.querySelector('table.infobox, .infobox');
  if (infobox && !infobox.closest('.factbox')) {
    const facts = document.createElement('aside');
    facts.className = 'factbox translated-factbox';
    facts.setAttribute('aria-label', 'Article facts');
    infobox.parentNode.insertBefore(facts, infobox);
    facts.append(infobox);
  }

  // The translated copy has its own fragment targets, separate from the
  // original reader below it.
  const ids = new Map([['article-top', 'translated-article-top']]);
  if (heading) heading.id = 'article-top';
  translated.querySelectorAll('[id]').forEach((element) => {
    const previous = element.id;
    if (!ids.has(previous)) ids.set(previous, 'translated-' + previous);
    element.id = ids.get(previous);
  });
  translated.querySelectorAll('[href^="#"]').forEach((link) => {
    const target = decode(link.getAttribute('href').slice(1));
    if (ids.has(target)) link.setAttribute('href', '#' + ids.get(target));
  });
  return translated;
}
function traceArticleTranslation(stage, detail = {}) {
  const trace = globalThis.__veridellTranslationTrace;
  if (Array.isArray(trace)) trace.push({ stage, ...detail });
}
function attachArticleTranslation({ page, articleContent, panel, toolbar, title, lang }) {
  const trigger = toolbar.querySelector('[data-translate-toggle]');
  const close = panel.querySelector('.tr-close');
  const status = panel.querySelector('.tr-status');
  const result = panel.querySelector('.tr-result');
  const filter = panel.querySelector('.tr-filter');
  const setOpen = (open) => {
    panel.hidden = !open;
    trigger?.setAttribute('aria-expanded', String(open));
  };
  trigger?.addEventListener('click', () => setOpen(panel.hidden));
  close?.addEventListener('click', () => setOpen(false));
  filter?.addEventListener('input', () => {
    const query = filter.value.trim().toLowerCase();
    panel.querySelectorAll('.tr-language-group').forEach((group) => {
      let shown = 0;
      group.querySelectorAll('.tr-lang').forEach((button) => {
        const match = !query || button.dataset.search.includes(query);
        button.hidden = !match;
        if (match) shown += 1;
      });
      group.hidden = shown === 0;
    });
  });
  panel.querySelectorAll('.tr-lang').forEach((button) => {
    button.addEventListener('click', async () => {
      const target = button.dataset.code || 'hi';
      const language = WORLD_LANGS.find((item) => item.code === target);
      if (!language) return;
      if (activeTranslationAbort) activeTranslationAbort.abort();
      const controller = new AbortController();
      activeTranslationAbort = controller;
      panel.querySelectorAll('.tr-lang').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      result.replaceChildren();
      status.textContent = 'Preparing the complete ' + language.name + ' translation…';
      traceArticleTranslation('start', { connected: panel.isConnected, lang: target });
      const translated = makeTranslatedArticleCopy(page, articleContent);
      translated.lang = target;
      translated.dir = isRtlLang(target) ? 'rtl' : 'ltr';
      try {
        traceArticleTranslation('before-await', { passages: translated.querySelectorAll('*').length });
        const outcome = await translateFragment(translated, target, {
          source: lang || 'auto',
          signal: controller.signal,
          onProgress(done, total) {
            status.textContent = 'Translating ' + done + ' of ' + total + ' passages…';
            traceArticleTranslation('progress', { done, total });
          },
        });
        // The signal is the authoritative cancellation token. A teardown may
        // clear the shared pointer after aborting it; do not discard a complete
        // result solely because that bookkeeping reference has changed.
        traceArticleTranslation('after-await', { aborted: controller.signal.aborted, connected: panel.isConnected, translated: outcome.translated, failed: outcome.failed });
        if (controller.signal.aborted || !panel.isConnected) { traceArticleTranslation('guard-return'); return; }
        result.append(translated);
        traceArticleTranslation('appended', { connected: translated.isConnected });
        traceArticleTranslation('before-append');
        status.textContent = outcome.failed
          ? 'Translated to ' + language.name + ' with ' + outcome.failed + ' passage(s) left in the original language. The original article remains unchanged.'
          : 'Translated to ' + language.name + '. The original article remains unchanged.';
      } catch (error) {
        traceArticleTranslation('catch', { name: error?.name || '', message: error?.message || '' });
        if (error?.name === 'AbortError') return;
        status.textContent = 'Translation is temporarily unavailable. The original article has not been changed.';
      } finally {
        if (activeTranslationAbort === controller) activeTranslationAbort = null;
        traceArticleTranslation('finally', { aborted: controller.signal.aborted, connected: panel.isConnected });
      }
    });
  });
  panel.dataset.article = title;
  panel.dataset.sourceLanguage = lang;
}

async function renderArticle(route, token) {
  const title = String(route.title || '').trim();
  const lang = safeLang(route.lang, language);
  if (!title) { main.innerHTML = '<div class="empty-message">No article title was provided.</div>'; return; }
  activeArticleViewKey = articleViewKey(route);
  updateMetadata(title, `Read the complete ${title} article, its illustrations, tables, references and source links in Veridellindo.`);
  const wikiUrl = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  const heading = document.createElement('header');
  heading.className = 'article-header';
  heading.innerHTML = `<div class="article-source">Wikipedia · ${esc(lang)}.wikipedia.org</div><h1>${esc(title)}</h1><p class="article-description">From Wikipedia, the free encyclopedia</p>`;
  main.innerHTML = '';
  const page = document.createElement('section');
  page.className = 'article-page';
  // Article links are local navigation, not SPA routes. Intercept every
  // in-article fragment (TOC, References, Notes and citation numbers) so the
  // route in the address bar stays #/article/... while the reader scrolls.
  page.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target?.closest?.('a[href^="#"]');
    if (!link || !page.contains(link)) return;
    const raw = link.getAttribute('href').slice(1);
    const id = decode(raw);
    if (!id) return;
    const target = [...page.querySelectorAll('[id]')].find((node) => node.id === id);
    if (!target) return;
    event.preventDefault();
    target.setAttribute('tabindex', '-1');
    target.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
    target.focus({ preventScroll: true });
  });
  page.append(heading);
  const tabs = document.createElement('nav');
  tabs.className = 'article-tabs';
  tabs.setAttribute('aria-label', 'Article navigation');
  tabs.innerHTML = '<a href="#article-top" aria-current="page">Article</a><a href="#references">References</a>';
  page.append(tabs);
  const toolbar = document.createElement('div');
  toolbar.className = 'article-toolbar article-actions';
  toolbar.innerHTML = `<button type="button" data-bookmark="${esc(title)}" data-lang="${esc(lang)}">☆ Save</button><a href="${esc(wikiUrl)}" target="_blank" rel="noopener noreferrer">Read on Wikipedia</a><a href="/amigo/?q=${encodeURIComponent(title)}">Ask Amigo</a><button type="button" data-translate-toggle aria-expanded="false" aria-controls="article-translate">Translate</button><span class="article-meta-line" id="articleMeta">Loading complete article…</span>`;
  page.append(toolbar);
  const translatePanel = document.createElement('section');
  translatePanel.id = 'article-translate';
  translatePanel.className = 'article-translate-panel';
  translatePanel.hidden = true;
  translatePanel.setAttribute('aria-label', 'Translate this article');
  const languageGroups = [
    { label: 'Indian and neighbouring languages', items: WORLD_LANGS.slice(0, INDIA_LANG_COUNT) },
    { label: 'Other languages', items: WORLD_LANGS.slice(INDIA_LANG_COUNT) },
  ];
  translatePanel.innerHTML = `<div class="tr-heading"><div><strong>Read in your language</strong><p>Choose a language to translate the complete article. The source article stays unchanged.</p></div><button type="button" class="tr-close" aria-label="Close translation options">×</button></div><label class="tr-filter-wrap"><span class="sr-only">Find a language</span><input class="tr-filter" type="search" placeholder="Search languages" autocomplete="off"></label><div class="tr-language-groups">${languageGroups.map((group) => `<section class="tr-language-group"><h3>${esc(group.label)}</h3><div class="tr-language-grid">${group.items.map((item) => `<button type="button" class="tr-lang" data-code="${esc(item.code)}" data-search="${esc((item.code+' '+item.name+' '+item.native).toLowerCase())}" aria-pressed="false" title="${esc(item.name)}"><b>${esc(item.native)}</b><span>${esc(item.name)}</span></button>`).join('')}</div></section>`).join('')}</div><p class="tr-disclosure">Translation is machine-generated by external services. Selected article text and image descriptions are sent to translation providers; the original remains available below.</p><p class="tr-status" role="status" aria-live="polite">Choose a language to begin.</p><div class="tr-result"></div>`;
  page.append(translatePanel);
  const layout = document.createElement('div');
  layout.className = 'reader-layout';
  const loading = document.createElement('div');
  loading.className = 'article-loading';
  loading.textContent = 'Fetching the complete Wikipedia article…';
  layout.append(loading);
  const articleContent = document.createElement('div');
  articleContent.id = 'article-top';
  articleContent.className = 'article-content';
  articleContent.append(layout);
  page.append(articleContent);
  main.append(page);
  activeAbort = new AbortController();
  try {
    const data = await wiki.article(lang, title, { signal: activeAbort.signal });
    if (token !== renderToken || activeAbort.signal.aborted) return;
    const root = clean(data.html);
    const references = Array.isArray(root.references) ? root.references : [];
    const notes = Array.isArray(root.notes) ? root.notes : [];
    normaliseArticleDom(root);
    const headings = ensureSectionIds(root);
    const { details: toc, nav } = makeToc(headings);
    const documentNode = document.createElement('article');
    documentNode.className = 'article-document';
    documentNode.setAttribute('aria-label', `${data.title} article`);
    const prose = document.createElement('div');
    prose.className = 'wiki-prose';
    prose.id = 'article-content';
    while (root.firstChild) prose.append(root.firstChild);
    documentNode.append(prose);
    documentNode.append(makeEndmatter(references, notes, wikiUrl, prose));
    layout.innerHTML = '';
    layout.append(toc, documentNode);
    // Match the static article-title hook once the source content is ready.
    heading.querySelector('h1')?.classList.add('article-title');
    const words = (prose.textContent || '').trim().split(/\s+/).filter(Boolean).length;
    const meta = document.getElementById('articleMeta');
    if (meta) meta.textContent = `${words.toLocaleString()} words · ${headings.length} sections · ${references.length} references${data.revid ? ` · revision ${data.revid}` : ''}`;
    const bookmarkBtn = toolbar.querySelector('[data-bookmark]');
    const alreadySaved = getBookmarks().some((row) => row.title === data.title && row.lang === lang);
    if (bookmarkBtn) bookmarkBtn.textContent = alreadySaved ? '★ Saved' : '☆ Save';
    addHistory(data.title, lang);
    mountArticleReadingChrome(page);
    attachArticleTranslation({ page, articleContent, panel: translatePanel, toolbar, title, lang });
    const section = route.query.get('s');
    if (section) {
      const targetId = decode(section);
      requestAnimationFrame(() => {
        const target = document.getElementById(targetId) || [...prose.querySelectorAll('h2,h3,h4,h5')].find((h) => h.textContent.trim().toLowerCase() === targetId.replace(/_/g, ' ').toLowerCase());
        target?.scrollIntoView({ block: 'start' });
      });
    }
    // Re-arm save action after the document exists.
    bookmarkBtn?.addEventListener('click', () => {
      const saved = toggleBookmark(data.title, lang);
      bookmarkBtn.textContent = saved ? '★ Saved' : '☆ Save';
      notify(saved ? 'Article saved in this browser.' : 'Article removed from saved items.');
    });
    // Keep the reader in natural document flow, regardless of article length.
    documentNode.style.height = 'auto';
    documentNode.style.maxHeight = 'none';
    documentNode.style.overflow = 'visible';
  } catch (err) {
    if (token !== renderToken || err?.name === 'AbortError') return;
    layout.innerHTML = `<div class="article-error"><strong>Article unavailable.</strong><p>${esc(errorMessage(err))}</p><p>Try again, or open the original source directly.</p><p><a href="${esc(wikiUrl)}" target="_blank" rel="noopener noreferrer">Open ${esc(lang)}.wikipedia.org</a></p><button class="primary-button" type="button" data-retry-article>Try again</button></div>`;
  }
}

async function renderExplore(token) {
  updateMetadata('Explore', 'Discover widely read Wikipedia topics using recent public Wikimedia pageview data.');
  shellPage('Discover', 'Explore knowledge', 'A changing list of widely read Wikipedia articles, drawn from Wikimedia pageview statistics.');
  main.insertAdjacentHTML('beforeend', '<div id="exploreResults" class="article-grid-cards"><p class="loading-state">Loading recently popular topics…</p></div>');
  try {
    const rows = await wiki.mostRead(language, { days: 5 });
    const node = document.getElementById('exploreResults');
    if (token !== renderToken || !node?.isConnected) return;
    node.innerHTML = rows.map((r) => `<a class="topic-card" href="${articleHref(r.title)}"><strong>${esc(r.title)}</strong><span>${Number(r.views || 0).toLocaleString()} page views</span></a>`).join('') || '<p class="empty-message">Popular article data is temporarily unavailable.</p>';
  } catch { const node = document.getElementById('exploreResults'); if (node) node.innerHTML = '<p class="empty-message">Popular article data is temporarily unavailable.</p>'; }
}
function renderTopics() {
  updateMetadata('Topics', 'Browse encyclopaedia topics by subject and search Wikipedia.');
  shellPage('Browse', 'Topics', 'Start with a subject, then open any matching article.');
  main.insertAdjacentHTML('beforeend', `<div class="topic-grid">${CATEGORIES.map((c) => `<a class="topic-card" href="#/search?q=${encodeURIComponent(c.query)}"><strong>${esc(c.label)}</strong><span>${esc(c.note)}</span></a>`).join('')}</div>`);
}
function renderLibrary() {
  updateMetadata('Article library', 'Browse the curated Veridellindo article collection.');
  shellPage('Library', 'Article library', 'The curated article collection is published as complete, crawlable pages. Use search for the full live Wikipedia catalogue.');
  main.insertAdjacentHTML('beforeend', '<a class="topic-card" href="/articles/"><strong>Open all published articles</strong><span>Browse the indexed collection with full article text, images and references.</span></a>');
}
function renderBookmarks() {
  updateMetadata('Saved articles', 'Articles saved locally in this browser.');
  shellPage('Your library', 'Saved articles', 'Saved items stay in this browser. No account is required.');
  const rows = getBookmarks();
  main.insertAdjacentHTML('beforeend', rows.length ? rows.map((row) => `<a class="result-row" href="${articleHref(row.title, row.lang || language)}"><h2>${esc(row.title)}</h2><p>${esc((row.lang || language).toUpperCase())} · saved on this device</p></a>`).join('') : '<div class="empty-message">You have not saved any articles yet. Open an article and choose “Save”.</div>');
}
function renderHistory() {
  updateMetadata('Reading history', 'Recently opened articles stored locally in this browser.');
  shellPage('Your library', 'Reading history', 'Recently opened articles stored on this device.');
  let rows = [];
  try { rows = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch { rows = []; }
  main.insertAdjacentHTML('beforeend', rows.length ? rows.map((row) => `<a class="result-row" href="${articleHref(row.title, row.lang || language)}"><h2>${esc(row.title)}</h2><p>${esc(row.lang || language)} · ${esc(new Date(row.visitedAt).toLocaleString())}</p></a>`).join('') : '<div class="empty-message">Your reading history is empty.</div>');
}
const SOURCE_ATTRIBUTION_LOGOS = {
  wikipedia: '/assets/img/credits/wikipedia.svg',
  wikiquote: '/assets/img/credits/wikiquote.svg',
  wikisource: '/assets/img/credits/wikisource.svg',
  wikinews: 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Wikinews-logo.svg',
  wikibooks: '/assets/img/credits/wikibooks.svg',
  wikiversity: '/assets/img/credits/wikiversity.svg',
  wikivoyage: '/assets/img/credits/wikivoyage.svg',
  wiktionary: 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Wiktionary-logo-en.svg',
  gutenberg: '/assets/img/credits/gutenberg.svg',
  openlibrary: 'https://openlibrary.org/favicon.ico',
  archive: '/assets/img/credits/internetarchive.svg',
  crossref: 'https://www.crossref.org/favicon.ico',
  openalex: 'https://openalex.org/favicon.ico',
  europepmc: 'https://europepmc.org/favicon.ico',
  pubmed: '/assets/img/credits/pubmed.svg',
  doaj: 'https://doaj.org/favicon.ico',
};

function renderSources() {
  updateMetadata('Sources & attribution', 'Open knowledge sources, research APIs, open-source software, models and hosted services used by Veridellindo.');
  shellPage('Project', 'Sources & attribution', 'A transparent catalogue of the public knowledge sources, software licences and hosted services behind Veridellindo.');

  const intro = document.createElement('p');
  intro.className = 'source-catalog-intro';
  intro.textContent = 'The site reads public knowledge and research APIs, uses open-source software, and relies on a small number of hosted services. These are different kinds of contribution, so they are listed separately rather than presented as if every provider were open source.';
  main.append(intro);

  function makeSection(title, description, entries) {
    if (!entries.length) return;
    const section = document.createElement('section');
    section.className = 'source-catalog-section';
    const heading = document.createElement('div');
    heading.className = 'source-catalog-heading';
    const h2 = document.createElement('h2');
    h2.textContent = title;
    const p = document.createElement('p');
    p.textContent = description;
    heading.append(h2, p);
    section.append(heading);

    const grid = document.createElement('div');
    grid.className = 'source-catalog-grid';
    for (const item of entries) {
      const card = document.createElement('article');
      card.className = 'source-attribution-card';
      const cardHead = document.createElement('div');
      cardHead.className = 'source-attribution-head';
      if (item.logo) {
        const brand = document.createElement('span');
        brand.className = 'source-attribution-brand';
        brand.setAttribute('aria-hidden', 'true');
        const fallback = document.createElement('span');
        fallback.className = 'source-attribution-fallback';
        fallback.textContent = item.mark || item.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
        const image = document.createElement('img');
        image.className = 'source-attribution-logo';
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        image.addEventListener('load', () => brand.classList.add('has-logo'));
        image.addEventListener('error', () => image.remove(), { once: true });
        image.src = item.logo;
        brand.append(fallback, image);
        cardHead.append(brand);
      }
      const h3 = document.createElement('h3');
      const link = document.createElement('a');
      link.href = item.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = item.name;
      h3.append(link);
      cardHead.append(h3);
      const detail = document.createElement('p');
      detail.textContent = item.detail;
      const licence = document.createElement('small');
      licence.textContent = 'Licence / access: ' + item.licence;
      card.append(cardHead, detail, licence);
      grid.append(card);
    }
    section.append(grid);
    main.append(section);
  }

  const wikimedia = [
    ...SOURCE_LIST.filter((source) => source.family === 'wikimedia').map((source) => ({
      name: source.name,
      href: source.home,
      logo: SOURCE_ATTRIBUTION_LOGOS[source.id],
      detail: source.kind + '. Used for source-linked knowledge discovery and reading.',
      licence: source.licence || 'See the project terms',
    })),
    {
      name: 'Wikidata',
      href: 'https://www.wikidata.org/',
      logo: '/assets/img/credits/wikidata.svg',
      detail: 'Structured facts, identifiers and linked data used to enrich and verify knowledge.',
      licence: 'CC0 1.0 for structured data',
    },
    {
      name: 'Wikimedia Commons',
      href: 'https://commons.wikimedia.org/',
      logo: 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Commons-logo.svg',
      detail: 'Media repository used for images. Every file keeps its own creator credit and licence.',
      licence: 'Per-file licence; check the file description',
    },
    {
      name: 'Wikimedia Pageviews API',
      href: 'https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/',
      logo: '/assets/img/credits/wikimediafoundation.svg',
      detail: 'Public page-view metrics used for article popularity and discovery features.',
      licence: 'Public API; follow Wikimedia API terms',
    },
  ];
  makeSection(
    'Wikimedia knowledge and media',
    'These projects are related but not interchangeable: encyclopaedia text, structured data, media files and page-view metrics each have their own attribution rules.',
    wikimedia
  );

  const booksAndArchives = SOURCE_LIST.filter((source) => source.family === 'books' || source.family === 'archive')
    .map((source) => ({
      name: source.name,
      href: source.home,
      logo: SOURCE_ATTRIBUTION_LOGOS[source.id],
      detail: source.kind + '. Used for public-domain books, catalogue records and archive discovery.',
      licence: source.licence || 'Check the individual record',
    }));
  makeSection(
    'Books and digital archives',
    'Access and reuse depend on the individual book or archive item; a public catalogue does not mean every item is public domain.',
    booksAndArchives
  );

  const researchSources = SOURCE_LIST
    .filter((source) => source.family === 'research')
    .map((source) => ({
      name: source.name,
      href: source.home,
      logo: SOURCE_ATTRIBUTION_LOGOS[source.id],
      detail: source.kind + '. Used for scholarly discovery, identifiers, abstracts and open-access metadata.',
      licence: source.licence || 'Metadata / access terms vary by record',
    }));
  makeSection(
    'Research and scholarly metadata',
    'Metadata can be openly reusable even when the full text of a paper is not. Follow each publisher and repository licence before reusing full text.',
    researchSources
  );

  const openSoftware = [
    { name: 'Python 3', href: 'https://www.python.org/', detail: 'Build-time runtime for generating static article pages and repository content.', licence: 'PSF-2.0', logo: '/assets/img/credits/python.svg' },
    { name: 'Beautiful Soup 4', href: 'https://www.crummy.com/software/BeautifulSoup/', detail: 'HTML parser used by the Python article generator. The upstream project has no separately published brand mark; its maintainer avatar is used as an identifier.', licence: 'MIT', logo: 'https://github.com/wention.png?size=96', mark: 'BS' },
    { name: 'lxml', href: 'https://lxml.de/', detail: 'HTML/XML parser used by the Python article generator. The upstream project has no separately published current brand mark; its project avatar is used as an identifier.', licence: 'BSD-3-Clause', logo: 'https://github.com/lxml.png?size=96', mark: 'LX' },
    { name: 'Git', href: 'https://git-scm.com/', detail: 'Open-source version-control tool used to maintain and release the repository.', licence: 'GPL-2.0-only', logo: '/assets/img/credits/git.svg' },
    { name: 'Chromium', href: 'https://www.chromium.org/', detail: 'Open-source browser used for automated responsive and interaction checks; not required at runtime. The project avatar is used as its identifier.', licence: 'BSD-3-Clause', logo: 'https://github.com/chromium.png?size=96', mark: 'CH' },
    { name: 'Transformers.js', href: 'https://github.com/huggingface/transformers.js', detail: 'Optional in-browser semantic sentence ranking; downloaded only when the reader enables “Understand meaning”.', licence: 'Apache-2.0', logo: '/assets/img/credits/huggingface.svg' },
    { name: 'Xenova / all-MiniLM-L6-v2', href: 'https://huggingface.co/Xenova/all-MiniLM-L6-v2', detail: 'Compact sentence-embedding model used by the optional on-device meaning ranker. The Hugging Face mark identifies its model hub; the model has no separate logo.', licence: 'Apache-2.0', logo: '/assets/img/credits/huggingface.svg' },
    { name: 'Node.js', href: 'https://nodejs.org/', detail: 'JavaScript runtime used for the repository build, checks and test tooling; not a front-end framework.', licence: 'MIT', logo: '/assets/img/credits/nodedotjs.svg' },
    { name: 'jsdom', href: 'https://github.com/jsdom/jsdom', detail: 'Development and automated DOM-test dependency; not shipped as a browser runtime dependency. The upstream project avatar is used as its identifier.', licence: 'MIT', logo: 'https://github.com/jsdom.png?size=96', mark: 'JD' },
    { name: 'axe-core', href: 'https://github.com/dequelabs/axe-core', detail: 'Accessibility rule engine used by the project checks. The upstream maintainer avatar is used as its identifier.', licence: 'MPL-2.0', logo: 'https://github.com/dequelabs.png?size=96', mark: 'AX' },
    { name: 'sharp', href: 'https://github.com/lovell/sharp', detail: 'Development/build dependency for image and brand-asset processing.', licence: 'Apache-2.0', logo: '/assets/img/credits/sharp.svg' },
    { name: 'ws', href: 'https://github.com/websockets/ws', detail: 'Development/test dependency for WebSocket-based browser checks. The upstream project avatar is used as its identifier.', licence: 'MIT', logo: 'https://github.com/websockets.png?size=96', mark: 'WS' },
  ];
  makeSection(
    'Open-source software and models',
    'Veridellindo itself is plain HTML, CSS and JavaScript with no front-end framework. The licences below identify the reusable projects used by the reader or its development and test tooling.',
    openSoftware
  );

  const hostedServices = [
    { name: 'Cloudflare Pages and Pages Functions', href: 'https://developers.cloudflare.com/pages/', logo: '/assets/img/credits/cloudflare.svg', detail: 'Static hosting and same-origin server endpoints for chat, research, answers and Wikimedia reads.', licence: 'Hosted platform; account plan and service terms apply' },
    { name: 'OpenRouter', href: 'https://openrouter.ai/', logo: '/assets/img/credits/openrouter.svg', detail: 'Preferred server-side text-model gateway when OPENROUTER_API_KEY is configured as a Cloudflare Pages Secret. The key is never sent to the browser.', licence: 'Hosted API; model pricing and provider terms vary' },
    { name: 'Cloudflare Workers AI', href: 'https://developers.cloudflare.com/workers-ai/', logo: '/assets/img/credits/cloudflare.svg', detail: 'Text provider when OpenRouter is not configured or Workers AI is selected; image generation remains on Workers AI.', licence: 'Hosted inference; account limits and pricing apply' },
    { name: 'Google Translate', href: 'https://translate.google.com/', logo: '/assets/img/credits/googletranslate.svg', detail: 'External translation service used only when a reader starts a translation.', licence: 'Hosted service; provider terms apply' },
    { name: 'MyMemory', href: 'https://mymemory.translated.net/', logo: 'https://mymemory.translated.net/favicon.ico', detail: 'Translation service used as an additional translation route.', licence: 'Hosted service; free limits and terms may change' },
    { name: 'GitHub Actions', href: 'https://github.com/features/actions', logo: '/assets/img/credits/githubactions.svg', detail: 'Repository automation for continuous integration and release checks.', licence: 'Hosted service; public-repository quotas and terms apply' },
    { name: 'Sarvam AI', href: 'https://www.sarvam.ai/', detail: 'Acknowledged for AI-assisted development work; it is not represented as the live chat backend or as an endorser of this site.', licence: 'Company/service acknowledgement; not an open-source dependency' },
  ];
  makeSection(
    'Hosted platforms and external services',
    'These services are not presented as open-source software. They provide hosting, inference, translation or repository automation; their free allowances, availability and pricing can change.',
    hostedServices
  );

  const note = document.createElement('p');
  note.className = 'source-catalog-note';
  note.textContent = 'Free public APIs, free tiers and open datasets are not guaranteed to remain free or unchanged forever. Rate limits, access conditions and licences can change. Always check the linked project or the individual record before redistributing data, text, images or model files. Veridellindo is an independent project and is not endorsed by the Wikimedia Foundation or any provider listed here.';
  main.append(note);
}
function renderAsk(route) {
  const q = route.query.get('q') || '';
  updateMetadata('Ask Amigo', 'Ask Amigo to research a question and provide a source-linked explanation.');
  shellPage('Research assistant', 'Ask Amigo', 'For an explanation or multi-step research, continue to the Amigo assistant. The article reader remains focused on the complete source document.');
  main.insertAdjacentHTML('beforeend', `${searchForm(q, 'Write your question')}${searchHints()}<p style="margin-top:14px"><a class="primary-button" href="/amigo/${q ? `?q=${encodeURIComponent(q)}` : ''}">Continue with Amigo</a></p>`);
}
/* The four legal pages carry their real text, not a one-line summary. These
 * paragraphs are the ones the site published before this frontend: the same
 * About, Privacy, Terms and Accessibility wording, kept word for word so the
 * promises the site makes about storage, the AI provider and analytics do not
 * quietly change when the frontend does. */
const LEGAL_PAGES = {
  about: {
    title: 'About Veridellindo',
    body: [
      'Veridellindo is an independent, source-led knowledge reader. It brings together Wikimedia projects, public book and archive catalogues, and scholarly metadata, then links readers back to the original records. Its own source code is published under the MIT licence. The project is not endorsed by the Wikimedia Foundation or the other services it links to.',
      'The article reader presents source material and should be distinguished from Amigo responses, which may be AI-generated. A model-generated explanation is not itself a primary source: open the linked evidence and check important claims against it.',
      'Amigo at /amigo/ is the site’s conversational assistant. Factual questions use intent-aware retrieval through Wikimedia and, when configured or relevant, Brave Search, Crossref and Europe PMC. Writing and transformation tasks skip lookup; questions about Veridellindo itself use the built-in site guide and published article catalogue. Text requests go to this site’s same-origin /api/chat endpoint and then to the configured provider: OpenRouter when OPENROUTER_API_KEY is set as a Cloudflare Pages Secret, otherwise Workers AI. Image generation remains on Workers AI. Chat history is stored locally in your browser. Translation is separate and user-initiated. Do not send passwords, payment details or other sensitive information to Amigo.',
    ],
  },
  privacy: {
    title: 'Privacy',
    body: [
      'No account is required for reading or for using Amigo. Search and article requests use this site’s same-origin /api/wiki endpoint to access public Wikimedia APIs. Wikimedia may process requests under its own privacy policy.',
      'Bookmarks, reading history and preferences are stored in your browser. Amigo conversation history is stored locally in IndexedDB on your device. Clearing this site’s browser data removes those local records.',
      'When you send a message to Amigo, the message, relevant conversation context and any attachment needed for the answer are sent to this site’s same-origin /api/chat endpoint. Factual questions use intent-aware source retrieval: Wikimedia, optional Brave Search, Crossref and Europe PMC as relevant; routine writing and transformation tasks skip lookup. Site-specific questions use the built-in site guide and do not trigger external research. The endpoint sends the required content to OpenRouter when OPENROUTER_API_KEY is configured as a Cloudflare Pages Secret, otherwise to Workers AI. Image generation remains on Workers AI. The selected provider processes submitted content under its own terms and privacy policy. Provider credentials are never exposed to the browser. Do not submit passwords, payment details or other sensitive information.',
      'Translation is a separate, user-initiated feature. When you press Translate, the selected article text is sent to the configured machine-translation service, which processes it under its own terms. The original article is not modified.',
      'The optional “Understand meaning” feature downloads a small model from a public CDN the first time you switch it on. It runs entirely on your device; your questions are not sent anywhere for it.',
      'No analytics and no session replay runs on this site. Nothing records which pages you open or what you click, and no page-view data is sent to a third party.',
    ],
  },
  terms: {
    title: 'Terms of use',
    body: [
      'Veridellindo is provided as-is, for reading and research. It comes with no warranty of accuracy or availability.',
      'The site links to Wikimedia projects, public book and archive catalogues, and scholarly metadata providers. Text, images, metadata and model files can have different licences; the Sources & attribution page links to the relevant project and explains where per-record or per-file terms apply. You are responsible for respecting those licences when reusing material.',
      'Do not use Veridellindo to misrepresent quoted material as original writing, or in any way that breaks the Wikimedia Foundation’s terms of use.',
    ],
  },
  accessibility: {
    title: 'Accessibility',
    body: [
      'Veridellindo aims to meet WCAG 2.2 level AA. Text is resizable, the interface works with a keyboard alone, and every interactive control has an accessible name.',
      'The interface can follow your system light/dark preference, and a Reading comfort switch makes translucent surfaces fully opaque for readers who find them hard to read.',
      'If something here is not usable for you, please tell us through the Feedback page. Accessibility reports go to the top of the queue.',
    ],
  },
};

function renderLegal(name) {
  const page = LEGAL_PAGES[name] || LEGAL_PAGES.about;
  updateMetadata(page.title, page.body[0]);

  /* One document, one card. The heading used to sit in a card with the promises
     floating on the bare page underneath it; splitting them into a card each
     then chopped one document into five. The whole text now reads inside a
     single card, numbered point by point, with a hairline between the points. */
  main.innerHTML = '';
  const layout = document.createElement('div');
  layout.className = 'legal-layout';

  const heading = document.createElement('div');
  heading.className = 'page-heading';
  const eyebrow = document.createElement('div');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = 'Project';
  const title = document.createElement('h1');
  title.textContent = page.title;
  heading.append(eyebrow, title);
  layout.append(heading);

  const doc = document.createElement('article');
  doc.className = 'legal-doc';
  const list = document.createElement('ol');
  list.className = 'legal-points';
  page.body.forEach((para, index) => {
    const item = document.createElement('li');
    const mark = document.createElement('span');
    mark.className = 'legal-point-num';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = String(index + 1).padStart(2, '0');
    const p = document.createElement('p');
    p.textContent = para;
    item.append(mark, p);
    list.append(item);
  });
  doc.append(list);

  const foot = document.createElement('p');
  foot.className = 'legal-doc-foot';
  if (name === 'about') {
    foot.innerHTML = 'Who made it, what it stands on and every licence: <a href="#/credits">Credits &amp; contributors</a>. '
      + 'Every source it reads: <a href="#/sources">Sources &amp; attribution</a>.';
  } else if (name === 'terms' || name === 'privacy') {
    foot.innerHTML = 'See also <a href="#/terms">Terms of use</a> and <a href="#/privacy">Privacy</a>, and the licences on <a href="#/sources">Sources &amp; attribution</a>.';
  } else {
    foot.innerHTML = 'Something here still hard to use? <a href="#/feedback">Tell us through the Feedback page</a> and it goes to the top of the queue.';
  }
  doc.append(foot);
  layout.append(doc);

  main.append(layout);
}

/* Credits & contributors, Support and Feedback are full pages that already
 * exist in assets/js/views/pages.js. They are rendered from that module rather
 * than copied, and drawn with this frontend's own card and tokens — the old
 * editorial sheet that used to be loaded here is what made them look like a
 * different website, and it is gone. */
async function renderLegacyPage(name, token) {
  setLoading();
  /* No legacy stylesheet: Credits and Support are drawn with this frontend's
     own tokens and card, the same ones the home page uses. Loading the old
     editorial sheet here was what made them look like a different website. */
  if (token !== renderToken) return;
  const mod = await import('../views/pages.js');
  const node = name === 'credits' ? mod.renderCredits()
    : name === 'feedback' ? mod.renderFeedback()
      : mod.renderSupport();
  if (token !== renderToken) return;
  document.body.classList.remove('credits-page', 'support-page', 'feedback-page');
  if (name === 'credits') {
    document.body.classList.add('credits-page');
    updateMetadata('Credits & contributors', 'Who made Veridellindo, the knowledge and infrastructure it runs on, and every licence it depends on.');
  } else if (name === 'feedback') {
    document.body.classList.add('feedback-page');
    updateMetadata('Feedback', 'Report a problem, suggest an improvement or prepare a feedback email on your device.');
  } else {
    document.body.classList.add('support-page');
    updateMetadata('Support', 'Where to get help, and what to do if something on the site is wrong.');
  }
  main.innerHTML = '';
  main.append(node);
  window.scrollTo({ top: 0, behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
}

async function renderCurrent() {
  const route = routeNow();
  /* The home page's styles and its crawlable article index belong to the home
     route only: the shell is never reloaded on a hash change, so without this
     the home header layout and the 22-link index stayed on every route. */
  document.body.classList.toggle('home-uidai', route.name === 'home');
  const homeIndex = document.querySelector('.home-articles');
  if (homeIndex) homeIndex.hidden = route.name !== 'home';
  const previousArticleKey = activeArticleViewKey;
  const sameArticle = route.name === 'article'
    && Boolean(previousArticleKey)
    && previousArticleKey === articleViewKey(route);
  rememberArticleView();
  /* A same-article hash refresh can occur while the reader is translating.
   * Reattach the cached article before tearing down its controller; only a
   * real route change should cancel an in-flight translation. */
  if (sameArticle && restoreArticleView(route)) {
    traceArticleTranslation('same-article-restore', { title: route.title });
    setNavCurrent(route.name);
    return;
  }
  teardown();
  document.body.classList.remove('credits-page', 'support-page', 'feedback-page');
  const token = ++renderToken;
  setNavCurrent(route.name);
  if (langSelect && langSelect.value !== route.lang && route.name === 'article') langSelect.value = route.lang;
  if (route.name === 'article') {
    if (restoreArticleView(route)) return;
    return renderArticle(route, token);
  }
  if (route.name === 'search') return renderSearch(route, token);
  if (route.name === 'ask') return renderAsk(route);
  if (route.name === 'home') return renderHome(token);
  if (route.name === 'explore' || route.name === 'today') return renderExplore(token);
  if (route.name === 'topics') return renderTopics();
  if (route.name === 'library') return renderLibrary();
  if (route.name === 'bookmarks' || route.name === 'saved') return renderBookmarks();
  if (route.name === 'history') return renderHistory();
  if (route.name === 'sources') return renderSources();
  if (route.name === 'credits' || route.name === 'support' || route.name === 'feedback') return renderLegacyPage(route.name, token);
  if (['about', 'privacy', 'terms', 'accessibility'].includes(route.name)) return renderLegal(route.name);
  updateMetadata('Page not found', 'This page could not be found.');
  const pages = await import('../views/pages.js');
  if (token !== renderToken) return;
  main.innerHTML = '';
  main.append(pages.renderNotFound());
}

// Global, delegated interactions keep dynamically rendered pages functional.
document.addEventListener('submit', (event) => {
  const form = event.target.closest('[data-search-form]');
  if (!form) return;
  event.preventDefault();
  const query = new FormData(form).get('q')?.toString().trim();
  if (query) go(`/search?q=${encodeURIComponent(query)}`);
});
document.addEventListener('click', (event) => {
  if (event.target.closest('[data-retry-search]')) {
    const query = routeNow().query.get('q') || '';
    go(`/search?q=${encodeURIComponent(query)}`);
  }
  if (event.target.closest('[data-retry-article]')) {
    const route = routeNow();
    go(`/article/${encodeURIComponent(route.title)}?lang=${encodeURIComponent(route.lang || language)}`);
  }
});
document.getElementById('themeToggle')?.addEventListener('click', () => setTheme(currentTheme() === 'dark' ? 'light' : 'dark'));
window.addEventListener('storage', (event) => { if (event.key === THEME_KEY) setTheme(savedThemeMode(), false); });
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (savedThemeMode() === 'auto') setTheme('auto', false); });
langSelect?.addEventListener('change', () => {
  language = langSelect.value;
  saveStorage(LANG_KEY, language);
  const route = routeNow();
  if (route.name === 'article') go(`/article/${encodeURIComponent(route.title.replace(/ /g, '_'))}?lang=${encodeURIComponent(language)}`);
  else renderCurrent();
});
window.addEventListener('hashchange', () => {
  if ((location.hash || '#/').startsWith('#/')) renderCurrent();
});

setTheme(savedThemeMode(), false);
if (langSelect) langSelect.value = language;
if (!location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#/`);
renderCurrent();
