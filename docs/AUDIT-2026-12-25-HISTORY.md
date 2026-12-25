# History verification — 25 December 2026 (v7.1.48, commit acd3b32e)

Every commit on `main` was read, and every version, tag and release was
compared against the commit it claims to describe. This pass ran on Node
24.19.0 — the range the repository now declares — because the jsdom 31 merge
earlier the same day had moved the floor and nothing had followed it.

## The state it started from

- **CI was red on `main`.** PR #7 merged jsdom 29.1.1 → 31.3.0 at `cf604092`
  and left `engines.node` at `^22.13.0 || >=24.0.0`. jsdom 31 accepts
  `^22.22.2 || ^24.15.0 || >=26.0.0`, so `test/engines.test.mjs` failed, and
  `test/runtime-policy.test.mjs` pins the old literal as well.
  **Fixed in `acd3b32e`:** the range is jsdom's, in `package.json`,
  `package-lock.json`, `README.md`, `docs/MAINTENANCE.md` and both tests.
  On Node 24.19.0: 452 tests pass, 0 fail; `scripts/check.mjs`, doctor 6/6,
  deep audit, deep scan, `article_frame.py --check` and `release-index --check`
  all clean.
- **Four versions in `RELEASES.md` had no tag**: 6.10.54, 6.10.67, 6.11.0 and
  6.12.0. Each arrived inside a commit that did other work, so no `release:`
  subject existed for the index to tag. **Tagged** at the commit that sets
  their version in `package.json` — the same commit the index row names.

## What was checked, and what it said

| Check | Method | Result |
|---|---|---|
| Commits reachable from `main` | `git rev-list --count main` | 729 (726 at the start of the pass, plus the jsdom merge and the fix) |
| Every commit's `package.json` | parsed at each of the 729 commits | present and valid JSON at all 729; no commit without an author identity |
| Every JS/MJS/Python file ever committed | 1,469 file-changes → 1,457 unique blobs, `node --check` / `py_compile` on each | 4 syntax failures, all in test files and all fixed in the next commit (below); 0 at HEAD |
| Release commits | 171 commits whose subject is `release: vX`; `package.json` at each compared with X | 0 mismatches |
| Tags | 177 tags; `package.json` at each tag's commit compared with the tag | 176 match; **v7.1.30 points one commit early** (below) |
| Tags vs `RELEASES.md` | 177 rows against 177 tags | exact match, both ways |
| Release links | every `/releases/tag/…` URL in `RELEASES.md` against the 60 GitHub Releases | 0 dead links |
| Build stamp vs version | `name="veridell-version"` on `index.html` at each commit against `package.json` | 2 mismatches, both historical (below); 14 early commits have no stamp at all |
| Version order | `package.json` version across the 729 commits | one step backwards (below) |
| Version numbers never released | package.json versions across history against the 177 index rows | 79 version stamps that were never released (below) |
| Workflow YAML | all 8 workflows + `dependabot.yml` parsed | valid |
| Current tree | `npm run verify`, doctor, deep audit, deep scan | all clean on Node 24.19.0 |

## The exceptions, one by one

### v7.1.30's tag points one commit early — GitHub will not let it be moved

`v7.1.30` is on `e3b6b75b` (*docs: refresh the release index for v7.1.29*,
`package.json` 7.1.29), not on `e9f8b3d0` (*release: v7.1.30 — the engine
range, corrected*). The 7.1.31 changelog section already records this.

This pass tried the repair: `git tag -f v7.1.30 e9f8b3d0` and a force push.
GitHub declined it — *"push declined due to repository rule violations"* — and
`gh release create v7.1.30` answered *"tag_name was used by an immutable
release"*. The repository's immutability rule is what the changelog said it
was. The tag stays where it is, `RELEASES.md` keeps pointing that row at the
commit, and the local tag was put back to the remote's value.

### Four test files were committed with a syntax error and fixed the next commit

| Introduced | File | Fixed in |
|---|---|---|
| `1d499bdc` | `test/article-library.test.mjs` | `cb42e1a5` |
| `5b098641` | `test/reference-badges.test.mjs` | `d9787909` |
| `811f3d61` | `test/credits-layout.test.mjs` | `288bebc9` |
| `288bebc9` | `test/credits-layout.test.mjs` | `cf43cd87` |

All four are on 12–13 December. None is at HEAD: the current tree parses and
the suite is green. History is left as it happened.

### The version went backwards once, on purpose

`f752a877` (21 November) *replace the site with the supplied redesigned
package* — a zip supplied at 6.10.38 replaced a tree at 6.10.39. The commit
message says so. Not a defect to fix; recorded so the next reader does not
have to find it again.

### Two commits carry a build stamp one version behind

`c94e2aad` and `733513e4` (6.10.57) have `veridell-version` = 6.10.56 on
`index.html`. Both are on 26 November; `scripts/stamp-build.mjs` is what the
CI step runs before `verify`, so the committed stamp and the version can differ
until the next stamp. HEAD is clean: `scripts/check.mjs` reports one version
everywhere.

### 79 version numbers in `package.json` were never released

Between 6.5.1 and 6.12.56 the version was bumped in commits that were not
release commits (the automatic-bump era, and package drops that arrived with
their own version). They have no `release: vX` commit and no changelog
section, so they are not releases: no tag was created for them. The 177
versions in `RELEASES.md` are the ones that were released.

### The 3.0.0 – 5.34 line has no commits here, so it has no tags

The site's Credits page and `HISTORY.md` name **v3.0.0 (23 October 2026)** as
the first public release. That release was published from a previous
repository, `galeoindus/indusmova`, which answers 404 today. This repository's
first commit is `79093324` (14 November 2026, *Encyclopaedia Mundi — a rewrite
of the site*), which is the 6.0.0 line.

A tag has to point at a commit. There is no commit in this repository that is
v3.0.0, so no v3.0.0 tag can be created without pointing at a commit that is
not it. `RELEASES.md` already says this at the top, in the *Before this
repository* section, and its rows for 3.0.0–5.34 carry no commit link for the
same reason. If the previous repository is restored (GitHub support can restore
a deleted repository for a limited period at the owner's request), its history
can be brought in and the tags created then.
