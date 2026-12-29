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

test('legacy Worker search endpoint is permanently disabled', async () => {
  const { default: app } = await import('../amigo-worker/worker.js');
  const response = await app.fetch(new Request('https://amigo-worker.example/api/search', {
    method: 'GET',
    headers: { Origin: 'https://veridellindo.pages.dev' },
  }), { ALLOWED_ORIGINS: 'https://veridellindo.pages.dev' });
  assert.equal(response.status, 410);
  const body = await response.json();
  assert.match(body.error, /intent-aware multi-source research endpoint/);
});
