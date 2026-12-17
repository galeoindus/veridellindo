/* The generated article library should retain Wikipedia's reading structure
 * and use a wide desktop frame without moving the contents list below the
 * article on a phone. The page text itself remains source-derived. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const articleRoot = join(root, 'articles');
const articleNames = readdirSync(articleRoot).filter((name) => statSync(join(articleRoot, name)).isDirectory());

test('every published article keeps the encyclopedia page structure', () => {
  assert.ok(articleNames.length >= 20, `expected at least 20 articles, found ${articleNames.length}`);
  for (const name of articleNames) {
    const html = readFileSync(join(articleRoot, name, 'index.html'), 'utf8');
    for (const [label, pattern] of [
      ['article page frame', /class="article-page"/],
      ['reading layout', /class="reader-layout"/],
      ['contents panel', /class="toc-panel"/],
      ['infobox', /class="infobox"/],
      ['article prose', /class="wiki-prose"/],
      ['contents navigation', /class="toc-list"/],
      ['references section', /id="references"/],
    ]) assert.match(html, pattern, `${name}: missing ${label}`);
  }
});


