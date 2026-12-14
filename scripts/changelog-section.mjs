#!/usr/bin/env node
/* Print one release's section of CHANGELOG.md, ready to paste into a GitHub
 * Release.
 *
 *   node scripts/changelog-section.mjs 7.1.19
 *   node scripts/changelog-section.mjs            # the version in package.json
 *
 * Why this exists: the repository published twelve versions and not one GitHub
 * Release, so the Releases page said "no published releases" and a news site
 * wrote it up as an inactive project. A release note is only trustworthy if it
 * is the same text the changelog carries, so it is read from there rather than
 * retyped.
 *
 * Exit 1 when the version has no section, so a caller can fall back instead of
 * publishing an empty note.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const version = String(process.argv[2] || pkg.version).replace(/^v/, '');

const changelog = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8');
const lines = changelog.split('\n');

/* Every metacharacter, not just the dot. The version is an argument, so
 * `7.1.19(` or `7.1.19|.*` would otherwise change the pattern instead of
 * failing to match it. */
const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* A heading is either "## 7.1.19 — 2026-12-13" or "## [7.1.19] - 2026-12-13". */
const heading = new RegExp(`^##\\s+\\[?v?${escapeRegExp(version)}\\]?(?:\\s|$)`);
const start = lines.findIndex((line) => heading.test(line));
if (start < 0) {
  console.error(`changelog-section: no section for ${version}`);
  process.exit(1);
}
let end = lines.length;
for (let i = start + 1; i < lines.length; i += 1) {
  if (/^##\s/.test(lines[i])) { end = i; break; }
}
const body = lines.slice(start + 1, end).join('\n').trim();
if (!body) {
  console.error(`changelog-section: ${version} has an empty section`);
  process.exit(1);
}
process.stdout.write(body + '\n');
