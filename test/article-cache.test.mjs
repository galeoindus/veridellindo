import test from 'node:test';
import assert from 'node:assert/strict';

/* CacheStorage is intentionally optional. This test emulates the browser API
   and loads the API module twice to model a full page reload (a fresh JS heap). */
test('a completed article is reused after a page reload without another Wikimedia request', async () => {
  const priorFetch = globalThis.fetch;
  const priorCaches = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  const records = new Map();
  let networkCalls = 0;
  const cache = {
    async match(input) {
      const key = typeof input === 'string' ? input : input.url;
      return records.get(key)?.clone();
    },
    async put(input, response) {
      const key = typeof input === 'string' ? input : input.url;
      records.set(key, response.clone());
    },
    async keys() {
      return [...records.keys()].map((key) => new Request(key));
    },
    async delete(input) {
      const key = typeof input === 'string' ? input : input.url;
      return records.delete(key);
    },
  };
  globalThis.caches = { async open() { return cache; } };
  globalThis.fetch = async () => {
    networkCalls += 1;
    return new Response(JSON.stringify({
      parse: { title: 'Veridellindo cache test', text: '<p>Cached article body</p>', sections: [], images: [] },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const firstModule = await import('../assets/js/api.js?cache-session-one');
    const first = await firstModule.article('en', 'Veridellindo cache test');
    assert.match(first.html, /Cached article body/);
    assert.equal(networkCalls, 1);
    assert.equal(records.size, 1, 'the successful article response is written to persistent storage');

    const secondModule = await import('../assets/js/api.js?cache-session-two');
    const second = await secondModule.article('en', 'Veridellindo cache test');
    assert.match(second.html, /Cached article body/);
    assert.equal(networkCalls, 1, 'a fresh JS session should use CacheStorage, not refetch');
  } finally {
    globalThis.fetch = priorFetch;
    if (priorCaches) Object.defineProperty(globalThis, 'caches', priorCaches);
    else delete globalThis.caches;
  }
});

test('persistent article cache is bounded to twelve entries', async () => {
  const priorFetch = globalThis.fetch;
  const priorCaches = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  const records = new Map();
  const cache = {
    async match(input) { const key = typeof input === 'string' ? input : input.url; return records.get(key)?.clone(); },
    async put(input, response) { const key = typeof input === 'string' ? input : input.url; records.set(key, response.clone()); },
    async keys() { return [...records.keys()].map((key) => new Request(key)); },
    async delete(input) { const key = typeof input === 'string' ? input : input.url; return records.delete(key); },
  };
  globalThis.caches = { async open() { return cache; } };
  globalThis.fetch = async () => new Response(JSON.stringify({
    parse: { title: 'Cache capacity', text: '<p>Article</p>', sections: [], images: [] },
  }), { status: 200, headers: { 'content-type': 'application/json' } });

  try {
    const api = await import('../assets/js/api.js?cache-capacity-session');
    for (let index = 0; index < 13; index += 1) {
      await api.article('en', `Cache capacity ${index}`);
    }
    assert.equal(records.size, 12);
  } finally {
    globalThis.fetch = priorFetch;
    if (priorCaches) Object.defineProperty(globalThis, 'caches', priorCaches);
    else delete globalThis.caches;
  }
});
