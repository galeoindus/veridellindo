/* Veridellindo — reading Wikimedia through our own origin.
 *
 * Wikipedia's robots.txt closes its API to every crawler:
 *
 *     User-agent: *
 *     Disallow: /w/
 *     Disallow: /api/
 *
 * Googlebot obeys it, so a page that fetched Wikipedia directly reached Search
 * with those calls refused — "Googlebot blocked by robots.txt" in URL
 * Inspection, a CORS failure for each one in the console. The reader's browser
 * was never blocked, so the site looked fine and only Google saw a page whose
 * widgets had nothing in them.
 *
 * Every Wikimedia read now goes to /api/wiki (the Pages Function next to this
 * file), which our own robots.txt allows and which makes the call server-side.
 * Same origin means no CORS at all, and the Function keeps one edge copy per
 * answer.
 *
 * The direct URL stays as the fallback: a static preview — `python3 -m
 * http.server`, a file opened from disk — has no Functions, and the site has
 * always worked there.
 */

/** Language subdomains of the Wikimedia projects: en, hi, zh-min-nan … */
const PROJECT_HOST =
  /^(?:[a-z0-9-]{2,20}\.)?(?:wikipedia|wiktionary|wikiquote|wikisource|wikinews|wikibooks|wikiversity|wikivoyage)\.org$/i;

/** Hosts that carry no language label. */
const FLAT_HOSTS = new Set([
  'wikidata.org',
  'www.wikidata.org',
  'commons.wikimedia.org',
  'wikimedia.org',
  'www.wikimedia.org',
]);

/** The read-only API surface — the same list the Function enforces. */
const API_PATH = /^\/(?:w\/api\.php|api\.php|api\/rest_v1\/|w\/rest\.php\/)/;

const PROXY = '/api/wiki';

function baseHref() {
  return typeof location !== 'undefined' && location.href ? location.href : 'https://veridellindo.pages.dev/';
}

/**
 * The same-origin address for a Wikimedia read, or the URL unchanged when it is
 * not one. Absolute, because a relative address would resolve against whatever
 * page happens to be open.
 */
export function proxyUrl(raw) {
  if (typeof raw !== 'string' || !raw) return raw;
  let url;
  try {
    url = new URL(raw, baseHref());
  } catch {
    return raw;
  }
  if (url.protocol !== 'https:') return raw;
  const host = url.hostname.toLowerCase();
  if (!PROJECT_HOST.test(host) && !FLAT_HOSTS.has(host)) return raw;
  if (!API_PATH.test(url.pathname)) return raw;
  return `${PROXY}?u=${encodeURIComponent(url.href)}`;
}

/**
 * `fetch` for a Wikimedia read: through the proxy, straight at the source if
 * the proxy is not there. An abort is the caller's decision and is never
 * retried; everything else gets one fallback so a missing or broken Function
 * degrades to the behaviour the site had before.
 */
export async function fetchSource(url, init) {
  const proxied = proxyUrl(url);
  if (proxied === url) return fetch(url, init);
  let response;
  try {
    response = await fetch(proxied, init);
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    return fetch(url, init);
  }
  if (response.ok) return response;
  /* 404/405/501: no Function at this address. 5xx: the Function is there but
   * the upstream failed — the browser may still reach it directly. A 4xx from
   * the proxy itself is a real answer (a bad target) and is passed through. */
  if (response.status === 404 || response.status === 405 || response.status === 501 || response.status >= 500) {
    return fetch(url, init);
  }
  return response;
}
