/* Phase 5 — credentials and request identity.
 *
 * localStorage and IndexedDB are origin storage, not a vault. Personal tokens
 * must not be written there, and a superseded request must not be able to append
 * to a newer answer.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../amigo/app.js', import.meta.url), 'utf8');

test('legacy third-party search credentials are discarded during settings migration', () => {
  assert.match(app, /delete s\.connectors/);
  assert.match(app, /Object\.assign\(\{\}, DEFAULTS, s\)/);
  assert.match(app, /localStorage\.setItem\("amigo2_settings", JSON\.stringify\(settings\)\)/);
  assert.doesNotMatch(app, /SESSION_SECRETS|stripSecrets|withSecrets/);
  assert.doesNotMatch(app, /inGKey|inGCx|inGhTok/);
});

test('chat settings no longer accept third-party search provider keys', () => {
  assert.doesNotMatch(app, /SERPAPI_KEY|googleSearch|serpSearch|ghSearch|gdeltSearch/);
  assert.match(app, /application selects sources according to the request/);
  assert.match(app, /research\.skipped/);
  assert.match(app, /SITE GUIDE MODE/);
  assert.match(app, /siteQuestion/);
});

test('every active request carries an id', () => {
  assert.match(app, /const REQUEST = \{ state: "idle", id: 0/);
  assert.match(app, /function nextRequestId\(/);
  assert.match(app, /function isCurrentRequest\(/);
});

test('a late frame from a superseded request is dropped', () => {
  /* This used to assert `break`, which only abandoned the current chunk of
     parsed frames: the outer read loop kept draining a response whose deltas
     were discarded. The check now cancels the reader and aborts the read. */
  assert.match(app, /if \(!isCurrentRequest\(requestId\)\)\{/);
  assert.match(app, /await reader\.cancel\(\)/);
  assert.match(app, /REQUEST\.id \+= 1;\s+\/\/ invalidate/);
});


test('public privacy copy distinguishes the AI provider from source retrieval providers', () => {
  const pages = readFileSync(new URL('../assets/js/views/pages.js', import.meta.url), 'utf8');
  assert.match(pages, /OpenRouter when a server-side key is configured, otherwise Cloudflare Workers AI/);
  assert.match(pages, /BRAVE_SEARCH_API_KEY/);
  assert.match(pages, /Crossref for scholarly metadata/);
  assert.match(pages, /Europe PMC for biomedical research/);
  assert.match(pages, /edge-cached for up to four minutes/);
  assert.doesNotMatch(pages, /Cloudflare Workers AI is the only provider: it searches the web/);
});
