/* One indigo system across the site.
 *
 * 31 December 2026: the palette had drifted — the Amigo token file, the Amigo
 * redesign block, the Research Desk skin and a few leftover gradient colours
 * still carried other indigos, a cream skin and an old teal. These checks hold
 * the single palette: the same indigo values in every stylesheet, the brand
 * mark in every footer, the Amigo launcher on every page, and the motion layer
 * wired the same way everywhere.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

function pages(dir = ROOT, out = []) {
  for (const entry of readdirSync(dir)) {
    if (['node_modules', '.git', '.wrangler'].includes(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) pages(full, out);
    else if (full.endsWith('.html')) out.push(relative(ROOT, full).split('\\').join('/'));
  }
  return out;
}

test('the indigo palette is the one palette in every stylesheet', () => {
  const reconstruction = read('assets/css/reconstruction.css');
  const tokens = read('assets/css/design/tokens.css');
  const amigo = read('amigo/redesign.css');
  const research = read('assets/css/research-chat.css');

  /* reconstruction.css is the source of the palette. */
  assert.match(reconstruction, /--accent: #2f2b69;/);
  assert.match(reconstruction, /--surface-soft: #efeef8;/);
  assert.match(reconstruction, /--teal: #398151;/);
  assert.match(reconstruction, /--text: #191636;/);

  /* Amigo's token file and its chat skin carry the same values. */
  assert.match(tokens, /--vd-accent: #2f2b69;/);
  assert.match(tokens, /--vd-accent-soft: #efeef8;/);
  assert.match(tokens, /--vd-ink: #191636;/);
  assert.match(amigo, /--amigo-accent: #2f2b69;/);
  assert.match(amigo, /--amigo-page: #f3f2f2;/);
  assert.match(amigo, /--amigo-cyan: #398151;/);

  /* The Research Desk no longer runs a cream-and-green skin. */
  assert.match(research, /#research-app \{\s*--bg: #f3f2f2;/);
  assert.match(research, /--accent: #2f2b69;/);
  assert.doesNotMatch(research, /--bg: #f4efe6/);
  assert.doesNotMatch(research, /--accent: #d0926c/);
});

test('the old Aurora and navy colours are gone from the shared stylesheet', () => {
  const css = read('assets/css/reconstruction.css');
  for (const hex of ['#315ed8', '#6950d7', '#139d9d', '#7252da', '#9db6ff', '#258eac', '#7653e8']) {
    assert.equal(css.includes(hex), false, `${hex} is a colour from the retired Aurora palette`);
  }
  assert.equal(/rgba\(118,139,250/.test(css), false, 'the blue corner glow is back');
  assert.equal(/rgba\(71,207,195/.test(css), false, 'the teal corner glow is back');
});

test('the light theme declares the whole --im-* family the Research Desk reads', () => {
  const brand = read('assets/css/brand-refresh.css');
  const light = brand.slice(brand.indexOf('html[data-theme="light"] {'), brand.indexOf('}', brand.indexOf('html[data-theme="light"] {')));
  for (const token of ['--im-bg', '--im-surface', '--im-surface-2', '--im-text', '--im-muted', '--im-faint', '--im-warm']) {
    assert.ok(light.includes(token), `${token} is missing from the light theme`);
  }
});

test('every page carries the brand mark in its header and footer, and the Amigo launcher', () => {
  for (const page of pages()) {
    const html = read(page);
    if (page === 'amigo/index.html') continue;
    assert.match(html, /class="brand-mark"/, `${page} header has no brand mark`);
    assert.match(html, /class="footer-brand"><svg class="vd-mark"[\s\S]{0,200}<use href="#vd-mark"|main-footer"><span><svg class="vd-mark"[\s\S]{0,200}<use href="#vd-mark"/, `${page} footer has no brand mark`);
    assert.match(html, /class="amigo-launcher"/, `${page} has no Amigo launcher`);
    assert.match(html, /launcher-drag\.js/, `${page} does not load the launcher drag script`);
  }
});

test('the motion layer arms the hero and the counters after boot, and marks the scrolled header', () => {
  const motion = read('assets/js/motion.js');
  assert.match(motion, /const armHero = \(\) =>/, 'the hero is animated only once at load again');
  assert.match(motion, /const armCounters = \(root\) =>/, 'the counters are not re-armed for rendered content');
  assert.match(motion, /classList\.toggle\('is-scrolled'/, 'the masthead no longer reacts to scroll');
  assert.match(read('assets/css/reconstruction.css'), /\.site-header\.is-scrolled \{/);
  assert.match(motion, /wiki-prose figure/, 'article figures are not revealed');
});
