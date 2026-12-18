import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = read('assets/js/reconstruction/app.js');
const css = read('assets/css/reconstruction.css');

test('the homepage always presents Article of the Day before Picture of the Day', () => {
  const article = app.indexOf('id="homeArticleOfDay"');
  const picture = app.indexOf('id="homePictureOfDay"');
  assert.ok(article >= 0 && picture > article, 'daily features must stay in the requested vertical order');
  const grid = css.match(/\.home-editorial-grid\s*\{([^}]+)\}/)?.[1] || '';
  assert.match(grid, /display\s*:\s*grid/);
  assert.match(grid, /grid-template-columns\s*:\s*minmax\(0,\s*1fr\)/);
  assert.doesNotMatch(grid, /1\.15fr|\.85fr|repeat\(/, 'the daily feature area must not become two columns');
});

test('daily feature panels keep one neutral surface instead of alternating card tints', () => {
  const variants = css.match(/:is\([^)]*\):nth-child\(3n(?:\+2)?\)::before\s*\{/g) || [];
  assert.ok(variants.length >= 2, 'shared card tint variants remain defined');
  for (const selector of variants) {
    assert.doesNotMatch(selector, /home-editorial-panel/);
  }
});

test('the existing article-view cache restores loaded article nodes before fetching again', () => {
  assert.match(app, /const articleViewCache = new Map\(\)/);
  assert.match(app, /page\?\.querySelector\('\.wiki-prose'\)/);
  assert.match(app, /articleViewCache\.set\(activeArticleViewKey, \{ page, scrollY: window\.scrollY \}\)/);
  assert.match(app, /const cached = articleViewCache\.get\(key\)/);
  assert.match(app, /if \(route\.name === 'article'\) \{\s*if \(restoreArticleView\(route\)\) return;/);
});
