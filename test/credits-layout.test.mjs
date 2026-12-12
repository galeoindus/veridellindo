/* Regression coverage for the two credits surfaces and their narrow layouts.
 * Source & attribution used to paint fallback initials through transparent
 * provider marks. Credits & contributors also relied on image selectors and
 * event handlers that were attached after the src attribute had started a
 * cached request. These checks pin the explicit load/error state contract. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const pages = read('assets/js/views/pages.js');
const appCss = read('assets/css/app.css');
const polishCss = read('assets/css/polish.css');
const experienceCss = read('assets/css/experience.css');

function between(source, start, end) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, `missing source marker: ${start}`);
  const to = source.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `missing end marker: ${end}`);
  return source.slice(from, to);
}

test('credit image load/error handlers are attached before src is assigned', () => {
  const helper = between(pages, 'function watchCreditImage(', '\nfunction creditsSection()');
  assert.ok(helper.indexOf("addEventListener('load'") < helper.indexOf('image.src = src'));
  assert.ok(helper.indexOf("addEventListener('error'") < helper.indexOf('image.src = src'));
});

test('Source & attribution hides fallback initials only after a logo loads', () => {
  const view = between(pages, 'function creditsSection()', '\nexport function renderSources()');
  assert.match(view, /watchCreditImage\([\s\S]*?credit\.logo[\s\S]*?tile\.classList\.add\('has-loaded-logo'\)/);
  assert.match(view, /\(\) => \{ img\.remove\(\); tile\.classList\.remove\('has-loaded-logo'\); \}/);
  assert.match(polishCss, /\.credit-tile\.has-loaded-logo \.credit-logo-initials\s*\{\s*visibility:\s*hidden;/);
  assert.match(polishCss, /\.credit-tile\.has-logo img\s*\{[\s\S]*?background:\s*#fff;/);
});

test('Credits & contributors uses explicit loaded state, not :has(img)', () => {
  const people = between(pages, 'const peopleGrid = el(', 'people.append(peopleGrid)');
  assert.match(people, /watchCreditImage\([\s\S]*?person\.avatar[\s\S]*?card\.dataset\.hasAvatar = 'true'/);
  assert.match(people, /delete card\.dataset\.hasAvatar/);
  assert.match(appCss, /\[data-has-avatar="true"\] \.credit-person-initials/);
  assert.doesNotMatch(appCss, /\.credit-person-avatar-v2:has\(img\)/);
  assert.match(appCss, /\.credit-person-avatar-v2\.is-photo img/);
});

test('credit cards keep logos and text aligned on narrow phones', () => {
  const mobile = between(appCss, '@media (max-width: 480px) {', '/* ------------------------------------------------------- the build stamp */');
  assert.match(mobile, /\.credit-stack-grid, \.credit-people-grid\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(mobile, /grid-template-columns:\s*54px minmax\(0, 1fr\)/);
  assert.match(mobile, /overflow-wrap:\s*anywhere/);
});


test('Credits & contributors restores card and text-column layout after the global row reset', () => {
  assert.match(experienceCss, /\.credits-page \.credit-person-card\s*\{[\s\S]*?grid-template-columns:\s*54px minmax\(0, 1fr\)/);
  assert.match(experienceCss, /\.credits-page \.credit-person-body\s*\{[\s\S]*?grid-column:\s*2;[\s\S]*?min-width:\s*0/);
  assert.match(experienceCss, /\.credits-page \.credit-stack-card\s*\{[\s\S]*?display:\s*flex/);
});
