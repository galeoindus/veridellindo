/* Amigo has one branded mascot in the welcome and agent-picker surfaces.
 * It is not repeated beside every answer or used as a typing indicator: chat
 * content remains the focus, and progress is still represented by the dots.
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

test('the mascot stays in the welcome/picker surfaces, not on individual messages', () => {
  const app = read('amigo/app.js');
  assert.doesNotMatch(app, /AMIGO_ASSETS/, 'the pose table is back');
  assert.doesNotMatch(app, /setAmigoMood/, 'the mood setter is back');
  assert.doesNotMatch(app, /amigo-chat-avatar/, 'the per-message avatar is back');
  assert.match(app, /AMIGO_MASCOT_URI/, 'the welcome hero no longer uses the branded mascot');
  assert.doesNotMatch(app, /amigo-chat-avatar/, 'the per-message avatar is back');
  assert.doesNotMatch(app, /class="who/, 'the empty author column is back');
});

test('the waiting state is the dots, not a character', () => {
  const app = read('amigo/app.js');
  assert.match(app, /typing-dots/);
  assert.doesNotMatch(app, /typing-mascot/);
});
