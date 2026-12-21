import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('Article of the Day keeps the current image aspect ratio', async () => {
  /* The featured-article renderer moved to the reconstructed entry point; this
   * used to read views/home.js, whose renderer nothing called. */
  const app = await read('assets/js/reconstruction/app.js');
  const api = await read('assets/js/api.js');
  const css = await read('assets/css/reconstruction.css');
  assert.match(api, /width: Number\(p\.thumbnail\.width\) \|\| 0/);
  assert.match(api, /height: Number\(p\.thumbnail\.height\) \|\| 0/);
  assert.match(app, /image\.naturalWidth/);
  assert.match(app, /image\.naturalHeight/);
  assert.match(app, /image\.style\.aspectRatio = width \+ ' \/ ' \+ height/);
  assert.match(css, /\.aotd-media img\s*\{[\s\S]*?height:\s*auto;[\s\S]*?aspect-ratio:\s*auto;/);
});

test('failed external images use the Veridellindo brand mark', async () => {
  /* The SVG this used to check was never referenced: image-fallback.js swaps in
   * logo-192.png directly. The assertion follows the code that runs. */
  const fallback = await read('assets/js/image-fallback.js');
  assert.match(fallback, /image\.src = '\/assets\/img\/brand\/logo-192\.png'/);
});

test('source and attribution cards have consistent gutters', async () => {
  const css = await read('assets/css/reconstruction.css');
  assert.match(css, /\.sources-page \.src-grid\s*\{[\s\S]*?gap:\s*clamp\(16px/);
  assert.match(css, /\.sources-page \.credit-grid\s*\{[\s\S]*?gap:\s*clamp\(14px/);
  assert.match(css, /\.src-group\s*\{[\s\S]*?padding:\s*clamp\(16px/);
});
