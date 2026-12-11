import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('assets/css/editorial-v7.css');
const pages = read('assets/js/views/pages.js');
const home = read('assets/js/views/home.js');

test('homepage editorial regions are white surface cards with measured spacing', () => {
  assert.match(css, /\.dash-v7 \.dash-hero,[\s\S]*?#aotdMount,[\s\S]*?#dashQuestions,[\s\S]*?#trendingMount/);
  assert.match(css, /background:\s*var\(--vd-surface\)\s*!important/);
  assert.match(css, /\.dash-v7 \.q-card[\s\S]*?border:\s*1px solid var\(--vd-line\)\s*!important/);
  assert.match(css, /\.dash-v7 \.cat-card[\s\S]*?border:\s*1px solid var\(--vd-line\)\s*!important/);
  assert.match(css, /\.dash-v7 \.howstep[\s\S]*?background:\s*var\(--vd-surface\)\s*!important/);
  assert.match(home, /dash\.append\(hero\(ctx\)\)/);
});

test('Sources & attribution is a dedicated card-based page and provider marks are centered', () => {
  assert.match(pages, /class: 'wrap sources-page'/);
  assert.match(css, /\.sources-page \.credit-tile[\s\S]*?place-items:\s*center\s*!important/);
  assert.match(css, /\.sources-page \.credit-text[\s\S]*?align-items:\s*center/);
  assert.match(css, /object-position:\s*center center\s*!important/);
});

test('contributor logos and profile marks use centered vertical cards', () => {
  assert.match(css, /\.credits-page \.credit-logo-frame,[\s\S]*?align-self:\s*center\s*!important/);
  assert.match(css, /\.credits-page \.credit-stack-body,[\s\S]*?align-items:\s*center\s*!important/);
  assert.match(css, /\.credits-page \.credit-person-body/);
  assert.match(css, /grid-template-columns:\s*repeat\(4, minmax\(0,1fr\)\)/);
});

test('the contributor list has explicit breathing room before the note/divider below it', () => {
  assert.match(css, /\.credit-people-grid \+ \.ask-note\s*\{[^}]*margin:\s*0\s*!important;[^}]*padding:\s*16px 0 0\s*!important;[^}]*border-top:\s*1px solid var\(--vd-line\)/);
  assert.match(css, /\.credit-people-grid \{[^}]*margin-bottom:\s*22px;[^}]*padding-bottom:\s*12px;/);
});
