import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../assets/js/reconstruction/app.js', import.meta.url), 'utf8');

test('the privacy and about pages describe the configured provider and research paths', () => {
  assert.match(app, /OpenRouter when OPENROUTER_API_KEY is set as a Cloudflare Pages Secret, otherwise Workers AI/);
  assert.match(app, /Site-specific questions use the built-in site guide/);
  assert.match(app, /Factual questions use intent-aware source retrieval: Wikimedia, optional Brave Search, Crossref and Europe PMC/);
  assert.match(app, /any attachment needed for the answer/);
  assert.doesNotMatch(app, /Cloudflare Workers AI is the only provider/);
  assert.doesNotMatch(app, /searches the web for numbered sources/);
});

test('the public source catalogue includes Python article-generator dependencies', () => {
  for (const name of ['Python 3', 'Beautiful Soup 4', 'lxml', 'Git', 'Chromium']) {
    assert.ok(app.includes(name), 'missing open-source build/test dependency: ' + name);
  }
});
