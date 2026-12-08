/* The answer with no model in it.
 *
 * Every other answer path ends at a language model. This one selects sentences
 * from the retrieved Wikimedia evidence and nothing else, so the tests here are
 * about that promise: a quoted sentence is really in a source, a citation
 * number really belongs to the page it is attached to, two pages saying the
 * same thing are marked as agreeing, and a question with no matching evidence
 * says so instead of inventing an answer.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  composeNoModel,
  questionIntent,
  questionFocus,
  splitSentences,
  rankEvidence,
} from '../assets/js/answer-compose.js';

const TAJ = {
  n: 1,
  title: 'Taj Mahal',
  host: 'en.wikipedia.org',
  kind: 'article-summary',
  url: 'https://en.wikipedia.org/wiki/Taj_Mahal',
  snippet: 'The Taj Mahal is an ivory-white marble mausoleum on the right bank of the river Yamuna in Agra, Uttar Pradesh, India. '
    + 'It was commissioned in 1631 by the fifth Mughal emperor, Shah Jahan, to house the tomb of his favourite wife, Mumtaz Mahal. '
    + 'The tomb is the centrepiece of a 17-hectare complex, which also includes a mosque and a guest house.',
};

const MUMTAZ = {
  n: 2,
  title: 'Mumtaz Mahal',
  host: 'en.wikipedia.org',
  kind: 'article',
  url: 'https://en.wikipedia.org/wiki/Mumtaz_Mahal',
  snippet: 'Mumtaz Mahal was the empress consort of the Mughal emperor Shah Jahan. '
    + 'The Taj Mahal in Agra was commissioned by Shah Jahan to house the tomb of Mumtaz Mahal.',
};

const AGRA = {
  n: 3,
  title: 'Agra',
  host: 'en.wikipedia.org',
  kind: 'article',
  url: 'https://en.wikipedia.org/wiki/Agra',
  snippet: 'Agra is a city on the banks of the Yamuna river in the Indian state of Uttar Pradesh. '
    + 'It is a major tourist destination because of its many Mughal-era buildings.',
};

const SOURCES = [TAJ, MUMTAZ, AGRA];

test('a question is read by its wording alone', () => {
  assert.equal(questionIntent('Who built the Taj Mahal?'), 'person');
  assert.equal(questionIntent('When was the Taj Mahal built?'), 'time');
  assert.equal(questionIntent('Where is the Taj Mahal?'), 'place');
  assert.equal(questionIntent('Why is the Taj Mahal famous?'), 'cause');
  assert.equal(questionIntent('How do you reach Agra?'), 'how');
  assert.equal(questionIntent('What is the Taj Mahal?'), 'definition');
  assert.equal(questionIntent('difference between Taj Mahal and Red Fort'), 'comparison');
});

test('the interrogative is dropped before scoring, the subject is kept', () => {
  const focus = questionFocus('What is the Taj Mahal?');
  assert.ok(focus.includes('taj'), focus.join(','));
  assert.ok(focus.includes('mahal'), focus.join(','));
  assert.ok(!focus.includes('what'), 'the question word must not be scored');
});

test('sentences keep abbreviations and initials joined', () => {
  const parts = splitSentences('Shah Jahan (r. 1628-1658) built it. Dr. A. P. J. Abdul Kalam visited the site in 2004 and wrote about it.');
  assert.equal(parts.length, 2, parts.join(' | '));
  assert.match(parts[0], /1628-1658/);
  assert.match(parts[1], /Abdul Kalam/);
});

test('an answer opens with a sentence that is really in a source', () => {
  const result = composeNoModel({ question: 'Who built the Taj Mahal?', sources: SOURCES });
  const opener = result.markdown.split('\n')[0];
  const quoted = SOURCES.some((source) => opener.includes(source.snippet.split('. ')[0].slice(0, 40)));
  assert.ok(quoted, `opener is not a quoted sentence: ${opener}`);
  assert.match(opener, /\[1\]|\[2\]/, 'the opener must carry a citation');
});

test('every citation number belongs to a source that was retrieved', () => {
  const result = composeNoModel({ question: 'Who built the Taj Mahal?', sources: SOURCES });
  const numbers = [...result.markdown.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
  assert.ok(numbers.length > 0, 'an answer must cite something');
  for (const n of numbers) {
    assert.ok(SOURCES.some((source) => source.n === n), `cited [${n}] but no such source`);
    assert.ok(result.used.some((source) => source.n === n), `[${n}] was cited but not listed as used`);
  }
});

test('a claim stated on two pages is marked as agreeing', () => {
  const { ranked } = rankEvidence('Who built the Taj Mahal?', [TAJ, MUMTAZ]);
  const agreeing = ranked.filter((item) => item.corroboratedBy.length > 0);
  assert.ok(agreeing.length > 0, 'the two pages restate the same commission and must be detected');
});

test('no model means the answer says how it was checked', () => {
  const result = composeNoModel({ question: 'Who built the Taj Mahal?', sources: SOURCES });
  assert.match(result.markdown, /## How this was checked/);
  assert.match(result.markdown, /No language model was used/);
  assert.ok(['high', 'medium', 'low'].includes(result.confidence.level));
  assert.ok(result.confidence.basis.length > 20);
});

test('follow-ups name a page that was retrieved, never a glued phrase', () => {
  const result = composeNoModel({ question: 'Who built the Taj Mahal?', sources: SOURCES });
  assert.ok(result.followUps.length >= 2);
  for (const followUp of result.followUps) {
    assert.ok(followUp.endsWith('?'), `not a question: ${followUp}`);
    assert.doesNotMatch(followUp, /built taj mahal|taj mahal built\?/i, `verb glued into the subject: ${followUp}`);
  }
});

test('no evidence at all is said plainly, with nothing invented', () => {
  const result = composeNoModel({ question: 'Who won the 2043 world cup?', sources: [] });
  assert.equal(result.confidence.level, 'none');
  assert.equal(result.used.length, 0);
  assert.match(result.markdown, /could not find/i);
  assert.doesNotMatch(result.markdown, /\[\d+\]/, 'an empty answer must not cite anything');
});

test('evidence that matches nothing is treated as no evidence', () => {
  const result = composeNoModel({ question: 'quartz oscillator drift', sources: [AGRA] });
  assert.equal(result.used.length, 0);
  assert.equal(result.confidence.level, 'none');
});

test('the composer never adds a sentence that is not in a source', () => {
  const result = composeNoModel({ question: 'What is the Taj Mahal?', sources: SOURCES });
  const sentences = result.markdown
    .split('\n')
    .filter((line) => !line.startsWith('#') && !line.startsWith('_') && !/^Read \d+ sentences/.test(line) && !/^\*\*/.test(line))
    .join(' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s*\[\d+\].*$/, '').trim())
    .filter((s) => s.length > 40);
  for (const sentence of sentences) {
    const found = SOURCES.some((source) => source.snippet.includes(sentence.slice(0, 60)));
    assert.ok(found, `not from any source: ${sentence.slice(0, 80)}`);
  }
});
