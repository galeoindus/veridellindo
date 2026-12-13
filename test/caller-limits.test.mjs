/* Two limits that were counted for the wrong caller.
 *
 * The image allowance was one counter for the whole deployment, so a single
 * caller could spend every reader's 200 pictures; and the shared limiter
 * evicted by insertion order, which dropped the longest-known (busiest) caller
 * and reset its count to zero. Both are asserted here so neither can come back.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../functions/api/image.js';
import { createLimiter } from '../functions/api/_limit.js';

const request = (ip, body = { prompt: 'A small blue bird' }) => new Request('https://veridellindo.pages.dev/api/image', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
  body: JSON.stringify(body),
});

const okEnv = { AI: { run: async () => ({ image: 'aGVsbG8=' }) } };

test('the daily image allowance belongs to one caller, not the whole deployment', async () => {
  /* IMAGE_DAILY_LIMIT is the deployment override for the per-caller ceiling, so
   * the behaviour can be reached in two requests instead of twenty-five. Under
   * the old deployment-wide counter neither caller would have been refused
   * until 200 pictures had been spent in total. */
  const env = { AI: { run: async () => ({ image: 'aGVsbG8=' }) }, IMAGE_DAILY_LIMIT: '2', IMAGE_MIN_INTERVAL_MS: '0' };
  const ip = '203.0.113.77';
  assert.equal((await onRequestPost({ request: request(ip), env })).status, 200);
  assert.equal((await onRequestPost({ request: request(ip), env })).status, 200);
  const refused = await onRequestPost({ request: request(ip), env });
  assert.equal(refused.status, 429);
  assert.equal((await refused.json()).error, 'daily_quota_reached');

  // A different reader must not inherit that refusal.
  const other = await onRequestPost({ request: request('203.0.113.78'), env });
  assert.equal(other.status, 200, 'one caller’s allowance refused another caller');
});

test('the limiter evicts the least recently seen caller, not the longest known', async () => {
  const limiter = createLimiter({ windowMs: 60_000, limit: 2, maxKeys: 2 });
  const hit = (ip) => limiter(request(ip));
  const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

  return (async () => {
  hit('198.51.100.1'); await tick();   // inserted first, and about to be the most recent
  hit('198.51.100.2'); await tick();
  hit('198.51.100.1'); await tick();   // .1 is now at its limit of two
  hit('198.51.100.3');                 // over the ceiling: .2 was seen least recently

  /* If the eviction had gone by insertion order it would have taken .1 — the
   * caller that is at its limit — and reset its count to zero, which is the
   * bypass this limiter exists to prevent. */
  assert.equal(hit('198.51.100.1'), true, 'the busiest caller was evicted and reset');
  assert.equal(hit('198.51.100.2'), false, 'the least recently seen caller should have been dropped');
  })();
});
