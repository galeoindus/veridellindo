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

/* A host is matched as a whole hostname, never as a substring of the file: the
 * text is cut into hostname-shaped tokens and each token is compared exactly,
 * so "fonts.gstatic.com" is caught in "https://fonts.gstatic.com/..." and a
 * look-alike such as "fonts.gstatic.com.example.net" is not mistaken for it. */
const hostTokens = (text) => String(text).toLowerCase().split(/[^a-z0-9.-]+/);
const mentionsHost = (text, host) => hostTokens(text).some((token) => token === host || token.endsWith(`.${host}`));

function pages(dir = ROOT, out = []) {
  for (const entry of readdirSync(dir)) {
    if (['node_modules', '.git', '.wrangler'].includes(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) pages(full, out);
    else if (full.endsWith('.html')) out.push(relative(ROOT, full).split('\\').join('/'));
  }
  return out;
}

test('one Amigo mascot — the robot — appears in the chat, the agent picker and the home promo card', () => {
  const chat = read('amigo/index.html');
  const app = read('amigo/app.js');
  const home = read('assets/js/reconstruction/app.js');
  assert.ok(existsSync(join(ROOT, 'assets/img/brand/amigo-agent-mascot.webp')), 'the robot mascot asset is missing');
  assert.match(chat, /\/assets\/img\/brand\/amigo-agent-mascot\.webp/);
  assert.match(app, /amigo-agent-mascot\.webp/);
  assert.match(home, /\/assets\/img\/brand\/amigo-agent-mascot\.webp/);
  assert.equal(existsSync(join(ROOT, 'assets/img/brand/amigo-mascot.svg')), false, 'the superseded vector mascot is back');
  for (const tag of (chat.match(/<img\b[^>]*amigo-agent-mascot[^>]*>/g) || [])) {
    assert.match(tag, /\balt=""/, 'the decorative mascot needs an empty alt');
    assert.match(tag, /\baria-hidden="true"/, 'the decorative mascot needs aria-hidden');
    assert.match(tag, /\bwidth="\d+"/, 'the mascot needs an explicit width');
    assert.match(tag, /\bheight="\d+"/, 'the mascot needs an explicit height');
  }
  assert.match(read('amigo/redesign.css'), /\.amigo-mascot\s*\{[^}]*width:\s*146px/s);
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
  assert.ok(!mentionsHost(css, 'fonts.googleapis.com') && !mentionsHost(css, 'fonts.gstatic.com'), 'no third-party font host');
});

test('the motion layer loads GSAP locally and honours reduced motion', () => {
  for (const file of ['assets/js/vendor/gsap/gsap.min.js', 'assets/js/vendor/gsap/ScrollTrigger.min.js', 'assets/js/motion.js']) {
    assert.ok(existsSync(join(ROOT, file)), `${file} is missing`);
  }
  const motion = read('assets/js/motion.js');
  assert.match(motion, /prefers-reduced-motion:\s*reduce/, 'motion.js has no reduced-motion check');
  assert.match(motion, /if \(gsap && ScrollTrigger/, 'motion.js must bail out when GSAP is missing');
  assert.match(motion, /once:\s*true/);
  assert.ok(!mentionsHost(motion, 'cdn.jsdelivr.net') && !mentionsHost(motion, 'unpkg.com'), 'GSAP must be self-hosted, not fetched from a CDN');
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
