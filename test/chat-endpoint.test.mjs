/* The chat endpoint, tested against the environment the site actually runs in.
 *
 * The point of these tests is the thing that broke last time: the chat was a
 * separate Worker you had to deploy and paste a URL for, so on a fresh
 * deployment the page did nothing. This endpoint runs on the site's own origin
 * with the AI binding the project already declares, and these cases pin that
 * contract down.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { onRequestPost, onRequestGet } from '../functions/api/chat.js';

let nextTestIp = 1;
const post = (body, env = {}, headers = {}) => onRequestPost({
  request: new Request('https://veridellindo.pages.dev/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': `192.0.2.${(nextTestIp++ % 250) + 1}`, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }),
  env,
});

const aiEnv = () => ({
  AI: {
    run: async (model, input) => {
      assert.ok(Array.isArray(input.messages), 'messages must reach the model');
      return { response: `Answer from ${model}` };
    },
  },
});

test('a chat turn is answered by Workers AI with no key configured', async () => {
  const res = await post({ messages: [{ role: 'user', content: 'hello' }] }, aiEnv());
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.provider, 'workers-ai');
  assert.match(body.choices[0].message.content, /Answer from @cf\//);
});

test('the default route uses Gemma 4 with a bounded 2048-token response budget', async () => {
  const calls = [];
  const env = {
    AI: {
      run: async (model, input) => {
        calls.push({ model, input });
        return { response: 'Budgeted answer' };
      },
    },
  };
  const res = await post({ messages: [{ role: 'user', content: 'Explain this briefly.' }] }, env);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, '@cf/google/gemma-4-26b-a4b-it');
  assert.equal(calls[0].input.max_tokens, 2048);
});

test('the endpoint reports what the deployment can do', async () => {
  const res = await onRequestGet({ env: aiEnv() });
  const body = await res.json();
  assert.equal(body.workersAI, true);
  assert.equal(body.imageGeneration, true);
  assert.equal(body.openRouter, false);
  assert.ok(Array.isArray(body.models) && body.models.length >= 3);
  assert.ok(body.models.includes('@cf/google/gemma-4-26b-a4b-it'));
  assert.ok(!body.models.includes('@cf/meta/llama-3.2-3b-instruct'));
});

test('a deployment without the binding says so instead of hanging', async () => {
  const res = await post({ messages: [{ role: 'user', content: 'hello' }] }, {});
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.equal(body.error, 'assistant_unavailable');
  assert.match(body.message, /Workers AI/i);
});

test('a cross-origin caller is refused', async () => {
  const res = await post(
    { messages: [{ role: 'user', content: 'hello' }] },
    aiEnv(),
    { origin: 'https://someone-else.example' },
  );
  assert.equal(res.status, 403);
});

test('a same-origin caller is allowed', async () => {
  const res = await post(
    { messages: [{ role: 'user', content: 'hello' }] },
    aiEnv(),
    { origin: 'https://veridellindo.pages.dev' },
  );
  assert.equal(res.status, 200);
});

test('a body that is not JSON is refused before it is parsed', async () => {
  const res = await post({ messages: [] }, aiEnv(), { 'content-type': 'text/plain' });
  assert.equal(res.status, 415);
});

test('messages must be well formed', async () => {
  const bad = await post({ messages: [{ role: 'wizard', content: 'hi' }] }, aiEnv());
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, 'invalid_messages');

  const empty = await post({ messages: [] }, aiEnv());
  assert.equal(empty.status, 400);
});

test('an oversized body is refused', async () => {
  const huge = JSON.stringify({ messages: [{ role: 'user', content: 'x'.repeat(9 * 1024 * 1024) }] });
  const res = await post(huge, aiEnv());
  assert.equal(res.status, 413);
});

test('a streamed turn arrives as SSE frames', async () => {
  const env = {
    AI: {
      run: async () => new ReadableStream({
        start(controller) {
          const enc = new TextEncoder();
          controller.enqueue(enc.encode('data: {"response":"Hel"}\n\n'));
          controller.enqueue(enc.encode('data: {"response":"lo"}\n\n'));
          controller.close();
        },
      }),
    },
  };
  const res = await post({ messages: [{ role: 'user', content: 'hi' }], stream: true }, env);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const text = await res.text();
  assert.match(text, /"type":"delta"/);
  assert.match(text, /"type":"done"/);
  assert.match(text, /Hello/);
});


test('the Gemma 4 replacement can be selected explicitly', async () => {
  const calls = [];
  const env = {
    AI: {
      run: async (model, input) => {
        calls.push({ model, input });
        return { response: 'Gemma route works' };
      },
    },
  };
  const selected = '@cf/google/gemma-4-26b-a4b-it';
  const res = await post({
    messages: [{ role: 'user', content: 'hello' }],
    model: selected,
    provider: 'workers-ai',
  }, env);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, selected);
  assert.equal((await res.json()).model, selected);
});


test('a same-host origin with a different scheme is refused', async () => {
  const res = await post(
    { messages: [{ role: 'user', content: 'hello' }] },
    aiEnv(),
    { origin: 'http://veridellindo.pages.dev' },
  );
  assert.equal(res.status, 403);
});


test('an image request larger than the old 256 KiB cap reaches Workers AI', async () => {
  let received = false;
  const env = {
    AI: {
      run: async (_model, input) => {
        const parts = input.messages.find(message => Array.isArray(message.content))?.content || [];
        received = parts.some(part => part.type === 'image_url' && part.image_url.url.length > 500_000);
        return { response: 'Image accepted' };
      },
    },
  };
  const image = `data:image/jpeg;base64,${'A'.repeat(512 * 1024)}`;
  const res = await post({ messages: [{ role: 'user', content: [
    { type: 'text', text: 'Describe this image' },
    { type: 'image_url', image_url: { url: image } },
  ] }] }, env);
  assert.equal(res.status, 200);
  assert.equal(received, true);
});

test('image payload count and encoded size are bounded', async () => {
  const tooMany = Array.from({ length: 5 }, () => ({
    type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' },
  }));
  const res = await post({ messages: [{ role: 'user', content: tooMany }] }, aiEnv());
  assert.equal(res.status, 400);
  assert.match((await res.json()).message, /At most 4 images/);

  const invalid = await post({ messages: [{ role: 'user', content: [
    { type: 'image_url', image_url: { url: 'data:image/png,not-base64' } },
  ] }] }, aiEnv());
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).message, /base64 data URLs/);

  const tooLargeImage = `data:image/png;base64,${'A'.repeat(5 * 1024 * 1024)}`;
  const oversizedImages = await post({ messages: [{ role: 'user', content: [
    { type: 'image_url', image_url: { url: tooLargeImage } },
  ] }] }, aiEnv());
  assert.equal(oversizedImages.status, 400);
  assert.match((await oversizedImages.json()).message, /5 MiB context budget/);
});


test('OpenRouter is preferred in auto mode and its secret stays server-side', async () => {
  let captured;
  const env = {
    OPENROUTER_API_KEY: 'test-secret-never-returned',
    OPENROUTER_MODEL: 'openai/gpt-4o-mini',
    OPENROUTER_FETCH: async (url, init) => {
      captured = { url, init };
      return new Response(JSON.stringify({ choices: [{ message: { content: 'OpenRouter answer' } }] }), {
        status: 200, headers: { 'content-type': 'application/json' },
      });
    },
  };
  const res = await post({ messages: [{ role: 'user', content: 'hello' }], provider: 'auto' }, env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.provider, 'openrouter');
  assert.equal(body.model, 'openai/gpt-4o-mini');
  assert.equal(body.choices[0].message.content, 'OpenRouter answer');
  assert.equal(captured.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(captured.init.headers.Authorization, 'Bearer test-secret-never-returned');
  assert.doesNotMatch(JSON.stringify(body), /test-secret-never-returned/);
});

test('OpenRouter model allowlists constrain the configured model', async () => {
  let payload;
  const env = {
    OPENROUTER_API_KEY: 'secret',
    OPENROUTER_MODEL: 'vendor/not-allowed',
    OPENROUTER_ALLOWED_MODELS: 'openai/gpt-4o-mini, anthropic/claude-3.5-haiku',
    OPENROUTER_FETCH: async (_url, init) => {
      payload = JSON.parse(init.body);
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Allowed model' } }] }), { status: 200 });
    },
  };
  const res = await post({ messages: [{ role: 'user', content: 'hello' }], provider: 'openrouter' }, env);
  assert.equal(res.status, 200);
  assert.equal(payload.model, 'openai/gpt-4o-mini');
});

test('OpenRouter streaming deltas use the existing Amigo SSE contract', async () => {
  const encoder = new TextEncoder();
  const env = {
    OPENROUTER_API_KEY: 'secret',
    OPENROUTER_FETCH: async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"Hello "}}]}\n\n'));
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"there"}}]}\n\n'));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    }), { status: 200, headers: { 'content-type': 'text/event-stream' } }),
  };
  const res = await post({ messages: [{ role: 'user', content: 'hi' }], stream: true }, env);
  const body = await res.text();
  assert.match(body, /"provider":"openrouter"/);
  assert.match(body, /"text":"Hello "/);
  assert.match(body, /"text":"there"/);
  assert.match(body, /Hello there/);
});

test('OpenRouter capability metadata never discloses the configured secret', async () => {
  const res = await onRequestGet({ env: { OPENROUTER_API_KEY: 'secret', OPENROUTER_MODEL: 'openai/gpt-4o-mini' } });
  const body = await res.json();
  assert.equal(body.openRouter, true);
  assert.equal(body.provider, 'openrouter');
  assert.equal(body.defaultModel, 'openai/gpt-4o-mini');
  assert.doesNotMatch(JSON.stringify(body), /secret/);
});

test('auto answers with Workers AI when OpenRouter fails, and reports the fallback', async () => {
  const env = {
    OPENROUTER_API_KEY: 'secret',
    OPENROUTER_FETCH: async () => new Response('rate limited', { status: 429 }),
    AI: { run: async () => ({ response: 'Workers AI answered' }) },
  };
  const res = await post({ messages: [{ role: 'user', content: 'hello' }], provider: 'auto' }, env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.provider, 'workers-ai');
  assert.equal(body.choices[0].message.content, 'Workers AI answered');
  assert.match(body.fallbackReason, /OpenRouter did not answer/);
});

test('auto streaming falls back to Workers AI when OpenRouter fails before any text', async () => {
  const env = {
    OPENROUTER_API_KEY: 'secret',
    OPENROUTER_FETCH: async () => new Response('rate limited', { status: 429 }),
    AI: {
      run: async () => new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('data: {"response":"fallback text"}\n\n'));
          controller.close();
        },
      }),
    },
  };
  const res = await post({ messages: [{ role: 'user', content: 'hi' }], stream: true }, env);
  const body = await res.text();
  assert.match(body, /"provider":"workers-ai"/);
  assert.match(body, /fallback text/);
});

test('the non-stream Workers AI path honours the model allowlist and the vision model', async () => {
  const calls = [];
  const env = {
    AI: { run: async (model) => { calls.push(model); return { response: 'ok' }; } },
  };
  const res = await post({ messages: [{ role: 'user', content: 'hello' }], provider: 'workers-ai', model: '@cf/some/other-model' }, env);
  assert.equal(res.status, 200);
  assert.equal(calls[0], '@cf/google/gemma-4-26b-a4b-it');

  const image = `data:image/png;base64,${'A'.repeat(64)}`;
  await post({ messages: [{ role: 'user', content: [
    { type: 'text', text: 'What is this?' },
    { type: 'image_url', image_url: { url: image } },
  ] }], provider: 'workers-ai' }, env);
  assert.equal(calls[1], '@cf/meta/llama-4-scout-17b-16e-instruct');
});
