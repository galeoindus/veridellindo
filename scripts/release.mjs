#!/usr/bin/env node
/* Veridellindo — bump the release version.
 *
 * The footer showed v5.19.0 for weeks while a dozen features shipped, because
 * the version in package.json was only ever edited by hand and nobody did.
 * A release is now a command: it bumps the version, stamps every page and
 * asset URL with it, and prints the one line to put in the commit message.
 *
 *   npm run release -- --confirm              # 5.20.0 -> 5.20.1
 *   npm run release -- minor --confirm        # 5.20.0 -> 5.21.0
 *   npm run release -- major --confirm        # 5.20.0 -> 6.0.0
 *
 * Without --confirm the script exits 2 (see below): the bare forms that used
 * to be written here could never run.
 */
import { readFile, writeFile, rename } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkgPath = join(ROOT, 'package.json');
const lockPath = join(ROOT, 'package-lock.json');
const pkg = JSON.parse(await readFile(pkgPath, 'utf8'));
const lock = JSON.parse(await readFile(lockPath, 'utf8'));

/* The version moves only when a person asks for it, in the same commit as the
 * change. There is no automatic bump in CI and this script will not run from a
 * hook, a cron job or a loop: it needs the word on the command line.
 *
 *   npm run release -- --confirm            # patch
 *   npm run release -- minor --confirm
 */
if (!process.argv.includes('--confirm')) {
  process.stderr.write(
    'release: refusing to bump the version without --confirm.\n'
    + '  The published version changes only by hand, in the commit that carries the change.\n'
    + '  Run: npm run release -- --confirm\n',
  );
  process.exit(2);
}

const current = String(pkg.version || '').trim();
const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(current);
if (!match) throw new Error(`package.json version is not semver: ${current}`);

/* Flags are not the release kind: `npm run release -- --confirm` used to hand
 * "--confirm" to the kind parser and throw. Take the first bare word instead. */
const positional = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
const kind = (positional[0] || 'patch').toLowerCase();
if (!['patch', 'minor', 'major'].includes(kind)) {
  throw new Error(`unknown release kind "${kind}" — use patch, minor or major`);
}

let [major, minor, patch] = match.slice(1).map(Number);
if (kind === 'major') { major += 1; minor = 0; patch = 0; }
else if (kind === 'minor') { minor += 1; patch = 0; }
else { patch += 1; }

const next = `${major}.${minor}.${patch}`;

/* A release with no changelog section publishes a Release whose note has to be
 * invented by the workflow ("version bump"), which is how twelve versions
 * shipped with nothing to read. The note is written first, in the same commit
 * as the change, so the section is a precondition here rather than an
 * afterthought. Refuse before anything is written: a half-bumped tree is worse
 * than no bump.
 *
 * scripts/changelog-section.mjs already decides what counts as a section, and
 * exits 1 when there is none, so this asks it rather than parsing the file a
 * second time. */
const section = spawnSync(process.execPath, [join(ROOT, 'scripts/changelog-section.mjs'), next], {
  cwd: ROOT, encoding: 'utf8',
});
if (section.status !== 0) {
  process.stderr.write(
    `release: CHANGELOG.md has no section for ${next}.\n`
    + `  Add "## ${next} — <date>" to CHANGELOG.md (move the [Unreleased] block into it), then run this again.\n`
    + `  ${String(section.stderr || '').trim()}\n`,
  );
  process.exit(2);
}

pkg.version = next;
lock.version = next;
if (lock.packages?.['']) lock.packages[''].version = next;
/* Two files that must agree, written one after the other through a temp file
 * and a rename. They used to be written concurrently in one Promise.all, so a
 * failure in the second left package.json bumped and package-lock.json behind,
 * and the release workflow then committed the mismatched pair to main. */
async function writeJsonAtomic(path, value) {
  const tmp = `${path}.tmp`;
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`);
  await rename(tmp, path);
}
await writeJsonAtomic(pkgPath, pkg);
await writeJsonAtomic(lockPath, lock);

const checkPkg = JSON.parse(await readFile(pkgPath, 'utf8'));
const checkLock = JSON.parse(await readFile(lockPath, 'utf8'));
if (checkPkg.version !== next || checkLock.version !== next || checkLock.packages?.['']?.version !== next) {
  throw new Error(`version files disagree after the bump (${checkPkg.version} / ${checkLock.version})`);
}

// Propagate the new version into config.js, every page and version.json.
execFileSync('node', [join(ROOT, 'scripts/stamp-build.mjs')], { cwd: ROOT, stdio: 'inherit' });
/* The release index is read out of git, never typed, so it is regenerated here
 * and travels in the same commit as the version it describes. */
execFileSync('node', [join(ROOT, 'scripts/release-index.mjs')], { cwd: ROOT, stdio: 'inherit' });

process.stdout.write(`\nReleased ${current} -> ${next}. Suggested commit message:\n  release: v${next}\n`);
