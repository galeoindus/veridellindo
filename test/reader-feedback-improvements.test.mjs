import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');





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
