/* The research layer: question understanding, fan-out, ranking and the
 * numbered evidence the answer is written from.
 *
 * The point of these cases is that a wrong answer can no longer come from a
 * made-up source: the model only ever sees numbered rows this endpoint produced,
 * and every row here is checked for numbering, de-duplication and shape.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  planQueries,
  detectIntent,
  keyTerms,
  normaliseQueries,
  rankSources,
  buildEvidence,
  followUpsFor,
  onRequestPost,
  onRequestGet,
} from '../functions/api/research.js';

test('a comparison fans out into both of its sides', () => {
  const queries = planQueries('which is better for a first car, Swift or i20?');
  assert.equal(detectIntent('which is better for a first car, Swift or i20?'), 'comparison');
  assert.ok(queries.length >= 2, JSON.stringify(queries));
  assert.ok(queries.some((q) => /swift/i.test(q)), 'one side is searched');
  assert.ok(queries.some((q) => /i20/i.test(q)), 'the other side is searched');
});

test('the fan-out never exceeds four queries and never repeats one', () => {
  const queries = planQueries('compare the Taj Mahal and the Red Fort in Agra, history and ticket prices and best time to visit');
  assert.ok(queries.length <= 4, JSON.stringify(queries));
  assert.equal(new Set(queries.map((q) => q.toLowerCase())).size, queries.length);
});

test('a time-sensitive question is recognised and gets a news query', () => {
  const question = 'what is the latest news about the RBI repo rate today';
  assert.equal(detectIntent(question), 'news');
  const queries = planQueries(question);
  assert.ok(queries.some((q) => /news/i.test(q)), JSON.stringify(queries));
});

test('question words are not treated as search terms', () => {
  const terms = keyTerms('Who was the first prime minister of India?');
  assert.ok(terms.includes('prime') && terms.includes('minister') && terms.includes('india'));
  assert.ok(!terms.includes('who') && !terms.includes('the') && !terms.includes('was'));
});

test('a planner that returns one query or junk falls back to the deterministic plan', () => {
  const question = 'how does photosynthesis work in plants';
  assert.deepEqual(normaliseQueries(['only one'], question), planQueries(question));
  assert.deepEqual(normaliseQueries([42, '', 'x'], question), planQueries(question));
  const good = normaliseQueries(['photosynthesis light reactions', 'calvin cycle plants'], question);
  assert.deepEqual(good, ['photosynthesis light reactions', 'calvin cycle plants']);
});

test('sources are de-duplicated, ranked by coverage and numbered from one', () => {
  const question = 'when was the Taj Mahal built';
  const sources = rankSources([
    { title: 'Taj Mahal', snippet: 'The Taj Mahal was built by Shah Jahan.', url: 'https://en.wikipedia.org/wiki/Taj_Mahal', provider: 'Wikipedia', full: true },
    { title: 'Taj Mahal', snippet: 'duplicate of the same article', url: 'https://en.wikipedia.org/wiki/Taj_Mahal', provider: 'DuckDuckGo' },
    { title: 'Unrelated', snippet: 'nothing to do with the question', url: 'https://example.com/x', provider: 'News (GDELT)' },
  ], question);
  assert.equal(sources.length, 2, 'the duplicate URL is dropped');
  assert.equal(sources[0].title, 'Taj Mahal');
  assert.equal(sources[0].n, 1);
  assert.equal(sources[1].n, 2);
  assert.ok(sources[0].host === 'en.wikipedia.org');
});

test('a non-http source can never become a citation', () => {
  const sources = rankSources([
    { title: 'bad', snippet: '', url: 'javascript:alert(1)', provider: 'Wikipedia' },
    { title: 'also bad', snippet: '', url: 'data:text/html,x', provider: 'Wikipedia' },
  ], 'anything');
  assert.deepEqual(sources, []);
});

test('the evidence block numbers every source and forbids invented ones', () => {
  const sources = [
    { n: 1, title: 'Ashoka', snippet: 'Mauryan emperor', url: 'https://en.wikipedia.org/wiki/Ashoka', provider: 'Wikipedia' },
    { n: 2, title: 'Kalinga war', snippet: 'fought in 261 BCE', url: 'https://en.wikipedia.org/wiki/Kalinga_War', provider: 'Wikipedia' },
  ];
  const block = buildEvidence(sources, { queries: ['ashoka kalinga'] });
  assert.match(block, /\[1\] Ashoka/);
  assert.match(block, /\[2\] Kalinga war/);
  assert.match(block, /Never invent a source/);
});

test('follow-ups are three at most and point at the first source', () => {
  const sources = [{ n: 1, title: 'Taj Mahal', snippet: '', url: 'https://en.wikipedia.org/wiki/Taj_Mahal', provider: 'Wikipedia' }];
  const follow = followUpsFor('when was the Taj Mahal built', sources, 'definition');
  assert.ok(follow.length >= 1 && follow.length <= 3, JSON.stringify(follow));
  assert.ok(follow[0].includes('Taj Mahal'), follow[0]);
});

/* ── the handler ─────────────────────────────────────────────────────────── */

const post = (body, headers = {}) => onRequestPost({
  request: new Request('https://veridellindo.pages.dev/api/research', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }),
  env: {},
});

/** A fetch that answers each upstream the way the real one would. */
function stubFetch(calls) {
  return async (url) => {
    const target = String(url);
    calls.push(target);
    const body = (value) => new Response(JSON.stringify(value), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    if (target.includes('w/api.php') && target.includes('list=search')) {
      return body({ query: { search: [{ title: 'Ashoka', snippet: '<span>Mauryan</span> emperor of India' }] } });
    }
    if (target.includes('rest_v1/page/summary')) {
      return body({
        title: 'Ashoka',
        extract: 'Ashoka was the third Mauryan emperor, who ruled from about 268 to 232 BCE.',
        content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Ashoka' } },
      });
    }
    if (target.includes('wbsearchentities')) {
      return body({ search: [{ id: 'Q1611', label: 'Ashoka', description: 'Mauryan emperor' }] });
    }
    if (target.includes('duckduckgo')) {
      return body({ Heading: 'Ashoka', AbstractText: 'Ashoka ruled the Mauryan empire.', AbstractURL: 'https://duckduckgo.com/Ashoka' });
    }
    if (target.includes('gdeltproject')) return body({ articles: [] });
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };
}

test('a question comes back with numbered sources and a plan', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubFetch(calls);
  try {
    const response = await post({ question: 'who was Ashoka' });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.ok(body.plan.queries.length >= 1);
    assert.equal(body.plan.intent, 'definition');
    assert.ok(body.sources.length >= 1, 'at least one source is returned');
    assert.equal(body.sources[0].n, 1);
    assert.match(body.evidence, /\[1\]/);
    assert.ok(body.sources.every((s) => /^https?:/.test(s.url)));
    assert.ok(body.followUps.length >= 1);
    assert.ok(calls.length >= 3, 'several upstreams are asked');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a failing upstream does not fail the question', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('wikipedia')) throw new Error('upstream down');
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const response = await post({ question: 'what is a black hole' });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.ok(Array.isArray(body.sources));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('an empty question is refused, and so is a non-JSON body', async () => {
  assert.equal((await post({ question: '   ' })).status, 400);
  const wrongType = await onRequestPost({
    request: new Request('https://veridellindo.pages.dev/api/research', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'hi',
    }),
    env: {},
  });
  assert.equal(wrongType.status, 415);
});

test('the health route reports the sources it searches', async () => {
  const body = await (await onRequestGet({ env: {} })).json();
  assert.equal(body.ok, true);
  assert.ok(body.sources.includes('Wikipedia'));
  assert.equal(body.configured, false, 'no AI binding in this environment');
});
