import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(join(ROOT, file), 'utf8');
const html = read('amigo/index.html');
const app = read('amigo/app.js');
const css = read('amigo/redesign.css');

test('Amigo exposes an accessible agent picker from the main chat header', () => {
  assert.match(html, /id="btnAgents"[^>]*aria-haspopup="dialog"/);
  assert.match(html, /id="agentOverlay"[^>]*aria-hidden="true"/);
  assert.match(html, /role="dialog" aria-modal="true" aria-labelledby="agentTitle"/);
  assert.match(html, /id="agentSearch"/);
  assert.match(html, /id="agentGrid"[^>]*aria-label="Available Amigo agents"/);
});

test('agent choices are built from the existing skill manifest without replacing skill routing', () => {
  assert.match(app, /function renderAgentPicker\(\)/);
  assert.match(app, /function makeAgentCard\(/);
  assert.match(app, /function selectAgent\(id\)/);
  assert.match(app, /function routeSkill\(t\)/);
  assert.match(app, /settings\.skill === "auto" && curHistory\(\)\.length === 0/);
  assert.match(app, /agentSearch"\)\.addEventListener\("input", renderAgentPicker/);
  assert.doesNotMatch(app, /settings\.skill = "auto";\s*\/\/.*every load/i);
});

test('the agent picker traps focus, returns focus and makes the background inert', () => {
  assert.match(app, /function agentFocusables\(\)/);
  assert.match(app, /_agentBackgroundState\.forEach\(\(\{el\}\) => el\.setAttribute\("inert", ""\)\)/);
  assert.match(app, /event\.key === "Escape"/);
  assert.match(app, /event\.key !== "Tab"/);
  assert.match(app, /back\.focus\(\)/);
});

test('agent cards and Amigo mascot are responsive, self-hosted assets', () => {
  const mascot = join(ROOT, 'assets/img/brand/amigo-agent-mascot.webp');
  assert.ok(existsSync(mascot), 'the mascot image is missing');
  assert.ok(statSync(mascot).size < 120_000, 'the mascot image should be optimized for the chat UI');
  assert.match(css, /\.agent-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2/s);
  assert.match(css, /@media \(max-width: 700px\)[\s\S]*?\.agent-grid\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('the dynamically rendered welcome hero has a single decorative image attribute', () => {
  const hero = app.slice(app.indexOf('function showHero()'), app.indexOf('function renderAll()'));
  assert.match(hero, /amigo-mascot-stage/);
  assert.doesNotMatch(hero, /aria-hidden="true"[^>]*aria-hidden="true"/);
});
