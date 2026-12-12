import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../assets/js/wiki-tools.js', import.meta.url), 'utf8');

function makeLink(id) {
  const attributes = new Map([['href', '#' + id]]);
  const classes = new Set();
  let scrollCount = 0;
  return {
    attributes,
    classes,
    classList: {
      add: (value) => classes.add(value),
      remove: (value) => classes.delete(value),
    },
    getAttribute: (name) => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: (name) => attributes.delete(name),
    getBoundingClientRect: () => id === 'section-one'
      ? { top: 180, bottom: 210 } : { top: 20, bottom: 40 },
    scrollIntoView: () => { scrollCount += 1; },
    get scrollCount() { return scrollCount; },
  };
}

function runAtWidth(isCompact) {
  const links = ['article-content', 'section-one', 'references'].map(makeLink);
  const targets = new Map(links.map((link) => {
    const id = link.getAttribute('href').slice(1);
    return [id, { id }];
  }));
  const callbacks = new Map();
  const mediaListeners = [];
  let observed = [];

  const nav = { querySelectorAll: () => links, getBoundingClientRect: () => ({ top: 0, bottom: 100 }) };
  const summary = { addEventListener: (name, callback) => callbacks.set('summary:' + name, callback) };
  const rail = {
    open: true,
    querySelector: (selector) => selector === '.toc' ? nav : selector === '.toc-summary' ? summary : null,
  };
  const document = {
    querySelectorAll: () => [],
    querySelector: (selector) => selector === '.page-article .toc-rail' ? rail : null,
    getElementById: (id) => targets.get(id) ?? null,
  };
  const media = {
    matches: isCompact,
    addEventListener: (_name, callback) => mediaListeners.push(callback),
  };
  class Observer {
    constructor(callback, options) { this.callback = callback; this.options = options; observed = []; }
    observe(target) { observed.push(target); }
  }
  const window = {
    location: { pathname: '/articles/Test/', origin: 'https://example.test', hash: '' },
    matchMedia: () => media,
    addEventListener: (name, callback) => callbacks.set('window:' + name, callback),
  };

  runInNewContext(source, { document, window, URL, IntersectionObserver: Observer });
  return { rail, links, callbacks, media, mediaListeners, Observer, observed, targets };
}

test('the static article contents rail starts collapsed on a tablet and activates the section being read', () => {
  const state = runAtWidth(true);
  assert.equal(state.rail.open, false);
  assert.deepEqual(state.observed.map((target) => target.id), ['article-content', 'section-one', 'references']);

  const observer = state.rail._tocObserver;
  observer.callback([
    { isIntersecting: true, target: { id: 'article-content' }, boundingClientRect: { top: 88 } },
    { isIntersecting: true, target: { id: 'section-one' }, boundingClientRect: { top: 24 } },
  ]);
  assert.equal(state.links[1].classes.has('is-active'), true);
  assert.equal(state.links[1].getAttribute('aria-current'), 'location');
  assert.equal(state.links[0].getAttribute('aria-current'), null);
  assert.equal(state.links[1].scrollCount, 1, 'the active TOC link is scrolled into the visible part of its own list');
});

test('the static article contents rail remains open on a desktop layout', () => {
  const state = runAtWidth(false);
  assert.equal(state.rail.open, true);
});

test('a manual contents choice is not overwritten when the viewport changes', () => {
  const state = runAtWidth(true);
  state.callbacks.get('summary:click')();
  state.rail.open = true;
  state.media.matches = false;
  for (const listener of state.mediaListeners) listener();
  assert.equal(state.rail.open, true);
});
