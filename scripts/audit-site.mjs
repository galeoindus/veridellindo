#!/usr/bin/env node
/* Repository-wide checks for HTML asset references, build IDs, worker syntax and secrets. */
import { readdir, readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scriptElements } from './lib/html-text.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
const VERSION = String(pkg.version || '');
const errors = [];
const ignored = new Set(['.git', 'node_modules', '.wrangler', 'dist', 'build', '.gradle']);

async function walk(dir) {
  const found = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (ignored.has(item.name)) continue;
    const file = join(dir, item.name);
    if (item.isDirectory()) found.push(...await walk(file));
    else if (item.isFile()) found.push(file);
  }
  return found;
}

const files = await walk(ROOT);
const htmlFiles = files.filter((file) => file.endsWith('.html'));
const jsFiles = files.filter((file) => file.endsWith('.js') && !file.endsWith('.min.js'));

for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { cwd: ROOT, stdio: 'pipe' });
  } catch (error) {
    errors.push(`JavaScript syntax: ${relative(ROOT, file)} — ${error.stderr?.toString().split('\n').slice(0, 3).join(' ')}`);
  }
}

const configPath = join(ROOT, 'assets/js/config.js');
const config = await readFile(configPath, 'utf8');
const configuredVersion = (config.match(/\bversion:\s*'([^']+)'/) || [])[1];
if (configuredVersion !== VERSION) errors.push(`Version drift: package.json=${VERSION}, assets/js/config.js=${configuredVersion || 'missing'}`);

const buildPattern = new RegExp(`^${VERSION.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:-[a-f0-9]{7})?$`, 'i');
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const label = relative(ROOT, file);
  const mainOpen = (html.match(/<main\b/gi) || []).length;
  const mainClose = (html.match(/<\/main\s*>/gi) || []).length;
  if (mainOpen !== mainClose) errors.push(`Unbalanced <main> tags in ${label}: ${mainOpen} open / ${mainClose} close`);
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((item) => item[1]);
  const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicateIds.length) errors.push(`Duplicate HTML id(s) in ${label}: ${[...new Set(duplicateIds)].slice(0, 5).join(', ')}`);
  // Read the meta tags by name, whatever order the attributes are written in,
  // and treat a duplicate build tag as a real error: two stamps mean one of
  // them is stale and the page can serve the wrong cache-busting URL.
  const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map((match) => match[0]);
  const metaValue = (name) => {
    const tag = metaTags.find((item) => new RegExp(`\\bname\\s*=\\s*(["'])${name}\\1`, 'i').test(item));
    return tag ? (tag.match(/\bcontent\s*=\s*(["'])(.*?)\1/i) || [])[2] : '';
  };
  const buildTags = metaTags.filter((item) => /\bname\s*=\s*(["'])veridell-build\1/i.test(item));
  if (buildTags.length > 1) errors.push(`Duplicate veridell-build meta tags: ${label}`);
  const build = metaValue('veridell-build');
  if (!build) errors.push(`Missing veridell-build meta: ${label} (run npm run stamp:build)`);
  else if (!buildPattern.test(build)) errors.push(`Wrong build id in ${label}: ${build} (package ${VERSION})`);
  if (!/assets\/js\/build-watch\.js/.test(html)) errors.push(`Missing live build watcher: ${label}`);
  if (/assets\/js\/article-points\.js/.test(html) && !files.some((item) => item === join(ROOT, 'assets/js/article-points.js'))) errors.push(`Article enhancement script is missing: ${label}`);
  /* `scriptElements()` parses; the regex this replaced could not tell a
     `<script>` written inside a comment from a real element, and stopped at a
     `>` inside an attribute value. */
  for (const inline of scriptElements(html)) {
    const attrs = inline.attrs || '';
    if (/\bsrc\s*=/.test(attrs) || /type\s*=\s*["']application\/ld\+json["']/i.test(attrs)) continue;
    if (inline.body.trim()) errors.push(`Inline executable script is blocked by the site's CSP: ${label}`);
  }

  /* Every asset reference, in every shape the pages use one.
   *
   * The old scan read `src`/`href` and only when the value began `/assets/`. It
   * therefore never saw a `srcset` candidate (so a dead 2× image passed), and
   * never saw an absolute `https://veridellindo.pages.dev/assets/...` — which is
   * exactly how og:image is written. A missing social card shipped green. */
  const assetRefs = [];
  for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) assetRefs.push(match[1]);
  for (const match of html.matchAll(/\bsrcset=["']([^"']+)["']/gi)) {
    for (const candidate of match[1].split(',')) {
      const url = candidate.trim().split(/\s+/)[0];
      if (url) assetRefs.push(url);
    }
  }
  for (const raw of assetRefs) {
    // An absolute URL on this site's own origin is a local file too.
    const value = raw.replace(/^https?:\/\/(?:veridellindo\.pages\.dev|local\.invalid)/i, '');
    if (!value.startsWith('/assets/')) continue;
    let url;
    try { url = new URL(value, 'https://local.invalid'); } catch { continue; }
    let assetName;
    try { assetName = decodeURIComponent(url.pathname); }
    catch { errors.push(`Malformed percent-escape in ${label}: ${url.pathname}`); continue; }
    const assetPath = resolve(ROOT, `.${assetName}`);
    if (!assetPath.startsWith(ROOT + sep) && assetPath !== ROOT) continue;
    try { await stat(assetPath); }
    catch { errors.push(`Missing local asset: ${label} -> ${url.pathname}`); }
    const assetVersion = url.searchParams.get('v');
    if (assetVersion && !buildPattern.test(assetVersion)) {
      errors.push(`Stale asset version in ${label}: ${url.pathname}?v=${assetVersion}`);
    }
  }
}

/* The curated article set has two owners and no agreement between them.
 *
 * scripts/gen_articles.py owns TOPICS; articles/ owns the pages a previous run
 * produced. Several tests hard-code the size of that set (22), so a topic added
 * without regenerating — or a page deleted without removing its topic — leaves
 * the tests asserting a number the repository no longer means, and the failure
 * points at the test rather than at the list. Comparing the two counts here
 * fails at the place the mistake was made. Nothing is regenerated: this reads
 * the generated pages and the source list, it does not write either.
 */
const articleDirs = (await readdir(join(ROOT, 'articles'), { withFileTypes: true }).catch(() => []))
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'));
const genSource = await readFile(join(ROOT, 'scripts/gen_articles.py'), 'utf8').catch(() => '');
const topicsBlock = (genSource.match(/^TOPICS\s*=\s*\[([\s\S]*?)^\]/m) || [])[1] || '';
/* Comments inside the list name topics too, so they are dropped before the
 * quoted strings are counted. */
const topics = topicsBlock
  .split('\n')
  .filter((line) => !/^\s*#/.test(line))
  .join('\n')
  .match(/"[^"]*"|'[^']*'/g) || [];
if (!topics.length) {
  errors.push('scripts/gen_articles.py: could not read the TOPICS list');
} else if (articleDirs.length !== topics.length) {
  errors.push(
    `Article count: ${articleDirs.length} page(s) in articles/ but ${topics.length} topic(s) in scripts/gen_articles.py TOPICS`
    + ' — run npm run articles, or fix the list',
  );
}

/* A configured error reporter posts to a host the browser must be allowed to
 * reach. Nothing checks that today, so turning on SENTRY_DSN would silently
 * produce a blocked request — the exact failure error-report.js exists to fix. */
const sentryDsn = String(process.env.SENTRY_DSN || '').trim();
if (sentryDsn) {
  const policy = (readFileSync(join(ROOT, '_headers'), 'utf8').match(/^\s*Content-Security-Policy:\s*(.+)$/m) || [])[1] || '';
  const connect = ((policy.match(/(?:^|;\s*)connect-src\s+([^;]+)/) || [])[1] || '').trim().split(/\s+/);
  const host = (() => { try { return new URL(sentryDsn).hostname; } catch { return ''; } })();
  if (host && !connect.some((entry) => {
    const value = entry.replace(/^https:\/\//, '');
    return value === host || (value.startsWith('*.') && host.endsWith(value.slice(1)));
  })) {
    errors.push(`SENTRY_DSN is set but ${host} is not in connect-src — the report would be blocked`);
  }
}

for (const file of files.filter((item) => /(^|[\\/])\.env(?:\.|$)/.test(item) && !item.endsWith('.env.example'))) {
  errors.push(`Local environment secret file must not be tracked: ${relative(ROOT, file)}`);
}
/* No Function reads a provider key: the assistant answers on the Workers AI
   binding. This check used to demand twelve OPENROUTER_API_KEY_* slots in
   .env.example; it now demands the opposite, so the example file cannot quietly
   reintroduce a credential the code no longer reads. */
for (const file of ['.env.example', '.dev.vars.example', 'cloudflare.env.example']) {
  const text = await readFile(join(ROOT, file), 'utf8').catch(() => '');
  if (/^\s*(?:OPENROUTER|OPENAI|ANTHROPIC|GEMINI)_[A-Z0-9_]*\s*=/m.test(text)) {
    errors.push(`${file} names a provider key — the assistant runs on the Workers AI binding`);
  }
}
for (const file of files.filter((item) => /\.(?:js|mjs|html|json|toml|ya?ml)$/.test(item))) {
  const source = await readFile(file, 'utf8').catch(() => '');
  if (/sk-or-v1-[A-Za-z0-9_-]{20,}/.test(source) || /AIza[0-9A-Za-z_-]{20,}/.test(source) || /(?:OPENROUTER_API_KEY(?:_(?:[1-9]|1[0-2]))?)\s*=\s*['"][^'"]{12,}['"]/.test(source)) {
    errors.push(`Possible API credential literal: ${relative(ROOT, file)}`);
  }
}

if (errors.length) {
  process.stderr.write(`site audit: ${errors.length} issue(s)\n${errors.map((item) => ` - ${item}`).join('\n')}\n`);
  process.exit(1);
}
process.stdout.write(`site audit: ${jsFiles.length} JavaScript files parsed, ${htmlFiles.length} HTML pages checked, local asset paths/build IDs consistent.\n`);
