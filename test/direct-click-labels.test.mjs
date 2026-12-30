import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('article and navigation actions use direct text labels without decorative outbound arrows', async () => {
  const [components, reconstruction, pages, generatedArticle, researchDesk, reconstructionCss] = await Promise.all([
    read('assets/js/components.js'),
    read('assets/js/reconstruction/app.js'),
    read('assets/js/views/pages.js'),
    read('scripts/gen_articles.py'),
    read('assets/js/research-desk.js'),
    read('assets/css/reconstruction.css'),
  ]);
  for (const [name, source] of Object.entries({ components, reconstruction, pages, generatedArticle, researchDesk })) {
    assert.doesNotMatch(source, /(?:Browse all articles|Explore Wikimedia Commons|Browse Commons|Open the original Wikipedia article|Open \$\{esc\(lang\)\}\.wikipedia\.org|Read on Wikipedia|Visit official website|Profile \/ project|Try this search again|Retry search|Search again|Open original article|Open full article|Ask Amigo|Open the original reference list)\s*↗/, name);
  }
  assert.match(components, /text: t\('readOnWikipedia'\)/);
  assert.doesNotMatch(components, /html:\s*`\$\{esc\(t\('readOnWikipedia'\)\)\}/);
  assert.doesNotMatch(reconstructionCss, /\.article-grid-cards\s+\.topic-card::after\s*\{[^}]*content\s*:\s*["']↗/s);
  const library = await read('articles/index.html');
  assert.doesNotMatch(library, /Open full article\s*↗|Search all Wikipedia articles\s*↗/);
});

test('generated article reference links have descriptive labels without suffix arrows', async () => {
  const entries = await readdir(new URL('../articles/', import.meta.url), { withFileTypes: true });
  const pages = entries.filter((entry) => entry.isDirectory());
  for (const entry of pages) {
    const html = await read(`articles/${entry.name}/index.html`);
    assert.doesNotMatch(html, /<(?:a|button)\b[^>]*>[^<]*\s↗<\/(?:a|button)>/i, entry.name);
  }
});
