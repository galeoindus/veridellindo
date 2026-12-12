/* The reference frame.
 *
 * A Wikipedia article at desktop width is three regions — navigation, contents,
 * text and tools — and the twenty-two static article pages are committed HTML,
 * so the frame has to be asserted on the pages themselves as well as in the
 * stylesheet. These tests fail if a page drifts back to the old shape, if the
 * library splits across two bundles again, or if the multimorphism presets go
 * back to the literal colours of a palette the site no longer uses.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const articleRoot = join(root, 'articles');
const articles = readdirSync(articleRoot).filter((name) => statSync(join(articleRoot, name)).isDirectory());
const read = (p) => readFileSync(join(root, p), 'utf8');
const experience = read('assets/css/experience.css');
const refine = read('assets/css/refine.css');

test('every article page carries the navigation column, search and page tools', () => {
  /* The generator re-serialises the pages, so attributes arrive in a different
   * order there than in hand-written markup. Each pattern below asserts the
   * element and its class, never the order of its attributes. */
  for (const name of articles) {
    const html = readFileSync(join(articleRoot, name, 'index.html'), 'utf8');
    for (const [label, pattern] of [
      ['navigation column', /<nav\b[^>]*class="wiki-side"/],
      ['page body wrapper', /<div\b[^>]*class="page-body"/],
      ['header search', /data-wiki-search/],
      ['appearance group', /id="wiki-display"/],
      ['frame behaviour', /assets\/js\/wiki-tools\.js/],
    ]) assert.match(html, pattern, `${name}: missing ${label}`);
    // one navigation column per page, and it closes with the page body
    assert.equal((html.match(/<nav\b[^>]*class="wiki-side"/g) || []).length, 1, `${name}: more than one navigation column`);
    assert.equal((html.match(/<div\b[^>]*class="page-body"/g) || []).length, 1, `${name}: more than one page body`);
  }
});

test('all static readers use the same two homepage design stylesheets', () => {
  const expected = ['/assets/css/brand-refresh.css', '/assets/css/reconstruction.css'];
  for (const name of articles) {
    const html = readFileSync(join(articleRoot, name, 'index.html'), 'utf8');
    const tags = [...html.matchAll(/<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*>/gi)].map(([tag]) => tag);
    const hrefs = tags.map((tag) => tag.match(/\bhref=["']([^"']+)["']/i)?.[1]?.split('?')[0]).filter(Boolean).sort();
    assert.deepEqual(hrefs, expected, name + ': all static readers must share the homepage design stylesheets');
  }
});
test('the frame declares the three regions and the breakpoints that fold them', () => {
  assert.match(experience, /--wiki-nav:\s*\d+px/);
  assert.match(experience, /--wiki-tools:\s*\d+px/);
  // the navigation column only exists where there is room for it
  assert.match(experience, /@media \(min-width: 1280px\)[\s\S]{0,900}\.page-article main#main > \.wiki-side/);
  // the tools column folds before it costs the article its measure
  assert.match(experience, /@media \(min-width: 1440px\)[\s\S]{0,400}grid-template-columns:\s*var\(--article-rail\) minmax\(0, 1fr\) var\(--wiki-tools\)/);
  // the title is set flush with the text, not with the window
  assert.match(experience, /\.page-article \.page-body > \.article-head[\s\S]{0,200}margin-inline-start:\s*calc\(var\(--article-rail\) \+ 20px\)/);
});

test('the surface presets take their face from the theme, not from a retired palette', () => {
  // Comments are allowed to name the colours they replaced; declarations are not.
  const declarations = refine.replace(/\/\*[\s\S]*?\*\//g, '');
  // the purple-black faces of the old palette, still shipped by clay and glass
  assert.ok(!/#1d1730/.test(declarations), 'the dark clay preset still hard-codes the retired purple surface');
  assert.ok(!/rgba\(25,\s*20,\s*34/.test(declarations), 'the dark glass preset still hard-codes the retired purple surface');
  assert.ok(!/#fdfbf7/.test(declarations), 'the clay preset still hard-codes a warm cream against a cool page');
  // every preset reads its face from the theme
  assert.match(declarations, /\[data-surface-style="clay"\]\s*\{[^}]*--surface-face:\s*var\(--surface/);
  assert.match(declarations, /\[data-surface-style="glass"\]\s*\{[^}]*--surface-face:\s*var\(--im-glass/);
});

test('a reader who asks for less transparency is not given a blurred page', () => {
  const block = refine.slice(refine.indexOf('@media (prefers-reduced-transparency: reduce)'));
  assert.match(block, /:root\[data-surface-style="glass"\][\s\S]{0,200}--surface-blur:\s*none/,
    'the glass preset outranks the plain :root in the reduced-transparency block');
});

test('the article panel is a reading surface and never carries the blur', () => {
  assert.match(refine, /\.page-article \.article-grid > \.panel[\s\S]{0,200}backdrop-filter:\s*none !important/);
  assert.match(refine, /:root\[data-surface-style="glass"\] \.page-article \.article-grid > \.panel[\s\S]{0,120}background-color:\s*var\(--surface\)/);
});
