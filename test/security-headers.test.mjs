/* The headers a reader never sees, and the browser obeys.
 *
 * _headers is not code, so nothing else in the suite would notice if the CSP
 * quietly regained a host that the client no longer uses. It did: after the
 * chat research moved server-side, connect-src still named retired providers,
 * Stack Exchange, Hacker News, two weather APIs and — the ones that matter —
 * two public CORS proxies, api.allorigins.win and corsproxy.io. A proxy in
 * connect-src is an exfiltration path for anything that ever runs on the page,
 * whether or not today's code calls it.
 *
 * These tests hold the line: the policy keeps the directives that make an
 * injected string harmless, and the hosts that were retired stay retired.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const RAW = readFileSync(new URL('../_headers', import.meta.url), 'utf8');

/** The global block: the first `/*` section, which applies to every response. */
const GLOBAL = (() => {
  const start = RAW.indexOf('\n/*\n');
  assert.ok(start >= 0, 'the global header block is missing');
  const end = RAW.indexOf('\n#', start);
  return RAW.slice(start, end < 0 ? undefined : end);
})();

function directive(name) {
  const line = GLOBAL.split('\n').find((l) => l.trim().toLowerCase().startsWith(`${name.toLowerCase()}:`));
  return line ? line.slice(line.indexOf(':') + 1).trim() : '';
}

test('the CSP is present and has the directives that bound an injection', () => {
  const csp = directive('Content-Security-Policy');
  assert.ok(csp.length > 100, 'no Content-Security-Policy');
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.match(csp, /form-action 'self'/);
});

test('script-src allows no inline, no eval, and no wildcard origin', () => {
  const csp = directive('Content-Security-Policy');
  const script = (csp.match(/script-src ([^;]*)/) || [])[1] || '';
  assert.doesNotMatch(script, /'unsafe-inline'/, 'an inline script allowance defeats the policy');
  assert.doesNotMatch(script, /'unsafe-eval'/, 'eval must not be allowed');
  assert.doesNotMatch(script, /(^|\s)\*(\s|$)/, 'a wildcard origin in script-src');
  /* Hosts compared whole. The negative lookahead this replaced tested a
     prefix, so `https://cdn.jsdelivr.net.evil.test` passed it. */
  const KNOWN_CDNS = new Set(['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'static.cloudflareinsights.com']);
  const scriptHosts = [...script.matchAll(/https:\/\/([a-z0-9.-]+)/gi)].map((match) => match[1].toLowerCase());
  assert.deepEqual(scriptHosts.filter((host) => !KNOWN_CDNS.has(host)), [],
    'script-src names a host that is not a known CDN');
});

test('the retired search providers are not reachable from the page', () => {
  const csp = directive('Content-Security-Policy');
  const connect = (csp.match(/connect-src ([^;]*)/) || [])[1] || '';
  for (const host of [
    'api.duckduckgo.com',
    'api.gdeltproject.org',
    'api.stackexchange.com',
    'hn.algolia.com',
    'api.open-meteo.com',
    'geocoding-api.open-meteo.com',
  ]) {
    assert.ok(!connect.includes(host), `connect-src still allows the retired provider ${host}`);
  }
});

test('no public CORS proxy is allowed to carry the page\u2019s requests', () => {
  const csp = directive('Content-Security-Policy');
  const connect = (csp.match(/connect-src ([^;]*)/) || [])[1] || '';
  for (const proxy of ['allorigins.win', 'corsproxy.io', 'cors-anywhere', 'thingproxy', 'cors.eu.org']) {
    assert.ok(!connect.includes(proxy), `connect-src still allows the public proxy ${proxy}`);
  }
});

test('Wikimedia is still reachable — the policy was trimmed, not emptied', () => {
  const csp = directive('Content-Security-Policy');
  const connect = (csp.match(/connect-src ([^;]*)/) || [])[1] || '';
  assert.match(connect, /'self'/, 'same-origin API calls must stay allowed');
  for (const host of ['*.wikipedia.org', 'www.wikidata.org', 'commons.wikimedia.org']) {
    assert.ok(connect.includes(host), `connect-src lost ${host}`);
  }
});

test('transport and framing protections are still set', () => {
  assert.match(directive('Strict-Transport-Security'), /max-age=31536000/);
  assert.match(directive('Strict-Transport-Security'), /includeSubDomains/);
  assert.equal(directive('X-Content-Type-Options'), 'nosniff');
  assert.equal(directive('X-Frame-Options'), 'DENY');
  assert.match(directive('Referrer-Policy'), /strict-origin-when-cross-origin/);
  assert.match(directive('Permissions-Policy'), /camera=\(\)/);
  assert.match(directive('Permissions-Policy'), /payment=\(\)/);
  assert.equal(directive('Cross-Origin-Opener-Policy'), 'same-origin');
  assert.equal(directive('X-Permitted-Cross-Domain-Policies'), 'none');
});

/* Every document route in _headers must carry the same three cache headers.
 *
 * The policy is written down once, at the top of the HTML section: the browser
 * revalidates the document on every visit, and the edge keeps nothing, so a
 * corrected page is live on the next request. Five of the eight document rules
 * — /topics/, /questions/, /help/, /how-it-works/, /research/ — carried only
 * the first line of it, so those pages alone could be served stale from the
 * edge. Nothing checked the rules against the policy, which is why the five
 * stayed behind while the other three were corrected.
 */
test('every HTML document route revalidates in the browser and is not kept at the edge', () => {
  const blocks = RAW.split(/\n(?=\S)/).map((chunk) => {
    const [head, ...rest] = chunk.split('\n');
    const route = head.trim();
    if (!route.startsWith('/') || route === '/*') return null;
    const headers = new Map();
    for (const line of rest) {
      const at = line.indexOf(':');
      if (at < 0) continue;
      headers.set(line.slice(0, at).trim().toLowerCase(), line.slice(at + 1).trim());
    }
    return { route, headers };
  }).filter(Boolean);

  const documents = blocks.filter(({ route, headers }) => (headers.get('cache-control') || '').startsWith('no-cache'));
  assert.ok(documents.length >= 8, `expected the document routes, found ${documents.length}`);

  for (const { route, headers } of documents) {
    assert.match(headers.get('cache-control') || '', /max-age=0/, `${route} does not revalidate`);
    assert.equal(headers.get('cdn-cache-control'), 'no-store', `${route} has no CDN-Cache-Control: no-store`);
    assert.equal(headers.get('pragma'), 'no-cache', `${route} has no Pragma: no-cache`);
  }
});
