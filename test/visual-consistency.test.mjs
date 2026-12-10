import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

function htmlFiles(directory = ROOT, found = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (['node_modules', '.git', '.wrangler'].includes(entry.name)) continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) htmlFiles(full, found);
    else if (entry.isFile() && entry.name.endsWith('.html')) found.push(full);
  }
  return found;
}

test('the final visual consistency sheet is injected after the other shared overrides', () => {
  const stamp = read('scripts/stamp-build.mjs');
  assert.match(stamp, /visual-consistency\.css/);
  for (const file of htmlFiles()) {
    const html = readFileSync(file, 'utf8');
    const link = html.indexOf('visual-consistency.css');
    if (link < 0) continue; // source pages receive it during the normal stamp build
    const unslop = html.indexOf('unslop.css');
    assert.ok(link > unslop, `${relative(ROOT, file)} loads the final layer before unslop.css`);
  }
});

test('shared cards use the common geometry and do not jump on hover', () => {
  const css = read('assets/css/visual-consistency.css');
  assert.match(css, /--vl-card-radius:\s*16px/);
  assert.match(css, /border:\s*1px solid var\(--im-border\)/);
  assert.match(css, /box-shadow:\s*var\(--im-shadow-sm\)/);
  assert.match(css, /transform:\s*none/);
});

test('the original mark is framed consistently without changing its artwork', () => {
  const css = read('assets/css/visual-consistency.css');
  assert.match(css, /\.brand-mark img[\s\S]*?object-fit:\s*contain/);
  assert.match(css, /\.launcher-mark[\s\S]*?background:\s*linear-gradient/);
  const generator = read('scripts/brand-assets.mjs');
  assert.match(generator, /logo-master\.png/);
});
