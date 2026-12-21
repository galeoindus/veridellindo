/* Veridellindo — turning a written answer into something a person can read out.
 *
 * Every voice feature on the site runs through this module first. A chat answer
 * is not speech-ready text: it carries Markdown, numbered citations, URLs,
 * tables, code and figures like "₹1,20,000" or "23 Aug 2023". Read verbatim by a
 * synthesiser, that produces the flat, robotic recital the voice work exists to
 * avoid — the failure the architecture report calls "a flat AI".
 *
 * Three jobs, all pure functions so they can be tested without a browser:
 *
 *   speakable(text)   Markdown and citations out, natural prose in.
 *   sentences(text)   Cut into the units a voice actually pauses between.
 *   scriptOf(text)    Devanagari, Latin or mixed, so the right language tag is
 *                     chosen per sentence rather than per page.
 *
 * Nothing here guesses at meaning. Where a rule could change what the reader
 * hears (an abbreviation, a currency, a date), it is written down and pinned by
 * a test in test/voice-clean.test.mjs.
 */

/** Devanagari block, and the danda that ends a Hindi sentence. */
const DEVANAGARI = /[\u0900-\u097F]/;
const LATIN = /[A-Za-z]/;
/* The Indic scripts this site publishes, and the tag a synthesiser needs for
 * each. Bengali and Assamese share a block; bn-IN is the tag both providers
 * accept, so that is the one used. */
const SCRIPT_LANGS = [
  [/[\u0980-\u09FF]/g, 'bn-IN'],
  [/[\u0A00-\u0A7F]/g, 'pa-IN'],
  [/[\u0A80-\u0AFF]/g, 'gu-IN'],
  [/[\u0B00-\u0B7F]/g, 'or-IN'],
  [/[\u0B80-\u0BFF]/g, 'ta-IN'],
  [/[\u0C00-\u0C7F]/g, 'te-IN'],
  [/[\u0C80-\u0CFF]/g, 'kn-IN'],
  [/[\u0D00-\u0D7F]/g, 'ml-IN'],
];

/** Abbreviations that end with a full stop but do not end a sentence. */
const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc', 'eg', 'ie',
  'no', 'fig', 'approx', 'est', 'inc', 'ltd', 'co', 'gov', 'gen', 'col', 'capt',
  'lt', 'cmdr', 'rev', 'hon', 'dist', 'min', 'max', 'avg', 'al',
]);

/** Month names, so 23/08/2023 is spoken as a date. */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

/** Single letters that are spoken as words, not spelled out. */
const LETTER_WORDS = { a: 'a', i: 'I' };

/**
 * Turn one Markdown answer into plain, speakable prose.
 *
 * Order matters: code and tables go before punctuation is stripped, because a
 * table row read out loud is noise and a code block read out loud is unusable.
 */
export function speakable(value) {
  let text = String(value == null ? '' : value);

  // Code and tables are shown, not read.
  text = text.replace(/```[\s\S]*?```/g, ' (code block) ');
  text = text.replace(/~~~[\s\S]*?~~~/g, ' (code block) ');
  text = text.replace(/^\s*\|.*\|\s*$/gm, ' ');

  // Links keep their label, images keep their description, bare URLs go.
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\(([^)]*)\)/g, '$1');
  text = text.replace(/<(https?:\/\/[^>]+)>/g, ' ');
  text = text.replace(/https?:\/\/\S+/g, ' ');

  // Citations: [1], [2][3], [0.1.1], [^note]. Wikipedia leaves these on almost
  // every sentence, and hearing "bracket one bracket" is the most robotic thing
  // an answer can do.
  text = text.replace(/\[\s*\d+(?:\.\d+)*\s*\]/g, '');
  text = text.replace(/\[\^[^\]]*\]/g, '');

  // Headings, list markers, emphasis, block quotes and rules.
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, '');
  text = text.replace(/^\s{0,3}>\s?/gm, '');
  text = text.replace(/^\s{0,3}(?:[-*+]|\d+[.)])\s+/gm, '');
  text = text.replace(/^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/gm, ' ');
  text = text.replace(/[*_`~]/g, '');

  // HTML that survives a Markdown pass.
  text = text.replace(/<br\s*\/?>/gi, ' ');
  text = text.replace(/<\/?(?:p|div|li|tr|td|th|h[1-6]|span|strong|em)\b[^>]*>/gi, ' ');
  /* One pass is not enough. Removing `<b>` from `<scr<b>ipt>` leaves a real
     `<script>`, so a single pass can hand back the tag it was asked to remove.
     Replacing until the string stops changing leaves no tag behind. */
  let stripped;
  do { stripped = text; text = text.replace(/<[^>]+>/g, ''); } while (text !== stripped);

  return normalise(text);
}

/** Numbers, symbols and shorthand a person would say differently. */
export function normalise(value) {
  let text = String(value == null ? '' : value);

  text = text.replace(/&/g, ' and ');
  text = text.replace(/\s+[\u2014\u2013]\s+/g, ', ');
  text = text.replace(/[\u2018\u2019]/g, "'");
  text = text.replace(/[\u201C\u201D]/g, '"');

  // Percent, degrees, currency, arithmetic.
  text = text.replace(/(\d)\s*%/g, '$1 percent');
  text = text.replace(/(\d)\s*\u00B0\s*C\b/g, '$1 degrees Celsius');
  text = text.replace(/(\d)\s*\u00B0\s*F\b/g, '$1 degrees Fahrenheit');
  // "₹1,20,000 crore" is "1,20,000 crore rupees", not "120000 rupees crore".
  text = text.replace(/\u20B9\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(crore|lakh|thousand|million|billion)?/gi,
    (m, num, unit) => (unit ? `${num.replace(/,/g, '')} ${unit.toLowerCase()} rupees` : `${num.replace(/,/g, '')} rupees`));
  text = text.replace(/\bRs\.?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(crore|lakh|thousand|million|billion)?/gi,
    (m, num, unit) => (unit ? `${num.replace(/,/g, '')} ${unit.toLowerCase()} rupees` : `${num.replace(/,/g, '')} rupees`));
  text = text.replace(/\$\s*(\d+(?:,\d+)*(?:\.\d+)?)/g, '$1 dollars');
  text = text.replace(/\u20AC\s*(\d+(?:,\d+)*(?:\.\d+)?)/g, '$1 euros');
  text = text.replace(/(\d)\s*\+\s*/g, '$1 plus ');
  text = text.replace(/\s*=\s*/g, ' equals ');

  // Ranges and scores read as words.
  text = text.replace(/(\d)\s*[\u2013\u2014-]\s*(\d)/g, '$1 to $2');
  text = text.replace(/(\d)\s*:\s*(\d)/g, '$1 to $2');

  // Common shorthand.
  // "e.g." ends in a full stop, so a trailing \b can never match after it.
  text = text.replace(/\be\.g\.\s*/gi, 'for example ');
  text = text.replace(/\bi\.e\.\s*/gi, 'that is ');
  text = text.replace(/\b(?:eg|ie)\b(?=\s)/gi, (m) => (m.toLowerCase() === 'eg' ? 'for example' : 'that is'));
  text = text.replace(/\bvs\.?\b/gi, 'versus');
  text = text.replace(/\betc\./gi, 'etcetera');
  text = text.replace(/\bapprox\./gi, 'approximately');
  text = text.replace(/\bw\/o\b/gi, 'without');
  text = text.replace(/\bw\/\b/gi, 'with');
  text = text.replace(/\b&\b/g, 'and');
  text = text.replace(/\bNo\.\s*(\d)/g, 'number $1');

  // A date written 23/08/2023 is read as a date, not as three numbers.
  text = text.replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g,
    (m, d, mo, y) => `${Number(d)} ${MONTHS[Number(mo) - 1] || mo} ${y}`);

  // A removed citation leaves "word ." behind; close the gap before punctuation.
  text = text.replace(/\s+([.,;:!?\u0964])/g, '$1');

  // Collapse the whitespace every rule above leaves behind.
  return text.replace(/[ \t\u00A0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

/** Which script a chunk is written in — the language router's input. */
export function scriptOf(value) {
  const text = String(value == null ? '' : value);
  const dev = DEVANAGARI.test(text);
  const lat = LATIN.test(text);
  if (dev && lat) return 'mixed';
  if (dev) return 'devanagari';
  if (lat) return 'latin';
  return 'unknown';
}

/**
 * The language tag to hand a synthesiser for this chunk.
 *
 * Mixed Hinglish is the common case here: a Hindi sentence carrying English
 * nouns. The dominant script decides the accent, because an en-IN voice reading
 * Devanagari is worse than a hi-IN voice reading one English word.
 */
export function langFor(value, fallback = 'en-IN') {
  const text = String(value == null ? '' : value);
  const dev = (text.match(/[\u0900-\u097F]/g) || []).length;
  const lat = (text.match(/[A-Za-z]/g) || []).length;
  /* Ten of the twelve Indian content languages are not Devanagari, and this
   * used to fall through to the en-IN default for every one of them — a
   * Bengali or Tamil article read aloud by an English voice. The script
   * decides the tag before the Devanagari/Latin comparison does. */
  for (const [pattern, tag] of SCRIPT_LANGS) {
    const hits = (text.match(pattern) || []).length;
    if (hits > dev && hits > lat) return tag;
  }
  if (!dev && !lat) return fallback;
  if (dev && !lat) return 'hi-IN';
  if (lat && !dev) return 'en-IN';
  return dev >= lat * 0.35 ? 'hi-IN' : 'en-IN';
}

const SENTENCE_END = /([.!?\u0964]+)(\s+|$)/g;

/**
 * Split prose into the units a voice pauses between.
 *
 * A full stop is not automatically a sentence end: "Dr. Kalam" and "et al. in
 * 1998" would both be cut in half. The abbreviation list is deliberately short
 * and literal — a wrong cut is worse than a long sentence.
 */
export function sentences(value, { maxChars = 320 } = {}) {
  const paragraphs = String(value == null ? '' : value)
    .replace(/\r/g, '')
    // A single newline is a line break: a heading, a list item or the end of a
    // paragraph. Each one is a place a reader would pause, so each one is its
    // own unit rather than being glued onto the next sentence.
    .split(/\n+/)
    .map((para) => para.trim())
    .filter(Boolean);

  const out = [];
  for (const para of paragraphs) out.push(...cutParagraph(para, maxChars));
  return out;
}

function cutParagraph(para, maxChars) {
  const pieces = [];
  let start = 0;
  SENTENCE_END.lastIndex = 0;
  let match;
  while ((match = SENTENCE_END.exec(para)) !== null) {
    const end = match.index + match[1].length;
    const candidate = para.slice(start, end).trim();
    if (!candidate) { start = end; continue; }
    if (endsOnAbbreviation(candidate)) continue;
    pieces.push(candidate);
    start = end;
  }
  const tail = para.slice(start).trim();
  if (tail) pieces.push(tail);

  const out = [];
  for (const piece of pieces.length ? pieces : [para]) {
    if (piece.length <= maxChars) { out.push(piece); continue; }
    // Long sentence: cut at a comma or a dash near the limit, never mid-word.
    let rest = piece;
    while (rest.length > maxChars) {
      const window = rest.slice(0, maxChars);
      const cut = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; '), window.lastIndexOf(' - '));
      const at = cut > maxChars * 0.45 ? cut + 1 : window.lastIndexOf(' ');
      const head = rest.slice(0, at > 0 ? at : maxChars).trim();
      if (!head) break;
      out.push(head);
      rest = rest.slice(head.length).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

function endsOnAbbreviation(candidate) {
  const lastWord = candidate.replace(/[.!?\u0964]+$/, '').split(/[\s(]/).pop() || '';
  const bare = lastWord.toLowerCase().replace(/\.$/, '');
  /* A lone capital is an initial ("A. P. J. Abdul Kalam"), and it comes first:
   * LETTER_WORDS lists "a" and "i" as ordinary words, so the article "a" was
   * answering this question and every initial "A." ended a sentence. */
  if (/^[A-Z]$/.test(lastWord)) return true;
  if (LETTER_WORDS[bare]) return false;
  /* A sentence ending in a year ("… landed on 23 August 2023.") is a real
   * sentence end. The old test matched any trailing digit, so on an
   * encyclopaedia — where most sentences end in a year — two sentences were
   * fused into one prosody unit. Only a decimal keeps its full stop. */
  return ABBREVIATIONS.has(bare) || /^\d+\.\d+$/.test(lastWord);
}

/**
 * One call that does the whole job: prose in, ready-to-speak units out.
 *
 * Each unit carries the language to speak it in and whether it is a question —
 * a question is where the pitch has to rise, and getting that wrong is what
 * makes a voice sound like it is reading rather than talking.
 */
export function prepare(value, { maxChars = 320 } = {}) {
  const clean = speakable(value);
  const units = sentences(clean, { maxChars });
  return units.map((text, index) => ({
    text,
    index,
    last: index === units.length - 1,
    lang: langFor(text),
    script: scriptOf(text),
    question: /[?\uFF1F]\s*$/.test(text),
    exclaim: /[!\uFF01]\s*$/.test(text),
  }));
}
