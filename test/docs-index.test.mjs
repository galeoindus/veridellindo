/* docs/README.md is the index of this folder, and an index that skips a file
 * is worse than no index: the document exists and nobody can find it.
 *
 * This was a real defect. `docs/` held thirty files and the index listed
 * twelve of them, and it still described "the thirteen published articles"
 * long after there were twenty-two. A count in prose drifts; a check on the
 * directory does not.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = join(ROOT, 'docs');
const index = readFileSync(join(DOCS, 'README.md'), 'utf8');

const documents = readdirSync(DOCS)
  .filter((name) => name !== 'README.md')
  .filter((name) => statSync(join(DOCS, name)).isFile());

test('every document in docs/ is listed in docs/README.md', () => {
  const missing = documents.filter((name) => !index.includes(`(${name})`));
  assert.deepEqual(missing, [], `docs/README.md does not link: ${missing.join(', ')}`);
});

test('every link in the docs index points at a file that exists', () => {
  const linked = [...index.matchAll(/\]\(([^)#]+?)\)/g)]
    .map((m) => m[1])
    .filter((href) => !/^https?:/.test(href));
  const broken = linked.filter((href) => {
    try {
      return !statSync(join(DOCS, href)).isFile();
    } catch {
      return true;
    }
  });
  assert.deepEqual(broken, [], `docs/README.md links to missing files: ${broken.join(', ')}`);
});

test('the article count in the docs index matches the articles that ship', () => {
  const articles = readdirSync(join(ROOT, 'articles'))
    .filter((name) => statSync(join(ROOT, 'articles', name)).isDirectory());
  const words = { 22: 'twenty-two', 21: 'twenty-one', 20: 'twenty', 13: 'thirteen', 12: 'twelve' };
  const word = words[articles.length];
  assert.ok(word, `no spelled-out form for ${articles.length} articles — add one to this test`);
  assert.ok(
    index.includes(`${word} published articles`),
    `docs/README.md says something else about the article count; ${articles.length} articles ship`,
  );
});

test('the content licences live outside LICENSE, so GitHub can identify MIT', () => {
  const licence = readFileSync(join(ROOT, 'LICENSE'), 'utf8');
  assert.ok(licence.startsWith('MIT License'), 'LICENSE must open with the MIT template');
  assert.ok(
    !/Creative Commons|CC BY-SA|Wikimedia/.test(licence),
    'LICENSE carries content terms again — GitHub then reports the licence as "Other"',
  );
  assert.ok(index.includes('(CONTENT-LICENSES.md)'), 'docs/README.md must link the content licences');
});
