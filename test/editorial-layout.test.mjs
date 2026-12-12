import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (...parts) => readFile(join(root, ...parts), 'utf8');

test('homepage has both daily editorial features and real article imagery', async () => {
  const app = await read('assets', 'js', 'reconstruction', 'app.js');
  const css = await read('assets', 'css', 'reconstruction.css');
  assert.match(app, /Article of the day/);
  assert.match(app, /Picture of the day/);
  assert.match(app, /renderHomeArticleOfDay/);
  assert.match(app, /renderHomePictureOfDay/);
  assert.match(app, /wiki\.pageImage\(language, row\.title\)/);
  assert.match(css, /\.home-editorial-grid/);
  assert.match(css, /\.amigo-promo-card/);
});

test('article library uses the homepage card system and every card has an image', async () => {
  const html = await read('articles', 'index.html');
  const cards = [...html.matchAll(/<a class="article-card" href="[^"]+">([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, 22);
  assert.ok(cards.every(([, card]) => /<img\b[^>]+src="(?!")[^"]+"/.test(card)));
  assert.match(html, /class="site-header"/);
  assert.match(html, /class="site-footer"/);
  assert.match(html, /class="mobile-nav"/);
  assert.doesNotMatch(html, /bundle-[a-f0-9]+\.css/);
  assert.equal((html.match(/rel="stylesheet"/g) || []).length, 2);
});

test('all 22 static article readers use the shared responsive shell', async () => {
  const names = await readdir(join(root, 'articles'), { withFileTypes: true });
  const pages = names.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  assert.equal(pages.length, 22);
  for (const name of pages) {
    const html = await read('articles', name, 'index.html');
    assert.match(html, /class="site-header"/, name);
    assert.match(html, /class="site-footer"/, name);
    assert.match(html, /class="page-frame static-article-layout has-wiki-sidebar"/, name);
    assert.doesNotMatch(html, /bundle-[a-f0-9]+\.css/, name);
    assert.equal((html.match(/rel="stylesheet"/g) || []).length, 2, name);
  }
});

test('public information pages share the same header, footer and two-sheet design system', async () => {
  for (const route of ['help', 'how-it-works', 'questions', 'topics']) {
    const html = await read(route, 'index.html');
    assert.match(html, /class="site-header"/, route);
    assert.match(html, /class="site-footer"/, route);
    assert.match(html, /class="[^"]*\bstatic-info-layout\b[^"]*"/, route);
    assert.match(html, /class="mobile-nav"/, route);
    assert.doesNotMatch(html, /bundle-[a-f0-9]+\.css/, route);
    assert.equal((html.match(/rel="stylesheet"/g) || []).length, 2, route);
  }
});

test('research desk keeps its dedicated app styles inside the shared site shell', async () => {
  const html = await read('research', 'index.html');
  assert.match(html, /class="site-header"/);
  assert.match(html, /class="main-column"/);
  assert.match(html, /id="research-app"/);
  assert.match(html, /class="mobile-nav"/);
  const stylesheetTags = [...html.matchAll(/<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*>/gi)].map(([tag]) => tag);
  const stylesheetHrefs = stylesheetTags.map((tag) => tag.match(/\bhref=["']([^"']+)["']/i)?.[1]).filter(Boolean);
  assert.equal(stylesheetHrefs.length, 4);
  for (const expected of ['research-desk.css', 'research-chat.css', 'brand-refresh.css', 'reconstruction.css']) {
    assert.ok(stylesheetHrefs.some((href) => href.includes('/assets/css/' + expected)), 'missing active stylesheet ' + expected);
  }
  assert.ok(!stylesheetHrefs.some((href) => /bundle-[a-f0-9]+\.css|experience\.css|unslop\.css|visual-consistency\.css/.test(href)),
    'research desk links a retired stylesheet');
});

test('Article Library generator will preserve image cards and the new design', async () => {
  const generator = await read('scripts', 'gen_articles.py');
  assert.match(generator, /def article_card_image\(/);
  assert.match(generator, /def related_card\(/);
  assert.match(generator, /class="article-library-page"/);
  assert.match(generator, /class="article-card-media"/);
  assert.match(generator, /image_url = article_card_image\(art\)/);
  assert.match(generator, /image-fallback\.svg/);
  execFileSync('python3', ['-c', 'import ast,sys; ast.parse(open(sys.argv[1], encoding="utf-8").read())', 'scripts/gen_articles.py'], { cwd: root, stdio: 'pipe' });
});

test('credits contributors have a separate, shrinkable text column', async () => {
  const css = await read('assets', 'css', 'reconstruction.css');
  assert.match(css, /\.credit-person-body/);
  assert.match(css, /grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,260px\),1fr\)\)/);
  assert.match(css, /grid-template-columns:54px minmax\(0,1fr\)/);
  assert.match(css, /overflow-wrap:anywhere/);
});

test('Amigo loads one deliberate stylesheet stack and shows its welcome', async () => {
  const html = await read('amigo', 'index.html');
  const css = await read('amigo', 'redesign.css');
  assert.equal((html.match(/rel="stylesheet"/g) || []).length, 5);
  assert.match(html, /Hi, I’m Amigo\./);
  assert.match(html, /id="chatMessages"/);
  assert.match(html, /assets\/js\/global-theme\.js/);
  assert.match(html, /data-theme-toggle/);
  assert.doesNotMatch(html, /bundle-[a-f0-9]+\.css/);
  assert.match(css, /body\.amigo-chat #chatMessages/);
  assert.match(css, /body\.amigo-chat \.gcards/);
});
