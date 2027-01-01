#!/usr/bin/env node
/* One row per release DAY.
 *
 * The repository shipped 181 versions in 30 days — up to seventeen on one
 * date. A reader asking "what changed on 13 December" got seventeen rows to
 * stitch together. This rolls RELEASES.md up by date: every version of the
 * day, the commits behind them, and the last note of the day as its summary.
 * The version-per-commit scheme itself is unchanged; this is the day view.
 *
 *   node scripts/release-days.mjs           # write docs/RELEASES-BY-DAY.md
 *   node scripts/release-days.mjs --check   # exit 1 when the file is stale
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, 'docs', 'RELEASES-BY-DAY.md');
const releases = readFileSync(join(ROOT, 'RELEASES.md'), 'utf8');

const rows = [...releases.matchAll(/^\| \[v([0-9.]+)\]\([^)]*\) \| (\d{4}-\d{2}-\d{2}) \| `([0-9a-f]+)` \| (.+?) \|$/gm)]
  .map((m) => ({ version: m[1], date: m[2], commit: m[3], note: m[4] }));

const days = new Map();
for (const row of rows) {
  if (!days.has(row.date)) days.set(row.date, []);
  days.get(row.date).push(row);
}

function commitsOn(date) {
  try {
    return execFileSync('git', ['log', '--format=%h', '--since', `${date} 00:00`, '--until', `${date} 23:59:59`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .trim().split('\n').filter(Boolean).length;
  } catch { return 0; }
}

const lines = [];
lines.push('# Releases by day');
lines.push('');
lines.push('One row per calendar day of releases. Generated from `RELEASES.md` and `git log` by');
lines.push('`scripts/release-days.mjs`; do not edit by hand.');
lines.push('');
lines.push(`**${rows.length} versions on ${days.size} days**, ${rows[rows.length - 1].date} to ${rows[0].date}.`);
lines.push('The version-per-release table is in [`RELEASES.md`](../RELEASES.md); this is the same record rolled up by day.');
lines.push('');
lines.push('| Date | Versions | Commits that day | Last note of the day |');
lines.push('|---|---|---|---|');

for (const date of [...days.keys()].sort().reverse()) {
  const list = days.get(date);
  const versions = list.length === 1 ? `v${list[0].version}` : `v${list[list.length - 1].version} … v${list[0].version} (${list.length})`;
  /* A table cell breaks on `|`, and an escape of its own needs escaping first:
   * a note ending in `\` would otherwise swallow the pipe that closes the
   * cell. Newlines go too, so one row stays one row. */
  const note = list[0].note
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 220);
  lines.push(`| ${date} | ${versions} | ${commitsOn(date)} | ${note} |`);
}
lines.push('');

const text = lines.join('\n');
if (process.argv.includes('--check')) {
  let current = '';
  try { current = readFileSync(OUT, 'utf8'); } catch { /* missing */ }
  if (current !== text) { console.error('docs/RELEASES-BY-DAY.md is stale — run node scripts/release-days.mjs'); process.exit(1); }
  console.log('RELEASES-BY-DAY.md is current');
  process.exit(0);
}
writeFileSync(OUT, text);
console.log(`docs/RELEASES-BY-DAY.md — ${rows.length} versions on ${days.size} days`);
