#!/usr/bin/env node
/**
 * Veridellindo — build sitemap.xml from the pages that actually exist.
 *
 * The old sitemap was hand-maintained and stamped every URL with the same
 * date, so Search Console saw twenty-one "changed today" pages on every
 * crawl and no signal about which ones matter. This generates the file from
 * the repository instead:
 *
 *   · one <url> per real index.html, discovered, never typed by hand;
 *   · <lastmod> from git for that exact file, omitted when the checkout has no
 *     per-file history, and mtime only where there is no git at all;
 *   · <changefreq> and <priority> by page class, not by guesswork;
 *   · image entries for the article pages, so the thumbnails can be indexed;
 *
 * Run: node scripts/gen-sitemap.mjs
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, statSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = process.env.SITE_ORIGIN || 'https://veridellindo.pages.dev';

/** Page classes: how often the content changes, and how much it matters. */
const CLASSES = [
  { test: (p) => p === '/', changefreq: 'daily', priority: '1.0' },
  // The assistant has lived at /amigo/ since 6.7.0; /chat/ is a 301 to the
  // front page and has no page of its own. This rule still named the retired
  // route, so the one page the site is built around fell through to the
  // default class below — monthly, priority 0.5.
  { test: (p) => p === '/amigo/', changefreq: 'weekly', priority: '0.9' },
  { test: (p) => p.startsWith('/articles/') && p !== '/articles/', changefreq: 'monthly', priority: '0.8' },
  { test: (p) => p === '/articles/', changefreq: 'weekly', priority: '0.8' },
  { test: (p) => ['/topics/', '/questions/', '/research/'].includes(p), changefreq: 'weekly', priority: '0.7' },
  { test: (p) => ['/help/', '/how-it-works/'].includes(p), changefreq: 'monthly', priority: '0.6' },
];

function classify(path) {
  for (const c of CLASSES) if (c.test(path)) return c;
  return { changefreq: 'monthly', priority: '0.5' };
}

/* Whether this checkout can date a single file at all.
 *
 * `git log -1 -- <file>` in a shallow clone answers with HEAD's date for every
 * path, because the only commit it holds is the one it fetched — which is the
 * flat sitemap this script was written to replace, thirty URLs all claiming
 * "changed today". CI checks out full history now (fetch-depth: 0 in ci.yml and
 * deploy.yml), and where a checkout still cannot say, <lastmod> is left out:
 * a missing date tells a crawler nothing, a wrong one tells it a lie.
 *
 * 'none' means there is no git repository here at all (an unpacked tarball),
 * where the file's own mtime is the only evidence there is.
 */
const gitState = (() => {
  try {
    const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
      cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return shallow === 'true' ? 'shallow' : 'full';
  } catch { return 'none'; }
})();

/* A line that carries only the build stamp is not a change to the page: the
 * release commit rewrites `?v=`, veridell-build, veridell-version and the
 * footer version on every page at once, which is why `git log -1 -- <file>`
 * dated all thirty URLs to the release day. */
const STAMP_ONLY = /\?v=|veridell-build|veridell-version|id="appVersion"|id="appBuild"/;

/* The last commit that changed the page's own content, not just its stamp. */
function contentDate(rel) {
  let log = '';
  try {
    log = execFileSync('git', ['log', '--format=%H %cs', '--', rel], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch { return ''; }
  const rows = log ? log.split('\n') : [];
  for (const row of rows.slice(0, 40)) {
    const [sha, date] = row.split(' ');
    let diff = '';
    try {
      diff = execFileSync('git', ['show', '--format=', sha, '--', rel], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch { continue; }
    const changed = diff.split('\n').filter((l) => (l.startsWith('+') || l.startsWith('-')) && !l.startsWith('+++') && !l.startsWith('---'));
    if (changed.some((l) => !STAMP_ONLY.test(l))) return date;
  }
  return rows.length ? rows[0].split(' ')[1] : '';
}

function fileDate(file) {
  if (gitState === 'shallow') return '';
  if (gitState === 'full') {
    const iso = contentDate(relative(ROOT, file));
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  }
  return statSync(file).mtime.toISOString().slice(0, 10);
}

/** Every page, as a URL path with a trailing slash. */
function discover() {
  const pages = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === 'index.html') {
        const rel = relative(ROOT, full).replace(/index\.html$/, '').replace(/\\/g, '/');
        pages.push('/' + rel);
      }
    }
  };
  walk(ROOT);
  return pages.sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));
}

/** Read one meta tag's content by property or name. */
function clipCaption(text, limit = 200) {
  /* A caption cut at a fixed length can end mid-word or mid-sentence — the
   * sitemap shipped one that stopped at "Chandra,". Cut at a sentence end when
   * there is one inside the budget, otherwise at a word boundary, with an
   * ellipsis saying the text continues. */
  const t = String(text || '').trim();
  if (t.length <= limit) return t;
  const cut = t.slice(0, limit);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (stop > limit * 0.4) return cut.slice(0, stop + 1);
  const space = cut.lastIndexOf(' ');
  return (space > 0 ? cut.slice(0, space) : cut).trimEnd() + '…';
}

function metaContent(html, key) {
  /* Read the attributes of each <meta> tag, honouring which quote opened the
   * value. A single-quoted content attribute may contain a double quote —
   * Chandrayaan-2's description does (`(from Sanskrit: Chandra, "Moon" and
   * yāna, ...)`) — and the old `content=["']([^"']+)["']` stopped at that quote,
   * so the sitemap caption ended mid-sentence at "Chandra,". */
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const attrs = {};
    for (const m of tag.matchAll(/([a-zA-Z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attrs[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3];
    }
    if (attrs.property === key || attrs.name === key) {
      return String(attrs.content || '').replace(/&amp;/g, '&').trim();
    }
  }
  return '';
}

/**
 * The image an article declares, with the caption a crawler can show beside
 * it. The site-wide social card is the fallback every page carries, so it is
 * ignored here: listing it as an article's own picture tells Google nothing.
 */
function ogImage(file) {
  const html = readFileSync(file, 'utf8');
  const url = metaContent(html, 'og:image');
  if (!url) return null;
  /* Test the pathname: the URL carries "?v=<stamp>", so a "$" anchor never
   * matched, and the site's own card is "social-card.png", not "og*.png". */
  let pathname = '';
  try { pathname = new URL(url).pathname; } catch { return null; }
  if (/^\/assets\/img\/brand\/(?:social-card|[^/]*og[^/]*)\.png$/i.test(pathname)) return null;
  if (!/^https:\/\//.test(url)) return null;
  /* The Wikimedia thumbnail URLs the pages carry end in the API's own
   * tracking query — `?utm_source=en.wikipedia.org&utm_campaign=api&…` — which
   * is not part of the image's identity and is not a URL Google should be
   * asked to fetch. A sitemap lists the file itself, so the query is dropped
   * here and the <image:loc> is the plain thumbnail address. */
  let loc = url;
  try { const clean = new URL(url); clean.search = ''; loc = clean.href; } catch { /* keep as written */ }
  return {
    loc,
    title: metaContent(html, 'og:title') || metaContent(html, 'twitter:title') || '',
    caption: metaContent(html, 'og:description') || metaContent(html, 'description') || '',
  };
}

/** A page that asks not to be indexed must not be advertised in the sitemap. */
function isNoIndex(file) {
  const html = readFileSync(file, 'utf8');
  return /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html);
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const pages = discover().filter((path) => {
  const file = path === '/' ? join(ROOT, 'index.html') : join(ROOT, path, 'index.html');
  return !isNoIndex(file);
});
const urls = pages.map((path) => {
  const file = path === '/' ? join(ROOT, 'index.html') : join(ROOT, path, 'index.html');
  const c = classify(path);
  const image = path.startsWith('/articles/') && path !== '/articles/' ? ogImage(file) : null;
  return { path, lastmod: fileDate(file), changefreq: c.changefreq, priority: c.priority, image };
});

const body = urls.map((u) => {
  const lines = [
    '  <url>',
    `    <loc>${esc(ORIGIN + u.path)}</loc>`,
  ];
  // No history, no date: see gitState above.
  if (u.lastmod) lines.push(`    <lastmod>${u.lastmod}</lastmod>`);
  lines.push(
    `    <changefreq>${u.changefreq}</changefreq>`,
    `    <priority>${u.priority}</priority>`,
  );
  if (u.image) {
    lines.push('    <image:image>');
    lines.push(`      <image:loc>${esc(u.image.loc)}</image:loc>`);
    if (u.image.title) lines.push(`      <image:title>${esc(u.image.title)}</image:title>`);
    if (u.image.caption) lines.push(`      <image:caption>${esc(clipCaption(u.image.caption))}</image:caption>`);
    lines.push('    </image:image>');
  }
  lines.push('  </url>');
  return lines.join('\n');
}).join('\n');

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!-- generated by scripts/gen-sitemap.mjs — do not edit by hand -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${body}
</urlset>
`;

const target = join(ROOT, 'sitemap.xml');
writeFileSync(target, xml);
console.log(`sitemap.xml — ${urls.length} URLs, ${urls.filter((u) => u.image).length} with images`);
