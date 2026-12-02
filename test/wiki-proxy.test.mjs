/* The Wikimedia proxy: the addresses it accepts and the ones it refuses.
 *
 * Why this matters. Wikipedia's robots.txt closes its API to every crawler
 * (`Disallow: /w/`, `Disallow: /api/`), so Googlebot refused every Wikimedia
 * call the pages made from the browser — URL Inspection listed them as
 * "Googlebot blocked by robots.txt" and the console as CORS failures. A client
 * the source refuses reads the same address through /api/wiki instead, which
 * our own robots.txt allows.
 *
 * Two things have to stay true for that to hold: the client must know how to
 * reach the proxy for every Wikimedia read, and the Function must refuse to
 * fetch anything that is not a Wikimedia read on https — otherwise it is an
 * open relay.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readTarget, onRequestGet } from '../functions/api/wiki.js';
import { proxyUrl, fetchSource } from '../assets/js/wiki-proxy.js';

/* ── the Function's allowlist ─────────────────────────────────────────────── */

test('the proxy reads the Action API of a language Wikipedia', () => {
  const target = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&titles=Chess';
  assert.equal(readTarget(target), target);
});

test('the proxy reads the REST API, wikidata, commons and pageviews', () => {
  for (const target of [
    'https://en.wikipedia.org/api/rest_v1/page/summary/Chess',
    'https://hi.wikipedia.org/api/rest_v1/page/summary/%E0%A4%B6%E0%A4%A4%E0%A4%B0%E0%A4%82%E0%A4%9C',
    'https://www.wikidata.org/w/api.php?action=wbsearchentities&search=Chess',
    'https://commons.wikimedia.org/w/api.php?action=query&titles=File:Chess.jpg',
    'https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/2026/11/28',
    'https://zh-min-nan.wikipedia.org/w/api.php?action=query',
  ]) {
    assert.equal(readTarget(target), target, target);
  }
});

test('the proxy refuses anything that is not an https Wikimedia read', () => {
  for (const target of [
    'http://en.wikipedia.org/w/api.php?action=query',
    'https://example.com/w/api.php?action=query',
    'https://en.wikipedia.org.evil.example/w/api.php',
    'https://en.wikipedia.org/wiki/Chess',
    'https://en.wikipedia.org/w/index.php?title=Chess&action=edit',
    'https://en.wikipedia.org/w/api.php.evil.example/',
    'https://user:pass@en.wikipedia.org/w/api.php',
    'https://en.wikipedia.org:8443/w/api.php',
    'file:///etc/passwd',
    'javascript:alert(1)',
    '',
    null,
  ]) {
    assert.equal(readTarget(target), '', String(target));
  }
});

test('the proxy reads a REST summary for a title with a disambiguator', () => {
  /* Most Wikipedia titles that need a qualifier carry parentheses — Mercury
   * (planet), Kalinga (historical region), Sangha (Buddhism). encodeURIComponent
   * leaves ( and ) unescaped, so the path arrived with them intact and the
   * allowlist's character class refused it: api.summary() 400ed through the
   * proxy and every such card fell back to a direct call the crawler cannot
   * make. The characters below are the sub-delims a path segment may carry. */
  for (const target of [
    'https://en.wikipedia.org/api/rest_v1/page/summary/Mercury_(planet)',
    'https://en.wikipedia.org/api/rest_v1/page/summary/Kalinga_(historical_region)',
    'https://en.wikipedia.org/api/rest_v1/page/summary/Sangha_(Buddhism)?redirect=true',
    "https://en.wikipedia.org/api/rest_v1/page/summary/Bohemian_Rhapsody_(film)",
  ]) {
    assert.equal(readTarget(target), target, target);
  }
});

test('the proxy still refuses a parenthesised path that is not a Wikimedia read', () => {
  for (const target of [
    'https://en.wikipedia.org/wiki/Mercury_(planet)',
    'https://example.com/api/rest_v1/page/summary/Mercury_(planet)',
    'https://en.wikipedia.org/api/rest_v1/page/summary/..%2f..%2fetc%2fpasswd',
  ]) {
    assert.equal(readTarget(target), '', target);
  }
});

test('the proxy refuses an address longer than a real one', () => {
  const long = `https://en.wikipedia.org/w/api.php?action=query&titles=${'a'.repeat(2200)}`;
  assert.equal(readTarget(long), '');
});

test('the proxy names itself to Wikimedia, which refuses an anonymous client', async () => {
  /* Wikimedia answers 403 "Please set a user-agent and respect our robot
   * policy" when a request arrives without one, and a Worker's subrequest
   * carries none by default. The first version of this Function was refused by
   * every Wikimedia API because of it. */
  const realFetch = globalThis.fetch;
  let sent = null;
  globalThis.fetch = async (url, init = {}) => {
    sent = init.headers || {};
    return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const target = 'https://en.wikipedia.org/w/api.php?action=query';
    const res = await onRequestGet({
      request: new Request(`https://veridellindo.pages.dev/api/wiki?u=${encodeURIComponent(target)}`),
    });
    assert.equal(res.status, 200);
    assert.match(String(sent['user-agent'] || ''), /Veridellindo/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

/* ── the client ──────────────────────────────────────────────────────────── */
test('every Wikimedia read has a same-origin address to fall back to', () => {
  const target = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&titles=Chess';
  assert.equal(proxyUrl(target), `/api/wiki?u=${encodeURIComponent(target)}`);
});

test('a provider that is not Wikimedia has no proxy address', () => {
  for (const target of [
    'https://gutendex.com/books?search=chess',
    'https://api.crossref.org/works?query=chess',
    'https://api.open-meteo.com/v1/forecast?latitude=28&longitude=77',
    'https://en.wikipedia.org/wiki/Chess',
    'not a url',
  ]) {
    assert.equal(proxyUrl(target), target);
  }
});

test('a Wikimedia read goes to our own origin, not to the source', async () => {
  const realFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    return { ok: true, status: 200 };
  };
  try {
    const target = 'https://en.wikipedia.org/w/api.php?action=query';
    const res = await fetchSource(target, {});
    assert.equal(res.status, 200);
    /* The browser never makes the cross-origin call: that call is the CORS
       error in the console and the robots.txt refusal in Google's render. */
    assert.deepEqual(seen, [`/api/wiki?u=${encodeURIComponent(target)}`]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('the source is only read when our own reader fails', async () => {
  const realFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    if (String(url).startsWith('/api/wiki')) throw new TypeError('Failed to fetch');
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  };
  try {
    const target = 'https://en.wikipedia.org/w/api.php?action=query';
    const res = await fetchSource(target, {});
    assert.equal(res.status, 200);
    assert.equal(seen.length, 2);
    assert.equal(seen[0], `/api/wiki?u=${encodeURIComponent(target)}`);
    assert.equal(seen[1], target);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a rate limit is the answer, not a reason to retry', async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return { ok: false, status: 429 }; };
  try {
    const res = await fetchSource('https://en.wikipedia.org/w/api.php?action=query', {});
    assert.equal(res.status, 429);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a preview with no Functions falls back to the source', async () => {
  const realFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    if (String(url).startsWith('/api/wiki')) return { ok: false, status: 404 };
    return { ok: true, status: 200 };
  };
  try {
    const target = 'https://en.wikipedia.org/w/api.php?action=query';
    const res = await fetchSource(target, {});
    assert.equal(res.status, 200);
    assert.equal(seen.length, 2);
    assert.equal(seen[1], target);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('an abort is the caller’s decision and is not retried', async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    const err = new Error('aborted');
    err.name = 'AbortError';
    throw err;
  };
  try {
    await assert.rejects(
      () => fetchSource('https://en.wikipedia.org/w/api.php?action=query', {}),
      /aborted/,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});
