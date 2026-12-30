/* The 28 December 2026 audit — the pins for its follow-up fixes.
 *
 * 7.2.0's changelog named a set of frontend and tooling fixes that the commit
 * did not carry; they were made in 7.2.1. These are source assertions on the
 * code that holds them, in the style of the other amigo-* suites.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = read('amigo/app.js');
const chat = read('functions/api/chat.js');
const ai = read('functions/api/_ai.js');

test('a cancelled request cancels the outbound model call', () => {
  assert.match(chat, /const signal = request\.signal;/);
  assert.match(ai, /export function withTimeout\(promise, ms, label = 'model call', signal\)/);
  assert.match(ai, /AbortSignal\.any\(\[signal, AbortSignal\.timeout\(timeoutMs\)\]\)/);
  assert.match(chat, /await withTimeout\(reader\.read\(\), remaining, 'Workers AI stream', signal\)/);
  assert.match(chat, /streamOpenRouter\(env, messages, \{ maxTokens, temperature, send, signal \}\)/);
});

test('a reply that lands after a chat switch is not written into the new chat', () => {
  const fn = app.slice(app.indexOf('async function openChat(id){'), app.indexOf('async function openChat(id){') + 400);
  assert.match(fn, /if \(busy\) return;/);
});

test('read-aloud is fed only the new tail of the answer', () => {
  assert.match(app, /let voiceSpoken = 0;/);
  assert.match(app, /voiceStream\.push\(soFar\.slice\(voiceSpoken\)\);/);
  assert.match(app, /if \(finalText\) feedVoiceStream\(finalText\);/);
});

test('a factual question about a photo is not turned into image generation', () => {
  assert.match(app, /\^\\s\*\(an\?\\s\+\)\?\(image\|picture\|photo/);
});

test('the design-critique skill is entered only by an explicit review request', () => {
  /* 7.2.4 narrowed the routing: “interface”, “design” or “build” on their own
   * belong to the assistant, not to the critique skill. */
  assert.ok(app.includes('if (has(/critique (?:my |this |the )?(?:ui|ux|design|interface)|review (?:my |this |the )?(?:ui|ux|design|interface)|(?:ui|ux) audit'));
  assert.ok(!app.includes('if (has(/\\bui\\b|\\bux\\b|screenshot'), 'the broad ui word match is back');
});

test('a citation marker answers the keyboard as a button does', () => {
  assert.match(app, /marker\.addEventListener\("keydown", \(e\) => \{/);
});

test('a successful attachment open no longer claims the tab was blocked', () => {
  assert.doesNotMatch(app, /if \(!win\) announce\("Your browser blocked the new tab/);
  assert.match(app, /openDataUrlInTab\(opener\)/);
});

test('an attachment read failure is caught, not left as an unhandled rejection', () => {
  assert.match(app, /handleFiles\(fs\)\.catch\(/);
  assert.match(app, /noteError\(e, "attachment"\)/);
});

test('a no-model answer is labelled as retrieved sources, not AI', () => {
  assert.match(app, /if \(p === "no-model"\) return "Retrieved sources · no model";/);
});

test('the auto-title reads the reply it says it uses', () => {
  const hits = [...app.matchAll(/autoTitle\(curSkill\)/g)].map((m) => m.index);
  assert.ok(hits.length >= 3, `only ${hits.length} autoTitle call sites`);
  for (const at of hits) {
    const before = app.slice(Math.max(0, at - 900), at);
    assert.ok(before.includes('curHistory().push({'), 'autoTitle is called before the reply is pushed');
  }
});

test('Escape closes the tool menu, and Enter during an IME composition does not send', () => {
  assert.match(app, /const tm = \$\("#toolMenu"\);\s*\n\s*if \(tm && tm\.classList\.contains\("open"\)\)/);
  assert.match(app, /!e\.isComposing && e\.keyCode !== 229/);
});

test('"Amigo is thinking" is announced once per turn', () => {
  const hits = app.match(/announce\("Amigo is thinking"\)/g) || [];
  assert.equal(hits.length, 1, 'the announcement is made twice');
});

test('the sitemap dates a page by its last content change, not its build stamp', () => {
  const sitemap = read('scripts/gen-sitemap.mjs');
  assert.match(sitemap, /const STAMP_ONLY = /);
  assert.match(sitemap, /function contentDate\(rel\)/);
});

test('the health check reads ids, canonical and lang in either quoting style', () => {
  const health = read('scripts/health-check.mjs');
  assert.ok(health.includes('matchAll(/\\bid=["\']([^"\']+)["\']/gi)'), 'ids are not quote-tolerant');
  assert.ok(health.includes('rel=["\']canonical["\']'), 'canonical is not quote-tolerant');
});

test('the deploy workflow does not swallow a failed project create, and checks what it published', () => {
  const deploy = read('.github/workflows/deploy.yml');
  assert.doesNotMatch(deploy, /pages project create[^\n]*\|\| true/);
  assert.match(deploy, /post-deploy-check\.mjs/);
  assert.match(deploy, /cancel-in-progress: false/);
});

test('the tooling docs match what the scripts do', () => {
  assert.match(read('scripts/release.mjs'), /npm run release -- --confirm/);
  assert.match(read('scripts/back-nav-check.mjs'), /run by npm run check:browser in ci\.yml/);
  assert.match(read('scripts/translate-check.mjs'), /run by npm run check:browser in ci\.yml/);
  assert.doesNotMatch(read('scripts/gen-sitemap.mjs'), /<xhtml:link> alternates/);
  assert.doesNotMatch(read('.github/workflows/indexnow.yml'), /never fails the build/);
  assert.match(read('scripts/axe-audit.mjs'), /on the sixteen pages/);
});

test('the Ayurveda reference no longer carries the mojibake', () => {
  const html = read('articles/Ayurveda/index.html');
  assert.ok(!html.includes('Ãyurveda'), 'the mojibake is back');
  assert.ok(html.includes('Āyurveda Encyclopedia'));
});

test('the Explore list drops namespace pages in every language, not only English', () => {
  /* mostRead filtered Special:/Wikipedia:/… with an English-only regex, so on
   * every other language edition the top list carried Talk:/विशेष:/मुखपृष्ठ
   * pages that open the "article unavailable" view. */
  const api = read('assets/js/api.js');
  assert.ok(api.includes('!/:(?! )/.test(a.article.replace(/_/g, \' \'))'), 'the namespace filter is English-only');
});

test('the home page has a light --im-accent default, so --accent never depends on JS', () => {
  const brand = read('assets/css/brand-refresh.css');
  assert.match(brand, /html\[data-theme="light"\]\s*\{\s*\n\s*--im-accent: #141413;/);
});

test('the pastel corner tile on the shared cards is not suppressed', () => {
  const css = read('assets/css/reconstruction.css');
  assert.ok(!/::before \{\s*\n\s*content: none;/.test(css), 'the corner tile is turned off again');
});
