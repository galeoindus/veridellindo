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

/**
 * The address as a URL, or null when it is not an https Wikimedia API read.
 *
 * One function decides this, because two callers have to agree: the proxy
 * address above and the direct read below. The check is the one the Function
 * makes in `functions/api/wiki.js`, so the client cannot ask for something the
 * proxy would refuse — and cannot fetch a host of its own choosing.
 */
function readAddress(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase();
  if (!PROJECT_HOST.test(host) && !FLAT_HOSTS.has(host)) return null;
  if (!API_PATH.test(url.pathname)) return null;
  return url;
}

/**
 * The same-origin address for a Wikimedia read, or the URL unchanged when it is
 * not one. Absolute, because every caller builds the address from a `https://`
 * constant or from a `URL`; an address that needs a base is not one this site
 * makes, and resolving it against the open page would let the page's own
 * address decide where a request goes.
 */
export function proxyUrl(raw) {
  const url = readAddress(raw);
  if (!url) return raw;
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
  /* Resolved once, here, and both branches read the resolved address. The
     direct branch used to fetch whatever string it was handed, so a caller
     that built the address from the page's own URL could make this function
     read any host at all. A non-Wikimedia provider is still read — that is
     what `sources.js` asks for — but only after it has parsed as an http(s)
     URL, and the request goes to the parsed form rather than to the string. */
  const address = readAddress(url) || readAnyAddress(url);
  if (!address) throw new TypeError('fetchSource: not an http(s) address');
  const proxied = proxyUrl(address.href);
  if (proxied === address.href) return fetch(address.href, init);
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
  return fetch(address.href, init);
}

/** Any absolute http(s) address, for a provider that is not Wikimedia. */
function readAnyAddress(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}
