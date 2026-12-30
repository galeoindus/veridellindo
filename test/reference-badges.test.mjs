/* The reference list contract.
 *
 * The badge used to be CSS generated content: `.reference-list > li::before
 * { content: counter(ref) }`, with `counter-reset: ref` declared on
 * `.wiki-prose .reference-list`. The list is rendered in .article-endmatter —
 * a sibling of .wiki-prose — so the reset never matched, the counter never
 * existed and every badge read "0" on all 22 article pages and in the live
 * reader. A screen reader never heard the number either: generated content is
 * not part of the accessible name.
 *
 * The number is now real text in the item (span.ref-num), the same in the
 * static pages, the live reader and Amigo's answer view. These tests check
 * that contract in the markup, so a selector can never silently unnumber a
 * list again.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const css = readFileSync(join(ROOT, 'assets/css/reconstruction.css'), 'utf8');
const parser = readFileSync(join(ROOT, 'assets/js/parse.js'), 'utf8');
const reader = readFileSync(join(ROOT, 'assets/js/reconstruction/app.js'), 'utf8');
const answerUi = readFileSync(join(ROOT, 'assets/js/answerui.js'), 'utf8');
const generator = readFileSync(join(ROOT, 'scripts/gen_articles.py'), 'utf8');
const frame = readFileSync(join(ROOT, 'scripts/article_frame.py'), 'utf8');

const pages = readdirSync(join(ROOT, 'articles'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => ({ name: entry.name, html: readFileSync(join(ROOT, 'articles', entry.name, 'index.html'), 'utf8') }));

test('the reference badge is text in the item, not a CSS counter', () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(code, /counter\s*\(\s*ref\s*\)/, 'the badge must not come from counter(ref) again');
  assert.doesNotMatch(code, /counter-reset\s*:\s*ref\b/, 'a scoped counter is what broke the numbering');
  assert.doesNotMatch(code, /counter-increment\s*:\s*ref\b/);
  assert.match(code, /\.reference-list \.ref-num\s*\{[^}]*border-radius:\s*999px/s, 'the number span carries the badge style');
  assert.match(code, /\.reference-list > li\s*\{[^}]*grid-template-columns:\s*auto minmax\(0,\s*1fr\)/s,
    'the badge column sizes to its content so 3-digit numbers never overflow');
  assert.match(code, /\.reference-list \.ref-num\s*\{[^}]*border:\s*1px solid #8a8580/s, 'badge ring has 3:1 contrast');
  assert.match(code, /html\[data-theme="dark"\] \.reference-list \.ref-num\s*\{[^}]*border-color:\s*#77746a/s);
  assert.match(code, /\.reference-list > li:target,\s*\.reference-list > li:focus\s*\{/);
  assert.match(code, /@media print\s*\{[\s\S]*?\.reference-list \.ref-num/s, 'printed articles keep a visible badge ring');
});

test('every published article numbers its reference rows in the markup', () => {
  assert.ok(pages.length >= 22, 'all 22 published articles are checked');
  for (const { name, html } of pages) {
    for (const kind of ['ref', 'note']) {
      const rows = [...html.matchAll(new RegExp(`<li id="${kind}-(\\d+)" role="listitem"><span class="ref-num">(\\d+)</span><span class="ref-text">`, 'g'))];
      if (kind === 'note' && !rows.length) continue;
      assert.ok(rows.length, `${name}: no numbered ${kind} rows`);
      for (const [, id, shown] of rows) {
        assert.equal(shown, id, `${name}: ${kind}-${id} shows the number ${shown}`);
      }
    }
    const numbered = (html.match(/class="ref-num"/g) || []).length;
    const items = (html.match(/<li id="(?:ref|note)-\d+"/g) || []).length;
    assert.equal(numbered, items, `${name}: every reference item carries its number`);
    assert.match(html, /<section id="references" aria-labelledby="references-heading"><h2 id="references-heading">References<\/h2>/);
    assert.match(html, /<ol class="reference-list" role="list">/);
  }
});

test('every back link points at a marker id that exists, and every marker id at an entry', () => {
  for (const { name, html } of pages) {
    const entries = new Set([...html.matchAll(/<li id="(ref|note)-(\d+)"/g)].map((m) => `${m[1]}-${m[2]}`));
    const markers = [...html.matchAll(/id="cite-(ref|note)-(\d+)"/g)].map((m) => `${m[1]}-${m[2]}`);
    const backs = [...html.matchAll(/class="ref-back" href="#cite-(ref|note)-(\d+)"/g)].map((m) => `${m[1]}-${m[2]}`);
    assert.ok(markers.length, `${name}: no marker ids`);
    for (const key of markers) assert.ok(entries.has(key), `${name}: marker id cite-${key} has no entry`);
    for (const key of backs) assert.ok(markers.includes(key), `${name}: back link cite-${key} has no marker`);
    assert.equal(new Set(markers).size, markers.length, `${name}: a marker id is used twice`);
  }
});

test('the live reader renders numbered rows with roles and a back link', () => {
  const fn = reader.slice(reader.indexOf('function makeEndmatter'), reader.indexOf('function articleViewKey'));
  assert.match(fn, /num\.className = 'ref-num'/);
  assert.match(fn, /num\.textContent = String\(n\)/);
  assert.match(fn, /list\.setAttribute\('role', 'list'\)/);
  assert.match(fn, /li\.setAttribute\('role', 'listitem'\)/);
  assert.match(fn, /h\.id = `\$\{id\}-heading`/);
  assert.match(fn, /section\.setAttribute\('aria-labelledby', h\.id\)/);
  assert.match(fn, /back\.href = `#cite-\$\{prefix\}-\$\{n\}`/);
  assert.match(reader, /makeEndmatter\(references, notes, wikiUrl, prose\)/, 'the endmatter needs the prose to check the marker exists');
});

test('parse.js gives the first marker of each entry an id and never numbers an empty entry', () => {
  assert.match(parser, /a\.id = nth === 1 \? `cite-\$\{key\}` : `cite-\$\{key\}-\$\{nth\}`/);
  assert.match(parser, /if \(!text\.trim\(\)\) return;/);
  assert.match(parser, /const same = seenText\.get\(key\);/);
  assert.match(parser, /notes: root\.notes \|\| \[\],/);
  assert.doesNotMatch(parser, /a\[href\^="#cite_ref"\]/, 'a cite_ref href never resolves to a reference item');
});

test('Amigo answer references are numbered rows with list roles', () => {
  assert.match(answerUi, /class: 'ref-num', text: String\(i \+ 1\)/);
  assert.match(answerUi, /role: 'list'/);
  assert.match(answerUi, /role: 'listitem'/);
  assert.match(answerUi, /t\('notes'\)/);
});

test('the generator and the frame emit the same numbered markup', () => {
  assert.match(generator, /<span class="ref-num">\{number\}<\/span>/);
  assert.match(generator, /role="listitem"/);
  assert.match(generator, /<ol class="reference-list" role="list">/);
  assert.match(generator, /a\["id"\] = f"cite-\{prefix\}-\{n\}"/);
  assert.match(frame, /<section id="\{section_id\}" aria-labelledby="\{section_id\}-heading">/);
});

test('all published article citations still point to existing reference entries', () => {
  for (const { name, html } of pages) {
    const refs = new Set([...html.matchAll(/id="ref-(\d+)"/g)].map((m) => m[1]));
    const cited = [...new Set([...html.matchAll(/href="#ref-(\d+)"/g)].map((m) => m[1]))];
    assert.ok(cited.length, `${name}: no inline citations found`);
    assert.deepEqual(cited.filter((n) => !refs.has(n)), [], `${name}: dangling citations`);
  }
});

test('article generator retains numbered references and the shared reference-list class', () => {
  assert.match(generator, /<li id="\{html\.escape\(element_id, quote=True\)\}" role="listitem">/);
  assert.ok(generator.includes('reference_markup(record, f"ref-{i+1}")'));
  assert.match(generator, /class="reference-list" role="list"/);
});
