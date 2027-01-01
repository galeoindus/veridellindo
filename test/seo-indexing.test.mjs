/* Indexability and internal linking, checked from the files that ship.
 *
 * Written after the 26 December indexing audit: the pages were crawlable, but
 * each article linked to no other article, the hubs linked to none, and the
 * head read like a cut-off sentence. These tests pin the invariants the audit
 * asked for, so a regeneration that drops one of them fails here first.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const slugs = readdirSync(join(ROOT, 'articles'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(ROOT, 'articles', e.name, 'index.html')))
  .map((e) => e.name)
  .sort();

const article = (slug) => read(`articles/${slug}/index.html`);

const meta = (html, key) => {
  const tag = html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]*>`, 'i'))?.[0] || '';
  return (tag.match(/content\s*=\s*("([^"]*)"|'([^']*)')/) || []).slice(2).find((v) => v !== undefined) || '';
};

test('every article has one self-canonical, index,follow and one h1', () => {
  for (const slug of slugs) {
    const html = article(slug);
    const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]*>/i)?.[0] || '';
    assert.match(canonical, new RegExp(`href="https://veridellindo\\.pages\\.dev/articles/${slug}/"`), `${slug}: self-canonical`);
    assert.match(meta(html, 'robots'), /index,\s*follow/i, `${slug}: robots meta`);
    assert.equal((html.match(/<h1\b/gi) || []).length, 1, `${slug}: one h1`);
  }
});

test('titles and descriptions are unique and descriptions end on a sentence', () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const slug of slugs) {
    const html = article(slug);
    const title = html.match(/<title>([\s\S]*?)<\/title>/)[1].trim();
    const description = meta(html, 'description');
    assert.ok(!titles.has(title), `duplicate title: ${title}`);
    assert.ok(!descriptions.has(description), `duplicate description on ${slug}`);
    titles.add(title); descriptions.add(description);
    assert.ok(description.length >= 70, `${slug}: description too thin (${description.length})`);
    assert.ok(description.length <= 160, `${slug}: description too long (${description.length})`);
    assert.ok(!/…$/.test(description) || description.length > 120, `${slug}: description cut mid-sentence`);
  }
});

test('every article title fits the 70-character limit and the three title tags agree', () => {
  /* scripts/health-check.mjs fails a page whose <title> is outside 10–70
     characters. Nine titles written in 7.1.49 ran past 70 and took the doctor
     down with them; this pins the limit on the page itself so a regeneration
     that lengthens a description fails here first. */
  for (const slug of slugs) {
    const html = article(slug);
    const title = html.match(/<title>([\s\S]*?)<\/title>/)[1].trim();
    assert.ok(title.length >= 10 && title.length <= 70, `${slug}: title is ${title.length} characters`);
    assert.ok(title.endsWith(' | Veridellindo'), `${slug}: title does not end with the site name`);
    assert.equal(meta(html, 'og:title'), title, `${slug}: og:title differs from <title>`);
    assert.equal(meta(html, 'twitter:title'), title, `${slug}: twitter:title differs from <title>`);
  }
});

test('every article links to at least two sibling articles with ordinary anchors', () => {
  for (const slug of slugs) {
    const html = article(slug);
    const related = html.match(/<section class="article-related"[\s\S]*?<\/section>/)?.[0] || '';
    assert.ok(related, `${slug}: related-articles block missing`);
    const hrefs = [...related.matchAll(/href="(\/articles\/[^"/]+\/)"/g)].map((m) => m[1]);
    assert.ok(hrefs.length >= 2, `${slug}: ${hrefs.length} related links`);
    for (const href of hrefs) {
      assert.notEqual(href, `/articles/${slug}/`, `${slug}: links to itself`);
      assert.ok(slugs.includes(href.split('/')[2]), `${slug}: related link to a page that is not published: ${href}`);
    }
  }
});

test('every article carries its own editorial note', () => {
  const notes = JSON.parse(read('scripts/editorial-notes.json'));
  for (const slug of slugs) {
    const html = article(slug);
    const block = html.match(/<aside class="article-editorial"[\s\S]*?<\/aside>/)?.[0] || '';
    assert.ok(block, `${slug}: editorial note missing`);
    assert.ok(notes[slug], `${slug}: no editorial note in scripts/editorial-notes.json`);
    assert.ok(block.includes(notes[slug].slice(0, 40)), `${slug}: editorial note differs from the data file`);
  }
});

test('in-body links to a published article use its page URL, not a hash route', () => {
  for (const slug of slugs) {
    const html = article(slug);
    const hash = [...html.matchAll(/href="\/#\/article\/([^"?#]+)/g)].map((m) => m[1].replace(/_/g, ' ').toLowerCase());
    for (const target of hash) {
      assert.ok(!slugs.some((s) => s.replace(/_/g, ' ').toLowerCase() === target), `${slug}: /#/article/${target} is a published article`);
    }
  }
});

test('the topics and questions hubs link to published articles', () => {
  for (const hub of ['topics/index.html', 'questions/index.html']) {
    const html = read(hub);
    const links = new Set([...html.matchAll(/href="(\/articles\/[^"/]+\/)"/g)].map((m) => m[1]));
    assert.ok(links.size >= 5, `${hub}: only ${links.size} article links`);
    for (const href of links) assert.ok(slugs.includes(href.split('/')[2]), `${hub}: dead article link ${href}`);
  }
});

test('the sitemap lists every published page, and no image URL carries a tracking query', () => {
  const xml = read('sitemap.xml');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length, 'duplicate <loc>');
  for (const slug of slugs) assert.ok(locs.includes(`https://veridellindo.pages.dev/articles/${slug}/`), `sitemap misses ${slug}`);
  assert.ok(locs.some((loc) => loc === 'https://veridellindo.pages.dev/'), 'sitemap misses the home page');
  assert.ok(!/utm_source/.test(xml), 'sitemap image URL carries the API tracking query');
  const lastmods = [...xml.matchAll(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)].map((m) => m[1]);
  for (const date of lastmods) assert.ok(date <= new Date().toISOString().slice(0, 10), `lastmod in the future: ${date}`);
});

test('no published article carries a Wikimedia tracking query in an image URL', () => {
  /* The parser and PageImages APIs append `?utm_source=…&utm_campaign=…` to
   * every thumbnail URL. It is the API's own analytics, not part of the image,
   * and 7.1.50 left it on 1,802 image addresses across the 23 article files
   * (the sitemap had already dropped it). gen_articles.py strips it on read;
   * this holds the pages that ship to the same rule. */
  for (const slug of slugs) {
    assert.ok(!/utm_source/.test(article(slug)), `${slug}: image URL carries the API tracking query`);
  }
  assert.ok(!/utm_source/.test(read('articles/index.html')), 'articles/index.html carries the API tracking query');
});

test('the 404 page is noindex and the headers set no noindex anywhere', () => {
  assert.match(read('404.html'), /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i);
  assert.ok(!/X-Robots-Tag:\s*(noindex|none)/i.test(read('_headers')));
  assert.match(read('robots.txt'), /^Sitemap: https:\/\/veridellindo\.pages\.dev\/sitemap\.xml$/m);
  assert.ok(!/^Disallow:\s*\/articles\//m.test(read('robots.txt')));
});

test('every article page still exists and is not empty', () => {
  assert.ok(slugs.length >= 22, `only ${slugs.length} articles on disk`);
  for (const slug of slugs) assert.ok(statSync(join(ROOT, 'articles', slug, 'index.html')).size > 50000, `${slug} looks truncated`);
});
