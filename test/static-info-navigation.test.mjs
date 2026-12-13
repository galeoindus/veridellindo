import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const pages = [
  ['Help', new URL('../help/index.html', import.meta.url), true, false],
  ['How it works', new URL('../how-it-works/index.html', import.meta.url), false, true],
];

for (const [name, url, expectsMobileNav, expectsBottomNav] of pages) {
  test(`${name} renders only its intended mobile navigation`, async () => {
    const html = await readFile(url, 'utf8');
    const mobileNav = html.match(/<nav\\b[^>]*\\bclass=["'][^"']*\\bmobile-nav\\b/g) || [];
    const bottomNav = html.match(/<nav\\b[^>]*\\bclass=["'][^"']*\\bbottom-nav\\b/g) || [];
    const amigoNav = html.match(/<nav\\b[^>]*\\bclass=["'][^"']*\\bamigo-nav\\b/g) || [];
    assert.equal(mobileNav.length, expectsMobileNav ? 1 : 0, 'mobile navigation count');
    assert.equal(bottomNav.length, expectsBottomNav ? 1 : 0, 'current bottom navigation count');
    assert.equal(amigoNav.length, 1, 'Amigo launcher must remain available');
  });
}
