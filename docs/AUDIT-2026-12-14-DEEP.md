# Deep audit — 14 December 2026 (v7.1.26)

A pass over the shipped tree and the record of it, run independently of
`npm run audit:deep` (which reports no problems and three CSS warnings). Every
finding below is stated with the command or the file that shows it, and the
things this pass could not check are listed at the end rather than left out.

## What was checked

| Area | Method | Result |
|---|---|---|
| HTML integrity, 31 pages | duplicate `id`s, `<img>` without `alt`, unlabelled `<input>`, `href="#…"` whose target does not exist | **0 issues** |
| HTML escaping | every `innerHTML` template that interpolates a value, and each `esc()` definition | 25 sites, all escaped; the shared helper escapes `& < > " '` |
| Local storage | every `getItem`/`setItem`/`JSON.parse` on `localStorage` | all guarded — a corrupt or blocked store degrades, it does not throw |
| Worker timers and abandonments | `setTimeout`, `AbortSignal.timeout`, `Promise.race` | timers cleared in `finally`; abandoned calls carry a rejection handler |
| Input limits | every `/api/*` handler | body byte cap, character cap, query cap, source cap, per-caller limiter with a measured `Retry-After` |
| Dates | "on this day", citation stamps, quota keys | reader-facing dates use the local date; the daily quota key is UTC, which is correct for a server |
| Stylesheets | which sheets the 31 pages actually link | **5 of 21** — see below |
| Release record | index rows against real tags and releases | 154 rows, 38 releases, **0 dead links** |

## Found and fixed

### 1. Six published versions were missing from the release record

`RELEASES.md` and `CHANGELOG.md` both skipped **6.0.0, 6.1.0, 6.10.54, 6.10.67,
6.11.0 and 6.12.0**. They were published without a `release:` commit — 6.0.0 and
6.1.0 arrived inside the commits that rebuilt the site — and the index only ever
read `release:` subjects, so a version could exist, ship, and leave no row.

The changelog had written all six up. The index now treats the changelog as what
says a version exists, and reads the commit from the oldest commit that sets
`"version": "<v>"` in `package.json`. Nothing is typed by hand, and a version
that cannot be tied to a commit is reported instead of guessed.

The index went from 148 to **154 versions**, and every row links to a release
that exists.

### 2. The project's own history was buried under 147 rows

The `Before this repository` section — the 3.0.0 → 5.34 era, the
`indusmova` → Encyclopaedia Mundi → Veridell → Veridellindo lineage — sat at the
**bottom** of `RELEASES.md`, under every version row. Anyone opening the file, or
the Releases tab, saw v6.2.0 first and drew the obvious wrong conclusion: that
the project started at 6.2.0.

It is now the **first** section of the file, before the table, and it says what
the earlier era was called and that its commits are not readable from here.
`docs/HISTORY.md` carries the full lineage and separates what this repository can
prove from what is the owner's record. v6.0.0 and v6.1.0 now have GitHub
Releases of their own, with their changelog sections as the notes, so the
Releases page no longer begins at 6.2.0.

### 3. The changelog lost six curated sections (a regression from 7.1.24)

The 7.1.24 rebuild took the version list from `RELEASES.md`. Because that list
was itself missing the six versions above, the rebuild **dropped their curated
sections** — 6.0.0, 6.1.0, 6.10.54, 6.10.67, 6.11.0 and 6.12.0 — even though the
text existed in the file it was rebuilding from. That is a data-loss bug, and it
was mine.

The rebuild now merges the curated sections from history with the index, and
fails to drop a section rather than silently omitting one: the count of curated
sections is checked against the file it came from.

### 4. Thirteen stylesheets ship and load nowhere, and the build said otherwise

`assets/css/` holds 21 sheets. The pages link **five**: `brand-refresh.css` and
`reconstruction.css` on all 31 pages, `bundle-e75b07654a.css` on
`research/index.html`, and `design/tokens.css` on `amigo/index.html`.

The other thirteen — `amigo-ui`, `article-layout`, `design-system`,
`editorial-v7`, `experience`, `mobile`, `polish`, `preferences`, `refine`,
`styles`, `system`, `unslop`, `visual-consistency` — are about **447 KB** that no
page fetches, published at `/assets/css/<name>.css` because `.assetsignore` does
not exclude the folder.

`scripts/stamp-build.mjs` carries ten blocks that inject those sheets into any
page that is *not* on the reconstruction sheet. Every page is on it, so
`isReconstructed` is true for all 31 and **none of those blocks can fire** — yet
their comments read "Loaded last so it settles every page onto the same system"
and "It is the last stylesheet on every page". The code was not wrong; the
comment was, and a comment that says a sheet loads everywhere is how a design
system ends up with two palettes and no one able to say which is live.

The blocks stay, because the first route that ships without the reconstruction
sheet needs them. The comments now say what is true, and `docs/DESIGN.md` has a
measured table — "Which stylesheets are live" — that names the five that load
and the thirteen that do not. If that table and the guard ever disagree, the
table is the truth.

## Not changed, and why

- **The 941 `!important` rules in `editorial-v7.css`** (86 in `mobile.css`, 140
  in `reconstruction.css`). They are a real maintenance cost, and they are also
  the reason the cascade settles. Removing them needs rendered before/after
  comparison at several viewports; no browser was available for this pass, and a
  cascade rewrite without visual evidence is how a site loses its layout.
- **Deleting the thirteen unused sheets.** They are the staged direction
  (`unslop.css`) and the fallback layer for a non-reconstruction page. Deleting
  them would trade 447 KB of repository weight for the loss of both.
- **`amigo-worker/`** was read, not exercised: it deploys separately from Pages
  and its rate-limit behaviour is covered by `test/amigo-worker-rate-limit.test.mjs`.

## What this pass could not verify

- **No browser.** `check:layout`, `check:site`, `check:browser` and the axe audit
  need Chrome; none ran. Every claim above about markup, escaping, storage and
  limits is static or unit-tested, not rendered.
- **No live Wikimedia or AI calls.** The Pages Functions were read, not invoked;
  `wrangler` bindings are not available here.
- **The 3.0.0 → 5.34 era.** Its commits are in a repository that answers 404.
  `docs/HISTORY.md` states exactly what is known and invents nothing.
