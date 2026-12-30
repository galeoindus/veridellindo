/* The Amigo mascot, the self-hosted reading font and the GSAP motion layer.
 *
 * These are the three additions of the 7.3 polish pass. Each one is checked as
 * data — the file exists, the page uses it, the safety guards are in the code —
 * so a later edit cannot quietly drop them.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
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

test('the Amigo mascot is a small self-contained SVG', () => {
  const path = join(ROOT, 'assets/img/brand/amigo-mascot.svg');
  assert.ok(existsSync(path), 'the mascot SVG is missing');
  const svg = readFileSync(path, 'utf8');
  assert.ok(svg.length < 20000, 'the mascot SVG is too heavy to ship inline');
  assert.match(svg, /viewBox="0 0 120 120"/);
  assert.match(svg, /role="img"/);
  assert.match(svg, /aria-label="Amigo/);
  assert.doesNotMatch(svg, /<image\b/, 'the mascot must not embed a raster image');
  assert.doesNotMatch(svg, /href="https?:/, 'the mascot must not load anything external');
  assert.match(svg, /prefers-reduced-motion:\s*reduce/, 'the mascot animation has no reduced-motion guard');
  assert.match(svg, /@keyframes amigo-bob/);
});

test('the mascot is used in the Amigo welcome panel and the home promo card', () => {
  const chat = read('amigo/index.html');
  const app = read('amigo/app.js');
  const home = read('assets/js/reconstruction/app.js');
  for (const [name, source] of [['amigo/index.html', chat], ['amigo/app.js', app], ['home app.js', home]]) {
    assert.match(source, /\/assets\/img\/brand\/amigo-mascot\.svg/, `${name} does not use the mascot`);
  }
  for (const tag of (chat.match(/<img\b[^>]*amigo-mascot[^>]*>/g) || [])) {
    assert.match(tag, /\balt=""/, 'the decorative mascot needs an empty alt');
    assert.match(tag, /\baria-hidden="true"/, 'the decorative mascot needs aria-hidden');
    assert.match(tag, /\bwidth="\d+"/, 'the mascot needs an explicit width');
    assert.match(tag, /\bheight="\d+"/, 'the mascot needs an explicit height');
  }
  assert.match(read('amigo/redesign.css'), /\.amigo-mascot\s*\{[^}]*width:\s*92px/s);
});

test('the reading serif is self-hosted and declared with font-display', () => {
  const css = read('assets/css/reconstruction.css');
  for (const file of ['newsreader-latin-400-normal.woff2', 'newsreader-latin-600-normal.woff2', 'newsreader-latin-700-normal.woff2', 'newsreader-latin-400-italic.woff2']) {
    assert.ok(existsSync(join(ROOT, 'assets/fonts', file)), `${file} is missing`);
    assert.ok(statSync(join(ROOT, 'assets/fonts', file)).size < 60000, `${file} is too large`);
  }
  assert.match(css, /@font-face\s*\{[^}]*font-family:\s*"Newsreader"/s);
  assert.match(css, /font-display:\s*swap/);
  assert.match(css, /--title-font:\s*"Newsreader"/);
  assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/, 'no third-party font host');
});

test('the motion layer loads GSAP locally and honours reduced motion', () => {
  for (const file of ['assets/js/vendor/gsap/gsap.min.js', 'assets/js/vendor/gsap/ScrollTrigger.min.js', 'assets/js/motion.js']) {
    assert.ok(existsSync(join(ROOT, file)), `${file} is missing`);
  }
  const motion = read('assets/js/motion.js');
  assert.match(motion, /prefers-reduced-motion:\s*reduce/, 'motion.js has no reduced-motion check');
  assert.match(motion, /if \(gsap && ScrollTrigger/, 'motion.js must bail out when GSAP is missing');
  assert.match(motion, /once:\s*true/);
  assert.doesNotMatch(motion, /cdn\.jsdelivr\.net|unpkg\.com/, 'GSAP must be self-hosted, not fetched from a CDN');
  assert.match(motion, /amigo-chat/, 'the chat workspace must be left alone');
});

test('every page that carries the motion layer loads it in order', () => {
  let counted = 0;
  for (const page of pages()) {
    const html = read(page);
    if (page === 'amigo/index.html') {
      assert.ok(!html.includes('motion.js'), 'the chat workspace does not load the motion layer');
      continue;
    }
    const gsap = html.indexOf('/assets/js/vendor/gsap/gsap.min.js');
    const trigger = html.indexOf('/assets/js/vendor/gsap/ScrollTrigger.min.js');
    const motion = html.indexOf('/assets/js/motion.js');
    assert.ok(gsap > -1 && trigger > -1 && motion > -1, `${page} is missing the motion scripts`);
    assert.ok(gsap < trigger && trigger < motion, `${page} loads the motion scripts out of order`);
    counted += 1;
  }
  assert.ok(counted >= 30, 'the motion layer should reach every page but the chat');
});
