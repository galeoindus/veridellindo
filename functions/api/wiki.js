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
const API_PATH = /^\/(?:w\/api\.php|api\.php|api\/rest_v1\/[A-Za-z0-9._~\-/%]+|w\/rest\.php\/[A-Za-z0-9._~\-/%]+)$/;

const MAX_TARGET_LENGTH = 2048;
const MAX_BYTES = 3 * 1024 * 1024;
const TTL = 300;          // seconds the edge may keep one answer
const TIMEOUT = 8000;     // ms before the upstream is given up on

/* Wikimedia's robot policy refuses a request that arrives without a
 * User-Agent — it answers 403 "Please set a user-agent and respect our robot
 * policy". A Worker's subrequest carries none by default, so the first version
 * of this Function was refused by every Wikimedia API and surfaced as a 502.
 * The policy asks for a name and a way to make contact; this is both. */
const USER_AGENT = 'Veridellindo/1.0 (+https://veridellindo.pages.dev/; Wikimedia reader)';

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...extra,
    },
  });
}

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
  const host = url.hostname.toLowerCase();
  if (!PROJECT_HOST.test(host) && !FLAT_HOSTS.has(host)) return '';
  if (!API_PATH.test(url.pathname)) return '';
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

  const probe = new URL(request.url).searchParams.get('probe') === '1';
  let upstream;
  try {
    upstream = await fetch(target, {
      headers: {
        accept: 'application/json',
        'user-agent': USER_AGENT,
        /* Wikimedia asks clients to say where the traffic comes from. */
        'api-user-agent': USER_AGENT,
      },
      signal: AbortSignal.timeout(TIMEOUT),
      cf: { cacheTtl: TTL, cacheEverything: true },
    });
  } catch (err) {
    if (probe) return json({ probe: true, stage: 'fetch', name: String(err && err.name), message: String(err && err.message).slice(0, 200) }, 200);
    return json(
      { error: 'upstream_unreachable', message: 'The Wikimedia API did not answer in time.' },
      502,
    );
  }
  if (probe) return json({ probe: true, stage: 'fetched', status: upstream.status, type: upstream.headers.get('content-type'), ua: USER_AGENT }, 200);

  if (!upstream.ok) {
    /* Pass the rate limit through as itself: the client has its own message for
     * a 429 and retries with a backoff, which a 502 would hide. */
    const status = upstream.status === 429 ? 429 : 502;
    return json(
      { error: 'upstream_error', status: upstream.status, message: 'The Wikimedia API refused this read.' },
      status,
    );
  }

  const buffer = await upstream.arrayBuffer();
  if (buffer.byteLength > MAX_BYTES) {
    return json({ error: 'too_large', message: 'That answer is too large to pass through.' }, 502);
  }

  const response = new Response(buffer, {
    status: 200,
    headers: {
      'content-type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${TTL}`,
      /* Same origin, so this is belt and braces — but it keeps the proxy usable
       * from a preview deployment on another host. */
      'access-control-allow-origin': '*',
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
