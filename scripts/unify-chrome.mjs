#!/usr/bin/env node
/* One site chrome for every page.
 *
 * 31 December 2026: the masthead had drifted into six different variants —
 * the home page had a theme toggle and a language select, the utility pages
 * had an empty tools row that JS filled in later, the article pages had a
 * search field, the 404 page had a lone text glyph, and the mobile dock
 * listed a different set of links on each page (the Research desk was not
 * even reachable from its own dock). This script writes the same masthead
 * and the same mobile dock into every page, keeping only aria-current.
 *
 * The markup is the home page's (the visual reference), plus the header
 * search the article pages carried, so nothing is lost. It is idempotent:
 * run it after any generator and the result is byte-identical.
 *
 *   node scripts/unify-chrome.mjs          # rewrite the pages
 *   node scripts/unify-chrome.mjs --check  # exit 1 if a page is not unified
 */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const EXCLUDED = new Set(['.git', 'node_modules', '.wrangler', 'dist', 'build']);

/* The build id is read off the pages themselves (stamp-build writes it into
 * every URL), so this script never carries a stale stamp of its own. */
const BUILD = await readBuild();
const V = `?v=${BUILD}`;

/* The brand mark is drawn in code on every page: one outline plus one head,
 * the second figure the same geometry turned 180°, both filled with the theme
 * tokens --vd-mark-1 / --vd-mark-2 so the mark stays legible on the light page
 * and on the dark one (an <img> cannot follow the site's theme attribute).
 * The geometry is read from the vector master, so there is one source. */
async function readMark() {
  const svg = await readFile(join(ROOT, 'assets/img/brand/logo-vector.svg'), 'utf8');
  const body = svg.match(/<path[^>]*\bd="([^"]+)"/)?.[1];
  const ellipse = svg.match(/<ellipse[^>]*>/)?.[0];
  if (!body || !ellipse) throw new Error('logo-vector.svg no longer carries the figure outline and head');
  const head = ellipse
    .replace(/\s+fill="[^"]*"/g, '')
    .replace(/^<ellipse/, '<ellipse');
  return { body, head };
}

async function readBuild() {
  const html = await readFile(join(ROOT, 'index.html'), 'utf8');
  const meta = html.match(/<meta name="veridell-build" content="([^"]+)"/);
  if (meta) return meta[1];
  const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
  return String(pkg.version);
}

const NAV = [
  { href: '/#/explore', label: 'Explore', key: '' },
  { href: '/articles/', label: 'Articles', key: 'articles' },
  { href: '/topics/', label: 'Topics', key: 'topics' },
  { href: '/research/', label: 'Research', key: 'research' },
  { href: '/amigo/', label: 'Amigo', key: 'amigo' },
];

const LANGUAGES = [
  ['en', 'EN'], ['hi', 'हिंदी'], ['bn', 'বাংলা'], ['ta', 'தமிழ்'], ['te', 'తెలుగు'], ['mr', 'मराठी'],
  ['gu', 'ગુજરાતી'], ['kn', 'ಕನ್ನಡ'], ['ml', 'മലയാളം'], ['pa', 'ਪੰਜਾਬੀ'], ['ur', 'اردو'], ['sa', 'संस्कृतम्'],
];

const MARK = await readMark();

const markSvg = (size, extraClass = '') =>
  `<svg class="vd-mark${extraClass ? ' ' + extraClass : ''}" width="${size}" height="${size}" viewBox="0 0 1024 1024" aria-hidden="true" focusable="false"><use href="#vd-mark"/></svg>`;
const MARK_SVG = markSvg(48);

/* One hidden <symbol> per page: the two figures, each filled from a token. */
function markSprite() {
  const a = `<path fill="var(--vd-mark-1)" d="${MARK.body}"/>`;
  const b = `<path fill="var(--vd-mark-2)" d="${MARK.body}"/>`;
  const headA = MARK.head.replace('<ellipse', '<ellipse fill="var(--vd-mark-1)"');
  const headB = MARK.head.replace('<ellipse', '<ellipse fill="var(--vd-mark-2)"');
  return [
    '<svg class="vd-sprite" width="0" height="0" aria-hidden="true" focusable="false">',
    '  <symbol id="vd-mark" viewBox="0 0 1024 1024">',
    `    ${a}`,
    `    ${headA}`,
    '    <g transform="rotate(180 512 512)">',
    `      ${b}`,
    `      ${headB}`,
    '    </g>',
    '  </symbol>',
    '</svg>',
  ].join('\n');
}

const THEME_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.3 14.1A8.5 8.5 0 0 1 9.9 3.7 8.5 8.5 0 1 0 20.3 14.1Z"/></svg>';

function sectionOf(file) {
  const rel = relative(ROOT, file).split('\\').join('/');
  if (rel.startsWith('articles/')) return 'articles';
  if (rel.startsWith('topics/')) return 'topics';
  if (rel.startsWith('research/')) return 'research';
  if (rel.startsWith('amigo/')) return 'amigo';
  return '';
}

function header(section) {
  const links = NAV.map(({ href, label, key }) => {
    const current = key && key === section ? ' aria-current="page"' : '';
    return `        <a href="${href}"${current}>${label}</a>`;
  }).join('\n');
  const options = LANGUAGES.map(([value, text]) => `<option value="${value}">${text}</option>`).join('');
  return `  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="/">
        <span class="brand-mark">${MARK_SVG}</span>
        <span><strong>Veridellindo</strong><small>Every answer, with its source.</small></span>
      </a>
      <nav class="primary-nav" aria-label="Main navigation">
${links}
      </nav>
      <div class="nav-tools">
        <form class="header-search" data-wiki-search role="search" aria-label="Search Veridellindo">
          <label class="sr-only" for="siteSearch">Search Veridellindo</label>
          <input id="siteSearch" name="q" type="search" placeholder="Search" autocomplete="off">
        </form>
        <a class="header-search-link" href="/#/search" aria-label="Search Veridellindo" title="Search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg></a>
        <label class="language-control" for="contentLanguage"><span class="sr-only">Wikipedia language</span>
          <select id="contentLanguage" aria-label="Wikipedia language">${options}</select>
        </label>
        <button class="icon-button" id="themeToggle" data-theme-toggle type="button" aria-label="Switch colour theme" title="Switch colour theme">${THEME_ICON}</button>
      </div>
    </div>
  </header>`;
}

function mobileNav(section) {
  const items = [
    { href: '/', label: 'Home', key: '' },
    { href: '/articles/', label: 'Articles', key: 'articles' },
    { href: '/topics/', label: 'Topics', key: 'topics' },
    { href: '/research/', label: 'Research', key: 'research' },
    { href: '/amigo/', label: 'Amigo', key: 'amigo' },
  ].map(({ href, label, key }) => {
    const current = key && key === section ? ' aria-current="page"' : '';
    return `<a href="${href}"${current}>${label}</a>`;
  }).join('');
  return `<nav class="mobile-nav" aria-label="Mobile navigation">${items}</nav>`;
}

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (EXCLUDED.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}


const FOOTER_IMG_RE = /<img src="\/assets\/img\/brand\/logo-96\.png[^"]*" alt="" aria-hidden="true" width="34" height="34">/;
const LAUNCHER_IMG_RE = /<img\b[^>]*class="launcher-mark"[^>]*>/;
const AMIGO_IMG_RE = /<img[^>]*src="[^"]*logo-96\.png[^"]*"[^>]*>/g;

/* Every place the mark is printed: header, footer and the Amigo launcher all
 * draw the same inline symbol instead of three raster copies of it. */
function withMark(html) {
  if (!html.includes('id="vd-mark"')) {
    html = html.replace(/<body([^>]*)>/i, (tag) => `${tag}\n${markSprite()}`);
  }
  html = html.replace(FOOTER_IMG_RE, markSvg(34));
  html = html.replace(LAUNCHER_IMG_RE, markSvg(22, 'launcher-mark'));
  /* already-inline marks are normalised too, so a second run is a no-op */
  html = html.replace(/(<div class="footer-brand">)<svg class="vd-mark"[\s\S]*?<\/svg>/g, (m, pre) => pre + markSvg(34));
  /* the Research Desk's own footer carries a smaller mark (18px) */
  html = html.replace(/<img\b[^>]*src="\/assets\/img\/brand\/logo-96\.png[^"]*"[^>]*>/g, markSvg(18));
  html = html.replace(/(<span>\s*)<svg class="vd-mark" width="\d+"[\s\S]*?<\/svg>(\s*Veridellindo Research Desk)/g, (m, pre, post) => pre + markSvg(18) + post);
  html = html.replace(/<svg class="vd-mark launcher-mark"[\s\S]*?<\/svg>/g, markSvg(22, 'launcher-mark'));
  return html;
}

const HEADER_RE = /[ \t]*<header class="site-header">[\s\S]*?<\/header>/;

/* The shared sheets and the masthead search script belong to every page too —
 * they used to be pasted in by hand, page by page, and a page that was missed
 * simply lost the unified layer. */
function sharedAssets(html) {
  const tokens = `<link rel="stylesheet" href="/assets/css/design/tokens.css${V}">`;
  const system = `<link rel="stylesheet" href="/assets/css/design/system.css${V}">`;
  const search = `<script src="/assets/js/header-search.js${V}" defer></script>`;

  if (!html.includes('/assets/css/design/tokens.css')) {
    const brand = html.match(/^[ \t]*<link rel="stylesheet" href="\/assets\/css\/brand-refresh\.css[^>]*>$/m);
    if (brand) html = html.replace(brand[0], `  ${tokens}\n${brand[0]}`);
    else html = html.replace(/<\/head>/i, `  ${tokens}\n</head>`);
  }
  if (!html.includes('/assets/css/design/system.css')) {
    html = html.replace(/<\/head>/i, `  ${system}\n</head>`);
  }
  if (!html.includes('/assets/js/header-search.js')) {
    const anchor = html.match(/^[ \t]*<script src="\/assets\/js\/launcher-drag\.js[^>]*><\/script>$/m);
    if (anchor) html = html.replace(anchor[0], `${anchor[0]}\n  ${search}`);
    else html = html.replace(/<\/body>/i, `  ${search}\n</body>`);
  }
  return html;
}
const MOBILE_RE = /<nav class="mobile-nav"[^>]*>[\s\S]*?<\/nav>/;

let changed = 0;
const stale = [];
for (const file of await walk(ROOT)) {
  const rel = relative(ROOT, file).split('\\').join('/');
  if (rel === 'amigo/index.html') {
    /* the chat app has its own shell, but the same mark and the same sheet */
    let chat = await readFile(file, 'utf8');
    const before = chat;
    chat = sharedAssets(chat);
    chat = withMark(chat);
    chat = chat.replace(AMIGO_IMG_RE, markSvg(26));
    chat = chat.replace(/<svg class="vd-mark"[\s\S]*?<\/svg>/g, markSvg(26));
    if (chat !== before) {
      changed += 1;
      stale.push(rel);
      if (!CHECK) await writeFile(file, chat);
    }
    continue;
  }
  let html = await readFile(file, 'utf8');
  if (!HEADER_RE.test(html)) { console.log(`skip (no masthead): ${rel}`); continue; }
  const section = sectionOf(file);
  const before = html;
  html = html.replace(HEADER_RE, header(section));
  if (MOBILE_RE.test(html)) html = html.replace(MOBILE_RE, mobileNav(section));
  html = sharedAssets(html);
  html = withMark(html);
  if (html !== before) {
    changed += 1;
    stale.push(rel);
    if (!CHECK) await writeFile(file, html);
  }
}

if (CHECK) {
  if (stale.length) {
    console.error(`chrome: ${stale.length} page(s) do not carry the shared masthead:\n  ${stale.join('\n  ')}`);
    process.exit(1);
  }
  console.log('chrome: every page carries the shared masthead and mobile dock');
} else {
  console.log(`chrome: unified ${changed} page(s)`);
}
