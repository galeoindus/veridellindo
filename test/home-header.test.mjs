import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const home = read('index.html');
const css = read('assets/css/home-uidai.css');

test('the home header has no dark utility bar above the masthead', () => {
  /* 28 December 2026: the strip only repeated the name the masthead prints. */
  assert.ok(!home.includes('utility-bar'), 'the utility bar markup is back in index.html');
  assert.ok(!home.includes('utility-note'), 'the utility note is back in index.html');
  assert.ok(!/\.home-uidai\s+\.utility-/.test(css), 'utility-bar styles are back in home-uidai.css');
  assert.ok(!/--u-topbar/.test(css), 'the unused top-bar token is back in home-uidai.css');
});

test('the home header is one row: brand, nav, and the two controls beside them', () => {
  /* 29 December 2026: the nav sat on a lavender strip under the masthead.
   * The options belong in the same bar as the name. */
  const header = home.match(/<div class="header-inner">[\s\S]*?\n    <\/div>/)?.[0] || '';
  assert.ok(header, 'the header-inner row is missing from index.html');
  assert.ok(header.includes('class="brand"'), 'the brand is not in the header row');
  assert.ok(header.includes('class="primary-nav"'), 'the nav is not in the header row');
  assert.ok(header.includes('class="nav-tools"'), 'the nav tools are not in the header row');
  assert.ok(header.includes('id="themeToggle"'), 'the theme toggle is not in the header row');
  assert.ok(header.includes('id="contentLanguage"'), 'the language select is not in the header row');
  assert.ok(/id="contentLanguage"[^>]*aria-label="Wikipedia language"/.test(header), 'the language select lost its label');
  assert.ok(!home.includes('<nav class="primary-nav" aria-label="Main navigation">\n      <a href="/#/explore">Explore</a>\n      <a href="/articles/">Articles</a>\n      <a href="/topics/">Topics</a>\n      <a href="/research/">Research</a>\n      <a href="/amigo/">Amigo</a>\n      </nav>\n    </div>'), 'the nav is still a separate row under the masthead');
  assert.ok(css.includes('.home-uidai .nav-tools {'), 'the nav-tools styles are missing');
  /* The strip's own styling (lavender band, borders, full width) is gone. */
  assert.ok(!/\.home-uidai \.primary-nav \{[^}]*background: var\(--u-lavender-2\)/.test(css), 'the lavender nav strip is back');
  assert.ok(!/\.home-uidai \.primary-nav \{[^}]*border-top: 1px solid/.test(css), 'the nav strip border is back');
});
