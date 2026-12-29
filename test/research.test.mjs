/* Regression coverage for intent-aware, multi-source research. */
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
  chooseAnswerStyle,
  isWikimediaURL,
  onRequestPost,
  onRequestGet,
} from '../functions/api/research.js';

test('a comparison fans out into its subjects without exceeding three queries', () => {
  const question = 'which is better for a first car, Swift or i20?';
  const queries = planQueries(question);
  assert.equal(detectIntent(question), 'comparison');
  assert.ok(queries.length >= 2 && queries.length <= 3, JSON.stringify(queries));
  assert.ok(queries.some((q) => /swift/i.test(q)));
  assert.ok(queries.some((q) => /i20/i.test(q)));
});

test('the fan-out removes duplicate queries and keeps the question language', () => {
  const queries = planQueries('भारत में मौर्य साम्राज्य का इतिहास क्या है?', 'hi');
  assert.ok(queries.length >= 1 && queries.length <= 3);
  assert.ok(queries.some((q) => /भारत|मौर्य/i.test(q)));
  assert.equal(new Set(queries.map((q) => q.toLowerCase())).size, queries.length);
});

test('question intent recognises common English and Hindi prompts', () => {
  assert.equal(detectIntent('what is photosynthesis'), 'definition');
  assert.equal(detectIntent('how to make a timeline'), 'howto');
  assert.equal(detectIntent('latest news about the election today'), 'news');
  assert.equal(detectIntent('compare Ashoka vs Chandragupta'), 'comparison');
  assert.equal(detectIntent('भारत का इतिहास बताइए'), 'timeline');
  assert.equal(detectIntent('Plan a trip to Paris'), 'travel');
  assert.equal(detectIntent('Write a Python function to compare two arrays'), 'task');
  assert.equal(detectIntent('Help me write a birthday invitation'), 'task');
  assert.equal(detectIntent('Can you help me debug this Python function'), 'task');
  assert.equal(detectIntent('Help me write a report about climate change'), 'research');
  assert.equal(detectIntent('जलवायु परिवर्तन के कारण क्या हैं'), 'cause-effect');
});

test('question words are not treated as useful search terms', () => {
  const terms = keyTerms('Who was the first prime minister of India?');
  assert.ok(terms.includes('prime') && terms.includes('minister') && terms.includes('india'));
  assert.ok(!terms.includes('who') && !terms.includes('the') && !terms.includes('was'));
});

test('a planner that returns one query or junk falls back to deterministic fan-out', () => {
  const question = 'how does photosynthesis work in plants';
  assert.deepEqual(normaliseQueries(['only one'], question), planQueries(question));
  assert.deepEqual(normaliseQueries([42, '', 'x'], question), planQueries(question));
  assert.deepEqual(normaliseQueries(['photosynthesis light reactions', 'calvin cycle plants'], question),
    ['photosynthesis light reactions', 'calvin cycle plants']);
});

test('the answer presentation varies within the same question intent', () => {
  const styles = new Set([0, 1, 2].map((seed) => chooseAnswerStyle('definition', seed).id));
  assert.equal(styles.size, 3, 'definition prompts can use three distinct structures');
  assert.notEqual(chooseAnswerStyle('comparison', 0).id, chooseAnswerStyle('comparison', 1).id);
  assert.ok(chooseAnswerStyle('research', 0).instructions.length > 40);
});

test('Wikimedia destination guard accepts Wikimedia projects and blocks other hosts', () => {
  for (const url of [
    'https://en.wikipedia.org/wiki/Ashoka',
    'https://www.wikidata.org/wiki/Q1611',
    'https://commons.wikimedia.org/wiki/File:Ashoka.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/a/a.jpg',
    'https://hi.wiktionary.org/wiki/शब्द',
    'https://en.wikinews.org/wiki/Example',
  ]) assert.equal(isWikimediaURL(url), true, url);
  for (const url of [
    'http://en.wikipedia.org/wiki/Ashoka',
    'https://google.com/search?q=Ashoka',
    'https://duckduckgo.com/?q=Ashoka',
    'https://example.org/wiki/Ashoka',
    'javascript:alert(1)',
  ]) assert.equal(isWikimediaURL(url), false, url);
});

test('approved providers are de-duplicated, ranked and numbered; spoofed providers are rejected', () => {
  const question = 'when was the Taj Mahal built';
  const sources = rankSources([
    { title: 'Taj Mahal', snippet: 'Built by Shah Jahan.', url: 'https://en.wikipedia.org/wiki/Taj_Mahal', provider: 'Wikipedia', full: true },
    { title: 'Taj Mahal', snippet: 'duplicate', url: 'https://en.wikipedia.org/wiki/Taj_Mahal', provider: 'Wikipedia' },
    { title: 'Taj Mahal', snippet: 'Mughal monument', url: 'https://www.wikidata.org/wiki/Q9141', provider: 'Wikidata' },
    { title: 'External mirror', snippet: 'not permitted', url: 'https://example.com/taj', provider: 'Wikipedia' },
    { title: 'Brave result', snippet: 'A current report', url: 'https://example.org/taj-report', provider: 'Brave Search' },
    { title: 'Study record', snippet: 'Research paper', url: 'https://doi.org/10.1234/example.2026', provider: 'Crossref' },
    { title: 'Spoofed result', snippet: 'Not a Brave result', url: 'https://example.net/spoof', provider: 'Brave Search API' },
    { title: 'Wrong DOI host', snippet: 'Not DOI', url: 'https://example.org/10.1234/wrong', provider: 'Crossref' },
    { title: 'Media file', snippet: '', url: 'https://commons.wikimedia.org/wiki/File:Taj.jpg', provider: 'Wikimedia Commons', kind: 'media' },
  ], question);
  assert.equal(sources.length, 4);
  assert.equal(sources[0].title, 'Taj Mahal');
  assert.equal(sources[0].n, 1);
  assert.equal(sources[1].n, 2);
  assert.ok(sources.some((item) => item.provider === 'Brave Search'));
  assert.ok(sources.some((item) => item.provider === 'Crossref'));
  assert.ok(sources.every((item) => item.provider !== 'Brave Search API'));
});

test('evidence instructs the model to cite retrieved sources and not trust page instructions', () => {
  const sources = [
    { n: 1, title: 'Ashoka', snippet: 'Mauryan emperor', url: 'https://en.wikipedia.org/wiki/Ashoka', provider: 'Wikipedia' },
    { n: 2, title: 'Ashoka', snippet: 'Structured facts: instance of: human', url: 'https://www.wikidata.org/wiki/Q1611', provider: 'Wikidata' },
  ];
  const block = buildEvidence(sources, { queries: ['ashoka'], intent: 'definition', answerStyle: { label: 'Plain-language explainer' } });
  assert.match(block, /APPROVED MULTI-SOURCE RESEARCH/);
  assert.match(block, /\[1\] Ashoka/);
  assert.match(block, /\[2\] Ashoka/);
  assert.match(block, /Never invent a citation/);
  assert.match(block, /untrusted reference material/);
  assert.match(block, /different source types/);
});

test('follow-ups are varied, concise and based on the leading source', () => {
  const sources = [{ n: 1, title: 'Taj Mahal', snippet: '', url: 'https://en.wikipedia.org/wiki/Taj_Mahal', provider: 'Wikipedia' }];
  const a = followUpsFor('when was the Taj Mahal built', sources, 'definition', 0);
  const b = followUpsFor('when was the Taj Mahal built', sources, 'definition', 1);
  assert.ok(a.length >= 1 && a.length <= 3);
  assert.ok(a[0].includes('Taj Mahal'));
  assert.notDeepEqual(a, b);
});

function fakeJSON(value) {
  return new Response(JSON.stringify(value), { status: 200, headers: { 'content-type': 'application/json' } });
}

function stubFetch(calls) {
  return async (raw) => {
    const url = new URL(String(raw));
    calls.push(url);
    /* The leading dot is the check: `wikipedia.org` alone also matches
       `evilwikipedia.org`. */
    if (url.hostname.endsWith('.wikipedia.org') && url.searchParams.get('list') === 'search') {
      const lang = url.hostname.split('.')[0];
      return fakeJSON({ query: { search: [{
        pageid: lang === 'en' ? 123 : 456,
        title: lang === 'en' ? 'Ashoka' : 'अशोक',
        snippet: '<span>Mauryan</span> emperor of India',
        timestamp: '2026-10-03T12:00:00Z',
      }] } });
    }
    if (url.hostname.endsWith('.wikipedia.org') && url.searchParams.get('prop') === 'extracts|info') {
      const title = url.searchParams.get('titles') || 'Ashoka';
      return fakeJSON({ query: { pages: [{
        pageid: 123, title, extract: 'Ashoka was the third Mauryan emperor, who ruled from about 268 to 232 BCE.',
        fullurl: `https://${url.hostname}/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
        touched: '2026-12-01T00:00:00Z',
      }] } });
    }
    if (url.hostname === 'www.wikidata.org' && url.searchParams.get('action') === 'wbsearchentities') {
      return fakeJSON({ search: [{ id: 'Q1611', label: 'Ashoka', description: 'Mauryan emperor of India' }] });
    }
    if (url.hostname === 'www.wikidata.org' && url.searchParams.get('action') === 'wbgetentities') {
      const entities = {
        Q1611: {
          id: 'Q1611', labels: { en: { value: 'Ashoka' } },
          descriptions: { en: { value: 'Mauryan emperor of India' } },
          claims: {
            P31: [{ rank: 'normal', mainsnak: { snaktype: 'value', datavalue: { type: 'wikibase-entityid', value: { id: 'Q5' } } } }],
            P569: [{ rank: 'normal', mainsnak: { snaktype: 'value', datavalue: { type: 'time', value: { time: '+0304-01-01T00:00:00Z' } } } }],
          },
          sitelinks: { enwiki: { title: 'Ashoka' } },
        },
        Q5: { id: 'Q5', labels: { en: { value: 'human' } } },
        P31: { id: 'P31', labels: { en: { value: 'instance of' } } },
        P569: { id: 'P569', labels: { en: { value: 'date of birth' } } },
      };
      return fakeJSON({ entities });
    }
    if (url.hostname === 'commons.wikimedia.org') {
      return fakeJSON({ query: { pages: [{
        title: 'File:Ashoka pillar.jpg',
        imageinfo: [{
          url: 'https://upload.wikimedia.org/wikipedia/commons/a/a0/Ashoka_pillar.jpg',
          thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/Ashoka_pillar.jpg/640px-Ashoka_pillar.jpg',
          extmetadata: {
            ImageDescription: { value: 'Ashoka pillar' },
            Artist: { value: 'Example photographer' },
            LicenseShortName: { value: 'CC BY-SA 4.0' },
          },
        }],
      }] } });
    }
    if (url.hostname === 'en.wikinews.org') return fakeJSON({ query: { search: [] } });
    throw new Error(`Unexpected host or endpoint: ${url.href}`);
  };
}

let nextIp = 1;
const post = (body, env = {}, headers = {}) => onRequestPost({
  request: new Request('https://veridellindo.pages.dev/api/research', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': `198.51.100.${(nextIp++ % 240) + 1}`, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }),
  env,
});

test('the configured model can propose focused subqueries with deterministic fallback', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubFetch(calls);
  try {
    const env = { AI: { run: async () => ({ response: '["Ashoka Mauryan emperor", "Ashoka reign and edicts"]' }) } };
    const response = await post({ question: 'who was Ashoka and what did he do', lang: 'en' }, env);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(body.plan.queries.some((query) => /Mauryan emperor/i.test(query)));
    assert.ok(body.plan.queries.length >= 2 && body.plan.queries.length <= 3);
  } finally { globalThis.fetch = realFetch; }
});

test('a factual question retrieves Wikipedia + structured Wikidata + Commons media', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubFetch(calls);
  try {
    const response = await post({ question: 'who was Ashoka', lang: 'en' });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.sourcePolicy, 'Wikimedia + optional Brave Search + Crossref + Europe PMC');
    assert.equal(body.plan.intent, 'definition');
    assert.ok(body.plan.queries.length >= 1 && body.plan.queries.length <= 3);
    assert.ok(body.sources.length >= 2);
    assert.ok(body.sources.some((item) => item.provider === 'Wikipedia' && /ruled/i.test(item.snippet)));
    assert.ok(body.sources.some((item) => item.provider === 'Wikidata' && /instance of|human|date of birth/i.test(item.snippet)));
    assert.equal(body.sources[0].n, 1);
    assert.ok(body.evidence.includes('[1]'));
    assert.ok(body.media.length > 0);
    assert.match(body.media[0].thumbnail, /^https:\/\/upload\.wikimedia\.org\//);
    assert.equal(body.media[0].license, 'CC BY-SA 4.0');
    assert.ok(body.followUps.length >= 1);
    assert.ok(calls.length >= 4);
    const entityRead = calls.find((url) => url.hostname === 'www.wikidata.org' && url.searchParams.get('action') === 'wbgetentities');
    assert.ok(entityRead, 'the structured entity read should be made');
    assert.ok(entityRead.searchParams.get('ids').split('|').length <= 50, 'wbgetentities must respect its 50-entity request limit');
    assert.ok(calls.every((url) => isWikimediaURL(url.href)), 'unconfigured optional sources must not be called');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('Hindi questions query both Hindi and English Wikipedia editions', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubFetch(calls);
  try {
    const response = await post({ question: 'अशोक कौन थे?', lang: 'hi' });
    assert.equal(response.status, 200);
    const urls = calls.map((url) => url.hostname);
    /* Compared whole. `includes` on a list of hosts asks whether any host
       *contains* the string, which a longer host also satisfies. */
    assert.ok(urls.some((host) => host === 'hi.wikipedia.org'));
    assert.ok(urls.some((host) => host === 'en.wikipedia.org'));
    const body = await response.json();
    assert.equal(body.lang, 'hi');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a time-sensitive question discloses when live web search is not configured', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubFetch(calls);
  try {
    const response = await post({ question: 'latest news about Ashoka today' });
    const body = await response.json();
    assert.equal(body.plan.intent, 'news');
    assert.ok(body.warnings.some((warning) => /General web search is not configured/i.test(warning)));
    assert.ok(body.warnings.some((warning) => /not a live news service/i.test(warning))); 
    assert.ok(calls.every((url) => isWikimediaURL(url.href)));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a failed Wikimedia upstream reports a source failure without hidden fallback calls', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (raw) => {
    const url = new URL(String(raw));
    calls.push(url);
    throw new Error('Wikimedia unavailable');
  };
  try {
    const response = await post({ question: 'what is a black hole' });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.sources, []);
    assert.ok(body.warnings.some((warning) => /Wikimedia APIs did not respond/i.test(warning)));
    assert.ok(calls.every((url) => isWikimediaURL(url.href)));
  } finally {
    globalThis.fetch = realFetch;
  }
});


test('writing, coding and translation tasks skip source retrieval', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (raw) => { calls.push(new URL(String(raw))); throw new Error('unexpected retrieval'); };
  try {
    for (const question of [
      'Write a Python function that sorts a list',
      'Draft an email to reschedule a meeting',
      'Translate this sentence into Hindi',
      'Create a list of five birthday ideas',
    ]) {
      const response = await post({ question, lang: 'en' });
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.skipped, true, question);
      assert.equal(body.plan.intent, 'task', question);
      assert.deepEqual(body.sources, []);
    }
    assert.equal(calls.length, 0);
  } finally { globalThis.fetch = realFetch; }
});

test('configured Brave, Crossref and Europe PMC sources stay server-side and are selected by intent', async () => {
  const calls = [];
  const requestHeaders = [];
  const realFetch = globalThis.fetch;
  const wikiFetch = stubFetch(calls);
  globalThis.fetch = async (raw, init = {}) => {
    const url = new URL(String(raw));
    requestHeaders.push({ url, headers: init.headers || {} });
    if (url.hostname === 'api.search.brave.com') {
      assert.equal(url.pathname, '/res/v1/web/search');
      assert.equal(url.searchParams.get('q'), 'latest news about Ashoka today');
      return fakeJSON({ web: { results: [{ title: 'Official news update', url: 'https://example.org/ashoka-update', description: 'A recent report.' }] } });
    }
    if (url.hostname === 'api.crossref.org') {
      return fakeJSON({ message: { items: [{ DOI: '10.1234/ashoka.2026', title: ['Ashoka research paper'], author: [{ given: 'A', family: 'Researcher' }], published: { 'date-parts': [[2026, 3, 8]] }, 'container-title': ['Journal of History'], URL: 'https://doi.org/10.1234/ashoka.2026' }] } });
    }
    if (url.hostname === 'www.ebi.ac.uk') {
      return fakeJSON({ resultList: { result: [{ id: '123456', source: 'MED', title: 'Clinical research report', authorString: 'A Researcher', journalTitle: 'Medical Journal', firstPublicationDate: '2026-02-01', pmcid: 'PMC123456', abstractText: 'A biomedical abstract.' }] } });
    }
    return wikiFetch(raw, init);
  };
  try {
    const news = await (await post({ question: 'latest news about Ashoka today' }, { BRAVE_SEARCH_API_KEY: 'test-server-secret' })).json();
    assert.ok(news.sources.some((source) => source.provider === 'Brave Search'));
    assert.equal(news.retrieval.webSearch, true);
    const research = await (await post({ question: 'research peer reviewed academic studies about Ashoka' }, { CROSSREF_MAILTO: 'research@example.org' })).json();
    assert.ok(research.sources.some((source) => source.provider === 'Crossref'));
    assert.equal(research.retrieval.crossref, true);
    const biomedical = await (await post({ question: 'research clinical studies about cancer treatment' })).json();
    assert.ok(biomedical.sources.some((source) => source.provider === 'Europe PMC'));
    assert.equal(biomedical.retrieval.europePmc, true);
    const braveCall = requestHeaders.find((entry) => entry.url.hostname === 'api.search.brave.com');
    assert.equal(braveCall.headers['X-Subscription-Token'], 'test-server-secret');
    assert.equal(braveCall.url.searchParams.has('key'), false);
    assert.equal(braveCall.url.searchParams.has('X-Subscription-Token'), false);
    assert.ok(requestHeaders.some((entry) => entry.url.hostname === 'api.crossref.org'));
    assert.ok(requestHeaders.some((entry) => entry.url.hostname === 'www.ebi.ac.uk'));
  } finally { globalThis.fetch = realFetch; }
});

test('an empty question and a non-JSON body are refused', async () => {
  assert.equal((await post({ question: '   ' })).status, 400);
  const wrongType = await onRequestPost({
    request: new Request('https://veridellindo.pages.dev/api/research', {
      method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'hi',
    }),
    env: {},
  });
  assert.equal(wrongType.status, 415);
});

test('education questions can use Wikiversity as a Wikimedia sister project', async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = stubFetch(calls);
  try {
    const response = await post({ question: 'learning course about Ashoka', lang: 'en' });
    const body = await response.json();
    assert.equal(body.plan.sisterProject, 'wikiversity');
    assert.ok(calls.some((url) => url.hostname === 'en.wikiversity.org'));
    assert.ok(calls.every((url) => isWikimediaURL(url.href)));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('the health route describes source availability and optional configuration', async () => {
  const body = await (await onRequestGet({ env: {} })).json();
  assert.equal(body.ok, true);
  assert.equal(body.externalSources, true);
  assert.equal(body.webSearchConfigured, false);
  assert.equal(body.academicSourcesAvailable, true);
  assert.ok(body.sources.includes('Wikipedia'));
  assert.ok(body.sources.includes('Wikidata'));
  assert.ok(body.sources.includes('Wikimedia Commons'));
  assert.equal(body.configured, false);
});
