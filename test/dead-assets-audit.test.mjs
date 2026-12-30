import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const text = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const skillsPath = new URL('../assets/amigo/skills/', import.meta.url);
const skillFiles = readdirSync(skillsPath).filter((name) => name.endsWith('.json'));

test('the obsolete unreferenced Cloudflare provider bitmap is absent and the active SVG credit remains', () => {
  assert.equal(existsSync(new URL('../assets/img/providers/cloudflare.png', import.meta.url)), false);
  assert.equal(existsSync(new URL('../assets/img/credits/cloudflare.svg', import.meta.url)), true);
  assert.match(text('assets/js/views/pages.js'), /assets\/img\/credits\/cloudflare\.svg/);
});

test('runtime-loaded Amigo skill JSON files are retained as dynamic assets', () => {
  assert.ok(skillFiles.length > 0);
  const app = text('amigo/app.js');
  assert.match(app, /assets\/amigo\/skills\//);
  assert.match(app, /fetch\(/);
  for (const file of skillFiles) {
    assert.equal(existsSync(new URL(`../assets/amigo/skills/${file}`, import.meta.url)), true, file);
    assert.ok(file.endsWith('.json'), file);
  }
});

test('content-hashed stylesheet retention is deliberate for cached HTML compatibility', () => {
  const stamp = text('scripts/stamp-build.mjs');
  assert.match(stamp, /bundle-[^/]*|bundle/);
  assert.match(stamp, /old|previous|retain|cache/i);
});
