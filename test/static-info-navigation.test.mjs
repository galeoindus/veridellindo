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
    const navs = html.match(/<nav\b[^>]*\bclass=["'][^"']*\bmobile-nav\b/g) || [];
    const docks = html.match(/<nav\b[^>]*\bclass=["'][^"']*\bbottom-nav\b/g) || [];
    const assistantLaunchers = html.match(/<nav\b[^>]*\bclass=["'][^"']*\bamigo-nav\b/g) || [];
    assert.equal(navs.length, 0, 'legacy mobile navigation must not be rendered');
    assert.equal(docks.length, hasCurrentDock ? 1 : 0, 'the current mobile dock must not be duplicated');
    assert.equal(assistantLaunchers.length, 1, 'the Amigo launcher must remain available');
  });
}
