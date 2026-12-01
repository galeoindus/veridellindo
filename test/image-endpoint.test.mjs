import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../functions/api/image.js';

let ipCounter = 10;
const makeRequest = (headers = {}) => new Request('https://veridellindo.pages.dev/api/image', {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'cf-connecting-ip': `198.51.100.${ipCounter++}`,
    ...headers,
  },
  body: JSON.stringify({ prompt: 'A small blue bird' }),
});

test('image endpoint refuses a same-host origin with a different scheme', async () => {
  const response = await onRequestPost({
    request: makeRequest({ origin: 'http://veridellindo.pages.dev' }),
    env: { AI: { run: async () => ({ image: 'aGVsbG8=' }) } },
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, 'forbidden_origin');
});

test('image endpoint bounds an oversized provider payload', async () => {
  const response = await onRequestPost({
    request: makeRequest(),
    env: { AI: { run: async () => ({ image: 'A'.repeat(8_400_000) }) } },
  });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).error, 'image_too_large');
});

test('image endpoint returns a bounded image as a data URI', async () => {
  const response = await onRequestPost({
    request: makeRequest(),
    env: { AI: { run: async () => ({ image: 'aGVsbG8=' }) } },
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.image, 'data:image/png;base64,aGVsbG8=');
  assert.equal(body.dataURI, body.image);
});
