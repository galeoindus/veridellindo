#!/usr/bin/env node
/**
 * Veridellindo — build assets/data/library.json.
 *
 * Two kinds of knowledge go in:
 *
 *   1. the articles themselves, so a question about a subject the site has
 *      written up is answered from our own text rather than a model's summary
 *      of someone else's;
 *   2. the site itself — what it is, what it can do, who built it, where the
 *      data goes, and how to get help. Without this the assistant could talk
 *      about the world but not about the product it lives in, which is the
 *      first thing a new reader asks.
 *
 * Run: node scripts/gen-library.mjs
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { htmlToText } from './lib/html-text.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

/* The reader lives in `lib/html-text.mjs`. A regular expression cannot tell a
   `>` inside an attribute value from the end of a tag, and it read the
   contents of `<style>` as if they were a section of the article. */
const text = (html) => htmlToText(html).replace(/\s+/g, ' ').trim();

const articles = readdirSync(join(ROOT, 'articles'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((slug) => {
    try { return statSync(join(ROOT, 'articles', slug, 'index.html')).isFile(); } catch { return false; }
  })
  .sort();

const items = [];
let failed = 0;

for (const slug of articles) {
  const html = read(`articles/${slug}/index.html`);
  const title = text((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || slug.replace(/_/g, ' '));
  /* The article frame names the body `wiki-prose` (the fetched article's own
     class). Falling back to the whole document, as this did, silently fed the
     header, the endmatter and the footer into the entry. */
  const prose = (html.match(/<div class="(?:prose|wiki-prose)"[^>]*>([\s\S]*?)<\/div>\s*<div class="article-endmatter/) || [])[1]
    || (html.match(/<div class="(?:prose|wiki-prose)"[^>]*>([\s\S]*?)<\/div>\s*(?:<\/article|<\/main|<section class="sec")/) || [])[1]
    || '';
  /* Collected, not just reported: process.exitCode only takes effect when the
   * process ends, so the old code carried on, wrote an entry with an empty
   * lead and overwrote library.json before exiting 1. */
  if (!prose) { console.error(`gen-library: no article body found in articles/${slug}/index.html`); failed += 1; }
  const paras = [...prose.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])).filter((p) => p.length > 80);
  const lead = paras[0] || '';
  const facts = [...html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)]
    .map((m) => ({ k: text(m[1]), v: text(m[2]).slice(0, 200) })).slice(0, 8);
  const sections = [...prose.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>([\s\S]*?)(?=<h2|$)/g)]
    .map((m) => {
      const h = text(m[1]).replace(/^\d+\.?\s*/, '');
      const p = (m[2].match(/<p[^>]*>([\s\S]*?)<\/p>/) || [])[1];
      return { h, p: p ? text(p).slice(0, 700) : '' };
    })
    .filter((s) => s.h && s.p && !/quick facts/i.test(s.h)).slice(0, 10);
  items.push({ slug, title, url: `/articles/${slug}/`, summary: lead.slice(0, 400), lead: lead.slice(0, 900), facts, sections });
}

/* ── the site itself ────────────────────────────────────────────────────────
 * Written from the pages that already exist, so the answer cannot drift from
 * the site: the reading modes and data handling come from llms.txt, the help
 * answers from the help page.
 */
const llms = read('llms.txt');
const helpHtml = read('help/index.html');
const howHtml = read('how-it-works/index.html');

const helpSections = [...helpHtml.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>([\s\S]*?)(?=<h2|<\/section|<\/main|$)/g)]
  .map((m) => ({ h: text(m[1]), p: text(m[2]).slice(0, 500) }))
  .filter((s) => s.h && s.p);

const howSections = [...howHtml.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>([\s\S]*?)(?=<h2|<\/section|<\/main|$)/g)]
  .map((m) => ({ h: text(m[1]), p: text(m[2]).slice(0, 500) }))
  .filter((s) => s.h && s.p);

items.push({
  slug: 'about-this-site',
  title: 'Veridellindo — about this site',
  url: '/how-it-works/',
  summary: 'Veridellindo combines a Wikimedia knowledge reader, a Wikipedia-focused Research Desk and Amigo, an AI assistant that selects relevant sources for factual questions.',
  lead: 'Veridellindo provides three distinct tools: a source-led Wikimedia reader, a Research Desk for searching and inspecting Wikipedia material, and Amigo, a conversational assistant that decides when research is needed and can use reference, current web, scholarly or biomedical sources when configured.',
  facts: [
    { k: 'What it is', v: 'A knowledge reader, a Wikipedia-focused Research Desk and Amigo, a separate source-aware AI assistant.' },
    { k: 'Reading modes', v: 'The reader presents Wikimedia article material and article breakdowns; Research Desk helps inspect public Wikipedia sources; Amigo generates conversational answers and cites retrieved evidence when available.' },
    { k: 'Languages', v: 'Hindi and English interface, and questions can be asked in either.' },
    { k: 'Data', v: 'No account. Bookmarks and reading preferences stay in the browser; Amigo chat history is stored in IndexedDB. Amigo messages go to the configured AI provider, and factual research queries go to the selected source providers. Research responses may be edge-cached for up to four minutes; there is no durable server-side chat-history database.' },
    { k: 'Built by', v: 'Bhola Kumar (quietdune on GitHub), as an independent project. Not part of, or endorsed by, the Wikimedia Foundation.' },
    { k: 'Built with', v: 'Plain HTML, CSS and JavaScript; Cloudflare Pages and Pages Functions; Wikimedia APIs for the reader and Research Desk; and a server-side AI gateway for Amigo. Amigo research can use Wikimedia, optional Brave Search, Crossref and Europe PMC according to intent and deployment configuration.' },
    { k: 'Contributions', v: 'Article text and images come from Wikipedia and Wikimedia Commons under their licences; the interface, code and design are the project’s own.' },
    { k: 'Cost', v: 'The reader and Research Desk use public, keyless Wikimedia APIs. Amigo availability and model costs depend on the AI provider configured by the site operator; optional Brave Search may require a commercial API plan.' },
  ],
  sections: [
    { h: 'How an answer is made', p: 'The reader and Research Desk request public Wikimedia material. Amigo first classifies the question: routine writing, coding, translation and formatting tasks skip source lookup; factual questions use the same-origin /api/research endpoint to select Wikimedia references, optional Brave Search for general/current web results, Crossref for scholarly metadata and Europe PMC for biomedical records. The message and bounded conversation context go to /api/chat and then to the configured AI provider. Returned evidence is numbered for citations; snippets are not presented as full-page reading.' },
    { h: 'What the site can do', p: 'Ask a question and get a cited answer, browse topics, read the library of full articles, use the research desk for public-source discovery, save answers and chats on your device, and switch between Hindi and English.' },
    { h: 'Where to get help', p: 'The Help page answers the common questions: search versus ask, asking in Hindi or Hinglish, saving something, keyboard shortcuts, offline behaviour, and what to do when an answer looks wrong. There is also a feedback route and an accessibility statement.' },
    ...helpSections.slice(0, 8).map((s) => ({ h: `Help — ${s.h}`, p: s.p })),
    ...howSections.slice(0, 6).map((s) => ({ h: `How it works — ${s.h}`, p: s.p })),
  ],
});

// keep a short note of the licence position, taken from llms.txt verbatim
const licence = (llms.match(/\n## [^\n]*licen[^\n]*\n([\s\S]{0,600})/i) || [])[1];
if (licence) {
  items[items.length - 1].sections.push({ h: 'Licences', p: text(licence).slice(0, 600) });
}

const payload = { count: items.length, items };
if (failed) {
  /* Nothing is written when an article could not be read: a half-built library
   * is worse than the one already committed. */
  console.error(`gen-library: ${failed} article(s) could not be read; library.json left untouched.`);
  process.exit(1);
}
writeFileSync(join(ROOT, 'assets/data/library.json'), JSON.stringify(payload) + '\n');
console.log(`library.json — ${items.length} entries (${articles.length} articles + the site), ${(JSON.stringify(payload).length / 1024).toFixed(0)} KB`);
