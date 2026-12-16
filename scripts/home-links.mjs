#!/usr/bin/env node
/* Put every published article's real address on the home page.
 *
 *   node scripts/home-links.mjs
 *
 * Why: the site's articles have two addresses. `/#/article/Chess` is a hash
 * route inside the single-page app — Google does not treat it as a page. The
 * crawlable one is `/articles/Chess/`, a real directory with a real index.html,
 * and until now the only link to it was from `/articles/`, which is itself only
 * reachable from the footer. Search Console said the homepage was indexed and
 * every other URL was "unknown to Google": one page in the index, and no
 * crawlable path from it to the other thirty.
 *
 * This writes one `<nav>` of real links into the home page's static section,
 * from the articles that actually exist, so the block cannot drift from the
 * library. It is idempotent: the block is replaced in place, never appended.
 */
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOME = join(ROOT, 'index.html');
const START = '<!-- home-articles:start -->';
const END = '<!-- home-articles:end -->';

/** The article's own <title>, without the site suffix. */
async function titleOf(dir) {
  const html = await readFile(join(ROOT, 'articles', dir, 'index.html'), 'utf8');
  const m = html.match(/<title>([^<]*)<\/title>/i);
  const raw = (m ? m[1] : dir).replace(/\s*—\s*Veridellindo\s*$/, '').trim();
  return raw || dir.replace(/_/g, ' ');
}

const dirs = (await readdir(join(ROOT, 'articles'))).filter((name) => !name.includes('.'));
const articles = [];
for (const dir of dirs.sort()) {
  try {
    if (!(await stat(join(ROOT, 'articles', dir))).isDirectory()) continue;
    if (!(await stat(join(ROOT, 'articles', dir, 'index.html'))).isFile()) continue;
    articles.push({ dir, title: await titleOf(dir) });
  } catch { /* not an article directory */ }
}

const block = [
  START,
  `<nav class="home-articles" aria-label="Every published article">`,
  `  <h2>Every article, as its own page</h2>`,
  `  <ul>`,
  ...articles.map(({ dir, title }) => `    <li><a href="/articles/${dir}/">${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</a></li>`),
  `  </ul>`,
  `</nav>`,
  END,
].join('\n');

let html = await readFile(HOME, 'utf8');
if (html.includes(START) && html.includes(END)) {
  html = html.replace(new RegExp(`${START}[\\s\\S]*?${END}`), block);
} else {
  /* It goes after </main>, not inside it: the app re-renders <main> on load, so
     anything static in there is replaced a moment after it paints. Outside it,
     the block survives both the JavaScript render and a crawler that never
     runs any. */
  const anchor = '  <footer class="site-footer">';
  if (!html.includes(anchor)) {
    console.error('home-links: the footer this block belongs before is not in index.html');
    process.exit(1);
  }
  html = html.replace(anchor, `${block}\n\n${anchor}`);
}
await writeFile(HOME, html);
console.log(`home-links: ${articles.length} article links on the home page`);
