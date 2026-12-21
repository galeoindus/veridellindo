/* Active Credits & Sources layout regressions. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const pages = read('assets/js/views/pages.js');
const css = read('assets/css/reconstruction.css');

const app = read('assets/js/reconstruction/app.js');

test('logo load listeners are registered before src and cached success is detected', () => {
  const helper = pages.slice(pages.indexOf('function watchCreditImage('), pages.indexOf('\nfunction creditLogo('));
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
  for (const name of ['Wikipedia', 'Wikidata', 'Wikimedia Commons', 'Wikimedia sister projects', 'Cloudflare Pages', 'OpenRouter', 'Cloudflare Workers AI', 'Google Translate', 'MyMemory', 'Transformers.js', 'all-MiniLM-L6-v2', 'Python 3', 'Beautiful Soup 4', 'lxml', 'Git', 'Chromium', 'Node.js', 'jsdom', 'axe-core', 'sharp', 'ws']) {
    const i = groups.indexOf("name: '" + name + "'");
    assert.ok(i >= 0, 'missing credit entry: ' + name);
    const next = groups.indexOf('},', i);
    assert.match(groups.slice(i, next < 0 ? groups.length : next), /logo:/, name + ' must have a logo or upstream avatar');
  }
  /* The repository is private, so it is not a credit: nothing here may offer a
     route to the code or call it a public source repository. */
  assert.ok(!/Public source repository/.test(groups), 'the credits list still advertises a public source repository');
  assert.ok(!groups.includes('SITE.repo'), 'the credits list still links the repository');
});

test('the running version leads, with the first release and licence beside it', () => {
  /* The five equal tiles gave a 44-character build id the same weight as the
     year the project started, and the value overflowed its card. The running
     version now leads in its own panel, and the exact build is a chip under it
     where it can wrap. */
  assert.ok(pages.includes("class: 'credit-release-panel'"));
  assert.ok(pages.includes("class: 'credit-release-hero'"));
  assert.ok(pages.includes("class: 'credit-release-number'"));
  assert.ok(pages.includes("id: 'creditBuild', class: 'credit-release-build'"));
  assert.ok(pages.includes("label: 'First public release'"));
  assert.ok(pages.includes("label: 'Project founded'"));
  /* The tile used to read "Code licence: MIT" beside a note saying the source
   * is not published — a grant nobody can act on. It names the content
   * licences now. */
  assert.ok(pages.includes("label: 'Content licences'"));
  assert.ok(pages.includes("class: 'credit-timeline credit-timeline-grid'"));
  assert.ok(pages.includes("class: 'credit-release-card'"));
  assert.ok(css.includes('.credits-page .credit-release-hero'));
  assert.ok(css.includes('.credits-page .credit-release-number'));
  assert.ok(css.includes('.credits-page .credit-fact-card'));
  assert.ok(css.includes('.credits-page .credit-release-card'));
});

test('every card on the site carries the same corner colour accent', () => {
  /* The accent has to live in the sheet every page loads. It used to live in
     visual-consistency.css, which no page loads — so the intent was recorded
     and never delivered. */
  for (const selector of ['.credit-identity', '.credit-maker', '.credit-fact-card', '.credit-release-card', '.credit-stack-card', '.credit-person-card', '.credit-sarvam-card', '.article-card', '.result-row', '.source-attribution-card', '.legal-doc', '.crisis-line']) {
    assert.ok(css.includes(selector), 'missing corner treatment for ' + selector);
  }
  assert.match(css, /\.article-card::before\s*\{[\s\S]*?border-radius:\s*50%/);
  assert.match(css, /:is\([^)]*\.credit-fact-card[^)]*\)::before\s*\{[\s\S]*?pointer-events:\s*none/);
  assert.match(css, /\.legal-doc\s*\{/);
});

test('project history uses numbered semantic release cards and verified milestone dates', () => {
  /* The three dates live in one record now. They used to be typed twice — in
     the facts strip and in the timeline — and drifted: the strip said v7.1.7
     while the timeline still announced "Latest release · v7.1.6". */
  assert.ok(pages.includes("const PROJECT_FOUNDED = { date: '20 October 2026', iso: '2026-10-20' }"));
  assert.ok(pages.includes("const FIRST_RELEASE = { version: 'v3.0.0', date: '23 October 2026', iso: '2026-10-23' }"));
  assert.ok(pages.includes('const LATEST_RELEASE = { version: `v${SITE.version}`'));
  assert.ok(pages.includes("index: '01', version: 'FOUNDATION', date: PROJECT_FOUNDED.date, iso: PROJECT_FOUNDED.iso"));
  assert.ok(pages.includes("index: '02', version: FIRST_RELEASE.version, date: FIRST_RELEASE.date, iso: FIRST_RELEASE.iso"));
  assert.ok(pages.includes("index: '03', version: LATEST_RELEASE.version, date: LATEST_RELEASE.date, iso: LATEST_RELEASE.iso"));
  const hardCoded = pages.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/v7\.1\.6/.test(hardCoded), 'a hard-coded older version is back in the credits page');
  assert.ok(pages.includes("class: 'credit-release-topline'"));
  assert.ok(pages.includes("class: 'credit-release-version'"));
  assert.ok(pages.includes("class: 'credit-release-title'"));
  assert.ok(css.includes('.credits-page .credit-release-topline'));
  assert.ok(css.includes('.credits-page .credit-release-index'));
  assert.ok(css.includes('.credits-page .credit-release-version'));
});

test('Pages Function document CSP stays byte-for-byte aligned with the static _headers policy', () => {
  const declared = read('_headers').match(/^  Content-Security-Policy: (.+)$/m)?.[1];
  const functionPolicy = read('functions/_middleware.js').match(/const HTML_CSP = "([^"]+)";/)?.[1];
  assert.ok(declared);
  assert.equal(functionPolicy, declared);
});

test('the public Credits page carries no internal source paths', () => {
  /* It used to print a "Project structure" map of the repository — assets/js/,
     assets/css/design/ and the rest — in the middle of a public credit page.
     Repository layout belongs in the README, not in front of a reader. */
  assert.ok(!pages.includes('credit-structure'), 'the internal project-structure block is back on the public page');
  for (const path of ['assets/js/', 'assets/css/design/', 'functions/api/', 'scripts/ · test/', 'docs/ · .github/']) {
    assert.ok(!pages.includes("path: '" + path + "'"), 'internal path shown on the public page: ' + path);
  }
  assert.ok(pages.includes("const CREDITS_ASOF = '18 December 2026'"));
});

test('shared card families receive the same subtle colourful corner treatment', () => {
  for (const selector of ['.card', '.q-card', '.topic-card', '.source-attribution-card', '.result-row', '.empty-message', '.home-editorial-panel', '.article-card', '.legal-doc', '.crisis-line', '.state']) {
    assert.ok(css.includes(selector), 'missing site-wide card accent for ' + selector);
  }
  /* Three pastel tiles, rotated, so a grid is never one flat colour. */
  assert.match(css, /:nth-child\(3n\+2\)::before\s*\{[\s\S]{0,160}rgba\(244,151,128/);
  assert.match(css, /:nth-child\(3n\)::before\s*\{[\s\S]{0,160}rgba\(47,190,188/);
});

test('the legal pages are one card, numbered point by point', () => {
  /* Terms, Privacy, About and Accessibility are one document each. Splitting
     them into a card per paragraph chopped a single set of promises into five
     separate boxes. */
  assert.ok(app.includes("doc.className = 'legal-doc'"), 'the legal document card is missing');
  assert.ok(app.includes("list.className = 'legal-points'"), 'the numbered points list is missing');
  assert.ok(!app.includes("card.className = 'legal-card'"), 'the legal pages are split into a card per paragraph again');
  assert.ok(app.includes("mark.className = 'legal-point-num'"));
  assert.ok(app.includes("foot.className = 'legal-doc-foot'"));
  assert.ok(css.includes('.legal-doc {'));
  assert.ok(css.includes('.legal-points > li'));
  assert.ok(css.includes('.legal-doc-foot'));
});

test('a failed picture shows the brand mark at a readable size, not stretched across the frame', () => {
  assert.ok(css.includes('img.image-fallback'));
  assert.ok(css.includes('img[data-fallback-used="true"]'));
  assert.match(css, /img\.image-fallback[\s\S]{0,200}object-fit:\s*contain/);
  assert.match(css, /img\.image-fallback[\s\S]{0,200}padding:\s*min\(18%, 80px\)/);
});
