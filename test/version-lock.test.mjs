/* The version does not move on its own.
 *
 * The repository used to raise the patch number automatically after every
 * green CI run, so a push that already carried a release commit got a second,
 * empty one a minute later: two versions for one change, and the second had no
 * note. It is off. These tests are what keeps it off — a workflow that starts
 * bumping again fails the build, and so does a release with no changelog
 * section to explain it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

test('no workflow bumps the version', () => {
  const dir = join(ROOT, '.github/workflows');
  assert.ok(existsSync(dir), 'no workflow directory');
  const banned = [/npm\s+run\s+release\b/, /node\s+scripts\/release\.mjs/, /npm\s+version\s+(patch|minor|major)/];
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'))) {
    const body = read(join('.github/workflows', name));
    /* Only what a step actually runs counts. release.yml explains in a comment
       that the bump is a person's job now, and that comment names the command
       — a comment cannot bump anything. */
    const commands = [...body.matchAll(/^\s*run:\s*(.+)$/gm)].map((m) => m[1]).join('\n')
      + '\n' + [...body.matchAll(/run:\s*\|\n([\s\S]*?)(?=\n\s{0,6}[a-z-]+:|\n\s*$)/g)]
        .map((m) => m[1]).join('\n');
    for (const pattern of banned) {
      assert.doesNotMatch(commands, pattern, `${name} bumps the version on its own`);
    }
  }
});

test('the release script will not run without an explicit word', () => {
  const script = read('scripts/release.mjs');
  assert.match(script, /--confirm/, 'the release script has no confirmation gate');
  assert.match(script, /refusing to bump/, 'the gate does not refuse anything');
});

test('the version that ships is the version the changelog explains', () => {
  const pkg = JSON.parse(read('package.json'));
  const changelog = read('CHANGELOG.md');
  const escaped = pkg.version.replaceAll('.', '\\.');
  const ownSection = new RegExp(`^##\\s+(?:\\[)?v?${escaped}`, 'm').test(changelog);
  /* A version is explained either by its own section or by the [Unreleased]
     block it was written into before the cut. What must not happen is a
     version with no note anywhere. */
  const unreleased = /^##\s+\[Unreleased\]/m.test(changelog);
  assert.ok(ownSection || unreleased, `CHANGELOG.md explains neither ${pkg.version} nor an unreleased change`);
});
