/* Phase 3 — the chat layout contract.
 *
 * These are source-level assertions: they check that one owner exists for each
 * region and that the responsive contract is written down. They do not replace
 * the browser geometry check in scripts/amigo-layout-check.mjs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../amigo/app.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../amigo/index.html', import.meta.url), 'utf8');
const boot = readFileSync(new URL('../amigo/boot.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../amigo/app.js', import.meta.url), 'utf8');
const redesign = readFileSync(new URL('../amigo/redesign.css', import.meta.url), 'utf8');
const articleCss = readFileSync(new URL('../assets/css/reconstruction.css', import.meta.url), 'utf8');

test('the geometry tokens are declared once, in the tokens layer', () => {
  for (const token of ['--amigo-shell-max', '--amigo-sidebar-width', '--amigo-drawer-width',
    '--amigo-content-max', '--amigo-page-gutter', '--amigo-mobile-gutter',
    '--amigo-header-min', '--amigo-viewport-height']) {
    assert.ok(css.includes(token), `${token} is not declared`);
  }
});

test('the stream is the only vertical scroller and may shrink', () => {
  const rule = css.slice(css.indexOf('body.amigo-chat #chat'), css.indexOf('body.amigo-chat #chat') + 420);
  assert.match(rule, /min-height: 0/);
  assert.match(rule, /overflow-y: auto/);
  assert.match(rule, /overflow-x: hidden/);
});

test('the shell owns the viewport and the app is a flex column', () => {
  assert.match(css, /body\.amigo-chat \.shell \{[^}]*grid-template-columns: var\(--amigo-sidebar-width\)/s);
  assert.match(css, /body\.amigo-chat \.app \{[^}]*flex-direction: column/s);
});

test('the composer sits in flow at the message measure', () => {
  assert.match(css, /body\.amigo-chat \.composer,[\s\S]{0,200}max-width: var\(--amigo-content-max\)/);
});

test('the drawer and scrim use the Phase 2 stacking tokens', () => {
  assert.match(css, /#side \{[\s\S]{0,300}z-index: var\(--z-drawer/);
  assert.match(css, /\.scrim \{ position: fixed; inset: 0; z-index: var\(--z-scrim/);
});

test('the documented breakpoints exist', () => {
  for (const bp of ['max-width: 1024px', 'min-width: 861px', 'max-width: 860px', 'max-width: 560px']) {
    assert.ok(css.includes(bp), `${bp} is not declared`);
  }
});

test('the element IDs the app depends on are unchanged', () => {
  for (const id of ['id="chat"', 'id="side"', 'id="btnMenu"', 'id="scrim"']) {
    assert.ok(html.includes(id), `${id} is missing from the page`);
  }
});

test('boot.js no longer owns theme state', () => {
  assert.ok(!/amigo2_settings/.test(boot), 'boot.js still reads the old settings store');
  assert.ok(!/#btnTheme/.test(boot), 'boot.js still registers a theme button handler');
  assert.ok(/data-open-settings/.test(boot), 'the settings opener delegate was removed');
});

test('the data-card table scrolls inside its own region', () => {
  assert.match(app, /datacard__table-scroll/);
  assert.match(app, /setAttribute\("role", "region"\)/);
  // the restored card is built with DOM calls: no HTML string reaches it
  const restore = app.slice(app.indexOf('function renderDataCard'), app.indexOf('function renderMsg'));
  assert.ok(restore.length > 200, 'renderDataCard not found');
  assert.ok(!/\.innerHTML\s*=/.test(restore), 'renderDataCard still assigns HTML');
});


test('the Amigo welcome state offers three examples, not a repeated feature catalogue', () => {
  const hero = app.slice(app.indexOf('function showHero()'), app.indexOf('function renderAll()'));
  assert.equal((hero.match(/class=\"gcard\"/g) || []).length, 3);
  assert.match(hero, /Example questions/);
  assert.doesNotMatch(hero, /Analyse my data|Build a presentation|A\/B test result/);
});

test('the composer is in normal flow and replies never force focus back to it', () => {
  assert.match(redesign, /body\.amigo-chat \.composer \{[^}]*position: relative/s);
  assert.doesNotMatch(redesign, /body\.amigo-chat \.composer \{[^}]*position: fixed/s);
  assert.equal((app.match(/inputEl\.focus\(\)/g) || []).length, 1, "only the explicit voice-input path may focus the composer");
  assert.match(app.slice(app.indexOf("rec.onresult ="), app.indexOf("/* One control, one behaviour.")), /inputEl\.focus\(\)/);
  assert.doesNotMatch(boot, /box\.focus\(\)/);
});

test('fetched article links stay blue and clickable without underlines', () => {
  const prose = articleCss.slice(articleCss.indexOf('/* Fetched article links'), articleCss.indexOf('.wiki-prose sup'));
  assert.match(prose, /color: #315ed8/);
  assert.match(prose, /font-weight: 650/);
  assert.match(prose, /text-decoration: none/);
  assert.match(prose, /:focus-visible/);
  /* #4267db measured 4.35:1 on the #efeef8 related-topic chips and failed the
     axe colour-contrast sweep, so the link blue must stay at 4.5:1 or darker
     and the dark theme needs its own light blue. */
  assert.match(prose, /html\[data-theme="dark"\] \.wiki-prose a/);
});


test('the initial screen and runtime welcome use the same example prompts', () => {
  const prompts = [
    'What causes the Northern Lights?',
    'Compare solar and wind energy.',
    'What has changed in AI research this week?',
  ];
  for (const prompt of prompts) {
    assert.ok(html.includes(`data-prompt="${prompt}"`), `static welcome misses ${prompt}`);
    assert.ok(app.includes(`data-prompt="${prompt}"`), `runtime welcome misses ${prompt}`);
  }
  assert.equal((html.match(/class="gcard"/g) || []).length, 3);
});

test('article-card actions are direct click targets without detached arrow glyphs', () => {
  assert.doesNotMatch(articleCss, /\.topic-card::after/);
  const appSource = readFileSync(new URL('../assets/js/reconstruction/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(appSource, /round arrow button/);
});

test('the settings heading icon has a size of its own', () => {
  /* The heading carries an inline SVG with only a viewBox. With no width or
     height rule the browser stretched it to the full dialog width — a 310px
     sliders graphic above "Settings" — which pushed the rest of the dialog
     off the screen. */
  assert.match(html, /<svg class="modal-ic"/);
  const rule = redesign.slice(redesign.indexOf('.modal-ic'), redesign.indexOf('.modal-ic') + 220);
  assert.match(rule, /width: 20px/);
  assert.match(rule, /height: 20px/);
});
