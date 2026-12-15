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

test('the waiting state is the dots, not a character', () => {
  const app = read('amigo/app.js');
  assert.match(app, /typing-dots/);
  assert.doesNotMatch(app, /typing-mascot/);
});
