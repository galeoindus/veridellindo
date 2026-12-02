/* The hero picture must belong to the article it sits on.
 *
 * The bug this locks shut: a film article ("The Avengers (2012 film)") on
 * Wikiquote opened under a photograph captioned "Al-Naser Restaurant" — a
 * shawarma restaurant that appeared as an illustration beside one quotation
 * further down the page. Nothing about it was a lead picture of the film.
 *
 * Two separate causes, both covered here:
 *
 *   1. `splitArticle` used to fall back to `images[0]` — the first picture
 *      anywhere in the document — when the infobox and lead had none. On the
 *      sister projects that is very often an illustration from the body.
 *   2. The `pageimages` API is only restricted to the lead section on
 *      Wikipedia (`$wgPageImagesLeadSectionOnly`). On Wikiquote it scores every
 *      picture in the page and returns the best one, so its answer cannot be
 *      trusted on its own.
 *
 * The rule now: the article's own infobox/lead decides, the API is accepted
 * only when it names the same file, and when nothing qualifies no hero image
 * is drawn at all.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://veridellindo.pages.dev/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.DOMParser = dom.window.DOMParser;
globalThis.Node = dom.window.Node;
globalThis.NodeFilter = dom.window.NodeFilter;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;

const { splitArticle, clean, fileKeyOf } = await import('../assets/js/parse.js');

/** A 1200px thumbnail URL for a Commons file, the shape the API returns. */
const thumb = (file) => `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${file}/1200px-${file}`;

/** A page whose only picture sits deep in a quotation, Wikiquote-style. */
function pageWithBodyPictureOnly() {
  return clean(`
    <div class="mw-parser-output">
      <p>There was an idea, Stark knows this, called the Avengers Initiative.</p>
      <p>Marvel's The Avengers is a 2012 American superhero film.</p>
      <h2><span class="mw-headline" id="Dialogue">Dialogue</span></h2>
      <figure class="mw-default-size">
        <img src="${thumb('Al-Naser_Restaurant.jpg')}" width="400" height="225" alt="">
        <figcaption>Al-Naser Restaurant</figcaption>
      </figure>
      <p>Fury: We have no quarrel with your people.</p>
    </div>
  `);
}

test('a picture from the middle of the article is not the lead picture', () => {
  const parts = splitArticle(pageWithBodyPictureOnly(), []);
  assert.equal(parts.leadImage, null, 'the body picture must not become the hero image');
  assert.deepEqual(parts.leadImageKeys, [], 'it must not be offered as an acceptable hero either');
  // It is still in the document, and must still render where it belongs.
  assert.ok(parts.images.some((pic) => /Al-Naser_Restaurant/.test(pic.src)),
    'the picture must still be available to the section that owns it');
});

test('an infobox picture is the lead picture', () => {
  const parts = splitArticle(clean(`
    <div class="mw-parser-output">
      <table class="infobox"><tbody><tr><td>
        <img src="${thumb('ChessSet.jpg')}" width="300" height="300" alt="A chess set">
      </td></tr></tbody></table>
      <p>Chess is a board game for two players.</p>
    </div>
  `), []);
  assert.ok(parts.leadImage, 'the infobox picture should be chosen');
  assert.match(parts.leadImage.src, /ChessSet\.jpg/);
  assert.ok(parts.leadImageKeys.includes('chessset.jpg'),
    'the infobox picture must be offered as an acceptable hero');
});

test('a picture in the lead section is the lead picture', () => {
  const parts = splitArticle(clean(`
    <div class="mw-parser-output">
      <figure><img src="${thumb('Photosynthesis_en.svg.png')}" width="500" height="300" alt=""></figure>
      <p>Photosynthesis is the process by which plants make food.</p>
      <h2><span class="mw-headline" id="History">History</span></h2>
      <p>It was described over centuries.</p>
    </div>
  `), []);
  assert.ok(parts.leadImage, 'a lead-section picture should be chosen');
  assert.match(parts.leadImage.src, /Photosynthesis/);
});

test('fileKeyOf treats thumbnail widths and hosts as the same file', () => {
  const a = fileKeyOf('https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/Al-Naser_Restaurant.jpg/1280px-Al-Naser_Restaurant.jpg');
  const b = fileKeyOf('https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Al-Naser_Restaurant.jpg/960px-Al-Naser_Restaurant.jpg?utm_source=x');
  assert.equal(a, b);
  assert.equal(a, 'al-naser_restaurant.jpg');
});

/* pageimages returns the ORIGINAL url — no /thumb/ segment — whenever the source
 * file is smaller than the requested width, and a name with a space or a
 * non-ASCII character arrives percent-encoded there while the article's own HTML
 * carries it plain. Both branches must decode, or a picture the article really
 * does put up front compares unequal to itself and the hero is dropped. */
test('fileKeyOf decodes an original-size url as well as a thumbnail', () => {
  const thumb = fileKeyOf('https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/Foo%20Bar.jpg/960px-Foo%20Bar.jpg');
  const original = fileKeyOf('https://upload.wikimedia.org/wikipedia/commons/1/1a/Foo%20Bar.jpg');
  const plain = fileKeyOf('https://upload.wikimedia.org/wikipedia/commons/1/1a/Foo Bar.jpg');
  assert.equal(original, 'foo bar.jpg');
  assert.equal(original, thumb, 'an original-size url must match its own thumbnail');
  assert.equal(original, plain, 'an encoded name must match the same name decoded');
});

test('leadImageKeys carries no duplicate keys', () => {
  const parts = splitArticle(clean(`
    <div class="mw-parser-output">
      <table class="infobox"><tbody><tr><td>
        <img src="${thumb('Box.jpg')}" width="200" height="200" alt="A box">
      </td></tr></tbody></table>
      <p>The lead paragraph repeats the infobox picture below the table.</p>
      <img src="https://upload.wikimedia.org/wikipedia/commons/a/ab/Box.jpg" width="400" height="400" alt="">
      <h2><span class="mw-headline" id="Later">Later</span></h2>
      <p>Body text.</p>
    </div>
  `), []);
  assert.ok(parts.leadImageKeys.length > 0, 'the infobox picture must be offered');
  assert.deepEqual(parts.leadImageKeys, [...new Set(parts.leadImageKeys)],
    'the lead section re-collects the infobox picture, so the keys must be de-duplicated');
});
