/* The picture of the day must be fetchable by Googlebot.
 *
 * It used to be requested through `commons.wikimedia.org/wiki/Special:FilePath/…`,
 * which Wikimedia's own robots.txt disallows for every crawler. URL Inspection
 * on the home page reported "Googlebot blocked by robots.txt — Image 1/70 could
 * not be loaded" and pointed at exactly that URL. These tests hold the fix.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sizedThumb } from '../assets/js/api.js';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

const THUMB = 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/DNA_Structure.png/960px-DNA_Structure.png';

test('a thumbnail is re-pointed at the size we ask for', () => {
  const out = sizedThumb({ source: THUMB, width: 960, height: 640 }, { width: 4000 }, 1280);
  assert.equal(out, 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/DNA_Structure.png/1280px-DNA_Structure.png');
});

test('it never asks for more than the original has', () => {
  const out = sizedThumb({ source: THUMB, width: 960, height: 640 }, { width: 800 }, 1280);
  assert.equal(out, THUMB, 'a 800px original must not be upscaled to 1280');
});

test('a thumbnail already at or above the target is left alone', () => {
  const big = THUMB.replace('960px-', '1920px-');
  assert.equal(sizedThumb({ source: big, width: 1920 }, { width: 4000 }, 1280), big);
});

test('a URL that is not a thumbnail is passed through untouched', () => {
  const original = 'https://upload.wikimedia.org/wikipedia/commons/4/4c/DNA_Structure.png';
  assert.equal(sizedThumb({ source: original }, { width: 4000 }, 1280), original);
});

test('nothing at all yields an empty string, not a broken URL', () => {
  assert.equal(sizedThumb(null, null, 1280), '');
});

test('the blocked path is gone from the code', async () => {
  const api = await read('../assets/js/api.js');
  /* Comments are stripped first: the helper's own comment names the old path on
   * purpose, to record why it is gone, and a plain text search would match it. */
  const code = api.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /Special:FilePath/,
    'the picture of the day is back on a path Wikimedia robots.txt disallows');
  assert.match(code, /const render = sizedThumb\(thumb, full, renderWidth\);/,
    'pictureOfDay no longer builds its image through sizedThumb');
});
