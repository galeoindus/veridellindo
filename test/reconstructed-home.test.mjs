import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('the home page is a focused front door, not a second navigation menu', async () => {
  const [home, composer] = await Promise.all([read('../assets/js/views/home.js'), read('../assets/js/composer.js')]);
  const render = home.slice(home.indexOf('export async function renderHome'), home.indexOf('/* -------------------------------------------------------------------- hero */'));
  assert.match(render, /dash\.append\(hero\(ctx\)\)/);
  assert.match(render, /dash\.append\(aotdMount\(ctx\)\)/);
  assert.match(render, /dash\.append\(questionsMount\(ctx\)\)/);
  assert.match(render, /dash\.append\(categories\(\)\)/);
  assert.doesNotMatch(render, /actions\(|nudge\(|potdSection|howItWorks|trendingMount|askBand/);
  assert.match(composer, /id: 'searchInput'/);
  assert.match(home, /attachSuggest\(form\.querySelector\('textarea'\), ctx\)/);
});

test('the home search keeps example prompts as fill-only controls', async () => {
  const home = await read('../assets/js/views/home.js');
  assert.match(home, /class: 'example-prompts'/);
  assert.match(home, /field\.value = prompt/);
  assert.match(home, /field\.dispatchEvent\(new Event\('input'\)\)/);
  assert.match(home, /field\.focus\(\)/);
  assert.match(home, /dash\.append\(aotdMount\(ctx\)\)/);
});

test('light and dark tokens follow the supplied indigo-blue brand palette', async () => {
  const tokens = await read('../assets/css/design/tokens.css');
  assert.match(tokens, /--vd-bg:\s*#f5f8fd/);
  assert.match(tokens, /--vd-accent:\s*#2f4bd8/);
  assert.match(tokens, /--vd-bg:\s*#070d1a/);
  assert.match(tokens, /--vd-accent:\s*#7ea6ff/);
  assert.doesNotMatch(tokens, /--vd-accent:\s*#1d6b57/);
});

test('Amigo starters cover general learning, comparison and writing tasks', async () => {
  const app = await read('../amigo/app.js');
  assert.match(app, /Explain a topic clearly, step by step/);
  assert.match(app, /Compare two concepts or approaches/);
  assert.match(app, /Write or improve a piece of text/);
  assert.doesNotMatch(app, /Analyze my data — funnel, trend or segments/);
});

test('always-on research is informational, not a misleading toggle', async () => {
  const [html, app] = await Promise.all([read('../amigo/index.html'), read('../amigo/app.js')]);
  assert.match(html, /class="mitem mitem-note" role="note"/);
  assert.doesNotMatch(html, /id="btnDeep"/);
  assert.doesNotMatch(app, /syncDeepBtn|\$\("#btnDeep"\)/);
  assert.match(app, /Every ordinary chat turn is researched before answer generation/);
});
