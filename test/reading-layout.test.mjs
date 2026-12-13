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
const experience = readFileSync(join(root, 'assets/css/experience.css'), 'utf8');
const articleLayout = readFileSync(join(root, 'assets/css/article-layout.css'), 'utf8');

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
      ['article tabs', /class="article-tabs"/],
      ['references section', /id="references"/],
    ]) assert.match(html, pattern, `${name}: missing ${label}`);
  }
});

test('article frame uses the wide reference-page measure and full reading column', () => {
  assert.match(experience, /--article-shell:\s*min\(100%,\s*1600px\)/);
  assert.match(experience, /\.article-grid \.prose[\s\S]*?max-width:\s*100%/);
  assert.match(experience, /\.article-grid,\s*#main \.article-grid\s*\{[\s\S]*?grid-template-columns:\s*var\(--article-rail\) minmax\(0, 1fr\)/);
  assert.match(experience, /\.prose > \.infobox/);
  assert.match(articleLayout, /\.table-scroll/);
});

test('mobile article contents precede the article panel despite legacy order rules', () => {
  const narrow = experience.slice(experience.indexOf('@media (max-width: 1100px)'));
  assert.match(narrow, /\.article-grid\.rail-open > \.toc-rail\s*\{\s*order:\s*-1;/);
  assert.match(narrow, /\.article-grid\.rail-open > \.panel\s*\{\s*order:\s*0;/);
});
