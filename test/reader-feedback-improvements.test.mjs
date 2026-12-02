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

test('static articles and translated articles use the same sentence-to-QA renderer', async () => {
  const [staticPipeline, article, translated, parser] = await Promise.all([
    read('../assets/js/article-points.js'),
    read('../assets/js/views/article.js'),
    read('../assets/js/article-translate.js'),
    read('../assets/js/parse.js'),
  ]);
  assert.match(staticPipeline, /querySelectorAll\('\.prose'\).*paragraphsToPoints/s);
  assert.match(article, /paragraphsToPoints\(body\)/);
  assert.match(translated, /paragraphsToPoints\(body\)/);
  assert.match(parser, /className = 'line-list qa-lines'/);
  assert.match(parser, /className = 'qa-line'/);
  assert.match(parser, /SENTENCE_END = \/\(\[.!\?।॥\]/);
  assert.match(parser, /SENTENCE_DONE = \/\[.!\?।॥\]/);
  assert.match(parser, /POINT_END = \/\[.!\?।॥\]/);
  assert.doesNotMatch(parser, /MAX_LINE|lastIndexOf\('; '\)|lastIndexOf\(', '\)/,
    'a long sentence must not be split into comma/semicolon fragments');
});

test('search focus keeps the card geometry stable but keeps keyboard focus visible', async () => {
  const css = await read('../assets/css/mobile.css');
  assert.match(css, /form\[role="search"\]\.searchbar:focus-within[\s\S]{0,360}transform:\s*none\s*!important/);
  assert.match(css, /form\[role="search"\]\.searchbar:has\(:focus-visible\)[\s\S]{0,180}outline:\s*2px solid var\(--accent\)/);
  assert.match(css, /form\[role="search"\]\.searchbar button\[type="submit"\][\s\S]{0,420}border-radius:\s*12px\s*!important/);
  assert.match(css, /body:not\(\.amigo-chat\) \.dash-hero \.composer:focus-within[\s\S]{0,160}box-shadow:\s*none/);
  assert.match(css, /\.dash-hero::before,[\s\S]{0,200}display:\s*none/);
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
