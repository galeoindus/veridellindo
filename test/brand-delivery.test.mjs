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

test('every brand <img> offers a raster ladder instead', () => {
  const html = read('index.html');
  const mark = html.match(/<span class="brand-mark"[\s\S]*?<\/span>/)?.[0] || '';
  assert.match(mark, /src="\/assets\/img\/brand\/logo-96\.png/, 'the header mark is not the raster');
  assert.match(mark, /srcset="[^"]*logo-96\.png[^"]*1x[^"]*logo-192\.png[^"]*2x[^"]*logo-384\.png[^"]*3x/,
    'the header mark does not offer 1x/2x/3x rasters');
});

test('both SVG wrappers carry their pixels inline', () => {
  for (const name of ['veridellindo-round.svg', 'favicon-mark.svg']) {
    const svg = read(`assets/img/brand/${name}`);
    assert.match(svg, /href="data:image\/png;base64,[A-Za-z0-9+/=]{100,}"/,
      `${name} does not embed its artwork`);
    assert.ok(!/<image[^>]+href="(?!data:)/.test(svg),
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
