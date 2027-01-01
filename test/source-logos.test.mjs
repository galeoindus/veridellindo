/* The brand marks on Credits and Sources & attribution are served from this
 * repository.
 *
 * The Sources page fetched its Wikimedia sister-project, Gutenberg, Internet
 * Archive, PubMed and Mozilla marks from cdn.simpleicons.org. That CDN answers
 * with `Cross-Origin-Resource-Policy: same-origin`, so the browser refused every
 * one of them — `ERR_BLOCKED_BY_RESPONSE.NotSameOrigin` in the site-wide smoke
 * check — and the cards fell back to their initials. The SVGs are the same
 * Simple Icons files, copied into assets/img/credits/, and the host is out of
 * both CSP copies.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const RENDERERS = ['assets/js/reconstruction/app.js', 'assets/js/views/pages.js'];

/* The host is looked for as a whole hostname, not as a substring of the file:
 * the text is cut into hostname-shaped tokens and each token is compared
 * exactly. So "cdn.simpleicons.org" is found inside
 * "https://cdn.simpleicons.org/wikimedia", and never inside a longer name
 * such as "cdn.simpleicons.org.example.com". */
const hostTokens = (text) => String(text).toLowerCase().split(/[^a-z0-9.-]+/);
const mentionsHost = (text, host) => hostTokens(text).some((token) => token === host || token.endsWith(`.${host}`));

test('no shipped file loads a brand mark from cdn.simpleicons.org', () => {
  for (const file of RENDERERS) {
    assert.ok(!mentionsHost(read(file), 'cdn.simpleicons.org'), `${file} still points at the CDN`);
  }
  assert.ok(!mentionsHost(read('_headers'), 'cdn.simpleicons.org'), '_headers CSP still allows the host');
  assert.ok(!mentionsHost(read('functions/_middleware.js'), 'cdn.simpleicons.org'), 'middleware CSP still allows the host');
});

test('every local credit mark the pages name exists on disk', () => {
  const paths = new Set();
  for (const file of RENDERERS) {
    for (const m of read(file).matchAll(/['"`](\/assets\/img\/credits\/[a-z0-9.-]+\.(?:svg|png))['"`]/g)) paths.add(m[1]);
  }
  assert.ok(paths.size >= 12, `only ${paths.size} local marks referenced`);
  for (const path of paths) assert.ok(existsSync(join(ROOT, path.slice(1))), `${path} does not exist`);
});
