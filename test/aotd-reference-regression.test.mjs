import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('Article of the Day keeps the current image aspect ratio', async () => {
  const home = await read('assets/js/views/home.js');
  const api = await read('assets/js/api.js');
  const css = await read('assets/css/reconstruction.css');
  assert.match(api, /width: Number\(p\.thumbnail\.width\) \|\| 0/);
  assert.match(api, /height: Number\(p\.thumbnail\.height\) \|\| 0/);
  assert.match(home, /photo\.naturalWidth/);
  assert.match(home, /photo\.naturalHeight/);
  assert.match(home, /photo\.style\.aspectRatio = `\$\{width\} \/ \$\{height\}`/);
  assert.match(css, /\.aotd-media img\s*\{[\s\S]*?height:\s*auto;[\s\S]*?aspect-ratio:\s*auto;/);
});

test('failed external images use the Veridellindo brand mark', async () => {
  const fallback = await read('assets/img/image-fallback.svg');
  assert.match(fallback, /\/assets\/img\/brand\/logo-384\.png/);
  assert.match(fallback, /Veridellindo logo shown when an external image is unavailable/);
});

test('References navigation scrolls to the rendered section and moves keyboard focus', async () => {
  const article = await read('assets/js/views/article.js');
  assert.match(article, /wrap\.addEventListener\('click'/);
  assert.match(article, /wrap\.querySelector\('#references'\)/);
  assert.match(article, /target\.scrollIntoView/);
  assert.match(article, /target\.focus\(\{ preventScroll: true \}\)/);
});

test('source and attribution cards have consistent gutters', async () => {
  const css = await read('assets/css/reconstruction.css');
  assert.match(css, /\.sources-page \.src-grid\s*\{[\s\S]*?gap:\s*clamp\(16px/);
  assert.match(css, /\.sources-page \.credit-grid\s*\{[\s\S]*?gap:\s*clamp\(14px/);
  assert.match(css, /\.src-group\s*\{[\s\S]*?padding:\s*clamp\(16px/);
});
