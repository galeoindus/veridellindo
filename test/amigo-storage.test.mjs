/* Durable chat storage: media must survive a normal reload, while the fallback
 * must remain small enough not to turn localStorage quota into the main store. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../amigo/app.js', import.meta.url), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

function section(start, end) {
  const a = app.indexOf(start);
  const b = app.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `section not found: ${start}`);
  return app.slice(a, b);
}

test('full image data is retained in IndexedDB snapshots', () => {
  assert.match(app, /indexedDB\.open\(IDB_NAME/);
  assert.match(app, /async function idbPut\(/);
  assert.match(app, /function historyForStorage\(/);
  const storage = section('function historyForStorage', '/* localStorage is a last-resort');
  assert.match(storage, /Object\.assign\(\{\}, a\)/);
  assert.match(storage, /delete attachment\.url/);
  assert.doesNotMatch(storage, /250000|delete copy\.image|attachment\.image = null/);
  assert.match(app, /await idbPut\(key, snapshot\)/);
});

test('localStorage fallback strips images but preserves a visible missing-media marker', () => {
  const fallback = section('function historyForLocalFallback', 'let _historyWrites');
  assert.match(fallback, /delete copy\.image/);
  assert.match(fallback, /copy\.imageDropped = true/);
  assert.match(fallback, /delete attachment\.image/);
  assert.match(fallback, /attachment\.imageDropped = true/);
  assert.match(fallback, /imageDroppedReason/);
  assert.match(app, /limited text-only fallback/);
});

test('storage failure is surfaced and persistent storage is requested best-effort', () => {
  assert.match(app, /function storageProblem\(/);
  assert.match(app, /could not be fully saved on this device/);
  assert.match(app, /function requestStoragePersistence\(/);
  assert.match(app, /storage\.persist\(\)/);
  assert.match(app, /void requestStoragePersistence\(\)/);
});

test('chat mutations wait for IndexedDB history hydration', () => {
  assert.match(app, /let historyReady = Promise\.resolve\(\)/);
  assert.match(app, /await historyReady/);
  assert.match(app, /async function openChat\(id\)/);
  assert.match(app, /async function deleteChat\(id\)/);
  assert.match(app, /historyReady = Promise\.all\(historyIds\.map\(id => historyRefresh\(id\)\)\)/);
});

test('model image context has a bounded, recency-first budget', () => {
  assert.match(app, /const MODEL_IMAGE_LIMIT = 4/);
  assert.match(app, /const MODEL_IMAGE_CHARS = 5 \* 1024 \* 1024/);
  assert.match(app, /omitted from the current AI request to keep its size within limits/);
});

test('message and generated-image writes finish before the send flow releases the UI', () => {
  const send = section('async function send(){', '/* ---------------- attachments: any file, any photo ---------------- */');
  assert.match(send, /await historyReady/);
  assert.match(send, /await histSave\(\)/);
  assert.match(send, /content: cap, image: src/);
});

test('test:core cannot drift again', () => {
  const core = pkg.scripts['test:core'];
  assert.ok(core.includes('test/*.test.mjs'), 'the core command is a fixed list that will drift');
});
