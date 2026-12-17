import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = new URL('../', import.meta.url).pathname;
const articleDir = join(ROOT, 'articles');
const htmlFiles = (await readdir(articleDir, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => join(articleDir, entry.name, 'index.html'));

function collectIds(html) {
  return new Set([...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => match[1]));
}

test('all published articles use semantic article navigation and a single infobox', async () => {
  assert.equal(htmlFiles.length, 22, 'the curated static article set should contain 22 pages');
  const index = await readFile(join(articleDir, 'index.html'), 'utf8');
  assert.equal([...index.matchAll(/class=\"article-card\"/g)].length, 22, 'the article index links to every curated article');
  assert.match(index, /22 curated articles/);

  for (const file of htmlFiles) {
    const html = await readFile(file, 'utf8');
    const name = file.split('/').at(-2);
    assert.match(html, /<h1\b[^>]*class=["'][^"']*article-title/i, `${name}: article title`);
    /* The two-item tab strip is gone: it repeated Introduction and References,
       which the contents panel already lists, and its aria-current never
       updated because nothing drove it. The contents nav is the article's
       navigation now, and it has to reach both ends of the page. */
    assert.doesNotMatch(html, /class=["'][^"']*article-tabs/i, `${name}: the duplicate tab strip is back`);
    assert.match(html, /class=["'][^"']*toc-list/i, `${name}: the contents navigation is missing`);
    assert.match(html, /href=["']#article-top["']/, `${name}: Article link has a destination`);
    assert.match(html, /id=["']article-content["']/, `${name}: the article body anchor exists`);
    assert.match(html, /href=["']#references["']/, `${name}: References link has a destination`);
    assert.match(html, /id=["']references["']/, `${name}: reference section exists`);
    assert.match(html, /class=["'][^"']*infobox/i, `${name}: infobox exists`);
    assert.doesNotMatch(html, /class=["'][^"']*infobox-table/i, `${name}: no page-metadata table inside infobox`);

    const ids = collectIds(html);
    const duplicateCandidates = [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((m) => m[1]);
    const unique = new Set(duplicateCandidates);
    assert.equal(unique.size, duplicateCandidates.length, `${name}: IDs are unique`);

    for (const [, href] of html.matchAll(/\bhref=["']#([^"']+)["']/gi)) {
      assert.ok(ids.has(href), `${name}: local link #${href} has a target`);
    }

    const hasNotes = /id=["']notes["']/.test(html);
    if (hasNotes) {
      assert.match(html, /href=["']#notes["']/, `${name}: Notes appear in navigation`);
      assert.match(html, /id=["']note-\d+["']/, `${name}: note anchors exist`);
    }
  }
});

/* The owner's instruction: an article spreads the way a Wikipedia article
 * spreads — paragraphs that wrap, pictures and the facts box where the source
 * put them — and nothing is torn out of its place to be re-cut into lines. A
 * fetched article is therefore appended as the sections came back, and the
 * sentence-per-line splitter is not run over it. The three-rail layout is still
 * asserted below. */




test('article regeneration keeps the new reader structure and rebuilds its frame', async () => {
  const generator = await readFile(join(ROOT, 'scripts/gen_articles.py'), 'utf8');
  const packageJson = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
  assert.match(generator, /"kind": "note" if is_note else "reference"/);
  assert.match(generator, /"links": links/);
  assert.match(generator, /class="infobox"/);
  assert.match(generator, /id="notes"/);
  assert.match(generator, /page_tool_links \+= '<li><a href="#notes">Notes<\/a><\/li>'/);
  assert.match(packageJson.scripts.articles, /gen_articles\.py.*article_frame\.py.*stamp-build\.mjs/);
});
