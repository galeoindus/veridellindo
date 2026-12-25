import test from 'node:test';
import assert from 'node:assert/strict';
import {
  configuredOpenRouterModel,
  hasOpenRouter,
  resolveTextProvider,
  runTextCompletion,
  textProviderChain,
} from '../functions/api/_ai.js';

test('auto chooses OpenRouter when a server secret is present', () => {
  assert.equal(hasOpenRouter({ OPENROUTER_API_KEY: 'secret' }), true);
  assert.equal(resolveTextProvider({ OPENROUTER_API_KEY: 'secret', AI: { run() {} } }), 'openrouter');
});

test('auto preserves Workers AI when no OpenRouter secret exists', () => {
  assert.equal(resolveTextProvider({ AI: { run() {} } }), 'workers-ai');
});

test('explicit OpenRouter selection fails closed when no secret is configured', () => {
  assert.throws(() => resolveTextProvider({}, 'openrouter'), /not configured/i);
});

test('configured model IDs are validated and constrained by the allowlist', () => {
  assert.equal(configuredOpenRouterModel({ OPENROUTER_MODEL: 'vendor/model-a', OPENROUTER_ALLOWED_MODELS: 'vendor/model-b,vendor/model-c' }), 'vendor/model-b');
  assert.equal(configuredOpenRouterModel({ OPENROUTER_MODEL: 'vendor/model-b', OPENROUTER_ALLOWED_MODELS: 'vendor/model-b,vendor/model-c' }), 'vendor/model-b');
  assert.throws(() => configuredOpenRouterModel({ OPENROUTER_MODEL: '../secret' }), /valid model ID/i);
});

test('the OpenRouter gateway sends the key only in the server-side Authorization header', async () => {
  let request;
  const result = await runTextCompletion({
    OPENROUTER_API_KEY: 'server-only-secret',
    OPENROUTER_MODEL: 'openai/gpt-4o-mini',
    OPENROUTER_FETCH: async (url, init) => {
      request = { url, init };
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Gateway answer' } }] }), { status: 200 });
    },
  }, [{ role: 'user', content: 'hello' }]);
  assert.equal(result.text, 'Gateway answer');
  assert.equal(result.provider, 'openrouter');
  assert.equal(request.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(request.init.headers.Authorization, 'Bearer server-only-secret');
  assert.equal(request.init.headers['HTTP-Referer'], 'https://veridellindo.pages.dev/');
});

test('auto falls back to Workers AI when OpenRouter fails, and says so', async () => {
  const result = await runTextCompletion({
    OPENROUTER_API_KEY: 'secret',
    AI: { run: async () => ({ response: 'Workers AI answer' }) },
    OPENROUTER_FETCH: async () => new Response('private upstream body', { status: 429 }),
  }, [{ role: 'user', content: 'hello' }]);
  assert.equal(result.provider, 'workers-ai');
  assert.equal(result.text, 'Workers AI answer');
  assert.match(result.fallbackReason, /OpenRouter did not answer/);
  assert.doesNotMatch(JSON.stringify(result), /private upstream body/);
});

test('an explicit OpenRouter choice is not silently switched to Workers AI', async () => {
  let workersCalled = false;
  await assert.rejects(runTextCompletion({
    OPENROUTER_API_KEY: 'secret',
    AI: { run: async () => { workersCalled = true; return { response: 'wrong fallback' }; } },
    OPENROUTER_FETCH: async () => new Response('private upstream body', { status: 429 }),
  }, [{ role: 'user', content: 'hello' }], { provider: 'openrouter' }), /OpenRouter request failed \(429\)/);
  assert.equal(workersCalled, false);
});

test('the provider chain is OpenRouter first, then Workers AI', () => {
  assert.deepEqual(textProviderChain({ OPENROUTER_API_KEY: 'secret', AI: { run() {} } }), ['openrouter', 'workers-ai']);
  assert.deepEqual(textProviderChain({ AI: { run() {} } }), ['workers-ai']);
  assert.deepEqual(textProviderChain({ OPENROUTER_API_KEY: 'secret' }, 'workers-ai'), ['workers-ai']);
  assert.deepEqual(textProviderChain({ OPENROUTER_API_KEY: 'secret', AI: { run() {} } }, 'openrouter'), ['openrouter']);
});
