/* The chat interface carries no character.
 *
 * Amigo used to greet every reader with a botanical companion — nine pose
 * assets, an avatar on every assistant turn and a mood map from request state
 * to pose. The owner asked for it to go: the assistant is identified by name
 * and a signature line now, and the waiting state is three dots, which report
 * progress rather than a personality.
 *
 * These tests fail if the character creeps back in.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');

test('the fox never comes back to a page, a stylesheet or the chat', () => {
  for (const page of ['index.html', '404.html', 'amigo/index.html', 'help/index.html', 'how-it-works/index.html']) {
    assert.doesNotMatch(read(page), /assets\/mascot|mascot--/, `${page} still references the removed character`);
  }
  for (const sheet of ['amigo/app.css', 'amigo/redesign.css', 'assets/css/brand-refresh.css', 'assets/css/experience.css']) {
    assert.doesNotMatch(read(sheet), /\.mascot/, `${sheet} still styles the removed character`);
  }
  assert.equal(existsSync(join(root, 'assets/mascot')), false, 'the mascot artwork folder is back');
  assert.equal(existsSync(join(root, 'assets/js/mascot.js')), false, 'the mascot component is back');
});

test('no pose artwork ships any more', () => {
  assert.equal(existsSync(join(root, 'assets/img/mascot')), false, 'the mascot folder is back');
  for (const pose of ['idle', 'wave', 'think', 'warm', 'celebrate', 'explain', 'welcome', 'listen', 'joy']) {
    assert.equal(
      existsSync(join(root, `assets/img/mascot/amigo-${pose}.webp`)),
      false,
      `assets/img/mascot/amigo-${pose}.webp is back`,
    );
  }
});

test('the chat application has no avatar, mood map or pose table', () => {
  const app = read('amigo/app.js');
  assert.doesNotMatch(app, /AMIGO_ASSETS/, 'the pose table is back');
  assert.doesNotMatch(app, /setAmigoMood/, 'the mood setter is back');
  assert.doesNotMatch(app, /amigo-chat-avatar/, 'the per-message avatar is back');
  assert.doesNotMatch(app, /img\/mascot/, 'the chat still loads mascot art');
  assert.doesNotMatch(app, /class="who/, 'the empty author column is back');
});

test('the chat stylesheet has no character rules left', () => {
  for (const sheet of ['amigo/app.css', 'amigo/redesign.css', 'assets/css/experience.css']) {
    const css = read(sheet);
    assert.doesNotMatch(css, /amigo-chat-avatar/, `${sheet} still styles the avatar`);
    assert.doesNotMatch(css, /amigo-chat-art/, `${sheet} still styles the illustration`);
    assert.doesNotMatch(css, /\.amigo-who/, `${sheet} still styles the author column`);
  }
});

test('the welcome still greets a first-time reader', () => {
  const app = read('amigo/app.js');
  assert.match(app, /Hi, I’m Amigo\./);
  assert.match(app, /class="amigo-chat-welcome"/);
  const css = read('assets/css/experience.css');
  assert.match(css, /\.amigo-chat-welcome/);
  // one column now that there is no picture beside it
  assert.doesNotMatch(css, /amigo-chat-welcome[^}]*grid-template-columns/, 'the welcome is still a two-column grid');
});

test('the waiting state is the dots, not a character', () => {
  const app = read('amigo/app.js');
  assert.match(app, /typing-dots/);
  assert.doesNotMatch(app, /typing-mascot/);
});
