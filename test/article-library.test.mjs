import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (...parts) => readFile(join(root, ...parts), 'utf8');

test('Article Library publishes all curated cards with searchable subject metadata', async () => {
  const html = await read('articles', 'index.html');
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  const cards = [...dom.window.document.querySelectorAll('.library-grid .article-card')];
  assert.equal(cards.length, 22);
  assert.ok(cards.every((card) =>
    card.dataset.category
    && card.dataset.search
    && card.querySelector('.article-card-category')
    && card.querySelector('img')));
  for (const category of ['science', 'history', 'technology', 'culture', 'india', 'nature', 'space']) {
    assert.ok(dom.window.document.querySelector('[data-library-filter="' + category + '"]'));
  }
  assert.ok(dom.window.document.getElementById('librarySearch'));
  assert.ok(dom.window.document.getElementById('libraryCount'));
  assert.ok(dom.window.document.getElementById('libraryEmpty'));
  assert.ok(html.includes('assets/js/article-library.js'));
  dom.window.close();
});
test('Article Library filters and searches cards without hiding the page shell', async () => {
  const html = await read('articles', 'index.html');
  const script = await read('assets', 'js', 'article-library.js');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://veridellindo.pages.dev/articles/' });
  const { document, Event } = dom.window;
  dom.window.eval(script);

  const cards = [...document.querySelectorAll('.library-grid .article-card')];
  assert.equal(cards.length, 22);
  const science = document.querySelector('[data-library-filter="science"]');
  science.click();
  const scienceVisible = cards.filter((card) => !card.hidden);
  assert.ok(scienceVisible.length > 0);
  assert.ok(scienceVisible.every((card) => card.dataset.category.split(/\s+/).includes('science')));
  assert.equal(science.getAttribute('aria-pressed'), 'true');

  document.querySelector('[data-library-filter="all"]').click();
  const search = document.getElementById('librarySearch');
  search.value = 'dna';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  const visible = cards.filter((card) => !card.hidden);
  assert.equal(visible.length, 1);
  assert.match(visible[0].textContent, /DNA/i);
  assert.match(document.getElementById('libraryCount').textContent, /1 of 22/);

  search.value = 'no-such-article';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  assert.ok(cards.every((card) => card.hidden));
  assert.equal(document.getElementById('libraryEmpty').hidden, false);
  assert.equal(document.querySelector('.site-header').hidden, false);
  dom.window.close();
});

test('generated library template retains the same filters and branding', async () => {
  const generator = await read('scripts', 'gen_articles.py');
  assert.match(generator, /LIBRARY_CATEGORIES\s*=\s*\{/);
  assert.match(generator, /def library_categories\(/);
  assert.match(generator, /def library_card\(/);
  assert.match(generator, /data-category=/);
  assert.match(generator, /data-library-filter="science"/);
  assert.match(generator, /article-library\.js/);
  assert.match(generator, /assets\/img\/brand\/logo-192\.png/);
});

test('article fragments stay inside the article route and scroll to their targets', async () => {
  const app = await read('assets', 'js', 'reconstruction', 'app.js');
  const render = app.slice(app.indexOf('async function renderArticle(route, token)'), app.indexOf('async function renderExplore(token)'));
  assert.match(app, /Plain '#section' fragments belong to the article document/);
  assert.match(render, /page\.addEventListener\('click'/);
  assert.match(render, /a\[href\^="#"/);
  assert.match(render, /event\.preventDefault\(\)/);
  assert.match(render, /target\.scrollIntoView\(/);
  assert.match(render, /target\.focus\(\{ preventScroll: true \}\)/);
  assert.match(app, /refs\.href = '#references'/);
  assert.match(app, /li\.id = `\$\{id === 'notes' \? 'note' : 'ref'\}-\$\{index \+ 1\}`/);
});

test('daily featured media preserves source dimensions and uses the site logo when missing', async () => {
  const app = await read('assets', 'js', 'reconstruction', 'app.js');
  const css = await read('assets', 'css', 'reconstruction.css');
  const fallback = await read('assets', 'js', 'image-fallback.js');
  assert.match(app, /Number\(article\.thumb\.width\)/);
  assert.match(app, /Number\(article\.thumb\.height\)/);
  assert.doesNotMatch(app, /width="1200" height="750"/);
  assert.match(app, /function brandImageFallback\(/);
  assert.match(app, /home-feature-fallback/);
  assert.match(css, /\.home-featured-media img\s*\{[\s\S]*?height:\s*auto;[\s\S]*?object-fit:\s*contain;/);
  assert.match(fallback, /assets\/img\/brand\/logo-192\.png/);
  assert.match(fallback, /removeAttribute\('srcset'\)/);
});
