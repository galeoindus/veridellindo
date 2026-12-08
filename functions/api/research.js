/**
 * Veridellindo — /api/research: the search layer behind every Amigo answer.
 *
 * Why this exists. Amigo could already read Wikipedia, but only if the reader
 * remembered to switch on Deep Search, and even then it searched with the raw
 * sentence they typed. A question like "which is better for a first car, Swift
 * or i20?" went to a search box as that whole sentence, which is not what a
 * search engine is good at, and the answer arrived with no numbered links.
 *
 * This Function does the four steps a search-grounded assistant has to do, on
 * the server, where there is no CORS and one edge cache serves everyone:
 *
 *   1. Understand — decide what kind of question it is (fact, comparison, news,
 *      how-to, definition) and split it into the subtopics a reader means.
 *   2. Fan out — turn that into two to four short queries, the way AI Mode
 *      divides a question into subtopics and searches each at once.
 *   3. Gather — run them concurrently against several independent sources:
 *      Wikipedia (in the reader's language and in English), Wikidata, the
 *      DuckDuckGo instant answer, and GDELT news for time-sensitive questions.
 *   4. Rank — de-duplicate, score by how much of the question each result
 *      actually covers, and number the best eight.
 *
 * What it does not do: it never writes the answer. The model writes that, from
 * this evidence, and the page prints the numbered list under it. So a wrong
 * result here costs a weak source, never an invented one.
 *
 * Contract: POST { question, lang?, deep? }
 *   → { ok, question, lang, plan: { intent, queries, timeSensitive },
 *       sources: [{ n, title, url, snippet, provider, host }],
 *       evidence, followUps, checked }
 *
 * Nothing about the caller is stored.
 */

import { createLimiter } from './_limit.js';
import { json, sameOrigin, readJsonLimited } from './_http.js';

const MAX_BODY_BYTES = 16 * 1024;
const MAX_QUESTION_CHARS = 400;
const MAX_QUERIES = 4;
const MAX_SOURCES = 8;
const SEARCH_TIMEOUT = 5500;     // one upstream source
const PLANNER_TIMEOUT = 4500;    // the optional query planner inference

/* Wikimedia refuses a request with no User-Agent (it answers 403 "Please set a
 * user-agent and respect our robot policy"), so every call here names itself
 * and gives a way to make contact. */
const USER_AGENT = 'Veridellindo/1.0 (+https://veridellindo.pages.dev/; Amigo research)';

const RESEARCH_PER_MINUTE = 20;
const overLimit = createLimiter({ windowMs: 60_000, limit: RESEARCH_PER_MINUTE });

/* Words that carry no search value. Kept deliberately small: dropping a word
 * that matters is worse than searching with one that does not. */
const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'was', 'were', 'are', 'is', 'be',
  'been', 'being', 'his', 'her', 'its', 'they', 'them', 'their', 'there', 'have', 'has',
  'had', 'not', 'but', 'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'why',
  'how', 'did', 'does', 'do', 'doing', 'done', 'of', 'in', 'on', 'to', 'a', 'an', 'it',
  'as', 'by', 'at', 'or', 'if', 'than', 'then', 'also', 'about', 'into', 'over', 'more',
  'most', 'some', 'any', 'all', 'can', 'could', 'should', 'would', 'will', 'shall', 'may',
  'might', 'must', 'you', 'your', 'me', 'my', 'we', 'our', 'us', 'please', 'tell', 'give',
  'show', 'explain', 'kya', 'kaun', 'kab', 'kahan', 'kaise', 'kyun', 'kyu', 'hai', 'hain',
  'ka', 'ki', 'ke', 'ko', 'se', 'mein', 'me', 'aur', 'ek', 'par', 'bata', 'batao', 'karo',
]);

const TIME_WORDS = /\b(latest|today|tonight|now|current|currently|recent|recently|this (?:week|month|year)|news|update|updates|live|price|rate|rates|score|result|results|election|elections|budget|stock|stocks|share|shares|weather|forecast|2025|2026|2027)\b/i;
const COMPARE_WORDS = /\b(vs\.?|versus|compare|comparison|difference between|better|best|cheaper|faster|which one)\b/i;
const HOWTO_WORDS = /^(?:how (?:do|to|can|does|should)|what(?:'s| is) the (?:best )?way|steps? to|guide to|process of)\b/i;
const DEFINE_WORDS = /^(?:what|who|where|when) (?:is|are|was|were)\b/i;
const TASK_WORDS = /^(?:write|draft|make|create|build|plan|summari[sz]e|translate|rewrite|fix|debug|design|prepare|generate)\b/i;

/* ── step 1: understand ─────────────────────────────────────────────────── */

/** The question without its question words, so it can be searched as a phrase. */
export function cleanQuestion(question) {
  let q = String(question || '').replace(/\s+/g, ' ').trim();
  q = q.replace(/^(?:please\s+|hey\s+|hi\s+|amigo[,\s]+|can you\s+|could you\s+|kindly\s+)/i, '');
  q = q.replace(/[?!.।]+$/g, '');
  return q.slice(0, 160).trim();
}

/** The content words of a question, in order, without duplicates. */
export function keyTerms(question) {
  const seen = new Set();
  const out = [];
  const words = String(question || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  for (const word of words) {
    if (word.length < 3 || STOPWORDS.has(word) || seen.has(word)) continue;
    seen.add(word);
    out.push(word);
    if (out.length >= 12) break;
  }
  return out;
}

/** What kind of question this is. It decides which sources are worth asking. */
export function detectIntent(question) {
  const q = String(question || '').trim();
  if (COMPARE_WORDS.test(q)) return 'comparison';
  if (HOWTO_WORDS.test(q)) return 'howto';
  if (TIME_WORDS.test(q)) return 'news';
  if (DEFINE_WORDS.test(q)) return 'definition';
  if (TASK_WORDS.test(q)) return 'task';
  return 'research';
}

export function isTimeSensitive(question) {
  return TIME_WORDS.test(String(question || ''));
}

/**
 * Step 2: the fan-out.
 *
 * The first query is the question itself, cleaned — the best single query for a
 * well-formed question. The rest cover the parts a search engine would need
 * split out: the named entities on their own, and each side of a comparison or
 * each item of a list.
 */
export function planQueries(question, lang = 'en') {
  const cleaned = cleanQuestion(question);
  const terms = keyTerms(cleaned);
  const queries = [];
  const add = (value) => {
    const q = String(value || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (q.length < 3) return;
    if (queries.some((existing) => existing.toLowerCase() === q.toLowerCase())) return;
    if (queries.length < MAX_QUERIES) queries.push(q);
  };

  add(cleaned);

  /* A comparison names its two sides: search each, not just the pair. */
  const sides = cleaned.split(/\s+(?:vs\.?|versus|or|and)\s+|,\s*/i).map((s) => s.trim()).filter((s) => s.length > 2);
  if (sides.length > 1 && COMPARE_WORDS.test(cleaned)) {
    for (const side of sides.slice(0, 2)) add(side);
  }

  /* The entities on their own: a five-word query is usually the topic. */
  if (terms.length >= 2) add(terms.slice(0, 5).join(' '));

  /* News gets a plain "news" query for the entity, which is what GDELT wants. */
  if (isTimeSensitive(cleaned) && terms.length) add(`${terms[0]} news`);

  /* Nothing else fitted: fall back to the longest words, which are the specific
   * ones ("photosynthesis", "kalinga", "sip"). */
  if (queries.length < 2 && terms.length) add(terms.slice(0, 3).join(' '));

  return queries;
}

/** Accept a model's proposed queries only if they look like queries. */
export function normaliseQueries(input, question) {
  const list = Array.isArray(input) ? input : [];
  const fallback = planQueries(question);
  const out = [];
  for (const raw of list.slice(0, MAX_QUERIES)) {
    if (typeof raw !== 'string') continue;
    const q = raw.replace(/\s+/g, ' ').trim();
    if (q.length < 3 || q.length > 120) continue;
    if (/[\n\r\u0000]/.test(q)) continue;
    if (out.some((existing) => existing.toLowerCase() === q.toLowerCase())) continue;
    out.push(q);
  }
  /* The model's fan-out replaces the mechanical one only when it produced at
   * least two usable queries; otherwise the deterministic plan is better. */
  return out.length >= 2 ? out : fallback;
}

/* ── step 3: gather ─────────────────────────────────────────────────────── */

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

async function getJSON(url) {
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': USER_AGENT, 'api-user-agent': USER_AGENT },
    signal: AbortSignal.timeout(SEARCH_TIMEOUT),
    cf: { cacheTtl: 300, cacheEverything: true },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function stripTags(text) {
  return String(text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function wikiSearch(query, lang) {
  const site = lang === 'en' ? 'en.wikipedia.org' : `${lang}.wikipedia.org`;
  const url = `https://${site}/w/api.php?action=query&format=json&list=search&srlimit=3&srsearch=${encodeURIComponent(query)}`;
  const data = await getJSON(url);
  const hits = (data?.query?.search || []).slice(0, 3);
  return hits.map((hit) => ({
    title: String(hit.title || 'Wikipedia article'),
    snippet: stripTags(hit.snippet).slice(0, 320),
    url: `https://${site}/wiki/${encodeURIComponent(String(hit.title).replace(/ /g, '_'))}`,
    provider: lang === 'en' ? 'Wikipedia' : `Wikipedia (${lang})`,
    rank: 0,
  }));
}

async function wikiSummary(title, lang) {
  const site = lang === 'en' ? 'en.wikipedia.org' : `${lang}.wikipedia.org`;
  const url = `https://${site}/api/rest_v1/page/summary/${encodeURIComponent(String(title).replace(/ /g, '_'))}`;
  const data = await getJSON(url);
  const text = String(data?.extract || '').trim();
  if (!text) return null;
  return {
    title: String(data.title || title),
    snippet: text.slice(0, 700),
    url: data?.content_urls?.desktop?.page || `https://${site}/wiki/${encodeURIComponent(String(title).replace(/ /g, '_'))}`,
    provider: lang === 'en' ? 'Wikipedia' : `Wikipedia (${lang})`,
    rank: 0,
    full: true,
  };
}

async function wikidataSearch(query) {
  const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&uselang=en&limit=3&search=${encodeURIComponent(query)}`;
  const data = await getJSON(url);
  return (data?.search || []).slice(0, 3).map((item) => ({
    title: item.label || item.id,
    snippet: [item.description, item.id].filter(Boolean).join(' · ').slice(0, 240),
    url: `https://www.wikidata.org/wiki/${item.id}`,
    provider: 'Wikidata',
    rank: 0,
  }));
}

async function ddgAnswer(query) {
  const url = `https://api.duckduckgo.com/?format=json&no_html=1&skip_disambig=1&q=${encodeURIComponent(query)}`;
  const data = await getJSON(url);
  const out = [];
  if (data?.AbstractText) {
    out.push({
      title: data.Heading || 'DuckDuckGo',
      snippet: String(data.AbstractText).slice(0, 500),
      url: data.AbstractURL || `https://duckduckgo.com/?q=${encodeURIComponent(query)}`,
      provider: 'DuckDuckGo',
      rank: 0,
    });
  }
  for (const topic of (data?.RelatedTopics || []).slice(0, 4)) {
    if (!topic?.Text || !topic?.FirstURL) continue;
    out.push({
      title: String(topic.Text).slice(0, 70),
      snippet: String(topic.Text).slice(0, 240),
      url: topic.FirstURL,
      provider: 'DuckDuckGo',
      rank: 0,
    });
  }
  return out;
}

async function gdeltNews(query) {
  const url = `https://api.gdeltproject.org/api/v2/doc/doc?mode=artlist&format=json&maxrecords=3&sort=hybridrel&query=${encodeURIComponent(query)}`;
  const data = await getJSON(url);
  return (data?.articles || []).slice(0, 3).filter((a) => a?.url).map((a) => ({
    title: String(a.title || 'News article').slice(0, 160),
    snippet: [a.domain, String(a.seendate || '').slice(0, 8)].filter(Boolean).join(' · '),
    url: a.url,
    provider: 'News (GDELT)',
    rank: 0,
  }));
}

/* ── step 4: rank ───────────────────────────────────────────────────────── */

const PROVIDER_WEIGHT = {
  'Wikipedia': 3,
  'Wikidata': 2,
  'DuckDuckGo': 2,
  'News (GDELT)': 1,
};

/**
 * De-duplicate by URL, score by how much of the question each result covers,
 * and keep the best. A result that shares no content word with the question
 * still stays if its source is a reference work — it is usually the article the
 * question is about, just under a different name.
 */
export function rankSources(candidates, question, limit = MAX_SOURCES) {
  const terms = keyTerms(question);
  const seen = new Set();
  const scored = [];
  for (const item of candidates) {
    if (!item || !item.url || !item.title) continue;
    let url;
    try {
      url = new URL(item.url);
    } catch {
      continue;
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
    const key = `${url.hostname.toLowerCase()}${url.pathname.replace(/\/$/, '')}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const title = String(item.title).toLowerCase();
    const body = String(item.snippet || '').toLowerCase();
    let score = PROVIDER_WEIGHT[item.provider] ?? 1;
    for (const term of terms) {
      if (title.includes(term)) score += 3;
      else if (body.includes(term)) score += 1;
    }
    /* The article the question is *about* wins. Without this, "when was the Taj
     * Mahal built" ranked "Black Taj Mahal" above "Taj Mahal": both carry the
     * two words, and the longer title collected the same points. */
    const asked = String(question || '').toLowerCase();
    if (title.length > 2 && asked.includes(title)) score += 6;
    /* A film, a TV series or an album about the subject is not the subject. It
     * is demoted rather than dropped, so it is still there if nothing better
     * was found — a reader asking about a film should still get the film. */
    if (/(?:\bfilm\b|\bmovie\b|\bseries\b|\balbum\b|\bsong\b|\bnovel\b|\bvideo game\b|\(\d{4})/i.test(item.title)) score -= 4;
    if (item.full) score += 2;              // a full summary beats a snippet
    scored.push({
      title: String(item.title).slice(0, 160),
      snippet: String(item.snippet || '').slice(0, 700),
      url: item.url,
      provider: item.provider || hostOf(item.url),
      host: hostOf(item.url),
      score,
    });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((item, index) => ({ n: index + 1, ...item }));
}

/** The block the model reads. Numbered, so the answer can cite by number. */
export function buildEvidence(sources, plan) {
  if (!sources || !sources.length) return '';
  const lines = [
    '---',
    '',
    `LIVE SOURCES — ${sources.length} results fetched moments ago for: "${plan?.queries?.[0] || ''}"`,
    '',
    'How to use them:',
    '- Ground every factual claim, date, number and name in these results.',
    '- Cite the number in square brackets right after the sentence it supports, like [1] or [2][4].',
    '- Use only these numbers. Never invent a source, a number or a URL.',
    '- Where two sources disagree, say so and give both.',
    '- If these results do not answer the question, say that plainly instead of filling the gap.',
    '',
  ];
  for (const source of sources) {
    lines.push(`[${source.n}] ${source.title} — ${source.provider}`);
    if (source.snippet) lines.push(`    ${source.snippet}`);
    lines.push(`    ${source.url}`);
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * Three follow-ups in the shape a reader actually asks them: go deeper on the
 * first result, then widen to a comparison or to what is happening now.
 */
export function followUpsFor(question, sources, intent) {
  const top = sources?.[0];
  const name = top ? top.title.replace(/[?.!]+$/, '') : '';
  const out = [];
  const add = (value) => {
    const q = String(value || '').replace(/\s+/g, ' ').trim();
    if (q.length < 8 || q.length > 90) return;
    if (out.some((existing) => existing.toLowerCase() === q.toLowerCase())) return;
    if (out.length < 3) out.push(q);
  };

  /* The first follow-up is always "go deeper on the thing you just read
   * about". The rest depend on what kind of question it was, because "what
   * changed in the last week" is a good next question about a news story and a
   * nonsense one about a definition. */
  if (name) add(`Tell me more about ${name}`);

  if (intent === 'comparison') {
    add('Which one is the better choice for most people, and why?');
    add('How do they compare on cost, quality and the risks?');
  } else if (intent === 'howto') {
    add('What are the common mistakes people make with this?');
    add('What should I do first, step by step?');
  } else if (intent === 'news') {
    add('What changed in the last week, and why?');
    add('What happens next?');
  } else if (intent === 'definition' || intent === 'research') {
    if (name) add(`What are the key dates and figures for ${name}?`);
    add('What do the sources disagree about here?');
  } else if (name) {
    add(`What are the key facts and dates about ${name}?`);
  }
  return out.slice(0, 3);
}

/* ── the optional planner inference ─────────────────────────────────────── */

/**
 * Ask Workers AI to read the question and propose the subtopics, which is the
 * one step a keyword split cannot do well ("things to do in Nashik with kids"
 * is four searches, not one). Bounded by a deadline and validated: a planner
 * that is slow, empty or chatty falls back to the deterministic plan.
 */
async function plannedQueries(env, question, lang) {
  if (!env?.AI || typeof env.AI.run !== 'function') return null;
  const prompt = [
    'You plan web searches. Given a reader\'s question, write 2 to 3 short search queries',
    'that together cover what they are really asking — the named things first, then the',
    'sub-questions a careful researcher would look up. Each query must be 3 to 12 words,',
    'in the question\'s own language, with no quotes and no site: operator.',
    'Reply with JSON only: {"queries":["...","..."]}',
  ].join(' ');
  try {
    const call = env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: `Question: ${question}\nLanguage: ${lang}` },
      ],
      max_tokens: 160,
      temperature: 0.1,
      stream: false,
    });
    const result = await Promise.race([
      call,
      new Promise((resolve) => setTimeout(() => resolve(null), PLANNER_TIMEOUT)),
    ]);
    if (!result) return null;
    const text = typeof result === 'string' ? result : (result.response || '');
    const start = String(text).indexOf('{');
    const end = String(text).lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    const parsed = JSON.parse(String(text).slice(start, end + 1));
    const queries = normaliseQueries(parsed?.queries, question);
    return queries;
  } catch {
    return null;
  }
}

/* ── the handler ────────────────────────────────────────────────────────── */

export async function onRequestPost({ request, env = {} }) {
  if (!sameOrigin(request)) return json({ ok: false, error: 'forbidden_origin' }, 403);
  if (overLimit(request)) {
    return json({ ok: false, error: 'rate_limited', message: 'Too many searches in a minute. Give it a moment.' },
      429, { 'retry-after': String(overLimit.retryAfter(request)) });
  }

  const type = String(request.headers.get('content-type') || '').toLowerCase();
  if (!type.includes('application/json')) return json({ ok: false, error: 'unsupported_media_type' }, 415);

  const limited = await readJsonLimited(request, MAX_BODY_BYTES);
  if (limited.tooLarge) return json({ ok: false, error: 'payload_too_large' }, 413);

  let body;
  try {
    body = JSON.parse(limited.text || '{}');
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  const question = String(body?.question ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION_CHARS);
  if (!question) return json({ ok: false, error: 'a question is required' }, 400);
  const lang = /^[a-z]{2,3}(?:-[a-z]{2,4})?$/i.test(String(body?.lang || ''))
    ? String(body.lang).slice(0, 3).toLowerCase()
    : 'en';
  const deep = Boolean(body?.deep);

  const intent = detectIntent(question);
  const timeSensitive = isTimeSensitive(question);

  const planned = await plannedQueries(env, question, lang);
  const queries = planned || planQueries(question, lang);

  /* Fan out: every query runs at once, and each query hits several sources at
   * once. A source that is slow or down contributes nothing and costs nothing —
   * the other seven still answer. */
  const jobs = [];
  for (const query of queries) {
    jobs.push(wikiSearch(query, lang));
    if (lang !== 'en') jobs.push(wikiSearch(query, 'en'));
    jobs.push(wikidataSearch(query));
    jobs.push(ddgAnswer(query));
    if (timeSensitive || deep || intent === 'news') jobs.push(gdeltNews(query));
  }
  const settled = await Promise.all(jobs.map((job) => job.catch(() => [])));
  const candidates = settled.flat().filter(Boolean);

  /* The best Wikipedia hit is worth a full summary: a two-line snippet answers
   * nothing, and the lead of the right article usually answers everything. */
  const firstWiki = candidates.find((item) => item.provider?.startsWith('Wikipedia'));
  if (firstWiki) {
    const title = firstWiki.title;
    const wikiLang = firstWiki.provider === 'Wikipedia' ? 'en' : (firstWiki.provider.match(/\((.+)\)/)?.[1] || lang);
    const summary = await wikiSummary(title, wikiLang).catch(() => null);
    if (summary) candidates.unshift(summary);
  }

  const sources = rankSources(candidates, question);
  const plan = { intent, queries, timeSensitive };
  return json({
    ok: true,
    question,
    lang,
    plan,
    sources,
    evidence: buildEvidence(sources, plan),
    followUps: followUpsFor(question, sources, intent),
    checked: candidates.length,
  });
}

export async function onRequestGet({ env = {} }) {
  return json({
    ok: true,
    configured: Boolean(env?.AI && typeof env.AI.run === 'function'),
    sources: ['Wikipedia', 'Wikidata', 'DuckDuckGo', 'GDELT news'],
    maxQueries: MAX_QUERIES,
    maxSources: MAX_SOURCES,
  });
}

export async function onRequest({ request, env = {} }) {
  if (request.method === 'POST') return onRequestPost({ request, env });
  if (request.method === 'GET') return onRequestGet({ env });
  return json({ ok: false, error: 'method_not_allowed' }, 405);
}
