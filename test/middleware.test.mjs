import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { onRequest } from '../functions/_middleware.js';

const contextFor = (url, response) => ({
  request: new Request(url),
  next: async () => response,
});

test('API responses receive explicit security and no-store headers', async () => {
  const original = new Response('{"ok":true}', {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
  const response = await onRequest(contextFor('https://example.com/api/chat', original));
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  const apiCsp = response.headers.get('content-security-policy');
  assert.match(apiCsp, /default-src 'none'/);
  assert.match(apiCsp, /base-uri 'none'/);
  assert.match(apiCsp, /frame-ancestors 'none'/);
  assert.doesNotMatch(apiCsp, /(?:script|style|img|connect)-src/);
  assert.equal(response.headers.get('x-permitted-cross-domain-policies'), 'none');
  assert.match(response.headers.get('permissions-policy'), /camera=\(\)/);
  assert.equal(response.headers.get('cross-origin-opener-policy'), 'same-origin');
  assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');

  const headersFile = readFileSync(new URL('../_headers', import.meta.url), 'utf8');
  const declaredCsp = headersFile.match(/^  Content-Security-Policy: (.+)$/m)?.[1];
  assert.ok(declaredCsp, '_headers must retain the declared document CSP');
  assert.notEqual(apiCsp, declaredCsp,
    'API responses must keep a closed policy, not inherit the document policy');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('cdn-cache-control'), 'no-store');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  assert.match(response.headers.get('strict-transport-security'), /max-age=31536000/);
  assert.equal(await response.text(), '{"ok":true}');
});

test('HTML Function responses revalidate and keep the back/forward cache', async () => {
  const original = new Response('<!doctype html><title>Hi</title>', {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
  const response = await onRequest(contextFor('https://example.com/special', original));
  // `no-cache` means "check before using", which is always fresh and still lets
  // the browser keep the page for Back. `no-store` — what this header used to
  // say — told the browser to throw the document away and switched bfcache off,
  // which is the opposite of the decision `_headers` documents for HTML.
  assert.match(response.headers.get('cache-control'), /no-cache/);
  assert.doesNotMatch(response.headers.get('cache-control'), /no-store/);
  assert.equal(response.headers.get('x-veridellindo-page'), 'function');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');

  const htmlCsp = response.headers.get('content-security-policy');
  assert.match(htmlCsp, /default-src 'self'/);
  assert.match(htmlCsp, /object-src 'none'/);
  assert.match(htmlCsp, /frame-ancestors 'none'/);
  const headersFile = readFileSync(new URL('../_headers', import.meta.url), 'utf8');
  const declaredCsp = headersFile.match(/^  Content-Security-Policy: (.+)$/m)?.[1];
  assert.ok(declaredCsp, '_headers must retain the declared document CSP');
  assert.equal(htmlCsp, declaredCsp,
    'the Pages Function HTML response must use the static document CSP');
});

test('static assets are left untouched by the Function middleware', async () => {
  const original = new Response('body', { headers: { 'content-type': 'text/css' } });
  const response = await onRequest(contextFor('https://example.com/assets/site.css', original));
  assert.equal(response, original);
  assert.equal(response.headers.get('x-frame-options'), null);
});

test('SSE bodies remain streamable while API headers are added', async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: {"type":"delta"}\n\n'));
      controller.close();
    },
  });
  const original = new Response(stream, { headers: { 'content-type': 'text/event-stream' } });
  const response = await onRequest(contextFor('https://example.com/api/chat', original));
  assert.match(response.headers.get('content-type'), /text\/event-stream/);
  assert.match(await response.text(), /delta/);
});
