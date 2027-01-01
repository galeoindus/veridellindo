/* Veridellindo site-guide and Amigo routing regressions. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const source = read('assets/js/site-knowledge.js');
const app = read('amigo/app.js');
const chatPage = read('amigo/index.html');

/* The repository address is looked for as one whole token: the text is split on
 * whitespace, each token is stripped of the punctuation a sentence or markdown
 * puts around it, and it is compared exactly. A substring search would also
 * accept a look-alike address that merely contains the repository path. */
const REPO_URL = 'https://github.com/quietdune/veridellindo';
const urlTokens = (text) => String(text).split(/\s+/).map((token) => token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
const mentionsUrl = (text, url) => urlTokens(text).some((token) => token === url);

function loadSite(meta = {}) {
  const document = {
    querySelector(selector) {
      const match = /meta\[name="([^"]+)"\]/.exec(selector);
      if (!match) return null;
      const value = meta[match[1]];
      return value === undefined ? null : { getAttribute: () => value };
    },
  };
  const context = { window: {}, document, module: { exports: {} } };
  vm.runInNewContext(source, context);
  return context.window.VERIDELL_SITE;
}

const site = loadSite({ 'veridell-version': '9.9.9', 'veridell-build': '9.9.9-abcdef0' });

test('the record names the maker and licence, and points at the public repository', () => {
  assert.equal(site.facts.name, 'Veridellindo');
  assert.equal(site.facts.maker, 'Bhola Kumar');
  // The repository is public (github.com/quietdune/veridellindo, MIT): the
  // record names it, and still carries no route under the old account name.
  assert.doesNotMatch(source, /galeoindus\/veridellindo/);
  assert.ok(mentionsUrl(source, REPO_URL));
  /* The licence record names the content licences a reader can reuse — the
   * same claim the Credits page makes. */
  assert.match(site.facts.licence, /CC BY-SA 4\.0/);
  assert.match(site.facts.licence, /CC0/);
  assert.doesNotMatch(site.facts.licence, /\bMIT\b/);
  assert.equal(site.facts.firstCommit, '20 October 2026');
});

test('version and build come from page metadata, not a hard-coded guess', () => {
  assert.equal(site.facts.version, '9.9.9');
  assert.equal(site.facts.build, '9.9.9-abcdef0');
  assert.equal(site.answer('which version is this site on?')?.id, 'version');
  assert.match(site.answer('which version is this site on?').text, /9\.9\.9/);
  assert.equal(site.answer('साइट का वर्जन क्या है?')?.id, 'version');
  assert.equal(loadSite().facts.version, 'unknown');
});

test('maker, launch date, price model and source-code facts are answerable', () => {
  const en = site.answer('Who developed this site?');
  assert.equal(en?.id, 'maker');
  assert.match(en.text, /Bhola Kumar/);
  assert.match(en.text, /^[^\n]*https:\/\/github\.com\/quietdune/);
  assert.match(site.answer('यह साइट किसने बनाई?')?.text || '', /भोला कुमार/);
  assert.equal(site.answer('When was this website launched?')?.id, 'started');
  assert.match(site.answer('When was this website launched?').text, /20 October 2026/);
  assert.equal(site.answer('यह साइट कब बनी?')?.id, 'started');
  assert.equal(site.answer('Is this site free?')?.id, 'free');
  assert.equal(site.answer('What licence is the code under?')?.id, 'licence');
  assert.equal(site.answer('Where is the source code?')?.id, 'code');
  const code = site.answer('Where is the source code?');
  assert.ok(mentionsUrl(code.text, REPO_URL));
  assert.doesNotMatch(code.text, /not published publicly|repository is private/);
  // The Hindi twin answers when the reader writes in Devanagari.
  assert.ok(mentionsUrl(site.answer('source code कहाँ है?')?.text || '', REPO_URL));
  assert.doesNotMatch(site.answer('Is this site free?').text, /open source/);
  assert.equal(site.answer('What does Amigo do?')?.id, 'amigo');
});

test('site question classifier routes site features without hijacking ordinary questions', () => {
  for (const question of [
    'How do I use the reading history on this website?',
    'How do I open the Credits & Contributors page?',
    'Where is Sources & Attribution?',
    'What is Amigo?',
    'What does Amigo do?',
    'How do I configure OpenRouter for this site?',
    'Where is the feedback form?',
    'What can I do here?',
    'How do I use Amigo?',
    'How does this chat work?',
    'यह साइट कैसे काम करती है?',
  ]) assert.equal(site.isSiteQuestion(question), true, question);

  for (const question of [
    'What is a black hole?',
    'Write me a Python function that reverses a list',
    'Who was Ashoka?',
    'How do I centre a div?',
    'Amigo, what is artificial intelligence?',
  ]) assert.equal(site.isSiteQuestion(question), false, question);
});

test('long or ordinary questions are not answered by the exact-fact FAQ', () => {
  for (const question of [
    'What is a black hole?',
    'Write me a Python function that reverses a list',
    'Who was Ashoka?',
    'Summarise this article',
    'How do I centre a div?',
    'who made this site ' + 'and '.repeat(200) + 'more',
  ]) assert.equal(site.answer(question), null, question);
});

test('site prompt carries the live provider, sources, pages and licence facts', () => {
  const prompt = site.prompt();
  for (const needle of [
    'Veridellindo', 'Bhola Kumar', 'MIT', 'github.com/quietdune/veridellindo',
    '9.9.9', '/help', '#/credits', '#/sources', '#/feedback', '#/support', 'OpenRouter', 'Workers AI',
    'Wikidata', 'Internet Archive', 'Transformers.js', 'Dependabot', 'Sarvam AI', 'axe-core', 'MPL-2.0', 'GitHub Actions', 'Python 3', 'Beautiful Soup 4', 'lxml', 'Chromium',
  ]) assert.ok(prompt.includes(needle), 'site prompt missing ' + needle);
  assert.ok(prompt.length > 1400);
  assert.doesNotMatch(prompt, /DuckDuckGo|GDELT|Open-Meteo/);
  // No route to a private repository may reach the model or the reader.
  assert.doesNotMatch(prompt, /galeoindus\/veridellindo|\/releases|\/blob\//);
  assert.match(prompt, /Source code: public at https:\/\/github\.com\/quietdune\/veridellindo/);
  assert.ok(Array.isArray(site.contributors) && site.contributors.length >= 4);
  assert.ok(Array.isArray(site.openSoftware) && site.openSoftware.some((item) => /axe-core/.test(item)));
  assert.ok(Array.isArray(site.hostedServices) && site.hostedServices.some((item) => /OpenRouter/.test(item)));
});

test('the article matcher requires a meaningful hit rather than one shared word', () => {
  const items = [
    { title: 'ISRO', summary: 'The Indian Space Research Organisation.', lead: 'ISRO is the national space agency of India.', sections: [{ h: 'History', p: 'Formed in 1969.' }] },
    { title: 'Chess', summary: 'A board game.', lead: 'Chess is played on a board.', sections: [{ h: 'Rules', p: 'Each player moves in turn.' }] },
  ];
  assert.equal(site.matchArticle('When was ISRO formed?', items)?.title, 'ISRO');
  assert.equal(site.matchArticle('How do the pieces move in chess', items)?.title, 'Chess');
  assert.equal(site.matchArticle('What is the capital of Peru?', items), null);
  assert.equal(site.matchArticle('', items), null);
});

test('the published site library describes the reader, Research Desk and Amigo separately', () => {
  const library = JSON.parse(read('assets/data/library.json'));
  const about = library.items.find((item) => item.slug === 'about-this-site');
  assert.ok(about);
  assert.match(about.summary, /Wikimedia knowledge reader/);
  assert.match(about.summary, /Research Desk/);
  assert.match(about.summary, /Amigo/);
  const data = about.facts.find((fact) => fact.k === 'Data')?.v || '';
  assert.match(data, /four minutes/);
  assert.match(data, /source providers/);
  const providers = about.sections.find((section) => section.h === 'How an answer is made')?.p || '';
  for (const provider of ['Brave Search', 'Crossref', 'Europe PMC', '/api/research']) assert.ok(providers.includes(provider), provider);
  assert.doesNotMatch(about.summary + about.lead, /every answer carries the source|answer taken from a published encyclopaedia entry/i);
});

test('Amigo loads the site guide before app.js and sends the published library as context', () => {
  const siteScript = chatPage.indexOf('/assets/js/site-knowledge.js');
  const appScript = chatPage.indexOf('/amigo/app.js');
  assert.ok(siteScript >= 0 && appScript > siteScript);
  assert.match(app, /const siteQuestion = Boolean/);
  assert.match(app, /if \(siteQuestion\) \{/);
  assert.match(app, /Checking the Veridellindo site guide/);
  assert.match(app, /buildSystemPrompt\(\{ siteQuestion \}\)/);
  assert.match(app, /loadSiteGuideContext/);
  assert.match(app, /assets\/data\/library\.json/);
  assert.match(app, /SITE-GUIDE TURN: No external research was run/);
  assert.match(chatPage, /Relevant sources are selected when useful · site guide for site questions/);
});

test('factual turns use source-aware retrieval while ordinary tasks skip it', () => {
  assert.match(app, /await amigoResearch\(text/);
  assert.match(app, /researchBlockFromEvidence\(research/);
  assert.match(app, /application selects sources according to the request/);
  assert.match(app, /SOURCE LOOKUP: NOT NEEDED FOR THIS TASK/);
  assert.match(app, /research\.skipped/);
  assert.doesNotMatch(app, /runConnectors|serpSearch|googleSearch|ddg\(|gdeltSearch|weatherFor|readUrl/);
});

test('every library entry has a published page and the count agrees with the guide', () => {
  const library = JSON.parse(read('assets/data/library.json'));
  /* The count must follow the published pages, not a number typed once: it
     said 14 while 22 article directories existed, so the assistant answered
     "14 articles" for a site that publishes 22. */
  const published = readdirSync(new URL('../articles/', import.meta.url), { withFileTypes: true })
    .filter((entry) => entry.isDirectory()).length;
  assert.equal(library.count, published + 1, `library.json holds ${library.count} entries for ${published} published articles`);
  assert.equal(library.items.length, library.count);
  for (const item of library.items) {
    assert.ok(item.title && item.url);
    assert.ok(item.summary || item.lead, item.title + ' has no summary or lead');
    const page = new URL(item.url.replace(/^\//, '') + 'index.html', ROOT);
    assert.ok(existsSync(page), item.title + ' points at an unpublished page');
  }
  assert.ok(library.items.some((item) => /about this site/i.test(item.title)));
});
