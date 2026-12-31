/* How the brand mark reaches a browser.
 *
 * The mark was replaced and did not appear. Two separate faults did it:
 *
 *   1. every header `<img>` offered the SVG wrapper as its only `1x` srcset
 *      candidate, and that wrapper referenced an external PNG. An SVG loaded
 *      through <img> runs in secure static mode, where external fetches are
 *      refused, so the header rendered an empty box;
 *   2. nothing versioned the brand URLs. `_headers` gives
 *      /assets/img/brand/* a one-day cache and the filenames never change, so
 *      a browser that had seen the previous logo kept it.
 *
 * These tests hold both fixes in place.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

function pages(dir = ROOT, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.wrangler', 'assets', 'docs', 'test', 'scripts', 'functions'].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) pages(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

test('no page offers the SVG wrapper as an image source', () => {
  for (const file of pages()) {
    const html = readFileSync(file, 'utf8');
    const srcsets = [...html.matchAll(/srcset="([^"]*)"/g)].map((m) => m[1]);
    for (const srcset of srcsets) {
      assert.doesNotMatch(
        srcset,
        /veridellindo-round\.svg/,
        `${file.slice(ROOT.length + 1)} offers the SVG in a srcset; an SVG-as-image cannot load external files`,
      );
    }
  }
});

/* The header mark used to be a raster ladder: 96/192/384 PNGs chosen by
 * device pixel ratio. That answered "sharp on this screen", not "sharp when
 * zoomed", and the master it came from was a cut-out JPEG, so every rung
 * carried the same soft edge. The mark is traced to two paths now and the
 * header loads the vector: it stays sharp at any zoom and any density, and the
 * PNG ladder is still generated for the icons, launchers and social card that
 * cannot take an SVG. */
test('the header mark is drawn inline from the shared symbol, in theme colours', () => {
  /* 31 December 2026: the mark is the original two-figure clasp again, and it
   * is code in the page — one <symbol> per page, <use>d by the header, the
   * footer, the launcher and Amigo. Its fills are the theme tokens, so it
   * stays legible on the light page and on the dark one, which an <img> could
   * not do (an SVG loaded through <img> cannot read the page's theme). */
  const html = read('index.html');
  const mark = html.match(/<span class="brand-mark"[\s\S]*?<\/span>/)?.[0] || '';
  assert.match(mark, /<svg class="vd-mark"/, 'the header mark is not the inline mark');
  assert.match(mark, /<use href="#vd-mark"/, 'the header mark does not use the shared symbol');
  assert.match(mark, /width="\d+"/, 'the header mark has no width');
  assert.match(mark, /height="\d+"/, 'the header mark has no height');
  assert.match(html, /<symbol id="vd-mark"/, 'the page carries no mark symbol');
  assert.match(html, /fill="var\(--vd-mark-1\)"/, 'the first figure is not coloured from the theme');
  assert.match(html, /fill="var\(--vd-mark-2\)"/, 'the second figure is not coloured from the theme');
  assert.doesNotMatch(mark, /src="\/assets\/img\/brand\/logo-vector\.svg/, 'the header mark is an image again');
});

test('both SVG wrappers carry their artwork as paths, with nothing external', () => {
  for (const name of ['veridellindo-round.svg', 'favicon-mark.svg']) {
    const svg = read(`assets/img/brand/${name}`);
    assert.match(svg, /<path\b[^>]*\bd="/, `${name} carries no vector path`);
    assert.match(svg, /viewBox="0 0 1024 1024"/, `${name} is not the square master`);
    assert.ok(!/<image\b/.test(svg), `${name} still wraps a bitmap`);
    assert.ok(!/(?:href|src)="(?!data:)(?!#)[^"]*\.(?:png|jpe?g)"/.test(svg),
      `${name} points at an external file, which an SVG-as-image cannot fetch`);
  }
});

test('the build stamps a version onto every brand URL', () => {
  const stamp = read('scripts/stamp-build.mjs');
  assert.match(stamp, /function stampBrandUrls/, 'the brand URL stamper is gone');
  assert.match(stamp, /assets\\?\/img\\?\/brand/, 'the stamper no longer matches brand paths');
  // A build that changes the artwork must change the URL, or a one-day cache
  // keeps showing the old mark.
  assert.match(stamp, /\$\{url\}\?v=\$\{build\}/, 'the stamper does not add ?v=');
});

test('every brand URL a page ships already carries a build query', () => {
  for (const file of pages()) {
    const html = readFileSync(file, 'utf8');
    for (const m of html.matchAll(/(?:src|href)="(\/assets\/img\/brand\/[^"?]+)"/g)) {
      assert.fail(`${file.slice(ROOT.length + 1)} loads ${m[1]} with no ?v= — it will be cached for a day`);
    }
  }
});

test('the brand artwork the pages point at exists', () => {
  for (const name of ['logo-96.png', 'logo-192.png', 'logo-384.png', 'logo-512.png', 'logo-maskable-512.png',
    'favicon-mark-48.png', 'favicon-mark-96.png', 'favicon-mark-192.png', 'veridellindo-round.svg', 'favicon-mark.svg']) {
    assert.ok(existsSync(join(ROOT, 'assets/img/brand', name)), `assets/img/brand/${name} is missing`);
  }
});
