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

test('the brand image fallback is one square mark, not a stretched banner', async () => {
  /* The renderer that carried its own copy of this fallback is gone; the live
     entry point has the single definition. */
  const app = await read('assets', 'js', 'reconstruction', 'app.js');
  assert.match(app, /function brandImageFallback\(\)[\s\S]*?\/assets\/img\/brand\/logo-192\.png/);
  assert.doesNotMatch(app, /logo-192\.png[^\n]*[\s\S]{0,100}width: 1200, height: 750/);
});

test('article library uses the homepage card system and every card has an image', async () => {
  const html = await read('articles', 'index.html');
  const cards = [...html.matchAll(/<a class="article-card"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(cards.length, 22);
  assert.ok(cards.every(([, card]) => /<img\b[^>]+src="(?!")[^"]+"/.test(card)));
  assert.match(html, /class="site-header"/);
  assert.match(html, /class="site-footer"/);
  assert.match(html, /class="mobile-nav"/);
  assert.doesNotMatch(html, /bundle-[a-f0-9]+\.css/);
  /* 31 December 2026: the shared design layer is four sheets on every page —
     the tokens, the brand refresh, the site sheet and the unified system layer
     that finishes the flat indigo language (see assets/css/design/system.css). */
  assert.equal((html.match(/rel="stylesheet"/g) || []).length, 4);
  assert.match(html, /assets\/css\/design\/tokens\.css/);
  assert.match(html, /assets\/css\/design\/system\.css/);
});

test('all 22 static article readers use the shared responsive shell', async () => {
  const names = await readdir(join(root, 'articles'), { withFileTypes: true });
  const pages = names.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  assert.equal(pages.length, 22);
  for (const name of pages) {
    const html = await read('articles', name, 'index.html');
    assert.match(html, /class="site-header"/, name);
    assert.match(html, /class="site-footer"/, name);
    /* The published page now carries the same frame the reader gets when an
       article is fetched: article-page > article-header + toolbar +
       article-content > reader-layout. The tab strip that used to sit between
       the header and the toolbar is gone — the contents panel carries the same
       two destinations. */
    assert.match(html, /class="page-frame"/, name);
    assert.match(html, /<section class="article-page"/, name);
    assert.match(html, /class="toc-panel"/, name);
    assert.match(html, /class="reader-layout"/, name);
    assert.match(html, /class="mobile-nav"/, name);
    assert.doesNotMatch(html, /<nav\b[^>]*\bclass=["'][^"']*\bbottom-nav\b/, name);
    assert.doesNotMatch(html, /bundle-[a-f0-9]+\.css/, name);
    assert.equal((html.match(/rel="stylesheet"/g) || []).length, 4, name);
    assert.match(html, /assets\/css\/design\/system\.css/, name);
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
    assert.equal((html.match(/rel="stylesheet"/g) || []).length, 4, route);
    assert.match(html, /assets\/css\/design\/system\.css/, route);
  }
});

test('research desk keeps its dedicated app styles inside the shared site shell', async () => {
  const html = await read('research', 'index.html');
  assert.match(html, /class="site-header"/);
  assert.match(html, /class="main-column"/);
  assert.match(html, /id="research-app"/);
  assert.match(html, /class="mobile-nav"/);
  const linkTags = [...html.matchAll(/<link\b[^>]*>/gi)].map(([tag]) => tag);
  const stylesheetTags = linkTags.filter((tag) => /\brel=["']stylesheet["']/i.test(tag));
  // stamp-build intentionally bundles the research app sheets to reduce
  // render-blocking requests. Verify the generated bundle's source manifest,
  // rather than expecting source-sheet links to remain in the HTML.
  const bundleTag = stylesheetTags.find((tag) => /href=["'][^"']*bundle-[a-f0-9]+\.css/i.test(tag));
  assert.ok(bundleTag, 'research desk must load its generated stylesheet bundle');
  const bundleName = bundleTag.match(/bundle-[a-f0-9]+\.css/i)?.[0];
  assert.ok(bundleName, 'research desk bundle link must name a generated CSS file');
  const bundle = await read('assets', 'css', bundleName);
  for (const expected of ['research-desk.css', 'research-chat.css']) {
    assert.ok(bundle.includes(expected), 'generated bundle is missing source stylesheet ' + expected);
  }
  assert.ok(html.includes('/assets/css/brand-refresh.css'));
  assert.ok(html.includes('/assets/css/reconstruction.css'));
  assert.ok(!stylesheetTags.some((tag) => /experience\.css|unslop\.css|visual-consistency\.css/.test(tag)),
    'research desk links a retired stylesheet');
});

test('Article Library generator will preserve image cards and the new design', async () => {
  const generator = await read('scripts', 'gen_articles.py');
  assert.match(generator, /def article_card_image\(/);
  assert.match(generator, /def related_card\(/);
  assert.match(generator, /class="article-library-page"/);
  assert.match(generator, /class="article-card-media"/);
  assert.match(generator, /image_url = article_card_image\(art\)/);
  assert.match(generator, /assets\/img\/brand\/logo-192\.png/);
  assert.doesNotMatch(generator, /class=["'][^"']*\bbottom-nav\b/);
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
  /* Amigo: tokens + brand refresh + site sheet + its own two sheets + the
     shared system layer that flattens its welcome card. */
  assert.equal((html.match(/rel="stylesheet"/g) || []).length, 6);
  assert.match(html, /assets\/css\/design\/system\.css/);
  assert.match(html, /What would you like to understand\?/);
  assert.match(html, /id="chatMessages"/);
  assert.match(html, /assets\/js\/global-theme\.js/);
  assert.match(html, /data-theme-toggle/);
  assert.doesNotMatch(html, /bundle-[a-f0-9]+\.css/);
  assert.match(css, /body\.amigo-chat #chatMessages/);
  assert.match(css, /body\.amigo-chat \.gcards/);
});
