/* The Node version the repository claims to need, against the one its own
 * dependencies actually accept.
 *
 * `engines.node` said `>=22.12.0`, which was wrong in both directions:
 * it refused Node 20.19+ — the line this repository's own quality record shows
 * the suite passing on, and the line the sandbox runs — and it allowed Node
 * 22.12.0, which `jsdom` explicitly does not support. `npm ci --engine-strict`
 * failed on a machine where every check passes.
 *
 * The declared range is now a mirror of the strictest dependency's range, so
 * this test fails the day that dependency moves and nobody re-reads the floor.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));

/* `jsdom` is the narrowest of the development dependencies — `^20.19.0 ||
 * ^22.13.0 || >=24.0.0` — and it is the one that decides the floor. `sharp`
 * accepts `>=20.9.0` and `ws` accepts `>=10`, so both are satisfied by any
 * range that satisfies jsdom; comparing against them would only ever pass and
 * would tell nobody anything. */
const FLOOR_SETTER = 'jsdom';

function enginesOf(name) {
  const path = join(ROOT, 'node_modules', name, 'package.json');
  try {
    return JSON.parse(readFileSync(path, 'utf8')).engines?.node || '';
  } catch {
    return '';
  }
}

test('package.json and package-lock.json declare the same Node range', () => {
  const declared = pkg.engines?.node;
  const locked = lock.packages?.['']?.engines?.node;
  assert.ok(declared, 'package.json declares no engines.node');
  assert.equal(locked, declared, 'package-lock.json disagrees with package.json about Node');
});

test('the declared Node range is the dependency\'s range without its EOL line', () => {
  const range = enginesOf(FLOOR_SETTER);
  if (!range) return; // not installed: nothing to compare against
  /* The policy is "maintained Node lines only" (see runtime-policy.test.mjs),
   * and jsdom's range still carries a Node 20 line. Dropping that line is the
   * whole rule, so the expected value is derived rather than typed: when jsdom
   * moves, this test asks the question again instead of passing quietly. */
  const maintained = range
    .split('||')
    .map((part) => part.trim())
    .filter((part) => !/\^20\./.test(part))
    .join(' || ');
  assert.equal(
    pkg.engines.node, maintained,
    `${FLOOR_SETTER} accepts ${range}; without its end-of-life Node 20 line that is `
    + `"${maintained}", and the project declares "${pkg.engines.node}" — update `
    + 'package.json, package-lock.json, README.md and docs/MAINTENANCE.md together',
  );
});

test('the documented floor matches the declared one', () => {
  const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
  const declared = pkg.engines.node;
  // The three lines the range covers, as a reader would write them.
  const floor = declared.match(/(\d+)\.(\d+)/);
  if (floor) {
    const stated = new RegExp(`Node\\.js ${floor[1]}\\.${floor[2]} or newer`);
    assert.match(readme, stated, 'README does not state the Node floor the package declares');
  }
  const maintenance = readFileSync(join(ROOT, 'docs/MAINTENANCE.md'), 'utf8');
  assert.match(maintenance, /22\.13/, 'docs/MAINTENANCE.md does not state the Node floor');
});
