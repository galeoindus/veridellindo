import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = read('assets/js/reconstruction/app.js');
const css = read('assets/css/reconstruction.css');
const pages = read('assets/js/views/pages.js');

test('the Feedback route renders its local report form', () => {
  assert.match(app, /route\.name === 'credits' \|\| route\.name === 'support' \|\| route\.name === 'feedback'/);
  assert.match(app, /name === 'feedback' \? mod\.renderFeedback\(\)/);
  assert.match(pages, /export function renderFeedback\(ctx\)/);
  assert.match(pages, /Reports are prepared on your device; nothing is sent automatically/);
  assert.match(css, /\.feedback-page \.feedback-form/);
  assert.match(css, /\.feedback-page \.feedback-actions/);
});

test('unknown routes render the designed Not Found view instead of a short blank-looking message', () => {
  assert.match(app, /pages\.renderNotFound\(\)/);
  assert.match(pages, /export function renderNotFound\(\)/);
});

test('route-scoped body classes are cleared when leaving Credits, Support or Feedback', () => {
  assert.match(app, /document\.body\.classList\.remove\('credits-page', 'support-page', 'feedback-page'\)/);
});


test('the standalone Help page does not render the obsolete oversized legacy bottom navigation', () => {
  const help = readFileSync(new URL('../help/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(help, /<nav\\b[^>]*class=["'][^"']*\\bbottom-nav\\b/);
  assert.match(help, /<nav class=["']mobile-nav["']/);
});
