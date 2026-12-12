import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const css = readFileSync(join(ROOT, 'assets/css/reconstruction.css'), 'utf8');
const parser = readFileSync(join(ROOT, 'assets/js/parse.js'), 'utf8');
const answerUi = readFileSync(join(ROOT, 'assets/js/answerui.js'), 'utf8');
const generator = readFileSync(join(ROOT, 'scripts/gen_articles.py'), 'utf8');

test('static and live reference lists use circular numbered badges', () => {
  assert.match(css, /\.reference-list\s*>\s*li::before\s*\{[\s\S]*?content:\s*counter\(ref\)[\s\S]*?border-radius:\s*50%/);
  assert.match(css, /\.reference-list\s*\{[^}]*counter-reset:\s*ref/s);
  assert.match(css, /\.reference-list\s*>\s*li\s*\{[^}]*counter-increment:\s*ref/s);
});

test('live article reader keeps citation markers linked to reference anchors', () => {
  assert.ok(parser.includes("a.setAttribute('href', `#${mapped.kind === 'note' ? 'note' : 'ref'}-${mapped.value}`);"));
  assert.match(answerUi, /el\('ol', \{ class: 'reference-list' \}\)/);
  assert.match(answerUi, /id: `ref-\$\{i \+ 1\}`/);
});

test('all published article citations still point to existing reference entries', () => {
  const dir = join(ROOT, 'articles');
  const pages = readdirSync(dir, { withFileTypes: true }).filter(x => x.isDirectory());
  assert.ok(pages.length >= 13);
  for (const page of pages) {
    const html = readFileSync(join(dir, page.name, 'index.html'), 'utf8');
    const refs = new Set([...html.matchAll(/id="ref-(\d+)"/g)].map(m => m[1]));
    const cited = [...new Set([...html.matchAll(/href="#ref-(\d+)"/g)].map(m => m[1]))];
    assert.ok(cited.length, page.name + ': no inline citations found');
    assert.deepEqual(cited.filter(n => !refs.has(n)), [], page.name + ': dangling citations');
  }
});

test('article generator retains numbered references and shared reference-list class', () => {
  assert.match(generator, /<li id="\{element_id\}">/);
  assert.ok(generator.includes('reference_markup(record, f"ref-{i+1}")'));
});
