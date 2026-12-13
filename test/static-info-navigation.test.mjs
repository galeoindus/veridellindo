import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const pages = [
  ['Help', new URL('../help/index.html', import.meta.url)],
  ['How it works', new URL('../how-it-works/index.html', import.meta.url)],
];

for (const [name, url] of pages) {
  test(`${name} uses the shared mobile navigation without an unstyled legacy dock`, async () => {
    const html = await readFile(url, 'utf8');
    const mobileNav = html.match(/<nav\b[^>]*\bclass=["'][^"']*\bmobile-nav\b/g) || [];
    const bottomNav = html.match(/<nav\b[^>]*\bclass=["'][^"']*\bbottom-nav\b/g) || [];
    const amigoNav = html.match(/<nav\b[^>]*\bclass=["'][^"']*\bamigo-nav\b/g) || [];
    assert.equal(mobileNav.length, 1, 'one shared mobile navigation');
    assert.equal(bottomNav.length, 0, 'no unstyled legacy bottom navigation');
    assert.equal(amigoNav.length, 1, 'Amigo launcher remains available');
  });
}
