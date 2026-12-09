import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('SPA article puts Translate beside Markdown before the article body', async () => {
  const source = await read('../assets/js/views/article.js');
  assert.match(source, /class: 'article-actions art-actions article-tools'/);
  assert.match(source, /translateRow\.append\(translateBtn\)/);
  assert.match(source, /translateRow\.append\(markdownActions\(/);
  assert.match(source, /mount\.append\(translateRow, translateSlot, panelFull\)/);
  assert.doesNotMatch(source, /mount\.append\(panelFull, translateRow/);
});

test('the published pages, the translated reader and the live reader share one point renderer', async () => {
  /* One architecture, three callers. The published static pages split their
   * prose into lines, the translated reader splits what it re-renders, and the
   * in-app article reader splits a fetched article the same way — so a reader
   * meets one shape and one citation handling everywhere on the site. The owner
   * asked for exactly this after the reader had been prose-only for a release. */
  const [staticPipeline, article, translated, parser] = await Promise.all([
    read('../assets/js/article-points.js'),
    read('../assets/js/views/article.js'),
    read('../assets/js/article-translate.js'),
    read('../assets/js/parse.js'),
  ]);
  assert.match(staticPipeline, /querySelectorAll\('\.prose'\).*paragraphsToPoints/s);
  assert.match(translated, /paragraphsToPoints\(body\)/);
  assert.match(article, /paragraphsToPoints/,
    'the article reader must render a fetched article in the same lines as everywhere else');
  assert.match(article, /import \{[^}]*paragraphsToPoints[^}]*\} from '\.\.\/parse\.js'/,
    'the reader uses the shared splitter, not a second implementation');
  assert.match(parser, /className = 'line-list qa-lines'/);
  assert.match(parser, /className = 'qa-line'/);
  assert.match(parser, /SENTENCE_END = \//);
  assert.match(parser, /SENTENCE_DONE = \//);
  assert.match(parser, /POINT_END = \//);
  assert.doesNotMatch(parser, /MAX_LINE|lastIndexOf\('; '\)|lastIndexOf\(', '\)/,
    'a long sentence must not be split into comma/semicolon fragments');
});

test('search focus keeps the card geometry stable and draws no ring', async () => {
  const css = await read('../assets/css/mobile.css');
  assert.match(css, /form\[role="search"\]\.searchbar:focus-within[\s\S]{0,360}transform:\s*none\s*!important/);
  /* The card shows focus with its hairline, never with an outline: clicking the
   * field used to paint a second blue rectangle around the whole card, which is
   * the "blue line on click" readers kept reporting. */
  assert.match(css, /form\[role="search"\]\.searchbar:has\(:focus-visible\)\s*\{\s*outline:\s*0/,
    'the card draws a focus ring again');
  assert.match(css, /form\[role="search"\]\.searchbar:focus-within[\s\S]{0,400}border-color:\s*color-mix\(in srgb, var\(--text\) 55%, var\(--border-2\)\)/,
    'focus no longer marks the card with a neutral hairline');
  assert.match(css, /form\[role="search"\]\.searchbar button\[type="submit"\][\s\S]{0,420}border-radius:\s*12px\s*!important/);
  assert.match(css, /body:not\(\.amigo-chat\) \.dash-hero \.composer:focus-within[\s\S]{0,160}box-shadow:\s*none/);
  assert.match(css, /\.dash-hero::before,[\s\S]{0,200}display:\s*none/);
});

test('the search surface is plain: no ring on the field, no bloom on the card', async () => {
  const experience = await read('../assets/css/experience.css');
  const mobile = await read('../assets/css/mobile.css');
  /* The field inside the card draws nothing in any state. */
  assert.match(experience,
    /\[role="search"\] :is\(input, textarea\):focus-visible\s*\{[\s\S]{0,240}outline:\s*0/,
    'the field draws an outline again');
  /* The card never paints an outline ring, pointer or keyboard. */
  assert.match(mobile,
    /form\[role="search"\]\.searchbar:has\(:focus-visible\)\s*\{[\s\S]{0,120}outline:\s*0/,
    'the card paints a ring again');
  /* A focus halo that grows out of the middle of the box is what was reported. */
  assert.doesNotMatch(mobile, /form\[role="search"\]\.searchbar:focus-within[\s\S]{0,400}0 0 0 3px/,
    'a focus halo is back around the card');
  /* The suggestion panel appears at full size instead of scaling out of its centre. */
  const styles = await read('../assets/css/styles.css');
  assert.doesNotMatch(styles, /\.suggest\s*\{[^}]*animation:\s*growFromOrigin/,
    'the suggestion box grows out of the field again');
  assert.match(experience, /\.suggest,[\s\S]{0,160}animation:\s*none/,
    'the suggestion panel is not pinned to a plain, unmoving appearance');
});

test('the suggestion panel can actually paint over the page', async () => {
  const styles = await read('../assets/css/styles.css');
  const mobile = await read('../assets/css/mobile.css');
  /* `.glass` is on the search form, and `contain: paint` clips every descendant
   * to the element's own box — so the list below the field was laid out, sized,
   * reported as visible, and painted nowhere. `elementFromPoint` over it
   * returned the chip list underneath. */
  const glass = styles.match(/\.glass\s*\{[^}]*\}/g) || [];
  for (const rule of glass) {
    assert.doesNotMatch(rule, /contain:[^;}]*paint/,
      'paint containment on .glass clips the suggestion list away');
  }
  /* And the card itself must not clip what it opens. */
  assert.doesNotMatch(mobile, /form\[role="search"\]\.searchbar[^{}]*\{[^}]*overflow:\s*hidden/,
    'the card clips its own suggestion list');
  /* The list needs a rank above the chips and the clock that follow the card. */
  assert.match(mobile, /\.composer \.searchbar:has\(\.suggest:not\(\[hidden\]\)\)[\s\S]{0,80}z-index:\s*70/,
    'the open card no longer rises above the controls under it');
});

test('the suggestion panel stays inside the window', async () => {
  const source = await read('../assets/js/composer.js');
  const css = await read('../assets/css/experience.css');
  /* On a short window the list ran past the bottom edge — 308px of it hidden at
   * 1440x700 on the home page, with nothing to scroll it into view. */
  assert.match(source, /const place = \(\) => \{[\s\S]{0,700}window\.innerHeight[\s\S]{0,300}maxHeight/,
    'the list no longer measures the room it has');
  assert.match(source, /box\.hidden = false;[\s\S]{0,120}place\(\);/,
    'the list is shown without being placed');
  assert.match(source, /classList\.toggle\('is-above'/, 'the list can no longer open upward');
  assert.match(source, /box\.parentElement \|\| textarea/, 'the list is placed against the wrong box');
  assert.match(css, /\.suggest\.is-above\s*\{[\s\S]{0,140}bottom:\s*calc\(100% \+ 8px\)/,
    'the upward state has no rule');
});

test('feedback supports actionable reports, copy fallback and transparent local handling', async () => {
  const source = await read('../assets/js/views/pages.js');
  const start = source.indexOf('export function renderFeedback(ctx)');
  const end = source.indexOf('function field(', start);
  assert.ok(start >= 0 && end > start);
  const feedback = source.slice(start, end);
  for (const text of [
    'Something is broken', 'An answer is wrong or misleading',
    'Steps to reproduce (optional)', 'Expected result (optional)',
    'Actual result (optional)', 'includeContext', 'navigator.clipboard?.writeText',
    'document.execCommand(\'copy\')', 'role: \'status\'', 'aria-live',
    'form.reportValidity()', 'the website has not sent anything',
  ]) assert.ok(feedback.includes(text), `feedback is missing ${text}`);
  assert.doesNotMatch(feedback, /fetch\s*\(|XMLHttpRequest|sendBeacon/,
    'the form must not claim a server submission that is not configured');
});

test('generated images persist in IndexedDB and download links can recover after Blob URL expiry', async () => {
  const app = await read('../amigo/app.js');
  assert.match(app, /function historyForStorage\([\s\S]*?return copy;[\s\S]*?\}\);/);
  assert.match(app, /await idbPut\(key, snapshot\)/);
  assert.match(app, /await storage\.persist\(\)/);
  assert.match(app, /function imageFileName\(src, prompt = ""\)/);
  assert.match(app, /type === "jpeg" \? "jpg"/);
  assert.match(app, /function prepareImageDownload\(anchor, src\)/);
  assert.match(app, /delete anchor\.dataset\.blobReady/);
  assert.match(app, /anchor\.href = src/);
  assert.match(app, /addImage\(bub, src, prompt\)/);
  assert.match(app, /image: src, imagePrompt: text/);
});

test('Amigo chat uses a bounded default budget and keeps the stronger model as an option', async () => {
  const [app, worker, api] = await Promise.all([
    read('../amigo/app.js'), read('../amigo-worker/worker.js'), read('../functions/api/chat.js'),
  ]);
  assert.match(app, /const WORKER_DEFAULT_MODEL = "@cf\/google\/gemma-4-26b-a4b-it"/);
  assert.match(app, /temperature: 0\.4,[\s\S]{0,60}max_tokens: 2048/);
  assert.match(worker, /const DEFAULT_WORKERS_MODEL = "@cf\/google\/gemma-4-26b-a4b-it"/);
  assert.match(worker, /Number\(body\.max_tokens\) \|\| 2048/);
  assert.match(api, /const WORKERS_MODEL = '@cf\/google\/gemma-4-26b-a4b-it'/);
  assert.match(api, /const WORKERS_STRONG = '@cf\/meta\/llama-3\.3-70b-instruct-fp8-fast'/);
  assert.match(api, /Number\(body\.max_tokens\) \|\| 2048/);
});
