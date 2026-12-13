import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const pages = [
  ['Help', new URL('../help/index.html', import.meta.url), false],
  ['How it works', new URL('../how-it-works/index.html', import.meta.url), true],
];

for (const [name, url, hasCurrentDock] of pages) {
  test(`${name} uses one current mobile navigation, not the legacy dock`, async () => {
    const html = await readFile(url, 'utf8');
    assert.doesNotMatch(html, /class=["'][^"']*\bmobile-nav\b/);
    assert.equal((html.match(/class=["'][^"']*\bbottom-nav\b/g) || []).length, hasCurrentDock ? 1 : 0);
    assert.equal((html.match(/class=["'][^"']*\bamigo-nav\b/g) || []).length, 1);
  });
}
