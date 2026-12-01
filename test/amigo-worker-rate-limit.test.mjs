import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const worker = readFileSync(new URL('../amigo-worker/worker.js', import.meta.url), 'utf8');

test('worker caller limiter stays bounded without clearing all caller windows', () => {
  assert.match(worker, /const MAX_CALLERS = 5000/);
  assert.match(worker, /now - record\.last >= 60_000/);
  assert.match(worker, /let oldestKey = null/);
  assert.match(worker, /callerHits\.delete\(oldestKey\)/);
  assert.doesNotMatch(worker, /callerHits\.clear\(\)/);
});
