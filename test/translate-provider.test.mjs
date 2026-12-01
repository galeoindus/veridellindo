/* Tests for the translation provider layer.
 *
 * These pin the two things the audit found were wrong with the old code:
 * text was clipped to a character count that overflows the provider's byte
 * limit, and a failed passage was dropped instead of being kept and marked.
 * The network is stubbed, so the tests are deterministic.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { splitByBytes, byteLength, translateTexts, resetTranslationState } from '../assets/js/translate-provider.js';

test('splitByBytes never exceeds the byte budget', () => {
  const devanagari = 'यह एक लंबा वाक्य है। '.repeat(40);
  const arabic = 'هذه جملة طويلة للاختبار. '.repeat(40);
  const latin = 'This is a long sentence for testing. '.repeat(40);
  for (const text of [devanagari, arabic, latin]) {
    for (const piece of splitByBytes(text, 200)) {
      assert.ok(byteLength(piece) <= 200, `piece over budget: ${byteLength(piece)}`);
    }
  }
});

test('splitByBytes loses no words', () => {
  const text = 'Alpha beta gamma. Delta epsilon zeta. Eta theta iota.'.repeat(12);
  const pieces = splitByBytes(text, 120);
  const words = (value) => value.split(/\s+/).filter(Boolean);
  assert.deepEqual(words(pieces.join(' ')), words(text));
});

test('splitByBytes keeps a short string whole', () => {
  assert.deepEqual(splitByBytes('Short one.', 200), ['Short one.']);
  assert.deepEqual(splitByBytes('   ', 200), []);
});

/** Replace global fetch with a scripted sequence of responses. */
function stubFetch(handler) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  return () => { globalThis.fetch = original; };
}

test('a passage the provider cannot translate is kept and marked failed', async () => {
  resetTranslationState();
  const restore = stubFetch(async () => new Response('nope', { status: 500 }));
  try {
    const out = await translateTexts(['Hello world', 'Second passage'], 'hi', { source: 'en' });
    assert.equal(out.length, 2);
    for (const item of out) {
      assert.equal(item.status, 'failed');
      // The original text is still there: nothing was blanked or shortened.
      assert.ok(item.text.length > 0);
    }
  } finally {
    restore();
  }
});

test('a batch answer is applied in order', async () => {
  resetTranslationState();
  const restore = stubFetch(async (url) => {
    const u = new URL(String(url));
    const qs = u.searchParams.getAll('q');
    // Google's batch shape: one array per q.
    return new Response(JSON.stringify(qs.map((q) => [q.toUpperCase()])), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });
  try {
    const out = await translateTexts(['one', 'two', 'three'], 'hi', { source: 'en' });
    assert.deepEqual(out.map((r) => r.text), ['ONE', 'TWO', 'THREE']);
    assert.ok(out.every((r) => r.status === 'translated'));
  } finally {
    restore();
  }
});

test('the source language is passed to the provider, not assumed English', async () => {
  resetTranslationState();
  const seen = [];
  const restore = stubFetch(async (url) => {
    seen.push(new URL(String(url)).searchParams.get('sl'));
    return new Response(JSON.stringify([['x']]), { status: 200, headers: { 'content-type': 'application/json' } });
  });
  try {
    await translateTexts(['नमस्ते दुनिया'], 'en', { source: 'hi' });
    assert.ok(seen.length > 0);
    assert.equal(seen[0], 'hi');
  } finally {
    restore();
  }
});


test('maxRequests caps all outbound attempts, including provider retries', async () => {
  resetTranslationState();
  let calls = 0;
  const restore = stubFetch(async () => {
    calls += 1;
    return new Response('busy', { status: 503 });
  });
  try {
    const out = await translateTexts(['One passage', 'Another passage'], 'hi', {
      source: 'en', maxRequests: 2,
    });
    assert.equal(calls, 2, 'the cap includes retries and stops fallback traffic');
    assert.ok(out.every((item) => item.status === 'failed'));
  } finally {
    restore();
  }
});

test('maxRequests zero makes no provider request and preserves originals', async () => {
  resetTranslationState();
  let calls = 0;
  const restore = stubFetch(async () => {
    calls += 1;
    return new Response('unexpected', { status: 200 });
  });
  try {
    const out = await translateTexts(['Hello world'], 'hi', { source: 'en', maxRequests: 0 });
    assert.equal(calls, 0);
    assert.equal(out[0].text, 'Hello world');
    assert.equal(out[0].status, 'failed');
  } finally {
    restore();
  }
});

test('the in-memory translation cache evicts beyond its 900-entry limit', async () => {
  resetTranslationState();
  let calls = 0;
  const restore = stubFetch(async (url) => {
    calls += 1;
    const u = new URL(String(url));
    return new Response(JSON.stringify(u.searchParams.getAll('q').map((q) => [q.toUpperCase()])), {
      status: 200, headers: { 'content-type': 'application/json' },
    });
  });
  try {
    const passages = Array.from({ length: 901 }, (_, i) => `Unique passage ${i}`);
    const first = await translateTexts(passages, 'hi', { source: 'en', maxRequests: 100 });
    assert.ok(first.every((item) => item.status === 'translated'));
    const before = calls;
    const second = await translateTexts(passages, 'hi', { source: 'en', maxRequests: 100 });
    assert.ok(second.every((item) => item.status === 'translated'));
    assert.equal(calls - before, 1, 'only the single oldest evicted entry should need translation');
  } finally {
    restore();
  }
});


test('batch progress does not reach 100 percent before a missing item fallback finishes', async () => {
  resetTranslationState();
  let fallbackCompleted = false;
  let prematureCompletion = false;
  const restore = stubFetch(async (url) => {
    const u = new URL(String(url));
    if (u.pathname.endsWith('/t')) {
      const qs = u.searchParams.getAll('q');
      return new Response(JSON.stringify(qs.map((q, i) => i === 0 ? [''] : [q.toUpperCase()])), {
        status: 200, headers: { 'content-type': 'application/json' },
      });
    }
    return {
      ok: true,
      status: 200,
      json: async () => {
        fallbackCompleted = true;
        return [[['FIRST FALLBACK']]];
      },
    };
  });
  try {
    const out = await translateTexts(['first item', 'second item'], 'hi', {
      source: 'en',
      onProgress: (done, total) => {
        if (done === total && !fallbackCompleted) prematureCompletion = true;
      },
    });
    assert.deepEqual(out.map((item) => item.status), ['translated', 'translated']);
    assert.equal(out[0].text, 'FIRST FALLBACK');
    assert.equal(prematureCompletion, false);
  } finally {
    restore();
  }
});
