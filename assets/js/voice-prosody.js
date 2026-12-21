/* Veridellindo — the timing and pitch plan for one spoken sentence.
 *
 * A synthesiser reading sentences back-to-back at one rate, one pitch and a
 * fixed gap is the sound people call "robotic", and no amount of voice quality
 * fixes it: the rhythm is what gives it away. The architecture report puts the
 * same point first — prosody, micro-pauses and breathing are what make speech
 * read as human.
 *
 * The browser's SpeechSynthesisUtterance exposes only rate, pitch, volume and
 * language, so the plan below is what can be expressed with those three numbers
 * plus the silence scheduled between utterances:
 *
 *   - a question lifts at the end, a statement settles;
 *   - a short sentence is said a little quicker, a long one a little slower;
 *   - a figure-heavy sentence slows down, because numbers are what a listener
 *     needs a beat to follow;
 *   - the gap after a sentence varies by a few tens of milliseconds, so the
 *     rhythm never lands on the same grid twice.
 *
 * Everything here is pure and deterministic: same sentence, same index, same
 * plan. That is what lets test/voice-prosody.test.mjs pin the behaviour, and it
 * keeps the variation musical rather than random noise.
 */

/** How far the prosody may drift from the reader's chosen speed, either way.
 * It is deliberately narrow: the pace the reader picked is applied on top, so a
 * wide drift here would be a second, invisible speed control. */
const RATE_MIN = 0.94;
const RATE_MAX = 1.06;
/** What voice-engine.js accepts from its speed control. A product outside this
 * would be clamped by the engine anyway, and a reader who chose 0.8 would hear
 * 0.86 — a control doing less than it says. */
const ENGINE_RATE_MIN = 0.8;
const ENGINE_RATE_MAX = 1.25;
const PITCH_MIN = 0.94;
const PITCH_MAX = 1.10;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** A stable small offset in [-1, 1] for one index — rhythm, not randomness. */
function wobble(index, salt = 0) {
  const x = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/**
 * The plan for one unit from voice-clean's prepare().
 *
 *   unit    { text, index, last, question, exclaim }
 *   options { pace, warmth, newParagraph }
 *
 * Returns { rate, pitch, volume, pauseAfter, leadIn, emphasis } where the
 * pauses are milliseconds of silence the player schedules.
 */
export function planFor(unit, options = {}) {
  const text = String(unit?.text || '');
  const index = Number(unit?.index) || 0;
  const pace = clamp(Number(options.pace) || 1, 0.7, 1.3);
  const warmth = clamp(Number(options.warmth) || 0, 0, 1);

  let rate = 1;
  let pitch = 1;
  let pauseAfter = 260;
  let leadIn = 0;

  // Sentence type is the strongest signal there is.
  if (unit?.question) { pitch += 0.06; rate -= 0.02; pauseAfter = 340; }
  else if (unit?.exclaim) { pitch += 0.04; rate += 0.02; pauseAfter = 300; }

  // Length: people hurry a short line and slow down through a long one.
  const length = text.length;
  if (length < 35) rate += 0.03;
  else if (length > 200) rate -= 0.04;

  // Figures and dates need a beat to land.
  const figures = (text.match(/\d/g) || []).length;
  if (figures >= 4) { rate -= 0.05; pauseAfter += 40; }

  // A heading or a fragment ("History", "Types of Vedas") is a beat, not a
  // sentence: short, level, followed by a clear pause.
  if (length < 60 && !/[.!?\u0964]$/.test(text)) { rate += 0.02; pauseAfter = 220; }

  // Warmth lifts pitch slightly; it is what separates a helpful voice from a
  // station announcement.
  pitch += warmth * 0.03;

  // Rhythm: a few tens of milliseconds either way, never enough to sound
  // erratic.
  pauseAfter += Math.round(wobble(index, 1) * 45);
  rate += wobble(index, 2) * 0.015;

  // A new paragraph gets air before it.
  if (options.newParagraph && index > 0) { pauseAfter += 120; leadIn = 60; }

  if (unit?.last) pauseAfter = 120;

  return {
    // Clamp the drift, then the product: the reader's pace survives intact and
    // only the sentence-to-sentence variation is bounded.
    rate: clamp(clamp(rate, RATE_MIN, RATE_MAX) * pace, ENGINE_RATE_MIN, ENGINE_RATE_MAX),
    pitch: clamp(pitch, PITCH_MIN, PITCH_MAX),
    volume: 1,
    pauseAfter: Math.max(60, pauseAfter),
    leadIn: Math.max(0, leadIn),
    // Sentences that carry a figure or a name are the ones worth a touch more
    // energy; the player uses this to nudge pitch, nothing else.
    emphasis: figures > 0 || /[A-Z][a-z]{3,}/.test(text) ? 0.5 : 0,
  };
}

/**
 * The plan for a whole answer, so a caller can see the shape before speaking.
 *
 * `paragraphStarts` is the set of unit indexes that begin a new paragraph; the
 * engine passes it through from the cleaner, which is the only place that knows
 * where the breaks were.
 */
export function planAll(units, options = {}) {
  const starts = options.paragraphStarts instanceof Set ? options.paragraphStarts : new Set();
  return (units || []).map((unit, index) => planFor(unit, {
    ...options,
    newParagraph: starts.has(index),
  }));
}

/**
 * Whether a chunk is worth speaking at all.
 *
 * "(code block)" and "History" are fine; a line of punctuation, a table rule or
 * a single character is not, and speaking it costs a second of the reader's
 * time for nothing.
 */
export function worthSpeaking(text) {
  // Devanagari vowel signs are combining marks, not letters: without \p{M},
  // "हाँ" strips down to one character and a real Hindi word is dropped.
  const clean = String(text || '').replace(/[^\p{L}\p{N}\p{M}]/gu, '');
  return clean.length >= 2;
}
