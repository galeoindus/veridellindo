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

test('the theme toggle and the language select sit in the nav strip', () => {
  const nav = home.match(/<nav class="primary-nav"[\s\S]*?<\/nav>/)?.[0] || '';
  assert.ok(nav, 'the primary nav is missing from index.html');
  assert.ok(nav.includes('id="themeToggle"'), 'the theme toggle is not inside the nav strip');
  assert.ok(nav.includes('id="contentLanguage"'), 'the language select is not inside the nav strip');
  assert.ok(nav.includes('class="nav-tools"'), 'the nav tools group is missing');
  assert.ok(css.includes('.home-uidai .primary-nav .nav-tools'), 'the nav-tools styles are missing');
  /* The two controls must stay keyboard reachable and labelled. */
  assert.ok(nav.includes('data-theme-toggle'), 'the theme toggle lost its data attribute');
  assert.ok(/id="contentLanguage"[^>]*aria-label="Wikipedia language"/.test(nav), 'the language select lost its label');
});
