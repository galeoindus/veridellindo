/* Veridellindo — reading our own HTML without a regular expression.
 *
 * Three build scripts strip tags from HTML this repository generated, and each
 * did it with a regular expression: `/<script[\s\S]*?<\/script>/` and then
 * `/<[^>]+>/`. A regular expression cannot do that job correctly. It cannot
 * tell a `>` inside an attribute value from the end of a tag, it cannot tell
 * `<script>` from the same text inside a comment, and it does not know that
 * the contents of a `<script>` or `<style>` element are text rather than
 * markup — which is how `<style>` ended up in library.json as a section of an
 * article. CodeQL reports the pattern as "Bad HTML filtering regexp" for
 * exactly this reason.
 *
 * What follows is the small part of the HTML5 tokenizer those scripts need:
 * scan to a `<`, read the tag and its attributes by the rules for attributes,
 * then read a raw-text element's contents by the rule for that element. No
 * dependency, no DOM, and the same answer every time.
 */

/** Elements whose contents are text, not markup, until their own close tag. */
const RAW_TEXT = new Set(['script', 'style']);

/** Named entities the articles and the site's own pages carry. */
const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', middot: '\u00b7',
  lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201C', rdquo: '\u201D',
  laquo: '\u00AB', raquo: '\u00BB', copy: '\u00A9', reg: '\u00AE',
  deg: '\u00B0', times: '\u00D7', divide: '\u00F7', plusmn: '\u00B1',
  frac12: '\u00BD', frac14: '\u00BC', frac34: '\u00BE', euro: '\u20AC',
  pound: '\u00A3', yen: '\u00A5', rupee: '\u20B9', thinsp: ' ', ensp: ' ', emsp: ' ',
};

/**
 * Decode the entities an article can carry, in one pass.
 *
 * One pass, because a chain decodes twice: `&amp;lt;` is an article spelling
 * out `&lt;`, and a chain turns it into a real `<`.
 */
export function decodeEntities(value) {
  return String(value ?? '').replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z][a-z0-9]*));/gi, (match, dec, hex, name) => {
    if (dec) {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    if (hex) {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    const named = ENTITIES[String(name).toLowerCase()];
    return named === undefined ? match : named;
  });
}

/**
 * Read the tag that starts at `start`, or null when the `<` is just a `<`.
 *
 * Attributes are read with quote tracking, so `<a title="a > b">` ends at the
 * real `>`. A comment is skipped whole: `<!-- <script> -->` is not a script.
 */
function readTag(source, start) {
  let i = start + 1;
  if (source.startsWith('<!--', start)) {
    const close = source.indexOf('-->', i + 3);
    return { name: '!--', closing: false, comment: true, end: close < 0 ? source.length : close + 3, attrsEnd: i };
  }
  if (source[i] === '!') {
    const close = source.indexOf('>', i);
    return { name: '!', closing: false, comment: true, end: close < 0 ? source.length : close + 1, attrsEnd: i };
  }
  let closing = false;
  if (source[i] === '/') { closing = true; i += 1; }
  if (!/[a-zA-Z]/.test(source[i] || '')) return null;
  const nameStart = i;
  while (i < source.length && /[a-zA-Z0-9:-]/.test(source[i])) i += 1;
  const name = source.slice(nameStart, i).toLowerCase();
  const attrsEnd = i;
  let quote = '';
  while (i < source.length) {
    const ch = source[i];
    if (quote) { if (ch === quote) quote = ''; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '>') return { name, closing, comment: false, end: i + 1, attrsEnd };
    i += 1;
  }
  return { name, closing, comment: false, end: source.length, attrsEnd };
}

/** Where a raw-text element ends: the index just past its own close tag. */
function endOfRawText(source, from, name) {
  const lower = source.toLowerCase();
  const needle = `</${name}`;
  let at = lower.indexOf(needle, from);
  while (at >= 0) {
    const after = source[at + needle.length] || '';
    if (after === '' || after === '>' || after === '/' || /\s/.test(after)) {
      const gt = source.indexOf('>', at);
      return { bodyEnd: at, end: gt < 0 ? source.length : gt + 1 };
    }
    at = lower.indexOf(needle, at + needle.length);
  }
  return { bodyEnd: source.length, end: source.length };
}

/**
 * The text of an HTML document: tags gone, entities decoded, and the contents
 * of `<script>` and `<style>` dropped rather than read as prose.
 */
export function htmlToText(html) {
  const source = String(html ?? '');
  const out = [];
  let i = 0;
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt < 0) { out.push(source.slice(i)); break; }
    out.push(source.slice(i, lt));
    const tag = readTag(source, lt);
    if (!tag) { out.push('<'); i = lt + 1; continue; }
    out.push(' ');
    if (!tag.closing && RAW_TEXT.has(tag.name)) i = endOfRawText(source, tag.end, tag.name).end;
    else i = tag.end;
  }
  return decodeEntities(out.join(''));
}

/**
 * Every `<script>` element, as `{ attrs, body }`.
 *
 * `attrs` is the attribute text between the element name and its `>`, and
 * `body` is what sits between the tags — the two things the CSP audit reads.
 * A `<script>` written inside a comment is not an element and is not returned.
 */
export function scriptElements(html) {
  const source = String(html ?? '');
  const found = [];
  let i = 0;
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt < 0) break;
    const tag = readTag(source, lt);
    if (!tag) { i = lt + 1; continue; }
    if (tag.closing || tag.comment || tag.name !== 'script') { i = tag.end; continue; }
    const close = endOfRawText(source, tag.end, 'script');
    found.push({ attrs: source.slice(tag.attrsEnd, Math.max(tag.attrsEnd, tag.end - 1)), body: source.slice(tag.end, close.bodyEnd) });
    i = close.end;
  }
  return found;
}
