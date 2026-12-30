import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const css = read('assets/css/reconstruction.css');
const app = read('assets/js/reconstruction/app.js');
const pages = read('assets/js/views/pages.js');

test('the live Sources page is built from the actual source registry', () => {
  assert.match(app, /import \{ SOURCE_LIST \} from '\.\.\/sources\.js';/);
  assert.match(app, /SOURCE_LIST\.filter\(\(source\) => source\.family === 'wikimedia'\)/);
  assert.match(app, /SOURCE_LIST[\s\S]*?\.filter\(\(source\) => source\.family === 'books' \|\| source\.family === 'archive'\)/);
  assert.match(app, /SOURCE_LIST[\s\S]*?\.filter\(\(source\) => source\.family === 'research'\)/);
  assert.match(app, /Wikidata/);
  assert.match(app, /Wikimedia Commons/);
  assert.match(app, /Wikimedia Pageviews API/);
});

test('open-source dependencies and hosted providers are clearly separated', () => {
  for (const name of ['Transformers.js', 'all-MiniLM-L6-v2', 'Python 3', 'Beautiful Soup 4', 'lxml', 'Git', 'Chromium', 'Node.js', 'jsdom', 'axe-core', 'sharp', 'ws']) {
    assert.ok(app.includes(name), 'source catalogue missing ' + name);
  }
  for (const name of ['OpenRouter', 'Cloudflare Workers AI', 'Google Translate', 'MyMemory', 'GitHub Actions']) {
    assert.ok(app.includes(name), 'hosted services catalogue missing ' + name);
  }
  assert.match(app, /Free public APIs, free tiers and open datasets are not guaranteed/);
});

test('credit cards do not nest section or group cards around each contributor card', () => {
  assert.match(css, /\.credits-page \.credit-section,\s*\.credits-page \.credit-stack-group\s*\{[\s\S]*?background:\s*transparent/);
  assert.doesNotMatch(css, /\.credits-page \.credit-section,\s*\.credits-page \.credit-stack-group\s*\{[^}]*!important/);
  assert.match(css, /\.credits-page \.credit-stack-card/);
  assert.match(pages, /class: 'credit-stack-card'/);
  assert.match(pages, /class: 'credit-person-card'/);
});

test('logo fallbacks are hidden only after a successful image load', () => {
  assert.match(pages, /image\.complete && image\.naturalWidth > 0/);
  assert.match(pages, /frame\.classList\.add\('has-image'\)/);
  assert.match(pages, /card\.dataset\.hasAvatar = 'true'/);
  assert.match(css, /\.credit-logo-frame\.has-image > \.credit-logo-fallback[\s\S]*?display:\s*none\s*;/);
  assert.match(css, /data-has-avatar="true"\] \.credit-person-initials[\s\S]*?visibility:\s*hidden\s*;/);
});

test('source cards have a measurable gap and collapse safely on phones', () => {
  assert.match(css, /\.source-catalog-grid\s*\{[\s\S]*?gap:\s*clamp\(16px, 2\.2vw, 24px\)/);
  assert.match(css, /@media \(max-width: 600px\)[\s\S]*?\.source-catalog-grid \{ grid-template-columns: minmax\(0, 1fr\); gap: 14px; \}/);
});

test('every open-source attribution card displays its upstream logo or project avatar', () => {
  const start = app.indexOf('const openSoftware = [');
  const end = app.indexOf('];', start);
  const catalogue = app.slice(start, end);
  const entries = [...catalogue.matchAll(/\{ name: '([^']+)'[\s\S]*?logo: '([^']+)'/g)];
  assert.equal(entries.length, 12, 'all twelve open-source entries must have a logo source');
  assert.match(app, /source-attribution-brand/);
  assert.match(app, /image\.addEventListener\('error', \(\) => image\.remove\(\)/);
  assert.match(css, /\.source-attribution-brand/);
  assert.match(css, /\.source-attribution-logo/);
  assert.match(app, /const SOURCE_ATTRIBUTION_LOGOS =/);
  for (const id of ['wikipedia', 'wikiquote', 'wikisource', 'wikinews', 'wikibooks', 'wikiversity', 'wikivoyage', 'wiktionary', 'gutenberg', 'openlibrary', 'archive', 'crossref', 'openalex', 'europepmc', 'pubmed', 'doaj']) {
    assert.match(app, new RegExp(id + ":"));
  }
  for (const name of ['Cloudflare Pages and Pages Functions', 'OpenRouter', 'Cloudflare Workers AI', 'Google Translate', 'MyMemory', 'GitHub Actions']) {
    const i = app.indexOf("name: '" + name + "'");
    const end = app.indexOf('detail:', i);
    assert.ok(i >= 0 && app.slice(i, end).includes('logo:'), name + ' must display a logo');
  }
  const sarvam = app.slice(app.indexOf("name: 'Sarvam AI'"), app.indexOf("name: 'Sarvam AI'") + 450);
  assert.ok(!sarvam.includes('logo:'), 'Sarvam AI must remain excluded as requested');

});
