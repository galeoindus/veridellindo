/* Active Credits & Sources layout regressions. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const pages = read('assets/js/views/pages.js');
const css = read('assets/css/reconstruction.css');
const visualCss = read('assets/css/visual-consistency.css');
const app = read('assets/js/reconstruction/app.js');

test('logo load listeners are registered before src and cached success is detected', () => {
  const helper = pages.slice(pages.indexOf('function watchCreditImage('), pages.indexOf('\nfunction creditsSection()'));
  assert.ok(helper.indexOf("addEventListener('load'") < helper.indexOf('image.src = src'));
  assert.ok(helper.indexOf("addEventListener('error'") < helper.indexOf('image.src = src'));
  assert.match(helper, /image\.complete && image\.naturalWidth > 0/);
});

test('loaded project logos hide fallback text, failed logos keep it', () => {
  assert.match(pages, /\(\) => frame\.classList\.add\('has-image'\)/);
  assert.match(pages, /\(\) => \{ image\.remove\(\); frame\.classList\.remove\('has-image'\); \}/);
  assert.match(css, /\.credit-logo-frame\.has-image > \.credit-logo-fallback[\s\S]*?display:\s*none\s*!important/);
  assert.match(css, /\.credit-person-card\[data-has-avatar="true"\] \.credit-person-initials[\s\S]*?display:\s*none\s*!important/);
  assert.match(css, /\.credit-logo-frame > \.credit-logo-image[\s\S]*?z-index:\s*2/);
});

test('Credits section and group wrappers are transparent; each provider/person keeps one card', () => {
  assert.match(css, /\.credits-page \.credit-section,\s*\.credits-page \.credit-stack-group\s*\{[\s\S]*?border:\s*0\s*!important[\s\S]*?background:\s*transparent\s*!important[\s\S]*?box-shadow:\s*none\s*!important/);
  assert.match(css, /\.credits-page \.credit-stack-card/);
  assert.match(css, /\.credits-page \.credit-people-grid/);
  assert.match(css, /\.credits-page \.credit-stack-grid,[\s\S]*?gap:\s*clamp\(16px, 2vw, 22px\)\s*!important/);
});

test('Sources & attribution renders separated catalogue cards with a real grid gutter', () => {
  assert.match(app, /import \{ SOURCE_LIST \} from '\.\.\/sources\.js';/);
  assert.match(app, /function renderSources\(\)[\s\S]*?source-catalog-grid/);
  assert.match(app, /Wikimedia Pageviews API/);
  assert.match(app, /Open-source software and models/);
  assert.match(app, /Hosted platforms and external services/);
  assert.match(css, /\.source-catalog-grid\s*\{[\s\S]*?gap:\s*clamp\(16px, 2\.2vw, 24px\)/);
  assert.match(css, /\.source-attribution-card\s*\{[\s\S]*?border:\s*1px solid var\(--line\)/);
});

test('site credits identify OpenRouter separately from Workers AI', () => {
  assert.match(pages, /name: 'OpenRouter'/);
  assert.match(pages, /Preferred server-side text-model gateway/);
  assert.match(pages, /Image generation remains on Workers AI/);
  assert.match(pages, /title: 'Open-source build and test tools'/);
  assert.match(pages, /name: 'Python 3'/);
  assert.match(pages, /name: 'Beautiful Soup 4'/);
  assert.match(pages, /name: 'lxml'/);
});


test('every Credits & Contributors technology item has a real logo or upstream project avatar', () => {
  const start = pages.indexOf('const CREDIT_GROUPS = [');
  const end = pages.indexOf('];', start);
  const groups = pages.slice(start, end);
  for (const name of ['Wikipedia', 'Wikidata', 'Wikimedia Commons', 'Wikimedia sister projects', 'Cloudflare Pages', 'OpenRouter', 'Cloudflare Workers AI', 'GitHub', 'Google Translate', 'MyMemory', 'Transformers.js', 'all-MiniLM-L6-v2', 'Python 3', 'Beautiful Soup 4', 'lxml', 'Git', 'Chromium', 'Node.js', 'jsdom', 'axe-core', 'sharp', 'ws']) {
    const i = groups.indexOf("name: '" + name + "'");
    assert.ok(i >= 0, 'missing credit entry: ' + name);
    const next = groups.indexOf('},', i);
    assert.match(groups.slice(i, next < 0 ? groups.length : next), /logo:/, name + ' must have a logo or upstream avatar');
  }
});

test('first release, current version and live build are presented as individual cards', () => {
  assert.ok(pages.includes("class: 'credit-fact-grid'"));
  assert.ok(pages.includes("label: 'First public release', value: 'v3.0.0'"));
  assert.ok(pages.includes("id: 'creditBuild', class: 'credit-fact-value credit-build'"));
  assert.ok(pages.includes("class: 'credit-timeline credit-timeline-grid'"));
  assert.ok(pages.includes("class: 'credit-release-card'"));
  assert.ok(css.includes('.credits-page .credit-fact-card'));
  assert.ok(css.includes('.credits-page .credit-release-card'));
});



test('Credits cards use home-style corner colour accents without changing shared card surfaces', () => {
  for (const selector of ['.credit-identity', '.credit-maker', '.credit-fact-card', '.credit-release-card', '.credit-stack-card', '.credit-person-card', '.credit-sarvam-card']) {
    assert.ok(visualCss.includes(selector), 'missing corner treatment for ' + selector);
  }
  assert.ok(visualCss.includes('radial-gradient(ellipse 145px 118px at 100% 0%'));
  assert.ok(visualCss.includes('radial-gradient(ellipse 115px 95px at 0% 100%'));
  assert.match(visualCss, /pointer-events:\s*none/);
});

test('project history uses numbered semantic release cards and verified milestone dates', () => {
  assert.ok(pages.includes("index: '01', version: 'FOUNDATION', date: '20 October 2026'"));
  assert.ok(pages.includes("index: '02', version: 'v3.0.0', date: '23 October 2026'"));
  assert.ok(pages.includes("index: '03', version: `v${SITE.version}`, date: '13 December 2026'"));
  assert.ok(pages.includes("class: 'credit-release-topline'"));
  assert.ok(pages.includes("class: 'credit-release-version'"));
  assert.ok(pages.includes("class: 'credit-release-title'"));
  assert.ok(visualCss.includes('.credit-release-topline'));
  assert.ok(visualCss.includes('grid-template-columns: repeat(3, minmax(0, 1fr))'));
});

test('Pages Function document CSP stays byte-for-byte aligned with the static _headers policy', () => {
  const declared = read('_headers').match(/^  Content-Security-Policy: (.+)$/m)?.[1];
  const functionPolicy = read('functions/_middleware.js').match(/const HTML_CSP = "([^"]+)";/)?.[1];
  assert.ok(declared);
  assert.equal(functionPolicy, declared);
});


test('Credits page documents the real repository layout and current release date', () => {
  assert.ok(pages.includes("class: 'credit-structure-grid'"));
  for (const path of ['assets/js/', 'assets/css/design/', 'functions/api/', 'amigo/ · amigo-worker/', 'articles/ · topics/ · questions/', 'scripts/ · test/', 'docs/ · .github/']) {
    assert.ok(pages.includes("path: '" + path + "'"), 'missing project structure area: ' + path);
  }
  assert.ok(pages.includes("const CREDITS_ASOF = '13 December 2026'"));
  assert.ok(pages.includes("Latest release · v7.1.6"));
  assert.ok(visualCss.includes('.credit-structure-grid'));
  assert.ok(visualCss.includes('.credit-structure-card'));
});

test('shared card families receive the same subtle colourful corner treatment', () => {
  for (const selector of ['.card', '.q-card', '.cat-card', '.topic-card', '.suggestion-card', '.source-card', '.result-card', '.answer-card', '.source-attribution-card']) {
    assert.ok(visualCss.includes(selector), 'missing site-wide card accent for ' + selector);
  }
  assert.ok(visualCss.includes('credit-structure-card'));
});
