/* Tests for the text that reaches the voice.
 *
 * A synthesiser reads whatever it is given, so the cleaner is the difference
 * between an answer that sounds spoken and one that reads out "bracket one
 * bracket" between every sentence. These pin the rules that matter, including
 * the two that are easy to get wrong and impossible to notice by reading the
 * code: a citation must not leave a gap before the full stop, and a currency
 * must not eat the comma that follows it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { speakable, normalise, sentences, scriptOf, langFor, prepare } from '../assets/js/voice-clean.js';

test('markdown structure is removed, its words are kept', () => {
  const out = speakable('## History\nAshoka **ruled** most of _the_ subcontinent. See [the edicts](https://example.org/a).');
  assert.ok(!out.includes('#'), 'heading marker survived');
  assert.ok(!out.includes('**'), 'emphasis survived');
  assert.ok(out.includes('Ashoka ruled most of the subcontinent'), out);
  assert.ok(out.includes('the edicts'), 'link label was dropped');
  assert.doesNotMatch(out, /https?:\/\//, 'a URL survived');
});

test('citations are removed without leaving a gap before the full stop', () => {
  const out = speakable('Ashoka ruled the subcontinent [1][2]. He converted later [0.1.1].');
  assert.equal(out, 'Ashoka ruled the subcontinent. He converted later.');
});

test('code blocks and tables are announced, not read out', () => {
  const out = speakable('Text.\n\n```js\nconst a = 1;\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |\n');
  assert.ok(out.includes('(code block)'), out);
  assert.ok(!out.includes('const a'), 'code was read out');
  assert.ok(!out.includes('|'), 'table row was read out');
});

test('numbers, money and dates are said the way a person says them', () => {
  assert.equal(normalise('40% of the region'), '40 percent of the region');
  assert.equal(normalise('₹1,20,000 crore'), '120000 crore rupees');
  assert.equal(normalise('Rs. 500, and more'), '500 rupees, and more');
  assert.equal(normalise('23/08/2023'), '23 August 2023');
  assert.equal(normalise('1998–2004'), '1998 to 2004');
  assert.equal(normalise('e.g. this'), 'for example this');
});

test('a full stop after an abbreviation does not end the sentence', () => {
  const units = sentences('Dr. Kalam met A. P. J. Abdul Kalam in 1998. They talked.');
  assert.equal(units.length, 2, JSON.stringify(units));
  assert.ok(units[0].startsWith('Dr. Kalam'), units[0]);
});

test('a Hindi sentence ends at the danda', () => {
  const units = sentences('अशोक ने कलिंग जीता। उन्होंने बौद्ध धर्म अपनाया।');
  assert.equal(units.length, 2, JSON.stringify(units));
});

test('a very long sentence is cut at a comma, never mid-word', () => {
  const long = `${'word '.repeat(40)}, and then more words follow here.`;
  const units = sentences(long, { maxChars: 80 });
  assert.ok(units.length > 1, 'long sentence was not split');
  for (const unit of units) assert.ok(unit.length <= 80, `too long: ${unit.length}`);
  assert.ok(units.every((u) => !/\bwor$/.test(u)), 'cut inside a word');
});

test('the script and language of a mixed sentence are decided by weight', () => {
  assert.equal(scriptOf('नमस्ते दुनिया'), 'devanagari');
  assert.equal(scriptOf('Hello world'), 'latin');
  assert.equal(scriptOf('यह एक test है'), 'mixed');
  assert.equal(langFor('यह पूरा वाक्य हिन्दी में है।'), 'hi-IN');
  assert.equal(langFor('This sentence is English.'), 'en-IN');
  // Hinglish: a Hindi frame with English nouns keeps the Hindi voice.
  assert.equal(langFor('लोक सभा का delimitation bill 2029 से पहले लागू हो सकता है।'), 'hi-IN');
});

test('prepare marks questions, keeps order and flags the last unit', () => {
  const units = prepare('Ashoka ruled. Did he convert? Yes.');
  assert.equal(units.length, 3);
  assert.deepEqual(units.map((u) => u.question), [false, true, false]);
  assert.deepEqual(units.map((u) => u.index), [0, 1, 2]);
  assert.equal(units[2].last, true);
  assert.equal(units[0].last, false);
});

test('empty and hostile input produces nothing, not a crash', () => {
  assert.deepEqual(prepare(''), []);
  assert.deepEqual(prepare(null), []);
  assert.deepEqual(prepare('   \n\n  '), []);
  assert.equal(speakable(undefined), '');
});
