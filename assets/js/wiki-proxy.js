/* Veridellindo — reading Wikimedia when the source turns the reader away.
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
 * The fix is a fallback, not a reroute: read the source first, exactly as
 * before, and when it refuses this client, read the same address through
 * /api/wiki — the Pages Function next to this file, on our own origin, which
 * our own robots.txt allows and which makes the Wikimedia call server-side
 * where robots.txt does not apply.
 *
 * Order matters. A reader's browser reaches Wikipedia directly, so nothing
 * about their page changes and no request goes through a Function. Only a
 * client the source refuses — a crawler, a network that cannot reach Wikipedia
 * — pays the second call.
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
 * `fetch` for a Wikimedia read: our own origin first.
 *
 * This used to try the source first and fall back to the proxy, which meant a
 * browser refused every call with a CORS error and Google's render was refused
 * by Wikipedia's robots.txt before the fallback ran — the two things URL
 * Inspection reported. Same origin has neither problem: no preflight, no
 * robots.txt refusal, and one edge-cached answer for everyone. The source is
 * only tried if our own reader fails.
 */
export async function fetchSource(url, init) {
  const proxied = proxyUrl(url);
  if (proxied === url) return fetch(url, init);
  try {
    const response = await fetch(proxied, init);
    /* A 200 and a 429 are answers: the first is the read, the second is the
       source's rate limit passed through, which the caller has its own message
       for. Anything else means the reader itself is not there — a static
       preview has no Functions, so `/api/wiki` answers 404 — and the source is
       worth one try. */
    if (response && (response.ok || response.status === 429)) return response;
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
  }
  return fetch(url, init);
}
