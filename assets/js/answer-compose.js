/* Veridellindo — an answer with no model in it.
 *
 * Every other answer path ends at a language model. This one does not: it takes
 * the numbered Wikimedia evidence that /api/research already returned and turns
 * it into a structured answer by selection alone.
 *
 *   1. Read the question. Strip the polite lead-in and the interrogative, keep
 *      the content words — the "focus" of the question.
 *   2. Split every retrieved page into sentences and score them against that
 *      focus with the same IDF-weighted keyword ranker the reader uses
 *      (rank.js), so a rare term counts for more than "the" or "is".
 *   3. Verify. Two sentences from different pages that share most of their
 *      word trigrams are the same claim stated twice: that claim is marked as
 *      confirmed by more than one page. A claim found on one page only is
 *      marked as single-source. Nothing is asserted beyond what a page says.
 *   4. Compose. The best sentence opens the answer, the next ones become key
 *      points, and the rest are grouped under the page they came from. Each
 *      line carries the [n] of the page it was quoted from.
 *
 * Nothing here writes prose. Every sentence in the output is a sentence from a
 * Wikimedia page, quoted, with its citation. That is the whole point: with no
 * model there is nothing that can invent a fact, so the answer can only be as
 * good as the retrieval — and it says so, in the confidence note.
 */

import { tokenize, buildIdf, keywordScore } from './rank.js';

/* `r.` is not an oddity: a Wikipedia lead writes a reign as "Shah Jahan
 * (r. 1628-1658)", and without it the splitter cut the sentence at "(r." and
 * dropped the reign and the verb that followed. `fl.`, `b.` and `d.` are the
 * same shape (floruit, born, died). */
const ABBR = /(?:^|[\s(])(?:c|ca|approx|e\.g|i\.e|etc|vs|dr|mr|mrs|ms|st|no|vol|pp|p|fig|al|cf|ed|trans|r|fl|b|d)\.$/i;
const INITIAL = /^[A-Z]\.$/;

/* Words that ask rather than mean. They are removed before scoring, or every
 * sentence containing "what" would look relevant. */
const ASK = new Set(`what who whom whose when where why how which is are was were do does did can could should would will
tell explain describe define meaning about please give show list name know find say says said
kaun kya kab kahan kyon kaise kitna batao bataiye kripya`.split(/\s+/).filter(Boolean));

/** Split page text into sentences, keeping abbreviations and initials joined. */
export function splitSentences(text) {
  const pieces = String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/);
  const out = [];
  let carry = '';
  for (const piece of pieces) {
    const merged = carry ? `${carry} ${piece}` : piece;
    const trimmed = merged.trim();
    if (!trimmed) continue;
    if (ABBR.test(piece.trim()) || INITIAL.test(piece.trim())) { carry = merged; continue; }
    carry = '';
    /* 24 characters and four words, not 45 and seven: a short but complete
     * sentence ("Agra is in Uttar Pradesh.", 26 characters) answers as well as
     * a long one, and the old floor was dropping it before it could be scored.
     * The comment here promised this fix before the number matched it. */
    if (trimmed.length >= 24 && trimmed.split(/\s+/).length >= 4) out.push(trimmed);
  }
  if (carry.trim().length >= 24) out.push(carry.trim());
  return out;
}

/** The content words of a question: what the reader is actually asking about. */
export function questionFocus(question) {
  return tokenize(question).filter((term) => !ASK.has(term));
}

function trigrams(text) {
  const words = String(text).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  const set = new Set();
  for (let i = 0; i < words.length - 2; i++) set.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  if (!set.size && words.length) set.add(words.join(' '));
  return set;
}

/** Shared trigrams over the smaller set: a restatement scores high, not low. */
function overlap(a, b) {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const gram of small) if (large.has(gram)) shared++;
  return shared / small.size;
}

/** Content words, for the second agreement test. */
function contentWords(text) {
  return new Set(String(text).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 2));
}

/**
 * Do two sentences from different pages state the same thing?
 *
 * Word trigrams alone miss a restatement that rephrases the order: "commissioned
 * in 1631 by the fifth Mughal emperor, Shah Jahan" and "commissioned by Shah
 * Jahan" share five trigrams out of fifteen and score 0.33 — under any sensible
 * threshold, yet obviously the same claim. So a second test runs on content
 * words: six of the nine words of the shorter sentence, and at least four in
 * common, is the same claim. Both tests are conservative; a claim is only marked
 * as corroborated when one of them is clearly satisfied.
 */
function statesSameThing(a, b, textA, textB) {
  if (overlap(a, b) > 0.55) return true;
  const wa = contentWords(textA);
  const wb = contentWords(textB);
  if (!wa.size || !wb.size) return false;
  const [small, large] = wa.size <= wb.size ? [wa, wb] : [wb, wa];
  let shared = 0;
  for (const word of small) if (large.has(word)) shared++;
  return shared >= 4 && shared / small.size >= 0.62;
}

/** The question's shape, from its wording alone. No model, no training data. */
export function questionIntent(question) {
  const q = String(question || '').toLowerCase();
  if (/\b(vs\.?|versus|compare|difference between|better than|or)\b/.test(q) && /\bdifference|compare|vs\.?|versus\b/.test(q)) return 'comparison';
  if (/^\s*(who|whose|whom)\b/.test(q) || /\bwho (is|was|are|were)\b/.test(q)) return 'person';
  if (/^\s*(when|what year)\b/.test(q) || /\bwhen (did|was|were|is)\b/.test(q)) return 'time';
  if (/^\s*(where|which place)\b/.test(q) || /\bwhere (is|was|are|were)\b/.test(q)) return 'place';
  if (/^\s*(why|how come)\b/.test(q) || /\bwhy (did|does|is|was|are)\b/.test(q)) return 'cause';
  /* "How many" is a counting question, and it used to be caught by the
   * generic ^how rule above, so every "How many…" was framed as a mechanism
   * question — which also chose its follow-ups and its summary wording. */
  if (/\bhow (many|much|long|often|far)\b/.test(q)) return 'list';
  if (/^\s*how\b/.test(q) || /\bhow (do|does|did|to|can)\b/.test(q)) return 'how';
  if (/\b(list|types|kinds|examples|how many|name the)\b/.test(q)) return 'list';
  if (/^\s*(what|which)\b/.test(q) || /\bwhat (is|was|are|were|does)\b/.test(q)) return 'definition';
  return 'general';
}

/**
 * Rank every retrieved sentence against the question.
 *
 * A sentence is worth more when it covers the question's focus words, when it
 * comes from a page whose title names that focus (the article about the thing
 * asked about outranks a passing mention), and when it opens its page.
 */
export function rankEvidence(question, sources) {
  const focus = questionFocus(question);
  const pool = [];
  for (const source of Array.isArray(sources) ? sources : []) {
    if (!source || !source.snippet) continue;
    const sentences = splitSentences(source.snippet);
    sentences.forEach((text, index) => {
      pool.push({
        text,
        n: Number(source.n) || 0,
        title: String(source.title || ''),
        url: String(source.url || ''),
        host: String(source.host || ''),
        kind: String(source.kind || ''),
        position: index,
      });
    });
  }
  if (!pool.length) return { ranked: [], focus, pool };

  const idf = buildIdf(pool.map((p) => p.text));
  const focusSet = new Set(focus);
  const focusText = focus.join(' ');

  const ranked = pool.map((item) => {
    let score = keywordScore(question, item.text, idf);
    const lowerText = item.text.toLowerCase();
    const lowerTitle = item.title.toLowerCase();

    // The page about the subject beats a page that mentions it once.
    const titleHits = focus.filter((term) => lowerTitle.includes(term)).length;
    if (titleHits) score *= 1 + Math.min(0.5, titleHits * 0.22);

    // A sentence that opens the page is the page's own definition of it.
    if (item.position === 0) score *= 1.15;
    // A structured entity row is a fact, not a passing phrase.
    if (item.kind === 'structured-entity' || item.kind === 'article-summary') score *= 1.08;

    // Reward the whole focus appearing as a phrase, not just scattered words.
    if (focusText.length > 3 && lowerText.includes(focusText)) score *= 1.25;
    const coverage = focus.length ? focus.filter((term) => lowerText.includes(term)).length / focus.length : 0;
    score *= 0.85 + coverage * 0.3;

    return { ...item, score, coverage };
  }).sort((a, b) => b.score - a.score || a.n - b.n || a.position - b.position);

  // Cross-page verification: the same claim on two pages is marked as such.
  const prints = new Map(ranked.map((item) => [item, trigrams(item.text)]));
  for (const item of ranked) {
    const own = prints.get(item);
    const agreeing = new Set();
    for (const other of ranked) {
      if (other === item || other.n === item.n) continue;
      if (statesSameThing(own, prints.get(other), item.text, other.text)) agreeing.add(other.n);
    }
    item.corroboratedBy = [...agreeing].sort((a, b) => a - b);
  }
  return { ranked, focus, pool };
}

/** Pick sentences that say different things, best first. */
function pickDistinct(ranked, count, exclude = []) {
  const kept = [];
  const taken = exclude.map((text) => trigrams(text));
  for (const item of ranked) {
    if (item.score <= 0) continue;
    if (kept.some((k) => k.text === item.text)) continue;
    const own = trigrams(item.text);
    if (taken.some((print) => overlap(own, print) > 0.6)) continue;
    taken.push(own);
    kept.push(item);
    if (kept.length >= count) break;
  }
  return kept;
}

function cite(item) {
  return item.n ? ` [${item.n}]` : '';
}

function hostLabel(item) {
  if (item.host) return item.host.replace(/^www\./, '');
  try { return new URL(item.url).host.replace(/^www\./, ''); } catch { return 'Wikimedia'; }
}

/**
 * Compose the answer.
 *
 * @param {object} args
 * @param {string} args.question
 * @param {Array} args.sources   numbered evidence from /api/research
 * @param {string} [args.intent] the endpoint's own reading of the question
 * @param {Array} [args.warnings]
 * @returns {{markdown: string, confidence: object, followUps: string[], used: Array, meta: object}}
 */
export function composeNoModel({ question, sources = [], intent = '', warnings = [] } = {}) {
  const asked = String(question || '').trim();
  const list = (Array.isArray(sources) ? sources : [])
    .filter((s) => s && s.snippet && s.title && s.n)
    .sort((a, b) => Number(a.n) - Number(b.n));

  const shape = intent || questionIntent(asked);
  const { ranked, focus, pool } = rankEvidence(asked, list);
  const usable = ranked.filter((item) => item.score > 0);

  if (!list.length || !usable.length) {
    return {
      markdown: 'I could not find a Wikimedia page that answers this. Nothing is being filled in from memory — ask again, or open a source below and read it directly.',
      confidence: { level: 'none', basis: 'No retrieved sentence matched the question.' },
      followUps: [],
      used: [],
      meta: { sentences: pool.length, sources: list.length, shape, matched: 0 },
    };
  }

  // Both arms were 2, so the shape test never changed anything.
  const core = pickDistinct(usable, 2);
  const coreTexts = core.map((item) => item.text);
  const points = pickDistinct(usable, 5, coreTexts);
  const pointTexts = points.map((item) => item.text);

  // Everything else, grouped by the page it came from, so the reader can see
  // which page said what rather than a single blended voice.
  const bySource = new Map();
  for (const item of usable) {
    if (coreTexts.includes(item.text) || pointTexts.includes(item.text)) continue;
    const bucket = bySource.get(item.n) || [];
    if (bucket.length >= 2) continue;
    bucket.push(item);
    bySource.set(item.n, bucket);
  }

  const usedNumbers = new Set([
    ...core.map((item) => item.n),
    ...points.map((item) => item.n),
    ...[...bySource.keys()],
  ]);
  const used = list.filter((source) => usedNumbers.has(Number(source.n)));

  const corroborated = [...core, ...points].filter((item) => item.corroboratedBy.length);
  const level = corroborated.length && used.length > 1 ? 'high' : used.length > 1 ? 'medium' : 'low';

  const lines = [];

  // 1. The answer, first, in the page's own words.
  const opener = core.length ? core : points.slice(0, 1);
  if (opener.length) {
    lines.push(opener.map((item) => `${item.text}${cite(item)}`).join(' '));
    lines.push('');
  }

  // 2. Key points, marked where two pages agree.
  if (points.length) {
    lines.push('## Key points');
    for (const item of points) {
      const mark = item.corroboratedBy.length
        ? ` _— confirmed on ${item.corroboratedBy.length + 1} pages_`
        : '';
      lines.push(`- ${item.text}${cite(item)}${mark}`);
    }
    lines.push('');
  }

  // 3. Per-page detail, so a reader can follow one source at a time.
  if (bySource.size) {
    lines.push('## From the pages');
    for (const [n, items] of [...bySource.entries()].sort((a, b) => a[0] - b[0])) {
      const first = items[0];
      lines.push(`**${first.title}** · ${hostLabel(first)}`);
      for (const item of items) lines.push(`- ${item.text}${cite(item)}`);
      lines.push('');
    }
  }

  // 4. How the answer was built. No model, so this can be stated plainly.
  const shapes = { definition: 'what it is', person: 'who they are', time: 'when', place: 'where', cause: 'why', how: 'how', comparison: 'the comparison', list: 'the list', general: 'the question' };
  lines.push('## How this was checked');
  const sentencesRead = pool.length;
  const corroboratedCount = ranked.filter((item) => item.corroboratedBy.length).length;
  lines.push(
    `Read ${sentencesRead} sentences from ${list.length} Wikimedia page${list.length === 1 ? '' : 's'}, ranked them against ${focus.length ? `"${focus.join(' ')}"` : 'the question'}, and kept ${usable.length} that answer ${shapes[shape] || 'the question'}. `
    + (corroboratedCount
      ? `${corroboratedCount} of them appear on more than one page. `
      : 'Each statement appears on one page only. ')
    + 'No language model was used: every sentence above is quoted from the page it cites.'
  );
  if (warnings && warnings.length) {
    lines.push('');
    lines.push(warnings.slice(0, 3).map((w) => `_${String(w)}_`).join(' '));
  }

  /* Follow-ups name a page that was actually retrieved, or the subject's own
   * article — never a phrase glued together out of the question's verbs, which
   * is how "When did built taj mahal happen?" got written. */
  const rest = list.filter((source) => !usedNumbers.has(Number(source.n))).slice(0, 2);
  const subject = (used[0] && used[0].title) || list[0].title;
  const followUps = [];
  if (shape !== 'time') followUps.push(`What is the history of ${subject}?`);
  if (rest.length) followUps.push(`What does the ${rest[0].title} page add?`);
  if (rest.length > 1) followUps.push(`What does the ${rest[1].title} page add?`);
  if (followUps.length < 2) followUps.push(`Where can I read the full ${subject} article?`);

  return {
    markdown: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    confidence: {
      level,
      basis: `${usable.length} sentences matched the question across ${list.length} page${list.length === 1 ? '' : 's'}; ${corroborated.length} of the kept points appear on more than one page.`,
    },
    followUps: followUps.slice(0, 3),
    used,
    meta: { sentences: sentencesRead, sources: list.length, shape, matched: usable.length, corroborated: corroborated.length },
  };
}

/* The chat shell is a classic script, so the composer publishes itself. It is
 * the only module the answer path needs, and a reader who never switches the
 * model off never loads it twice. */
if (typeof window !== 'undefined') window.composeNoModel = composeNoModel;
