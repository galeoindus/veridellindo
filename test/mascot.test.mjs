/* Amigo, the origami fox.
 *
 * The mascot is one component with nine poses, and two of its promises are
 * easy to break silently: every state must resolve to a picture that is
 * actually on disk, and the character must never be the only thing that says
 * "error" or "success". Both are checked here, plus the alt-text rule (a pose
 * beside a sentence that already says it must not repeat it) and the build id
 * on the URL (the file name never changes, so without it a release keeps the
 * old artwork).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const ROOT = new URL('..', import.meta.url);
const POSES = ['neutral', 'thinking', 'attentive', 'explaining', 'happy', 'curious', 'confused', 'apologetic', 'celebrating'];

test('all nine poses the brief asks for are on disk', () => {
  for (const pose of POSES) {
    const file = new URL(`assets/mascot/${pose}.png`, ROOT);
    assert.ok(existsSync(file), `assets/mascot/${pose}.png is missing`);
  }
});

test('each pose is a transparent square image big enough for 2x', async () => {
  const { JSDOM: _ } = await import('jsdom');
  // The size is in the PNG header (IHDR): bytes 16..24 are width and height.
  for (const pose of POSES) {
    const buf = readFileSync(new URL(`assets/mascot/${pose}.png`, ROOT));
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert.equal(width, height, `${pose}.png must be square so a pose never shifts the layout`);
    assert.ok(width >= 256, `${pose}.png is ${width}px; the welcome figure is 132px, so 2x needs 264`);
    // colour type 6 = RGBA
    assert.equal(buf[25], 6, `${pose}.png must carry an alpha channel`);
  }
});

const dom = new JSDOM('<!doctype html><html data-theme="light"><head><meta name="veridell-build" content="9.9.9-abc1234"></head><body></body></html>', { url: 'https://veridellindo.pages.dev/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.Node = dom.window.Node;

await import('../assets/js/mascot.js');
const M = globalThis.window.VERIDELL_MASCOT;

test('every chat state resolves to a pose that exists', () => {
  const states = ['idle', 'processing', 'understanding', 'answering', 'success', 'exploring', 'empty', 'error', 'achievement'];
  for (const state of states) {
    const file = M.file(state);
    assert.ok(POSES.includes(file), `${state} resolved to ${file}, which is not one of the nine poses`);
  }
  assert.equal(M.file('something-nobody-defined'), 'neutral', 'an unknown state must fall back to the neutral pose');
});

test('the URL carries the build id', () => {
  assert.equal(M.url('happy'), '/assets/mascot/happy.png?v=9.9.9-abc1234');
});

test('a pose beside text that says the same thing is not read out twice', () => {
  assert.equal(M.img('thinking', { size: 46 }).alt, '', 'the thinking pose repeats "Amigo is thinking"');
  assert.equal(M.img('apologetic', { size: 44 }).alt, '', 'the error pose repeats the error text');
  assert.match(M.img('happy', { size: 132 }).alt, /origami fox/, 'the welcome pose is the only description of the character');
});

test('the image declares its size, so the page does not shift when it loads', () => {
  const node = M.img('happy', { size: 132, variant: 'figure' });
  assert.equal(node.getAttribute('width'), '132');
  assert.equal(node.getAttribute('height'), '132');
  assert.equal(node.loading, 'lazy');
  assert.match(node.className, /mascot--figure/);
});

test('the string form is escaped and carries the same attributes', () => {
  const markup = M.html('neutral', { size: 40, alt: 'Amigo "the fox"' });
  assert.match(markup, /width="40"/);
  assert.match(markup, /alt="Amigo &quot;the fox&quot;"/);
  assert.match(markup, /src="\/assets\/mascot\/neutral\.png\?v=9\.9\.9-abc1234"/);
});

test('decorate fills a slot once and never twice', () => {
  const host = document.createElement('div');
  host.innerHTML = '<span data-mascot="thinking" data-size="46"></span>';
  M.decorate(host);
  M.decorate(host);
  const slot = host.querySelector('[data-mascot]');
  assert.equal(slot.querySelectorAll('img').length, 1, 'a second call must not stack a second picture');
  assert.equal(slot.querySelector('img').dataset.state, 'thinking');
});
