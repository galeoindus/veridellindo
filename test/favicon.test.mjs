/* Brand icon contract: every route uses the supplied Veridellindo artwork,
 * with all declared raster sizes present and its SVG wrapper resolving cleanly.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');

const pages = [];
const walk = (dir, prefix = '') => {
  for (const entry of readdirSync(new URL(dir, ROOT), { withFileTypes: true })) {
    if (['node_modules', '.git', 'docs', 'assets', 'functions', 'scripts', 'test'].includes(entry.name)) continue;
    const next = `${dir}${entry.name}`;
    if (entry.isDirectory()) walk(`${next}/`, `${prefix}${entry.name}/`);
    else if (entry.name.endsWith('.html')) pages.push(next);
  }
};
walk('');

test('the supplied brand mark exists at every declared size', () => {
  for (const size of [48, 96, 192]) {
    const file = `assets/img/brand/favicon-mark-${size}.png`;
    assert.ok(existsSync(new URL(file, ROOT)), `${file} is missing`);
    assert.ok(readFileSync(new URL(file, ROOT)).length > 500, `${file} looks empty`);
  }
  assert.ok(existsSync(new URL('assets/img/brand/favicon-mark.svg', ROOT)));
  assert.ok(existsSync(new URL('favicon.ico', ROOT)));
});

test('the favicon SVG uses the supplied brand artwork, drawn as paths', () => {
  const svg = read('assets/img/brand/favicon-mark.svg');
  // An SVG loaded as a favicon runs in secure static mode, and the browser will
  // not fetch anything external from it. The snowflake is one path, so
  // the file is self-contained without embedding a bitmap.
  assert.match(svg, /viewBox="0 0 1024 1024"/, 'the vector wrapper is not the square master');
  assert.match(svg, /<path\b[^>]*fill="#2f2b69"/, 'the indigo mark is missing');
  assert.match(svg, /d="M[^"]*M[^"]*"/, 'the snowflake lost its ring hole');
  assert.doesNotMatch(svg, /fill-rule="evenodd"/, 'evenodd would punch holes where the arms overlap');
  assert.ok(!/<image\b/.test(svg), 'the favicon still wraps a bitmap');
  // The retired marks were a stroked V and two filled figures. One filled
  // path in the site's indigo is what tells the snowflake apart from them.
  const paths = [...svg.matchAll(/<path\b[^>]*fill="#2f2b69"/g)];
  assert.equal(paths.length, 1, 'the favicon does not carry the one snowflake path');
  assert.ok(!/#(?:1E3BB0|F59E11)/i.test(svg), 'the retired blue and amber figures are still in the favicon');
});

test('every page declares the same favicon set', () => {
  assert.ok(pages.length > 10, 'no pages found');
  for (const page of pages) {
    const html = read(page);
    for (const size of [48, 96, 192]) {
      assert.ok(html.includes(`favicon-mark-${size}.png`), `${page} does not declare the ${size}px favicon`);
    }
    assert.ok(!/rel="icon"[^>]*favicon\.ico/.test(html), `${page} still links the .ico, which competes with the PNGs`);
  }
});

test('every favicon href resolves to a real file', () => {
  for (const page of pages) {
    const html = read(page);
    for (const m of html.matchAll(/rel="(?:icon|apple-touch-icon)"[^>]*href="(\/[^"]+)"/g)) {
      const target = m[1].replace(/^\//, '').split('?')[0];
      assert.ok(existsSync(new URL(target, ROOT)), `${page} points at ${m[1]}, which does not exist`);
    }
  }
});

test('the generator emits the same set, not the retired names', () => {
  const gen = read('scripts/gen_articles.py');
  for (const dead of ['facet.svg', 'facet-48.png', 'facet-192.png', 'facet-180.png']) {
    assert.ok(!gen.includes(dead), `the generator still references ${dead}`);
  }
  assert.match(gen, /favicon-mark-48\.png/);
});
