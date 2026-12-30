import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const uncommented = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '');
const count = (source) => (uncommented(source).match(/!\s*important\b/gi) || []).length;

const reconstruction = read('assets/css/reconstruction.css');
const amigo = read('amigo/app.css');
const redesign = read('amigo/redesign.css');
const researchDesk = read('assets/css/research-desk.css');
const researchChat = read('assets/css/research-chat.css');
const brand = read('assets/css/brand-refresh.css');

test('Amigo page-level design belongs to the declared final overrides layer', () => {
  assert.match(amigo, /@layer\s+reset,\s*tokens,\s*base,\s*components,\s*layout,\s*pages,\s*responsive,\s*utilities,\s*overrides/);
  assert.match(redesign, /^\/\*[\s\S]*?\*\/\s*@layer\s+overrides\s*\{/);
  assert.match(redesign.trimEnd(), /\}\s*$/);
  assert.equal(count(redesign), 0);
});

test('Amigo no longer duplicates the shared hidden and reduced-motion cascade', () => {
  assert.equal(count(amigo), 0);
  assert.match(uncommented(amigo), /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*body\.amigo-chat #side\s*\{\s*transition:\s*none/);
  assert.doesNotMatch(uncommented(amigo), /body\.amigo-chat \*, body\.amigo-chat \*::before/);
  assert.doesNotMatch(amigo, /position:\s*absolute\s*!important/i);
  assert.match(amigo, /body\.amigo-chat #stop\[hidden\]\s*\{\s*display:\s*none\s*;/);
  assert.match(reconstruction, /\.sr-only\s*\{[^}]*position:\s*absolute\s*;/s);
});

test('global reduced-motion and hidden states remain explicitly protected', () => {
  assert.match(reconstruction, /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?scroll-behavior:\s*auto\s*!important/);
  assert.match(reconstruction, /transition-duration:\s*\.01ms\s*!important/);
  assert.match(reconstruction, /animation-duration:\s*\.01ms\s*!important/);
  assert.match(reconstruction, /animation-iteration-count:\s*1\s*!important/);
  assert.match(reconstruction, /\[hidden\]\s*\{\s*display:\s*none\s*!important/);
});

test('only six documented reconstruction priorities remain', () => {
  assert.equal(count(reconstruction), 6);
  assert.match(reconstruction, /\.wiki-prose \.thumbinner\s*\{\s*width:\s*100%\s*!important/);
  assert.match(reconstruction, /\[hidden\]\s*\{\s*display:\s*none\s*!important/);
  assert.match(reconstruction, /animation-iteration-count:\s*1\s*!important/);
});

test('Research Desk styles defer hidden and reduced-motion behaviour to shared rules', () => {
  assert.equal(count(researchDesk), 0);
  assert.equal(count(researchChat), 0);
  assert.doesNotMatch(researchDesk, /\.toast\[hidden\].*display:\s*none\s*!important/);
  assert.match(researchChat, /#research-app \.query-summary\s*\{\s*display:\s*none\s*;/);
});

test('brand refresh contains no hidden priority declaration or stale explanatory claim', () => {
  assert.equal(count(brand), 0);
  assert.doesNotMatch(uncommented(brand), /!\s*important/i);
});

test('article links are terracotta and clickable without an underline, with keyboard focus', () => {
  const articleLinks = reconstruction.slice(reconstruction.indexOf('/* Fetched article links'), reconstruction.indexOf('.wiki-prose sup'));
  assert.match(articleLinks, /color:\s*#9a4a1f/);
  assert.match(articleLinks, /color:\s*#8a4318/);
  assert.match(articleLinks, /html\[data-theme="dark"\][^}]*color:\s*#f0c27a/);
  assert.match(articleLinks, /text-decoration:\s*none/);
  assert.match(articleLinks, /:focus-visible/);
});
