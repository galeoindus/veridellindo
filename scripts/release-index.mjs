#!/usr/bin/env node
/* Build the release index from the commit history.
 *
 *   node scripts/release-index.mjs                 # write RELEASES.md
 *   node scripts/release-index.mjs --notes 7.1.6   # print one release's notes
 *   node scripts/release-index.mjs --check         # fail if RELEASES.md is stale
 *
 * Why this exists: the repository published 135 versions between 25 November
 * and 13 December, and the only record of them was the commit log and a
 * changelog that covered a dozen. Every row here is read out of git, so the
 * date, the version and the commit on the index are the ones that actually
 * happened — nothing is retyped, and nothing can drift.
 *
 * A version commit is one of:
 *   release: v7.1.19
 *   release: v7.1.17 [auto-version]
 *   release: apply the v7.0.0 snapshot as delivered
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();

const VERSION_SUBJECT = /^release:\s+(?:apply\s+the\s+)?v?(\d+\.\d+\.\d+)/i;
/* Build-stamp commits carry no information a reader needs: they only change the
 * cache-busting id, and the version commit next to them already says so. */
const NOISE = /^chore:\s+stamp the build id|^release:\s+v\d|^chore:\s+bump/i;

const log = git('log', '--reverse', '--date=short', '--format=%H%x1f%ad%x1f%s').split('\n')
  .filter(Boolean)
  .map((line) => {
    const [hash, date, subject] = line.split('\x1f');
    return { hash, date, subject };
  });

const versions = [];
log.forEach((entry, index) => {
  const match = VERSION_SUBJECT.exec(entry.subject);
  if (match) versions.push({ ...entry, version: match[1], index });
});

/* A version can be published without a `release:` subject. Seven were: 6.0.0
 * and 6.1.0 arrived inside the commits that rebuilt the site, 6.10.54, 6.10.67,
 * 6.11.0, 6.12.0 and 7.1.0 in commits that did other work as well.
 *
 * The changelog carries a section for every one of them, so the changelog is
 * what says the version exists. The commit is then read from git rather than
 * typed here: the oldest commit that sets `"version": "<v>"` in package.json
 * is the commit that published it. A version whose changelog section cannot be
 * tied to a commit is reported instead of guessed.
 */
const changelogVersions = new Set();
{
  const changelogPath = join(ROOT, 'CHANGELOG.md');
  if (existsSync(changelogPath)) {
    for (const line of readFileSync(changelogPath, 'utf8').split('\n')) {
      const m = /^##\s+\[?v?(\d+\.\d+\.\d+)\]?/.exec(line);
      if (m) changelogVersions.add(m[1]);
    }
  }
}
const unplaced = [];
for (const version of changelogVersions) {
  if (versions.some((v) => v.version === version)) continue;
  const found = git('log', '--date=short', '--format=%H%x1f%ad',
    `-S"version": "${version}"`, '--', 'package.json').split('\n').filter(Boolean).pop();
  if (!found) { unplaced.push(version); continue; }
  const [hash, date] = found.split('\x1f');
  const index = log.findIndex((e) => e.hash === hash);
  if (index < 0) { unplaced.push(version); continue; }
  versions.push({ hash, date, subject: `version set without a release commit`, version, index });
}
/* The version in package.json is the one being released right now: its
 * `release:` commit does not exist yet, so it is expected to be unplaced and is
 * not worth a warning. Anything else is a version that claims to exist and
 * cannot be found, which is. */
const current = (() => {
  try { return JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version; } catch { return ''; }
})();
const unresolved = unplaced.filter((v) => v !== current);
if (unresolved.length) {
  console.error(`release-index: no commit sets ${unresolved.join(', ')} in package.json`);
}
versions.sort((a, b) => a.index - b.index);

/* One row per version. 6.11.35 was committed twice — once as the release that
 * carried the work, once again by the auto-version workflow reading a stale
 * version — so the index printed the same version twice with two different
 * commits. The later commit is the one the published range release names, so
 * that is the row that stays. */
const seenVersion = new Set();
for (let i = versions.length - 1; i >= 0; i -= 1) {
  if (seenVersion.has(versions[i].version)) versions.splice(i, 1);
  else seenVersion.add(versions[i].version);
}

const changelog = existsSync(join(ROOT, 'CHANGELOG.md')) ? readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8') : '';
const sections = new Map();
for (const block of changelog.split(/^##\s+/m).slice(1)) {
  const head = block.split('\n')[0];
  const m = /^\[?v?(\d+\.\d+\.\d+)\]?/.exec(head.trim());
  if (m) sections.set(m[1], block.slice(head.length).trim());
}

const GROUP = [
  ['feat', 'Added'],
  ['fix', 'Fixed'],
  ['perf', 'Performance'],
  ['refactor', 'Changed'],
  ['docs', 'Documentation'],
  ['test', 'Tests'],
  ['chore', 'Maintenance'],
];

function summary(version) {
  const section = sections.get(version.version);
  if (!section) return '';
  /* A section that opens with `### Fixed` used to yield an empty summary,
   * because the first block was the heading itself and stripping it left
   * nothing — so the row fell back to the raw commit subject and the whole
   * column read "v7.1.24" or "Automatic patch release." Take the first block
   * that actually carries a sentence. */
  for (const block of section.split(/\n\s*\n/)) {
    const text = block
      .split('\n')
      .filter((line) => !/^\s*#{1,6}\s/.test(line))
      .join(' ')
      .replace(/^[-*]\s*/gm, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    return text.split(/(?<=\.)\s/)[0].slice(0, 150);
  }
  return '';
}

function notesFor(target) {
  const i = versions.findIndex((v) => v.version === target);
  if (i < 0) return null;
  const from = i === 0 ? null : versions[i - 1].hash;
  const range = from ? [`${from}..${versions[i].hash}`] : [versions[i].hash];
  const subjects = git('log', '--reverse', '--format=%s', ...range).split('\n').filter(Boolean)
    .filter((s) => !NOISE.test(s));

  const grouped = new Map();
  for (const subject of subjects) {
    const m = /^(\w+)(?:\([^)]*\))?!?:\s*(.*)$/.exec(subject);
    const kind = m ? m[1].toLowerCase() : 'other';
    const text = m ? m[2] : subject;
    const bucket = GROUP.find(([key]) => key === kind)?.[1] || 'Other';
    if (!grouped.has(bucket)) grouped.set(bucket, []);
    grouped.get(bucket).push(text);
  }

  const section = sections.get(target);
  const lines = [];
  if (section) {
    /* The changelog section is the curated note. The raw commit list is only
     * a fallback for a version nobody wrote up, otherwise every release note
     * repeats the same work twice. */
    lines.push(section, '');
    if (subjects.length) lines.push(`_${subjects.length} commit${subjects.length === 1 ? '' : 's'} in this release._`);
    return lines.join('\n').trim();
  }
  if (!subjects.length) {
    lines.push('Version bump — no functional change beyond the build stamp.');
  } else {
    lines.push(`_${subjects.length} commit${subjects.length === 1 ? '' : 's'} since the previous version._`, '');
    const order = ['Added', 'Fixed', 'Performance', 'Changed', 'Documentation', 'Tests', 'Maintenance', 'Other'];
    for (const bucket of order) {
      const items = grouped.get(bucket);
      if (!items) continue;
      lines.push(`**${bucket}**`);
      for (const item of items.slice(0, 12)) lines.push(`- ${item}`);
      if (items.length > 12) lines.push(`- …and ${items.length - 12} more`);
      lines.push('');
    }
  }
  return lines.join('\n').trim();
}

const flag = process.argv[2];
if (flag === '--notes') {
  const version = String(process.argv[3] || '').replace(/^v/, '');
  const notes = notesFor(version);
  if (!notes) { console.error(`release-index: no version commit for ${version}`); process.exit(1); }
  process.stdout.write(notes + '\n');
  process.exit(0);
}

/**
 * A commit subject as a Markdown table cell.
 *
 * The backslash is escaped first: escaping only the pipe turns a subject that
 * already ends in a backslash into `\\|` — an escaped backslash followed by a
 * real delimiter — which splits the row one column too early.
 */
const tableCell = (value) => String(value ?? '').replace(/\\/g, '\\\\').replace(/\|/g, '\\|');

// ---- the index ----------------------------------------------------------
const byLine = new Map();
for (const v of [...versions].reverse()) {
  const line = v.version.split('.').slice(0, 2).join('.');
  if (!byLine.has(line)) byLine.set(line, []);
  byLine.get(line).push(v);
}

/* Versions that were published as one consolidated GitHub Release rather than
 * one release each. The tag exists once, at the top of the line, so linking a
 * per-version tag would give the reader a 404 — 113 rows did exactly that. */
const CONSOLIDATED = new Map([
  ['6.10', 'v6.10.77'],
  ['6.11', 'v6.11.45'],
  ['6.12', 'v6.12.57'],
]);
/* A version whose Release was withdrawn rather than published. 7.1.30 is one:
 * its tag was cut a commit early, the release was deleted, and the repository's
 * immutability rule refuses to reuse the tag — so a link to
 * `/releases/tag/v7.1.30` is a 404. Those rows point at the commit instead,
 * which is the record that actually exists. */
const WITHDRAWN = new Set(['7.1.30']);
const releaseUrl = (version, hash) => {
  if (WITHDRAWN.has(version)) return `https://github.com/quietdune/veridellindo/commit/${hash}`;
  const line = version.split('.').slice(0, 2).join('.');
  return `https://github.com/quietdune/veridellindo/releases/tag/${CONSOLIDATED.get(line) || `v${version}`}`;
};

const out = [];
out.push('# Releases');
out.push('');
out.push(`Every version this project has published, newest first. Generated from \`git log\` by \`scripts/release-index.mjs\` — ${versions.length} versions between ${versions[0].date} and ${versions[versions.length - 1].date}. Do not edit by hand; run the script.`);
out.push('');
/* The project is older than this repository, and this section used to sit at
 * the bottom of the file, under 147 rows — where nobody reads it. Someone who
 * opens this page or the Releases tab saw v6.2.0 and concluded the project
 * began there. It began on 20 October 2026, at v3.0.0, in a previous
 * repository under an earlier name. That is stated first now.
 *
 * Nothing here is invented: the dates are the project's own record (the
 * changelog of the time and the Credits page), and the section says so. */
out.push('## Before this repository — 20 October to 14 November 2026');
out.push('');
out.push('The project is older than its git history. The releases below happened in a previous repository under an earlier name, and their commits are not in this one — the first commit here says why: *"Built as a separate repository so it can be deployed to a new Cloudflare account without inheriting the old Pages project\'s GitHub link."*');
out.push('');
out.push('| Date | Version | What it was |');
out.push('|---|---|---|');
out.push('| 20 October 2026 | — | Project founded, as `indusmova` |');
out.push('| 23 October 2026 | [v3.0.0](https://github.com/quietdune/veridellindo/tree/v3.0.0) | First public release |');
out.push('| October–November 2026 | 3.1 – 5.28 | The site published as **Encyclopaedia Mundi** |');
out.push('| through 14 November 2026 | 5.29 – 5.34 | Last releases of the previous repository |');
out.push('| 14 November 2026 | v6.0.0 | This repository begins, as a rewrite of the same site — commit `1bcd3169` |');
out.push('');
out.push('**Names it has carried.** `indusmova` (the first name, and the name on the social card until 6.12) → **Galeo Indus** (the owner\'s record of the line before the site name settled; the account was later renamed to `quietdune`) → **Encyclopaedia Mundi** (the site name through the 5.x line) → `Veridell` (the commit *rename: the site is now Veridell*, 14 November) → **Veridellindo** (the repository was renamed and every reference repointed). The old repository at `galeoindus/indusmova` answers 404 today rather than a redirect, so its commit log cannot be read from here, and no row above claims a commit.');
out.push('');
out.push('**Where the tags start.** The line starts at `v3.0.0` (23 October 2026): that tag exists, anchored on the first commit here, and its message says so — there is no commit from the previous repository to point it at. From `v6.0.0` (14 November 2026, the day the repository began and the site was first published on Cloudflare Pages) every version carries a tag on its own release commit, and the tag list and the table below describe the same set. The 3.1–5.34 line has no dates or commits, so it has no tags.');
out.push('');
out.push('The full lineage, with what is verifiable from this repository and what is the owner\'s record, is in [`HISTORY.md`](HISTORY.md).');
out.push('');
out.push('## Every version in this repository — 14 November 2026 onwards');
out.push('');
out.push('| Version | Date | Commit | Notes |');
out.push('|---|---|---|---|');
for (const v of [...versions].reverse()) {
  const note = summary(v) ? tableCell(summary(v)) : (v.subject.includes('auto-version') ? 'Automatic patch release.' : tableCell(v.subject.replace(/^release:\s*/, '')));
  out.push(`| [v${v.version}](${releaseUrl(v.version, v.hash)}) | ${v.date} | \`${v.hash.slice(0, 8)}\` | ${note} |`);
}
out.push('');
out.push('## How this is published');
out.push('');
out.push('- A version commit is any commit whose subject starts `release: vX.Y.Z`. Versions up to 7.1.32 include automatic patch bumps from a workflow that no longer runs; a version is raised by `npm run release` in the same commit as the change now.');
out.push('- A version can also be published without one. Seven were — 6.0.0, 6.1.0, 6.10.54, 6.10.67, 6.11.0, 6.12.0 and 7.1.0 — so the changelog is what says a version exists, and the commit is read from the oldest commit that sets `"version": "<v>"` in `package.json`. Nothing in the table above is typed by hand.');
out.push('- Versions in the 6.10, 6.11 and 6.12 patch lines are published as one consolidated Release each, at the top of the line; their rows link to that Release.');
out.push('- GitHub Releases are created by `.github/workflows/release.yml` for whatever version `main` carries, using `scripts/changelog-section.mjs` for the note.');
out.push('- The full commit-by-commit record is `git log`; this file is the readable index over it.');
out.push('');

const target = join(ROOT, 'RELEASES.md');
const text = out.join('\n');
if (flag === '--check') {
  const current = existsSync(target) ? readFileSync(target, 'utf8') : '';
  if (current !== text) { console.error('RELEASES.md is out of date — run node scripts/release-index.mjs'); process.exit(1); }
  console.log(`RELEASES.md is current (${versions.length} versions)`);
  process.exit(0);
}
writeFileSync(target, text);
console.log(`RELEASES.md — ${versions.length} versions, ${versions[versions.length - 1].version} is the newest`);
