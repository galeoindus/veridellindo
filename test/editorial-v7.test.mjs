import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const ROOT = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, ROOT), 'utf8');

async function articleFiles() {
  const dirs = await readdir(new URL('articles/', ROOT), { withFileTypes: true });
  const files = [];
  for (const dir of dirs.filter((entry) => entry.isDirectory())) {
    const path = `articles/${dir.name}/index.html`;
    try { await read(path); files.push(path); } catch { /* no article entry */ }
  }
  return files.sort();
}

test('the current release registers the Aurora Editorial reconstruction layer', async () => {
  const pkg = JSON.parse(await read('package.json'));
  const home = await read('index.html');
  const css = await read('assets/css/reconstruction.css');
  const build = home.match(/<meta name="veridell-build" content="([^"]+)"/)?.[1];
  assert.ok(build, 'the home page carries a build marker');
  assert.ok(build.startsWith(pkg.version + '-'), 'the build marker matches package.json');
  assert.ok(home.includes('reconstruction.css?v=' + build), 'the reconstruction stylesheet uses the current build marker');
  assert.match(home, /brand-refresh\.css/);
  assert.match(css, /Aurora Editorial design system/);
  assert.match(css, /backdrop-filter:\s*blur/);
  assert.match(css, /linear-gradient/);
  assert.match(css, /soft tactile controls/);
});

test('Google and Bing site ownership verification tokens are unchanged', async () => {
  const html = await read('index.html');
  assert.match(html, /<meta name="google-site-verification" content="vx-SPrX576HQHzdPve8olT2NBU5I4eBHy7rnqO-1dfk">/);
  assert.match(html, /<meta name="msvalidate\.01" content="4639DD412ABA73E6E1F03C91C3FED52C">/);
});

test('the complete article remains a continuous, uncapped document', async () => {
  const app = await read('assets/js/reconstruction/app.js');
  const css = await read('assets/css/reconstruction.css');
  assert.match(app, /documentNode\.className = 'article-document'/);
  assert.match(app, /prose\.className = 'wiki-prose'/);
  assert.match(css, /\.article-document \{[^}]*max-height:none; overflow:visible/s);
  assert.match(css, /\.wiki-prose \{[^}]*max-height:none; overflow:visible/s);
  assert.match(css, /\.wiki-prose \.infobox \{[^}]*float:right/s);
  assert.match(css, /@media \(max-width:560px\)[\s\S]*?\.wiki-prose \.infobox \{ float:none/s);
});

test('the mobile and desktop reader have separate responsive layouts', async () => {
  const css = await read('assets/css/reconstruction.css');
  assert.match(css, /grid-template-columns:250px minmax\(0,1fr\)/);
  assert.match(css, /@media \(max-width:820px\)/);
  assert.match(css, /@media \(max-width:560px\)/);
  assert.match(css, /\.toc-panel \{ position:sticky/);
  assert.match(css, /\.mobile-nav \{ position:fixed/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});

test('Amigo retains its own usable assistant interface and non-interactive research note', async () => {
  const html = await read('amigo/index.html');
  const app = await read('amigo/app.js');
  assert.match(html, /redesign\.css/);
  assert.match(html, /id="chatMessages"/);
  assert.match(app, /AMIGO_BRAND_URI\s*=\s*"\/assets\/img\/brand\/logo-192\.png"/);
});

test('generated article pages keep a verifiable Wikimedia image source record', async () => {
  const baseline = JSON.parse(await read('test/fixtures/article-media-baseline.json'));
  const files = await articleFiles();
  assert.equal(files.length, Object.keys(baseline).length);
  for (const path of files) {
    const html = await read(path);
    assert.match(html, /reconstruction\.css/);
    const images = [...html.matchAll(/<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
      .map((m) => m[1] ?? m[2] ?? '').filter((src) => src.startsWith('https://upload.wikimedia.org/'));
    assert.equal(images.length, baseline[path].imageCount, `${path}: image source count changed`);
  }
});
