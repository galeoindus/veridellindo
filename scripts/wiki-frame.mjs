#!/usr/bin/env node
/* Put the reference frame on every static article page.
 *
 * The article pages are generated HTML that is committed to the repository, so
 * a change to the frame has to be applied to the pages themselves. This script
 * is that change, written once and run over the whole library, so the twenty-two
 * pages cannot drift apart the way they had:
 *
 *   · nine of them loaded a different stylesheet bundle from the other
 *     thirteen — the bundle that also contains refine, brand-refresh and
 *     experience, which those same nine pages then loaded a second time as
 *     separate sheets. One page family, two cascades.
 *   · none of them had the navigation column, so the article started at the
 *     window edge.
 *
 * It is idempotent: a page that already has the column is left alone.
 *
 *   node scripts/wiki-frame.mjs          apply
 *   node scripts/wiki-frame.mjs --check  report only, exit 1 if any page is behind
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ARTICLES = join(ROOT, 'articles');
const CSS_DIR = join(ROOT, 'assets/css');
const CHECK = process.argv.includes('--check');

/* The bundle every article page should share: the base sheet set, without the
   three sheets the pages load separately after it. Chosen by reading the bundle
   headers rather than by hard-coding a content hash, so a rebuild that renames
   the file still resolves. */
const BASE_SHEETS = [
  'styles.css', 'app.css', 'responsive.css', 'system.css', 'article-layout.css',
  'mobile.css', 'polish.css', 'design-system.css', 'amigo-ui.css', 'preferences.css',
];
function canonicalBundle() {
  for (const name of readdirSync(CSS_DIR).filter((f) => /^bundle-[0-9a-f]+\.css$/.test(f))) {
    const head = readFileSync(join(CSS_DIR, name), 'utf8').slice(0, 900);
    const m = head.match(/cascade order:([\s\S]*?)\*\//);
    if (!m) continue;
    const sheets = m[1]
      .replace(/^\s*\*?/gm, ' ')
      .split('>')
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (sheets.length === BASE_SHEETS.length && sheets.every((s, i) => s === BASE_SHEETS[i])) return name;
  }
  /* The retired visual layer's bundles are gone: the article pages now load
     brand-refresh.css and reconstruction.css directly, so there is no shared
     bundle left to point them at. That is not an error any more — step 1 below
     simply has nothing to do. */
  return null;
}

const NAV = (v) => `<nav class="wiki-side" aria-label="Site">
<h2>Explore</h2>
<ul>
<li><a href="/#/">Ask a question</a></li>
<li><a href="/#/library">Library</a></li>
<li><a href="/articles/">All articles</a></li>
<li><a href="/topics/">Topics</a></li>
<li><a href="/questions/">Questions</a></li>
</ul>
<h2>Learn</h2>
<ul>
<li><a href="/how-it-works/">How it works</a></li>
<li><a href="/research/">Research desk</a></li>
<li><a href="/help/">Help</a></li>
</ul>
<h2>Ask</h2>
<ul>
<li><a href="/amigo/">Chat with Amigo</a></li>
</ul>
<p class="wiki-side-note">Article text is quoted from Wikipedia under CC BY-SA 4.0. The reading frame is Veridellindo's.</p>
</nav>
<div class="page-body">`;

const SEARCH = `<form class="wiki-search" role="search" data-wiki-search action="/#/search" method="get">
<svg class="wiki-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
<label class="sr-only" for="wiki-search-input">Search Veridellindo</label>
<input id="wiki-search-input" name="q" type="search" placeholder="Search Veridellindo" autocomplete="off">
<button type="submit">Search</button>
</form>
`;

const APPEARANCE = `<h2>Appearance</h2>
<div class="tool-group">
<button type="button" data-theme-toggle>Switch light and dark</button>
<button type="button" id="wiki-display" aria-haspopup="dialog">Text size and width</button>
</div>
<h2>Page tools</h2>`;

const files = readdirSync(ARTICLES)
  .filter((name) => statSync(join(ARTICLES, name)).isDirectory())
  .map((name) => join(ARTICLES, name, 'index.html'));

const bundle = canonicalBundle();
let changed = 0;
const behind = [];

for (const file of files) {
  let html = readFileSync(file, 'utf8');
  const before = html;
  const notes = [];

  // 1. one bundle for the whole article family
  const bundleRef = bundle && html.match(/\/assets\/css\/bundle-[0-9a-f]+\.css/);
  if (bundleRef && !bundleRef[0].endsWith(`/${bundle}`)) {
    html = html.replace(bundleRef[0], `/assets/css/bundle-${bundle.replace('bundle-', '')}`);
    notes.push('bundle');
  }

  // 2. the navigation column, and the wrapper that lets it sit beside the page
  if (!html.includes('class="wiki-side"')) {
    const main = html.match(/<main class="wrap" id="main" tabindex="-1">\n?/);
    if (!main) throw new Error(`${file}: no <main> to hang the navigation column on`);
    html = html.replace(main[0], `${main[0]}${NAV()}`);
    if (!html.includes('</main>')) throw new Error(`${file}: no </main>`);
    html = html.replace('</main>', '</div>\n</main>');
    notes.push('nav');
  }

  // 3. search in the header, in place of the links the column now carries
  if (!html.includes('data-wiki-search')) {
    html = html.replace(/(<\/nav>\s*)(<\/div>\s*<\/header>)/, `$1${SEARCH}$2`);
    notes.push('search');
  }

  // 4. appearance controls in the tools column
  if (!html.includes('id="wiki-display"')) {
    html = html.replace('<h2>Page tools</h2>', APPEARANCE);
    notes.push('appearance');
  }

  // 5. the behaviour for both, versioned with the page's own build stamp
  if (!html.includes('wiki-tools.js')) {
    const stamp = (html.match(/global-theme\.js\?v=([^"']+)/) || [])[1];
    if (!stamp) throw new Error(`${file}: no build stamp to version wiki-tools.js with`);
    html = html.replace('</body>', `  <script src="/assets/js/wiki-tools.js?v=${stamp}" defer></script>\n</body>`);
    notes.push('script');
  }

  if (html !== before) {
    changed += 1;
    behind.push(`${file.replace(ROOT + '/', '')}: ${notes.join(', ')}`);
    if (!CHECK) writeFileSync(file, html);
  }
}

if (CHECK) {
  if (changed) {
    console.error(`the reference frame is missing on ${changed} article page(s):`);
    for (const line of behind) console.error('  ' + line);
    process.exit(1);
  }
  console.log('every article page carries the reference frame');
} else {
  console.log(`reference frame applied to ${changed} article page(s); bundle ${bundle}`);
  for (const line of behind) console.log('  ' + line);
}
