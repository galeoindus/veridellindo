/* The picture of the day: the licence travels with the picture.
 *
 * A Commons photograph is published under a licence that names the photographer
 * and the terms. The section is only correct if the reader can see both, reach
 * the file's own record, and still get a picture when the first URL fails. These
 * tests pin those four things, plus the rule that an empty day shows nothing
 * rather than an empty band.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://veridellindo.pages.dev/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.Node = dom.window.Node;
globalThis.Intl = Intl;

const { potdSection } = await import('../assets/js/potd.js');

const PICTURE = {
  title: 'Poplar Sunset Douar Chiker',
  description: 'Black poplar (Populus nigra) glows at sunset. Sheep follow their shepherd home.',
  src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Poplar.jpg?width=1280',
  fallback: 'https://thumb.wikimedia.org/poplar-960.jpg',
  width: 1280,
  height: 853,
  page: 'https://commons.wikimedia.org/wiki/File:Poplar.jpg',
  artist: 'This Photo was taken by Timothy A. Gonsalves. Please mention me as the author.',
  credit: 'Own work',
  license: { type: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0' },
  datePath: '2026/11/29',
  lang: 'en',
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function mountWith(picture) {
  document.body.innerHTML = '';
  const ctx = { state: { contentLang: 'en' }, api: { async pictureOfDay() { return picture; } } };
  const section = potdSection(ctx);
  document.body.append(section);
  return section;
}

test('the picture is shown with its description as alt text', async () => {
  const section = mountWith(PICTURE);
  await settle();
  const img = section.querySelector('img');
  assert.ok(img, 'no image rendered');
  assert.equal(img.getAttribute('src'), PICTURE.src);
  assert.match(img.getAttribute('alt'), /Black poplar/);
  assert.equal(img.getAttribute('width'), '1280');
  assert.equal(img.getAttribute('height'), '853');
});

test('the photographer, the licence and the file page all travel with it', async () => {
  const section = mountWith(PICTURE);
  await settle();
  const credit = section.querySelector('.potd-credit');
  assert.ok(credit, 'no credit line');
  // The preamble is dropped and the initial in "Timothy A." does not end the name.
  assert.match(credit.textContent, /Timothy A\. Gonsalves/);
  assert.doesNotMatch(credit.textContent, /This Photo was taken by/);
  const licence = credit.querySelector('a');
  assert.equal(licence.getAttribute('href'), 'https://creativecommons.org/licenses/by-sa/4.0');
  assert.equal(licence.textContent, 'CC BY-SA 4.0');
  const open = section.querySelector('.potd-actions a');
  assert.equal(open.getAttribute('href'), PICTURE.page);
  assert.equal(open.getAttribute('rel'), 'noopener noreferrer');
});

test('the first sentence leads the caption and the rest follows it', async () => {
  const section = mountWith(PICTURE);
  await settle();
  const lead = section.querySelector('.potd-lead');
  const desc = section.querySelector('.potd-desc');
  assert.equal(lead.textContent, 'Black poplar (Populus nigra) glows at sunset.');
  assert.match(desc.textContent, /Sheep follow their shepherd home/);
});

test('a picture that will not load falls back once, then leaves', async () => {
  const section = mountWith(PICTURE);
  await settle();
  const img = section.querySelector('img');
  img.dispatchEvent(new dom.window.Event('error'));
  assert.equal(img.getAttribute('src'), PICTURE.fallback, 'the feed thumbnail is not used as a fallback');
  img.dispatchEvent(new dom.window.Event('error'));
  assert.equal(document.getElementById('potd'), null, 'a broken frame was left on the page');
});

test('a day with no picture shows no section at all', async () => {
  const section = mountWith(null);
  await settle();
  assert.equal(document.getElementById('potd'), null);
  assert.equal(section.isConnected, false);
});

/* ── the API helper ─────────────────────────────────────────────────────── */

const realFetch = globalThis.fetch;
const FEED = {
  image: {
    title: 'File:Poplar Sunset.jpg',
    thumbnail: { source: 'https://thumb.wikimedia.org/960px-Poplar.jpg', width: 640, height: 427 },
    image: { source: 'https://upload.wikimedia.org/Poplar.jpg', width: 8318, height: 5545 },
    file_page: 'https://commons.wikimedia.org/wiki/File:Poplar_Sunset.jpg',
    artist: { text: 'Photo by Jane Doe. All rights reserved where the licence allows.' },
    credit: { text: 'Own work' },
    license: { type: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0' },
    description: { text: 'A poplar at sunset.' },
  },
};

test('pictureOfDay keeps the credit, and asks for a readable size', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify(FEED), { headers: { 'content-type': 'application/json' } });
  try {
    const { pictureOfDay } = await import('../assets/js/api.js');
    const picture = await pictureOfDay('en', new Date('2026-11-29T10:00:00Z'));
    assert.ok(picture, 'no picture returned');
    assert.equal(picture.title, 'Poplar Sunset');
    assert.equal(picture.description, 'A poplar at sunset.');
    assert.equal(picture.artist, 'Photo by Jane Doe. All rights reserved where the licence allows.');
    assert.equal(picture.credit, 'Own work');
    assert.deepEqual(picture.license, { type: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0' });
    assert.equal(picture.page, 'https://commons.wikimedia.org/wiki/File:Poplar_Sunset.jpg');
    // The 640px feed thumbnail is too soft for a wide band and the original is
    // 8 megapixels, so the same thumbnail is re-pointed at a 1280px render — on
    // upload.wikimedia.org, never through commons.wikimedia.org/wiki/Special:FilePath,
    // which Wikimedia's robots.txt closes to every crawler (Googlebot could not
    // load the picture of the day because of it).
    assert.match(picture.src, /^https:\/\/thumb\.wikimedia\.org\/1280px-Poplar\.jpg$/);
    assert.doesNotMatch(picture.src, /Special:FilePath/);
    assert.equal(picture.width, 1280);
    // 1280 / (640/427) = 854: the height is derived from the feed's own ratio.
    assert.equal(picture.height, 854);
    assert.match(picture.fallback, /^https:\/\/thumb\.wikimedia\.org\//);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('pictureOfDay returns nothing rather than a half-filled record', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ tfa: null }), { headers: { 'content-type': 'application/json' } });
  try {
    const { pictureOfDay } = await import('../assets/js/api.js');
    assert.equal(await pictureOfDay('en', new Date('2026-11-30T10:00:00Z')), null);
  } finally {
    globalThis.fetch = realFetch;
  }
});
