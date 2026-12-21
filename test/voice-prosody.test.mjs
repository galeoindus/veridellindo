/* Tests for the timing that makes a voice sound spoken.
 *
 * These pin the parts a listener notices without being able to name: a question
 * lifts, a long sentence slows, a figure-heavy line gets a beat, and the gaps
 * between sentences are not all the same length. Every value is deterministic —
 * the same sentence at the same index always gets the same plan — so a change
 * in rhythm is a change in the test, not a mood.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { planFor, planAll, worthSpeaking } from '../assets/js/voice-prosody.js';

const unit = (text, extra = {}) => ({
  text, index: 0, last: false, question: false, exclaim: false, ...extra,
});

test('a question lifts and pauses longer than a statement', () => {
  const statement = planFor(unit('Ashoka ruled the subcontinent.'));
  const question = planFor(unit('Did he convert?', { question: true }));
  assert.ok(question.pitch > statement.pitch, 'question did not lift');
  assert.ok(question.pauseAfter > statement.pauseAfter, 'question did not breathe');
});

test('a long sentence is slower than a short one', () => {
  const short = planFor(unit('He ruled.'));
  const long = planFor(unit(`${'The edicts describe the war and its aftermath in careful detail, '.repeat(4)}and then they stop.`));
  assert.ok(long.rate < short.rate, `${long.rate} !< ${short.rate}`);
});

test('a sentence full of figures slows down and gets a beat', () => {
  const plain = planFor(unit('The empire was large and old and quiet.'));
  const figures = planFor(unit('In 261 BCE, 40 percent of 1,20,000 people moved.'));
  assert.ok(figures.rate < plain.rate, 'figures did not slow the voice');
  assert.ok(figures.pauseAfter >= plain.pauseAfter, 'figures got no beat');
});

test('the gap between sentences is not the same every time', () => {
  const gaps = [0, 1, 2, 3, 4].map((index) => planFor(unit('A short line of prose.', { index })).pauseAfter);
  assert.ok(new Set(gaps).size > 1, `every pause identical: ${gaps.join(',')}`);
  // But it stays musical, not erratic: inside a narrow band.
  assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 100, `pauses too wild: ${gaps.join(',')}`);
});

test('every value stays inside what a person can listen to', () => {
  const plans = planAll(
    [unit('One.', { index: 0 }), unit('Two?', { index: 1, question: true }), unit('Three!', { index: 2, exclaim: true })],
    { pace: 3, warmth: 4 },
  );
  for (const plan of plans) {
    /* The band is the engine's, not the planner's: clamping to 0.86–1.12 threw
     * away the reader's own 0.8 and 1.25 choices. What must stay narrow is the
     * drift added on top of the pace. */
    assert.ok(plan.rate >= 0.8 && plan.rate <= 1.25, `rate out of range: ${plan.rate}`);
    assert.ok(plan.pitch >= 0.94 && plan.pitch <= 1.10, `pitch out of range: ${plan.pitch}`);
    assert.ok(plan.pauseAfter >= 60, `pause too short: ${plan.pauseAfter}`);
  }
});

test('the last unit of an answer ends quickly instead of hanging', () => {
  const last = planFor(unit('And that is the whole of it.', { last: true }));
  const middle = planFor(unit('And that is the whole of it.', { index: 1 }));
  assert.ok(last.pauseAfter < middle.pauseAfter);
});

test('a new paragraph gets air before it', () => {
  const plain = planFor(unit('A new thought begins here.', { index: 3 }));
  const paragraph = planFor(unit('A new thought begins here.', { index: 3 }), { newParagraph: true });
  assert.ok(paragraph.pauseAfter > plain.pauseAfter);
  assert.ok(paragraph.leadIn > 0);
});

test('a chunk of pure punctuation is not worth speaking', () => {
  assert.equal(worthSpeaking('—'), false);
  assert.equal(worthSpeaking(' | '), false);
  assert.equal(worthSpeaking('a'), false);
  assert.equal(worthSpeaking('History'), true);
  assert.equal(worthSpeaking('हाँ'), true);
});
