/* Regression tests for the defects found in the line-by-line audit.
 *
 * Each test names the behaviour that was wrong, so a future edit that brings it
 * back fails here rather than in a reader's browser. The parser rule is tested
 * by running it; the rest assert on the source that carries the fix, because
 * they need a live Wikimedia response or a browser to exercise end to end.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sentences } from '../assets/js/parse.js';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('a real camel-case word survives the de-fusion rule', () => {
  /* The rule exists because adjacent markup nodes concatenate without a space.
   * It also fired inside real words: "JavaScript" was quoted as "Java Script",
   * "YouTube" as "You Tube", in the answer, the key points and every topic. */
  const out = sentences('The page uses JavaScript and the video is on YouTube, which runs on an iPhone.');
  const joined = out.join(' ');
  assert.match(joined, /JavaScript/);
  assert.match(joined, /YouTube/);
  assert.match(joined, /iPhone/);
  assert.doesNotMatch(joined, /Java Script|You Tube|i Phone/);
});

test('words fused by markup are still separated', () => {
  /* The reason the rule exists: two nodes with no space between them. */
  const out = sentences('The first part ends hereThe second part starts without a space.');
  assert.match(out.join(' '), /here The second/);
});

test('the library accepts a source id in src=, not only a family', async () => {
  const source = await read('../assets/js/views/library.js');
  /* "View all" and the catalogue cards emit `src=<source id>`; the filter only
   * compared against `family`, so those links rendered "0 results across 0
   * sources". */
  assert.match(source, /SOURCE_LIST\.filter\(\(s\) => s\.family === family \|\| s\.id === family\)/,
    'the src= filter no longer accepts a source id');
});

test('a resize keeps the mode this form was opened in', async () => {
  const source = await read('../assets/js/composer.js');
  /* `initialMode` is null on the home box; the resize handler repainted with it,
   * stripping is-active from both pills and relabelling Send as "Ask". */
  assert.match(source, /let currentMode = active;/, 'the resize handler reads a mode that can be null');
  assert.doesNotMatch(source, /let currentMode = initialMode;/, 'the null mode is back');
});

test('"Surprise me" does not point at the page it is on', async () => {
  const source = await read('../assets/js/views/pages.js');
  assert.doesNotMatch(source, /ctaHref: '#\/today' \}\)/, 'the dead self-link is back');
  assert.match(source, /#\/today\?m=\$\{day\.getMonth\(\) \+ 1\}&d=\$\{day\.getDate\(\)\}/,
    'the surprise link no longer picks a day');
});

test('a refused bookmark delete is reported, not painted away', async () => {
  const source = await read('../assets/js/views/pages.js');
  assert.match(source, /if \(ctx\.removeBookmark\(item\.id\) === null\) \{ toast\(t\('saveFailed'\)\); return; \}/,
    'the delete ignores a refused write again');
});

test('the ask view saves the article under the article id', async () => {
  const ask = await read('../assets/js/views/ask.js');
  const article = await read('../assets/js/views/article.js');
  assert.match(ask, /const id = `article:\$\{answer\.lang\}:\$\{answer\.title\}`;/,
    'the ask view has its own bookmark id again');
  assert.match(article, /const id = `article:\$\{lang\}:\$\{data\.title\}`;/);
});

test('an aborted signal stops the source request before it starts', async () => {
  const source = await read('../assets/js/sources.js');
  assert.match(source, /if \(signal\.aborted\) forward\(\);/, 'an already-aborted signal sends the request anyway');
  assert.match(source, /a\?\.name \|\| a\?\.author\?\.name\)\.filter\(Boolean\)/,
    'an Open Library work record can produce an undefined author again');
});

test('the catalogue record page does not claim a Wikipedia licence', async () => {
  const source = await read('../assets/js/views/library.js');
  /* sourcesGroup printed "CC BY-SA 4.0" and methodNote printed
   * "Crossref.wikipedia.org › …" over a Crossref/OpenAlex record. */
  assert.doesNotMatch(source, /mount\.append\(sourcesGroup\(\{\s*\n\s*lang: ctx\.state\.contentLang,/,
    'the Wikipedia source panel is back on a catalogue record');
  assert.doesNotMatch(source, /methodNote\(\{ depth: 'detailed', rankedBy: 'relevance' \}, \{ title: record\.title, lang: record\.sourceName/,
    'the method panel is back on a catalogue record');
  assert.match(source, /record\.licence/, 'the record no longer states its own licence');
});

test('the worker keeps an explicit temperature of 0', async () => {
  const source = await read('../amigo-worker/worker.js');
  assert.doesNotMatch(source, /Number\(body\.temperature\) \|\| 0\.4/, 'an explicit 0 is turned into 0.4 again');
  assert.match(source, /Number\.isFinite\(requestedTemperature\) \? requestedTemperature : 0\.4/);
});

test('the worker reports a malformed request as 400, not 502', async () => {
  const source = await read('../amigo-worker/worker.js');
  assert.match(source, /function badRequest\(message\)/, 'the 400 helper is gone');
  assert.match(source, /throw badRequest\(/, 'validation errors are thrown as plain errors again');
  assert.match(source, /error\.status === 400 \? 400 : 502/, 'validation errors are reported as gateway failures again');
});

test('a menu closed before its listener is attached leaves nothing behind', async () => {
  const source = await read('../assets/js/app.js');
  assert.match(source, /clearTimeout\(openMenuEl\._openTimer\)/, 'the queued document listener can leak again');
});

test('the translation offer checks the article is still on screen', async () => {
  const source = await read('../assets/js/translate.js');
  assert.match(source, /if \(!state\.root\?\.isConnected \|\| !main\.isConnected\) return;/,
    'the offer can land on whatever page the reader moved to');
});

test('no hard-coded blue focus ring and no failing faint token', async () => {
  const brand = await read('../assets/css/brand-refresh.css');
  assert.doesNotMatch(brand, /outline:\s*3px solid #5b8cff/, 'the hard-coded blue ring is back');
  assert.doesNotMatch(brand, /--im-faint: #66718d/, 'the failing faint token is back');
  assert.match(brand, /translateY\(calc\(var\(--launcher-y, 0px\) - 2px\)\)/,
    'hovering a dragged launcher snaps it back again');
});
