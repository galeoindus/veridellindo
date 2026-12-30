import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('SEO health check does not truncate descriptions at an apostrophe', () => {
  const output = execFileSync(process.execPath, ['scripts/health-check.mjs'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.doesNotMatch(output, /articles\/index\.html: meta description is/);
  assert.match(output, /no problems found/);
});
