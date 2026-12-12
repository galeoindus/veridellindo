import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const ROOT = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, ROOT), 'utf8');
const hash = (value) => createHash('sha256').update(value).digest('hex');

async function walkHtml(dir = new URL('../', import.meta.url), prefix = '') {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (['node_modules', '.git', '.wrangler', 'dist', 'build'].includes(entry.name)) continue;
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory()) files.push(...await walkHtml(new URL(`${entry.name}/`, dir), `${path}/`));
    else if (entry.isFile() && entry.name.endsWith('.html')) files.push(path);
  }
  return files;
}

async function articleFiles() {
  const dirs = await readdir(new URL('articles/', ROOT), { withFileTypes: true });
  const files = [];
  for (const dir of dirs.filter((entry) => entry.isDirectory())) {
    const path = `articles/${dir.name}/index.html`;
    try { await read(path); files.push(path); } catch { /* no article entry */ }
  }
  return files.sort();
}

test('release is version 7.0.1 and the final editorial sheet is registered by the build', async () => {
  const pkg = JSON.parse(await read('package.json'));
  const stamp = await read('scripts/stamp-build.mjs');
  const css = await read('assets/css/editorial-v7.css');
  assert.equal(pkg.version, '7.0.1');
  assert.match(stamp, /editorial-v7\.css/);
  assert.match(stamp, /KEEP_SEPARATE[^;]*editorial-v7\.css/);
  assert.match(css, /Veridellindo 7\.0/);
  const pages = await walkHtml();
  assert.equal(pages.length, 31);
  for (const page of pages) {
    const html = await read(page);
    const styles = [...html.matchAll(/<link\b[^>]*href="([^"]+\.css(?:\?[^"]*)?)"[^>]*>/gi)].map((m) => m[1]);
    assert.match(html, /editorial-v7\.css\?v=7\.0\.1-[a-f0-9]{7}/, `${page}: missing v7 editorial stylesheet`);
    assert.match(styles.at(-1) || '', /editorial-v7\.css/, `${page}: v7 editorial sheet must be the final stylesheet`);
  }
});

test('Google and Bing site ownership verification tokens are unchanged', async () => {
  const html = await read('index.html');
  assert.match(html, /<meta name="google-site-verification" content="vx-SPrX576HQHzdPve8olT2NBU5I4eBHy7rnqO-1dfk">/);
  assert.match(html, /<meta name="msvalidate\.01" content="4639DD412ABA73E6E1F03C91C3FED52C">/);
});

test('the homepage has one principal question field and no repeated quick-link or second ask bands', async () => {
  const home = await read('assets/js/views/home.js');
  const render = home.match(/export async function renderHome\(ctx\) \{([\s\S]*?)\n\}/)?.[1] || '';
  assert.match(render, /dash-v7/);
  assert.match(render, /dash\.append\(hero\(ctx\)\)/);
  assert.doesNotMatch(render, /actions\(\)|askBand\(ctx\)/);
  assert.doesNotMatch(home, /function askBand\(/);
  const shell = await read('index.html');
  assert.doesNotMatch(shell, /class="intro-card"/);
  assert.match(shell, /Every answer, with its source/);
});

test('the always-on Wikimedia research indicator is informational, not a fake toggle', async () => {
  const html = await read('amigo/index.html');
  const app = await read('amigo/app.js');
  assert.match(html, /<div id="btnDeep" class="mitem mitem-note" role="note"/);
  assert.doesNotMatch(html, /<button id="btnDeep"/);
  assert.doesNotMatch(app, /\$\("#btnDeep"\)\.addEventListener\("click"/);
});

test('article figures retain Wikimedia alignment semantics and are not globally floated right', async () => {
  const css = await read('assets/css/editorial-v7.css');
  assert.match(css, /figure\.mw-halign-right/);
  assert.match(css, /figure\.mw-halign-left/);
  assert.match(css, /figure\.mw-halign-center/);
  assert.match(css, /figure\.mw-default-size:not\(\.mw-halign-left\):not\(\.mw-halign-center\):not\(\.mw-halign-right\)/);
  assert.doesNotMatch(css, /\.prose figure:not\(\.floatleft\):not\(\.infobox-image\)\s*\{\s*float:\s*right/);
  assert.match(css, /object-fit:\s*contain\s*!important/);
});

test('the final article reader keeps an encyclopaedia measure and folds the contents rail on small screens', async () => {
  const css = await read('assets/css/editorial-v7.css');
  const tools = await read('assets/js/wiki-tools.js');
  assert.match(css, /:root \{ --v7-reading-max: 960px; \}/);
  assert.match(css, /\.page-article \.prose \{[\s\S]*?max-width: var\(--v7-reading-max\) !important/);
  assert.match(css, /@media \(min-width: 1101px\)[\s\S]*?margin-left: calc\(var\(--article-rail\) \+ var\(--article-gap\)\) !important/);
  assert.match(css, /@media \(min-width: 1280px\)[\s\S]*?grid-template-columns: var\(--article-rail\) minmax\(0, var\(--v7-reading-max\)\) !important/);
  assert.match(css, /\.article-view \{[\s\S]*?--article-rail: 280px;[\s\S]*?--article-gap: 32px/);
  assert.doesNotMatch(css, /\.page-article \.wiki-tabs \{[^}]*margin-left: 217px/);
  assert.match(css, /\.article-view \.wiki-reader-grid > \.wiki-reading-column/);
  assert.match(css, /@media \(max-width: 1100px\)[\s\S]*?grid-template-columns: minmax\(0, 1fr\) !important/);
  assert.match(css, /\.page-article \.article-grid > \.toc-rail \{[\s\S]*?display: block/);
  /* The owner's instruction, and Wikipedia's behaviour: the facts box stays in
   * the right-hand column on a phone too, with the lead wrapping beside it.
   * This used to assert a full-width two-column facts panel below 560 px,
   * which pushed the introduction below a screen of boxed facts. */
  assert.match(css, /@media \(max-width: 560px\)[\s\S]*?float: right !important/);
  assert.match(css, /@media \(max-width: 560px\)[\s\S]*?width: clamp\(140px, 48%, 240px\)/);
  assert.doesNotMatch(css, /@media \(max-width: 560px\)[\s\S]*?grid-template-columns: minmax\(108px, 40%\) minmax\(0, 1fr\)/,
    'the facts box is not turned into a full-width panel on a phone');
  assert.match(css, /\.toc a\.is-active/);
  assert.ok(css.includes('Keep the compact contents control available while reading on touch-sized'), 'the mobile Contents rail remains available during reading');
  assert.ok(css.includes('    top: calc(var(--vd-header-h, 64px) + env(safe-area-inset-top, 0px) + 8px);'), 'the compact rail clears the header and safe area');
  assert.ok(css.includes('scroll-margin-top: calc(var(--vd-header-h, 64px) + env(safe-area-inset-top, 0px) + 14px);'), 'article anchors clear the sticky header');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(tools, /rail\.open = !compactLayout\.matches/);
  assert.match(tools, /new IntersectionObserver/);
  assert.match(tools, /setAttribute\('aria-current', 'location'\)/);
});

test('article media URLs and figure class order match the source release', async () => {
  const baseline = JSON.parse(await read('test/fixtures/article-media-baseline.json'));
  const files = await articleFiles();
  assert.equal(files.length, Object.keys(baseline).length, 'article set changed without an explicit media review');
  for (const path of files) {
    const html = await read(path);
    const wikimediaImages = [...html.matchAll(/<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
      .map((m) => m[1] ?? m[2] ?? '')
      .filter((src) => src.startsWith('https://upload.wikimedia.org/'));
    const figureClasses = [...html.matchAll(/<figure\b[^>]*?\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
      .map((m) => (m[1] ?? m[2] ?? '').trim().split(/\s+/).filter(Boolean).sort());
    const actual = {
      wikimediaImages,
      figureClasses,
    };
    const item = baseline[path];
    assert.ok(item, `missing baseline for ${path}`);
    assert.equal(wikimediaImages.length, item.imageCount, `${path}: image count changed`);
    assert.equal(figureClasses.length, item.figureCount, `${path}: figure count changed`);
    assert.equal(hash(JSON.stringify(actual)), item.sha256, `${path}: Wikimedia image sources, order or figure semantics changed`);
  }
});

test('future article generation prefers the source infobox image over the pageimages thumbnail', async () => {
  const generator = await read('scripts/gen_articles.py');
  assert.match(generator, /source_img = raw_infobox\.select_one\("img"\)/);
  assert.match(generator, /https:\/\/upload\.wikimedia\.org\//);
  assert.match(generator, /"infoboxImage": infobox_image/);
  assert.match(generator, /fetchpriority="high"/);
});
