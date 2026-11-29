/* The site's own record, and the chat's use of it.
 *
 * The assistant could research the world and say nothing reliable about the
 * page it was running on: asked who built the site or which version it was, it
 * guessed. These tests hold the record still, and hold the wiring that puts it
 * in front of the model and in front of a reader with no network.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const source = read('assets/js/site-knowledge.js');
const app = read('amigo/app.js');
const chatPage = read('amigo/index.html');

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

test('the record names the maker, the repository and the licence', () => {
  assert.equal(site.facts.name, 'Veridellindo');
  assert.equal(site.facts.maker, 'Bhola Kumar');
  assert.match(site.facts.repo, /^https:\/\/github\.com\/galeoindus\/veridellindo$/);
  assert.equal(site.facts.licence, 'MIT');
  assert.match(site.facts.firstCommit, /2026/);
});

test('the version and the build come from the page, not from a constant', () => {
  assert.equal(site.facts.version, '9.9.9');
  assert.equal(site.facts.build, '9.9.9-abcdef0');
  const answer = site.answer('which version is this site on?');
  assert.ok(answer, 'no answer for the version question');
  assert.equal(answer.id, 'version');
  assert.match(answer.text, /9\.9\.9/);
  assert.equal(site.answer('साइट का वर्जन क्या है?')?.id, 'version', 'the Hindi version question is not matched');
  const plain = loadSite();
  assert.equal(plain.facts.version, 'unknown', 'a page with no stamp must say unknown, not invent one');
});

test('who made the site is answered, in English and in Hindi', () => {
  const en = site.answer('Who developed this site?');
  assert.ok(en, 'no answer for the developer question');
  assert.equal(en.id, 'maker');
  assert.match(en.text, /Bhola Kumar/);
  assert.match(en.text, /github\.com\/galeoindus/);

  const hi = site.answer('यह साइट किसने बनाई?');
  assert.ok(hi, 'no answer for the Hindi developer question');
  assert.match(hi.text, /भोला कुमार/);
});

test('when it started, and what it costs, are answered', () => {
  assert.equal(site.answer('When was this website launched?')?.id, 'started');
  assert.equal(site.answer('यह साइट कब बनी?')?.id, 'started', 'the Hindi date question is not matched');
  assert.equal(site.answer('Is this site free?')?.id, 'free');
  assert.equal(site.answer('What licence is the code under?')?.id, 'licence');
  assert.equal(site.answer('Where is the source code?')?.id, 'code');
});

test('an ordinary question is left to the model', () => {
  for (const question of [
    'What is a black hole?',
    'Write me a Python function that reverses a list',
    'Who was Ashoka?',
    'Summarise this article',
    'How do I centre a div?',
  ]) {
    assert.equal(site.answer(question), null, `the site answer hijacked: ${question}`);
  }
});

test('a very long message is not treated as a site question', () => {
  assert.equal(site.answer('who made this site ' + 'and '.repeat(200) + 'more'), null);
});

test('the prompt block carries the facts the model needs', () => {
  const prompt = site.prompt();
  for (const needle of ['Veridellindo', 'Bhola Kumar', 'MIT', 'github.com/galeoindus/veridellindo', '9.9.9', '/help', '#/credits']) {
    assert.ok(prompt.includes(needle), `the prompt block is missing ${needle}`);
  }
  assert.ok(prompt.length > 800, 'the prompt block is too thin to ground an answer');
});

test('an article match needs a real hit, not one shared word', () => {
  const items = [
    { title: 'ISRO', summary: 'The Indian Space Research Organisation.', lead: 'ISRO is the national space agency of India.', sections: [{ h: 'History', p: 'Formed in 1969.' }], url: '/articles/ISRO/' },
    { title: 'Chess', summary: 'A board game.', lead: 'Chess is played on a board.', sections: [{ h: 'Rules', p: 'Each player moves in turn.' }], url: '/articles/Chess/' },
  ];
  assert.equal(site.matchArticle('When was ISRO formed?', items)?.title, 'ISRO');
  assert.equal(site.matchArticle('How do the pieces move in chess', items)?.title, 'Chess');
  assert.equal(site.matchArticle('What is the capital of Peru?', items), null);
  assert.equal(site.matchArticle('', items), null);
});

test('the matcher answers real questions from the real library, and refuses the wrong ones', () => {
  const library = JSON.parse(read('assets/data/library.json')).items;
  const cases = [
    ['What is photosynthesis?', 'Photosynthesis'],
    ['Tell me about Chandrayaan-3', 'Chandrayaan-3'],
    ['How does UPI work?', 'Unified Payments Interface'],
    ['Who was Ashoka?', 'Ashoka'],
    ['what is a black hole', 'Black hole'],
    ['What is Veridellindo?', 'Veridellindo \u2014 about this site'],
  ];
  for (const [question, want] of cases) {
    assert.equal(site.matchArticle(question, library)?.title, want, question);
  }
  for (const question of ['What is the capital of Peru?', 'Who won the 1994 football World Cup?', 'How do I use this site?']) {
    assert.equal(site.matchArticle(question, library), null, `the matcher quoted an article for: ${question}`);
  }
});

test('the chat page loads the record before the app that reads it', () => {
  const record = chatPage.indexOf('/assets/js/site-knowledge.js');
  const chat = chatPage.indexOf('/amigo/app.js');
  assert.ok(record !== -1, 'the chat page does not load the site record');
  assert.ok(record < chat, 'the site record is loaded after the app that uses it');
  assert.match(chatPage.slice(record, record + 120), /\?v=/, 'the record is loaded without a version');
});

test('the app grounds the model and answers exact facts from the record', () => {
  assert.match(app, /function siteFactsPrompt\(/);
  assert.match(app, /function siteFactAnswer\(/);
  assert.match(app, /sys \+= "\\n\\n" \+ siteFacts/, 'the facts are not appended to the system prompt');
  assert.match(app, /const siteFact = \(!atts\.length && !settings\.imageMode\) \? siteFactAnswer\(text\) : null;/);
  assert.match(app, /Answered from this site/);
});

test('the site\u2019s own articles are offered to the research step', () => {
  assert.match(app, /async function siteArticleItems\(/);
  assert.match(app, /assets\/data\/library\.json/);
  assert.match(app, /add\("This site's own articles", siteArticleItems\(q\)\)/);
});

test('every article the library lists is one the site publishes', () => {
  const library = JSON.parse(read('assets/data/library.json'));
  assert.ok(library.count >= 13, 'the library lost its articles');
  for (const item of library.items) {
    assert.ok(item.title && item.url, 'an article record is incomplete');
    assert.ok(item.summary || item.lead, `${item.title} has nothing to quote`);
    // A record that points at a page the site does not publish is worse than no
    // record: the matcher would quote it and the link would 404.
    const page = new URL(`${item.url.replace(/^\//, '')}index.html`, ROOT);
    assert.ok(existsSync(page), `${item.title} points at ${item.url}, which the site does not publish`);
  }
  const about = library.items.find((i) => /about this site/i.test(i.title));
  assert.ok(about, 'the library no longer carries the page about the site itself');
});
