import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = read('assets/js/reconstruction/app.js');

test('refreshing the same article restores its cached node before teardown', () => {
  const start = app.indexOf('async function renderCurrent()');
  const end = app.indexOf('async function renderExplore(', start);
  const flow = app.slice(start, end);
  assert.match(flow, /const sameArticle = route\.name === 'article'/);
  assert.match(flow, /if \(sameArticle && restoreArticleView\(route\)\)/);
  assert.ok(flow.indexOf('restoreArticleView(route)') < flow.indexOf('teardown();'));
  assert.match(flow, /same-article-restore/);
});

test('leaving the article still aborts an in-flight translation safely', () => {
  const start = app.indexOf('function teardown()');
  const end = app.indexOf('\nfunction setLoading', start);
  const teardown = app.slice(start, end);
  assert.match(teardown, /activeTranslationAbort\.abort\(\)/);
  assert.match(app, /if \(controller\.signal\.aborted \|\| !panel\.isConnected\)/);
});
