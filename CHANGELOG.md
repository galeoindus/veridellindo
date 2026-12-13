## 7.1.22 — 2026-12-13

The release index started at 6.2.0 on 14 November, which is where this
repository starts — not where the project starts.

### Fixed
- **`RELEASES.md` now carries the history before this repository.** The project
  was founded on 20 October 2026, first published as v3.0.0 on 23 October, and
  ran as **Encyclopaedia Mundi** through 5.29–5.34 in a previous repository.
  That repository is `galeoindus/indusmova`, renamed through **Veridell** (the
  commit *rename: the site is now Veridell*) to **Veridellindo**. The old path
  answers 404 rather than a redirect, so its commit log cannot be read — the
  section is written from the project's own changelog and the Credits page, and
  says plainly which rows come from git and which do not.
- **The README** states the same history beside the three release links.

### Why the commits are not here
The first commit in this repository (14 November 2026) reads: *"Built as a
separate repository so it can be deployed to a new Cloudflare account without
inheriting the old Pages project's GitHub link."* A fresh start was deliberate,
so the 3.0.0 → 5.34 era has no commits in this tree to read.

### Validation
- `node scripts/release-index.mjs --check` passes (145 versions).
- `npm run check`, the test suite and the accessibility audit pass.

## 7.1.21 — 2026-12-13

The release section covered the last twelve versions. The repository has
published 144, starting on 14 November, and the only record of the rest was the
commit log.

### Added
- **`RELEASES.md`** — every version, its date and its commit, newest first,
  generated from `git log` by `scripts/release-index.mjs`. Nothing in it is
  typed: the date, the version and the commit are read out of history, so the
  index cannot drift from what actually shipped. `npm run release` regenerates
  it and `npm run check` fails if it is stale.
- **`scripts/release-index.mjs`** — writes the index, prints one version's notes
  (`--notes 7.1.6`) built from the commits between it and the previous version,
  and checks the file is current (`--check`). A version that has a changelog
  section uses it; a version nobody wrote up gets its commits grouped into
  Added / Fixed / Changed / Tests, so no release is a blank page.
- **A Changelog link on the Credits page** (`SITE.changelog`) beside Release
  notes, and the three links — changelog, release index, GitHub Releases — in
  the README's Releases section.

### Fixed
- **The Releases page now covers the whole history.** It had the 7.1.x line from
  7.1.8; it now has every 7.x version from 7.0.0 (22 Releases) plus one grouped
  Release per 6.x minor line — 6.2, 6.3, 6.4, 6.5, 6.6, 6.10 (16 patches),
  6.11 (46) and 6.12 (54) — each tagged at its last version and listing every
  patch with its date and commit. 31 Releases in all.
- **7.1.0 was invisible to the tooling**: it shipped in the commit that stamped
  the Aurora release rather than in a `release: v7.1.0` commit, so no pattern
  found it. It is recorded explicitly in the index script.

### Validation
- `node scripts/release-index.mjs --check` passes (144 versions).
- `npm run check`, the test suite and the accessibility audit pass.

## 7.1.20 — 2026-12-13

The repository had published twelve versions and not one GitHub Release. The
Releases page showed GitHub's default "no published releases" text, so a news
site wrote the project up as having no version numbers, no changelog and no
downloadable packages — and that page is the first thing a reader, a contributor
or a search result sees.

### Fixed
- **Twelve Releases published**, v7.1.8 to v7.1.19, each tagged at its own
  release commit and carrying the note from this changelog. v7.1.19 is marked
  Latest.
- **The changelog named versions that were never released.** Five headings had
  been written before `npm run release` chose the number, so they claimed 7.2.0,
  7.2.1 and 7.2.2 for what shipped as 7.1.16, 7.1.18 and 7.1.19 — and 7.1.9 and
  7.1.11 for what shipped as 7.1.10 and 7.1.12. Every heading now names the
  version its tag and commit carry.

### Added
- **`.github/workflows/release.yml`** publishes the Release for whatever version
  `main` carries, on every push and after every automatic version bump (a push
  made with `GITHUB_TOKEN` does not start workflows, so the bump needs its own
  trigger). It is idempotent: a version that already has a Release is skipped.
- **`scripts/changelog-section.mjs`** prints one version's section of the
  changelog, so a release note is never retyped. A version with no section — an
  automatic patch bump — is reported as such and points at the release that
  carries the content.
- **A Releases link** on the Credits page (`SITE.releases`) and a Releases
  section in the README, so the version history is reachable from the site.

### Validation
- The workflow's shell body was run locally: it finds v7.1.19 already published
  and exits without touching anything.
- `npm run check`, the test suite and the accessibility audit still pass.

## 7.1.19 — 2026-12-13

Polyglotarium — the 145-language coding reference and its review skill — was
installed and run against this repository. Its own validators pass
(`selfcheck.py`: 31 skill files, 12 references, 7 modules, 12 evals;
`check_kb.py`: 145 profiles, 145 dictionaries, 12,259 terms recomputed), and its
review module was then applied to `functions/api/` and the article tooling.

### Fixed — failure paths and limits (the review's blocking list)
- **The daily image allowance belonged to the deployment, not the caller.**
  One caller — or one script — could spend all 200 pictures and leave every
  reader with a 429 until UTC midnight. It is now counted per caller
  (`IMAGE_DAILY_LIMIT`, default 25), with a separate deployment ceiling of 200
  and its own error code, so a crowd cannot exhaust the Workers AI allocation
  either.
- **`env.AI.run()` had no deadline.** Every other outbound call in the folder
  carries one; a slow model held the request to the platform limit after the
  caller had already spent an allowance slot. It now races a 45-second timer.
- **The shared limiter evicted by insertion order.** Map order is insertion
  order and re-setting a key does not move it, so the buckets dropped first
  were the longest-known — usually the busiest — and deleting one reset its
  count to zero, which is the bypass the limiter exists to prevent. The least
  recently seen bucket goes first now.
- **Provider error text reached the caller.** `chat.js`, `answer.js` and
  `image.js` returned `error.message` verbatim, naming which secret was
  missing, which upstream refused and with what status. `clientMessage()` in
  `_http.js` logs the detail with a short reference and returns one stable
  sentence plus that reference. Configuration errors are the exception: they
  say what the deployment lacks, name no secret, and are marked `expose` so the
  operator reading the page learns what to fix.

### Changed
- `README.md` — "Running it locally" now covers both paths (static server and
  `npm run dev` with Wrangler), what each one cannot do (`/api/wiki` and the
  Amigo chat are Functions, not files), and the Node 22.12 / 22.19 requirement
  that `engines` already declared.

### Validation
- Two new tests in `test/caller-limits.test.mjs`, both of which fail on the
  previous code and pass on this one: the per-caller allowance, and the
  eviction order. 479 tests pass, `npm run check` passes.

## 7.1.18 — 2026-12-13

The three items the last audit left open, closed.

### Removed — the retired SPA tree
`assets/js/app.js` and the nine modules only it reached — `views/article.js`,
`views/ask.js`, `views/search.js`, `views/library.js`, `store.js`, `theme.js`,
`translate.js`, `answer-ai.js` and `wiki-tools.js` — are gone (about 124 KB).
No page loaded them: `index.html` mounts `reconstruction/app.js`, and a walk of
every `<script src>` in the 31 pages plus every static and dynamic import puts
146 modules in the live graph, down from 161. `views/pages.js` and
`article-translate-page.js` stay, because they are reached by a dynamic import.

The five test files that covered only those modules went with them
(`answer-ai`, `store`, `search-view`, `wiki-tools`, `audit-fixes`), and the
tests that mixed live and dead code were trimmed rather than dropped:
`article-reader-redesign` keeps its two published-page tests, `aotd` keeps its
three live ones, and `reader-feedback-improvements` keeps the six that assert
shipped behaviour. 477 tests pass.

### Removed — 144 dead CSS blocks (19 KB)
A rule was called dead only when it names a class that appears in no HTML page
and in no script that builds the DOM. What went: the whole retired article
frame (`.static-article-layout`, `.has-wiki-sidebar`, `.wiki-side`, `.page-body`,
`.article-grid` with its rail, `.page-tools`, `.langbar`, `.wiki-tabs`,
`.site-foot`), the old credits facts (`.credit-facts`, `.credit-stat`,
`.credit-fact-grid`), the related-topics grid, `.article-breadcrumbs`,
`.browse-row`, `.topbar`, `.topic-card.amigo-feature` and two media queries that
only held dead rules. `reconstruction.css` is 2 793 lines to 2 696, and every
page re-renders identically.

`article-translate-page.js` also stopped querying the retired `.article-grid`
and mounts into `.article-content`, which is what the frame emits.

### Fixed — `<th scope>` on every article table
The generator only marked first-row header cells, so 92 `<th>` across seven
articles had no `scope` at all (19 in ISRO, 60 in Periodic table, 5 in the UPI
article) and a screen reader read those tables as anonymous grids. A header in
the first row heads its column; a header that opens a later row now gets
`scope="row"`; the rest still get `scope="col"`. Applied to all 22 committed
pages and to `normalise_table_headers()` so a regeneration keeps it. Zero `<th>`
without a scope remain.

### Fixed — the injected header controls
`global-theme.js` looked for `.topbar-actions`, `.topbar-inner`, `.top-right`,
`.topbar` and `.top` as hosts — every one a retired class — so the theme button
and the preferences gear always fell through to `<body>` and were pinned over
the header, covering the search field. They now mount into `.header-tools`, and
the field gives up width below 1400px (and again below 560px, where the buttons
shrink to 34px) so the row never overflows: checked at 1440, 1280, 1024, 768 and
390 px with no horizontal scroll.

### Validation
`npm run check`, 477 tests, `site-smoke` (28 views) and axe (0 serious or
critical violations) pass; the home, article, credits, topics and ISRO table
pages were re-rendered at 1280 px and 390 px.

## 7.1.16 — 2026-12-13

A four-part deep audit — JavaScript, HTML/metadata, CSS, and build/deploy — run
file by file over all 490 source files. What follows is what was wrong and what
changed.

### Fixed — accessibility (axe: 23 serious violations → 0)
- **`--faint` failed WCAG AA everywhere it was used.** `#8590a6` measured 3.21:1 on white and 2.97:1 on the page tint, and it coloured every caption, meta line, breadcrumb and placeholder. It is now `#667085` (4.60:1 on the page).
- **The article source pill was unreadable in dark mode.** `color: var(--accent)` sat on a literal 64% white fill: 1.08:1. It now uses `--accent-soft` (4.84:1 light, 5.01:1 dark).
- **Topic chips and the credits identity chips** used literal white tints that put `--muted` at 1.75:1 and 1.91:1 in dark mode; both now use the themed surface tokens.
- **The release count** at 78% white on the violet end measured 4.09:1; it is 92% now (4.68:1).
- **The language select had `outline: none` and no focus rule at all** — a keyboard user could not see it. It has a `:focus-visible` ring now.
- **The brand link's `aria-label` excluded its own visible text**, which failed `label-content-name-mismatch` on 16 pages; the same for the Amigo promo card. Both labels are gone — the visible text names them.
- The Amigo chat label was 3.62:1 on its card; it uses the accent token now.

### Fixed — behaviour
- **`article-tools.js` read `event.currentTarget` after an `await`**, which is always null: Cite and Share never changed their label and the deferred reset threw. The button is captured before the await.
- **The research planner abandoned a promise with no handler**, recording an unhandled rejection for a request that had already been answered.
- **An in-page anchor was read as a route.** After clicking a Contents link the hash is `#section-3`, so changing the content language sent the reader to the home page. The last real route is remembered now.
- **The Picture of the day wrote API URLs into `href` without a scheme check** — escaped, but still executable if the source ever returned `javascript:`. Both URLs go through a protocol allow-list.
- **Amigo's markdown link pass escaped the href twice**, turning `&` into `&amp;amp;` and corrupting query strings.
- **`amigo-worker` answered 502 for a malformed client message**; it returns 400 like every other validation failure.
- **The source-logo initials fallback split on `/\\s+/`** (a literal backslash), so "Wikimedia Commons" produced "W".
- **The theme gear sat on top of the theme button** on every page that has no header control; it steps left now.
- **The toast and the floating launcher shared the same band** at ≤820px; the toast sits above it.

### Fixed — data and build
- **`assets/data/library.json` was eight articles stale** (14 entries for 22 published pages) and nothing regenerated it. `gen-library.mjs` also looked for `class="prose"`, which the article frame renamed to `wiki-prose`, so it silently fell back to the whole document. Both fixed; the pipeline regenerates the library after the articles, and the test now derives the count from the published pages instead of asserting 14.
- **`site-knowledge.js` told the assistant the site publishes 14 articles.** It says 22.
- **`article_frame.py --check` reported a broken page as up to date**, because "already framed" and "cannot parse this page" both returned None. Unrecognised markup now fails the check; proven by stripping the frame from one page.
- **`.assetsignore` did not exist**, so `wrangler.toml`'s `pages_build_output_dir = "."` published `scripts/`, `test/`, `docs/`, `functions/` and `package.json` as fetchable paths. Added.
- **The CSP allowed `https://*.workers.dev`** — every Cloudflare user's subdomain — and `fonts.googleapis.com`, which nothing loads. Both removed from `_headers` and from the middleware copy (still byte-identical).
- **`robots.txt`** now also closes `*.md`, `*.toml` and `*.json` at the root as a second line of defence, and still allows `/llms.txt` and `/api/wiki`.
- **`manifest.webmanifest`** launched an installed app at `/#/` and declared `#ffffff` while the pages declare `#f4f6fc`; both corrected.
- **`health-check.mjs` only resolved single-quoted imports**, so a broken double-quoted import passed silently.
- `answer-compose.js` had a ternary whose arms were both `2`.

### Fixed — metadata and SEO
- **Article structured data had no author and no dates**, so all 22 pages were ineligible for an Article rich result. `author`, `publisher`, `datePublished` and `dateModified` are emitted, in the committed pages and in the generator.
- **The breadcrumb named `/topics/` as the parent of `/articles/<Title>/`**; it names `/articles/`.
- **`twitter:title` and `twitter:description` were missing on all 22 articles.**
- **The home page had 66 crawlable words** and a "Preparing your knowledge library…" status line as its only body text. It now carries a real section with the five doorways into the site.
- `/amigo/`'s meta description was 197 characters; it is 140.

### Validation
- `npm run check`, `node --test` (523), `site-smoke` (28 views), and axe (0 serious/critical violations) all pass; every page re-rendered at 1280px and 390px.

### Known, not changed
- `assets/js/app.js` and the views it alone reaches (`views/ask.js`, `views/article.js`, `views/search.js`, `views/library.js`, `store.js`, `theme.js`, `translate.js`, `answer-ai.js`) are a retired SPA entry that no page loads. Removing it means rewriting the tests that assert those modules, so it is left for a separate change.
- About 400 lines of CSS keyed to classes no page emits any more (`.static-article-layout`, `.has-wiki-sidebar`, `.topbar`, `.site-foot`, `.credit-stat`, `.related-grid`) are dead but harmless.
- `data tables in article prose carry no `<th scope>`; adding it correctly needs row-vs-column detection in the generator.

## 7.1.13 — 2026-12-13

### Fixed
- **The Research Desk no longer freezes.** `research-chat-enhance.js` rewrote the loading panel's heading and paragraph from a `MutationObserver` that watched the same panel, so every write re-fired the observer and called itself again. The main thread locked the moment a search started: no button responded and the page had to be reloaded. Every write is now guarded with a text comparison, so the loop cannot start.
- **The ✳ on the subject tiles is gone.** It read as decoration rather than information. The ↗ on the popular-article tiles stays, because it says the card is a link.

### Changed
- **The editorial serif is finally in use.** `--title-font` (Iowan Old Style / Palatino / Georgia) has been declared in the design tokens since the Aurora Editorial release and was never applied: every heading on the site was the same geometric sans as the body — one typeface, one purple gradient, three equal boxes, the shape of a generated site. Display headings (hero, article titles, page headings, section headings) now carry the serif; reading text and controls stay in the sans.
- **The hero has a slow aurora drift**, named for the brand and disabled entirely under `prefers-reduced-motion`.

### Validation
- `npm run check` passes, 523 tests pass, all 23 pages re-rendered at 1280 px and 390 px, and the Research Desk was driven end to end on both widths (suggestion, search, five source cards, composer, rail buttons).

## 7.1.12 — 2026-12-13

### Changed
- **The 22 published articles now carry the same frame as a fetched article.** `/articles/<Title>/` and `/#/article/<Title>` were two different documents: the published pages had a navigation column, breadcrumbs, a second header, a page-tools rail and a related-topics band, while a fetched article had a source pill, a two-tab strip, a toolbar, a contents panel and the article document with its references as endmatter. The published pages are now rewritten into the fetched frame by `scripts/article_frame.py`, which keeps the article text, the references and the head byte for byte.
- **The facts box reads properly again.** The published pages carry the infobox as an `<aside>` with a `<dl class="factbox">`; inside the new frame its labels and values ran into each other. One set of `.wiki-prose .infobox .factbox` rules now serves both the table a fetched article returns and the list the published pages carry.
- **The text column is no longer squeezed on a phone.** With the infobox inside `.wiki-prose`, the narrow-screen rule that gives it the full width applies again.
- **Save and Translate work on published pages.** `article-tools.js` writes the same `veridell:bookmarks` store the app uses, so an article saved here appears in the app's saved list.
- The contents panel folds on a phone and opens on a desktop, matching the fetched article.

### Removed
- `scripts/wiki-frame.mjs` and `test/wiki-frame.test.mjs`, the retired frame and its guard; `scripts/article_frame.py` and its `--check` replace them in `npm run articles` and `npm run check`.
- `wiki-tools.js` from the article pages — the header search, appearance group and navigation column it drove no longer exist there.

### Validation
- `npm run check` passes, 523 tests pass, and every page was re-rendered at 1280 px and 390 px.

## 7.1.10 — 2026-12-13

### Changed
- **Terms of use, Privacy, About and Accessibility are one card each.** They were split into a card per paragraph, which chopped one document into five boxes. The whole text now reads inside a single card, numbered point by point, with a hairline between the points and the cross-links as a footer row inside the same card.
- **A failed picture shows the brand mark at a readable size.** When a Wikimedia image did not arrive, the square logo was dropped into a 16:9 frame with `object-fit: cover`, so it stretched across the whole picture area. It now sits centred at a modest size on the frame's own tint.

### Validation
- Added regressions for the single-card legal document and the fallback mark's sizing; `npm run check` and 529 tests pass.

## 7.1.8 — 2026-12-13

### Fixed
- **The colourful corner accent reaches every card.** The pastel corner tile was declared in `visual-consistency.css`, a sheet no page loads any more, so only the home page's subject tiles ever showed it. It now lives in `reconstruction.css` — the one sheet every page loads — and covers article cards, search results, source cards, credit cards, legal pages, helpline rows and empty states, with the three-colour rotation preserved.
- **The stray line before every first word is gone.** A 20 px gradient dash was drawn by `.home-kicker::before` and `.eyebrow::before`, so every page opened with a horizontal line in front of its first word.
- **Terms of use, Privacy, About and Accessibility read inside cards.** Their headings sat in a card while the promises floated on the bare page underneath; each paragraph is now its own numbered card.
- **The version panel on Credits is rebuilt.** The running version leads in its own panel with its release date, the number of days since the first public release, and the exact deployed build as a chip; the first release, the founding date and the licence sit beside it. The milestone timeline keeps its numbers and now marks the current release.
- **No more internal file paths on a public page.** The "Project structure" block printed `assets/js/`, `assets/css/design/` and the rest in the middle of Credits & contributors. It is gone; the repository map belongs in the README.
- **A stale version can no longer be printed.** The credits timeline announced "Latest release · v7.1.6" while the panel said v7.1.7. Both dates now come from one record.
- **Every click no longer re-renders the page.** A stray `renderCurrent()` in the global click handler redrew the current route on every click anywhere on the site.
- **The Amigo launcher floats again.** `.amigo-nav` lost its positioning rule with the retired sheets, so on 26 static pages the button fell into the document flow at the bottom left, half off screen.
- **The appearance gear is no longer an empty box.** `global-theme.js` injects a theme button and a preferences panel whose rules lived in `design-system.css` and `preferences.css`; both are now styled from the shared sheet.
- **`--surface-2` exists.** Article infoboxes, hatnotes and thumbnail wells referenced a token that was never defined, so those backgrounds silently dropped.

### Removed
- **`404.html` rebuilt on the current site.** It was still the retired topbar/bottom-nav page loading ten stylesheets from the previous visual layer; it now carries the same header, footer and card language as the rest of the site.
- **Twelve retired stylesheets deleted** (the three old bundles, the old entry sheet, and the morph, research-desk and responsive layers): 1.3 MB that no page, script or test referenced.
- The dead `loadLegacySheet()` helper in the reconstruction entry point.

### Validation
- `npm run check` passes; `node --test` passes 527 tests, including rewritten credits-layout regressions that assert the new release panel, the single source of release dates, the absence of internal paths and the shared card accent.
- `wiki-frame.mjs --check` no longer requires a retired bundle to exist.

## 7.1.6 — 2026-12-13

### Changed
- Extended the shared colourful corner accents from the Credits page to the site's reusable card families, including category, topic, answer, result and source cards.
- Added a repository structure overview to Credits & contributors, describing the browser app, design system, Pages Functions, Amigo, published content, QA tooling and project operations.
- Corrected the contributor timeline to identify v7.1.6 as the current release on 13 December 2026.

### Validation
- Added regression coverage for the current release milestone, repository map and shared card accent selectors.

## 7.1.0 — Aurora Editorial visual release

- Introduced a Veridellindo-specific blue, violet and teal visual identity with an aurora-gradient discovery hero.
- Reworked the glass masthead, tactile search controls, colourful subject tiles, article header, contents rail, infoboxes, figures and references.
- Applied responsive layouts for desktop, tablet and mobile while preserving the continuous, uncapped article document flow.
- Kept Google Search Console and Bing Webmaster verification meta tags unchanged, along with Wikimedia API/Cloudflare Functions and Amigo.

# Changelog

## 7.0.0 — 2026-12-10

### Editorial reconstruction
- Introduced a paper-and-ink design system with a measured editorial layout, serif article typography and a restrained teal/blue accent.
- Added the final `editorial-v7.css` layer to all site pages and kept it outside generated legacy bundles.
- Reworked the home information order around a single question entry point; removed repeated quick-action and secondary search bands.
- Rebuilt the Wikipedia-inspired article presentation while preserving source HTML order, Wikimedia image URLs, captions, intrinsic dimensions and alignment semantics.
- Updated future article generation to prefer the source article's own Wikimedia infobox image, with the pageimages thumbnail retained as fallback and for social/search metadata.
- Replaced Amigo's non-functional always-on research switch with an informational indicator.
- Preserved the Google Search Console and Bing Webmaster Tools site-verification values exactly.
- Retained the existing QA architecture and added seven v7 regression tests for metadata, home layout, Amigo control semantics and article media fidelity.

### Validation notes
- New v7 regression tests: 7/7 passed.
- 416/425 full-suite tests passed; nine browser-DOM test files could not load because `jsdom` is incomplete in the supplied environment. `npm run check` passed. The deep audit reports no blocking problems and three CSS-maintenance warnings. Headless browser visual verification was not available; see `docs/RELEASE-7.0.0.md`.


Every release that changed the shipped site. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[semantic versioning](https://semver.org/): a major version means the reading
model or the identity changed, a minor means a surface was added, a patch means
something was fixed.

The build id on every page is `<version>-<commit>`, written by
`npm run stamp:build`. If the two disagree, the page was hand-edited.

## [Unreleased]

### Fixed
- **The card rhythm was uneven and the label sat at the wrong edge.** Measured
  on a 390px screen: the role chip was pushed to the card's right edge above the
  name, so it read as a stray badge; the gap under the name was 27px while the
  gap above the licence was 12px; and the text column began a few pixels below
  the tile's top edge. The chip hugs the same left edge as the name, the column
  has one 6px rhythm (4px on a phone), the licence and the link have their own
  measured margins, and the text starts level with the tile.


### Fixed
- **The marks on Credits & sources sat at a different height on every card.**
  The mark shared one flex row with the role chip, so a chip that wrapped on a
  long label pushed that card's mark down while its neighbours stayed up; the
  cards also had no shared column, so the text started wherever the mark ended.
  The mark is a direct child of the card now and the text is one column beside
  it: a 48px square tile on the left (40px on a phone), the chip, the name, the
  description, the licence and the link stacked in one column, on one left edge,
  in every card on both pages.


### Fixed
- **A rule was drawn under everything.** Links were underlined site-wide and
  section headings carried a hairline, so every name, list row and footer link
  had a line beneath it. Links are the accent colour now and draw nothing; only
  a link inside a sentence keeps an underline, and hover adds one everywhere
  else. Headings and the credit licence line draw no rule either.
- **Amigo said its name twice and leaned left.** Measured at 1440: the rail held
  0-286 and the conversation ran to 1440, so the chat sat off centre; the
  wordmark appeared in the rail and again in the header beside a menu button;
  five icon buttons crowded the right edge; the build line was pinned against
  the composer. The shell is one centred 1280px object, the wordmark appears
  once per viewport (rail on desktop, header on mobile), the header is one row
  of 40px controls, and the transcript, composer and build line share the same
  900px axis.


### Fixed
- **The new frame leaned left and the article reader was redrawn.** The
  composition filled the window with the rails pinned to its edges, so the
  reading column sat off centre on a wide screen. The whole frame is one
  centred column now, and the hero, the composer and the card grids sit
  centred inside it. The article reader is excluded from the design layer
  entirely: its spread, its type, its heading rules and its links are the ones
  it had before.
- **The answer-depth label collided with its first chip.** The label is on the
  chips' centre line with a gap of its own.

### Changed
- **A new design system, authored for this site.** `assets/css/design/` holds
  three files and nothing else decides the look: `tokens.css` (the palette, the
  type pairing, one 4px spacing ladder, card/control/tile radii, three shadows,
  the content width and the reading measure), `base.css` (one reset, one type
  scale, one link treatment, one focus ring, one section-heading pattern) and
  `components.css` (header, navigation, buttons, chips, cards, grids, lists,
  forms, the article reader and the footer). `scripts/stamp-build.mjs` links
  the three after every legacy sheet, so one authority decides what a card,
  a control and a heading are on all 31 pages.
  The legacy sheets resolve their own variable names — `--bg`, `--surface`,
  `--text`, `--accent`, `--border`, `--im-*`, `--clay-*`, `--glass-*` — from
  the new tokens, so the palette, the radii and the shadows change everywhere
  without editing twenty-three files. Clay, glass and neumorphic relief are
  neutralised rather than removed, so a tile cannot draw a shadow the design
  does not have.
  The palette is new: warm bone paper, near-black ink, one deep pine accent and
  a terracotta second, with a dark theme built from the same names. The display
  face is a book serif resolved from the reader's own system, so no webfont
  request delays the first paint.
  Card geometry is now one rule for every card family: a hairline edge, a 12px
  corner, 20px of inner air, no shadow at rest and no translation on hover. A
  card inside a grid keeps its box — the legacy rule that turned any credit
  list into hairlines no longer reaches a grid.
  `THIRD-PARTY-NOTICES.md` records the development-only packages and the
  projects read for reference, with their licences.


### Changed
- **One final visual layer for the whole site.** `assets/css/visual-consistency.css`
  is linked after the shared overrides on every entry point by
  `scripts/stamp-build.mjs`, and carries the same build id as the rest of the
  site. It owns cross-page card geometry (radius, border, surface, restrained
  elevation), a hover treatment that changes the edge and shadow instead of
  translating the card, the frame around the existing hexagonal brand mark so
  its white facets stay legible on light and dark surfaces, logo sizing in the
  main site, standalone article headers, the Research Desk and the Amigo chat
  header, one optical box for icon-only controls, smaller-screen corner sizing
  and reduced-motion behaviour. Presentation only: no route, section, feature,
  content, interaction id or behaviour changed, and the supplied logo artwork
  is untouched. `test/visual-consistency.test.mjs` covers the injection order,
  the shared card rules and the logo frame. The 31 HTML entry points, the four
  stylesheet bundles, `assets/version.json`, `assets/js/config.js` and
  `sitemap.xml` were regenerated by the existing build scripts.

### Fixed
- **Every provider logo on Sources & attribution lost an edge.** The image was
  drawn at the size of its tile and then clipped by the tile's own 5px
  padding, so the Cloudflare cloud, the Commons mark and the Translate glyph
  were cut. The image is inset by the padding and contained now, and the whole
  logo shows.
- **The credits page was open text with lines under it.** `experience.css`
  turns any credit list into hairlines, which is right for a citation list and
  wrong for a grid of people and projects: the maker, the four people cards and
  the project stack lost their boxes. Inside a grid a card is a card again, and
  the row treatment stays for rows.
- **The research page sat 8px inside every other page, and 12px off the right
  edge of a phone.** It was the one route whose reset never reached `<body>`,
  so the browser's own margin stayed; the main column then added 10px of side
  padding to a `width: 100%` content box. The page frame is reset once for the
  whole site and the column is border-box, so the heading, the scroll area and
  the composer line up with the rails above and below them.
- **A row of credit cards showed its licence lines at three different heights,
  and one role chip wrapped to two lines.** The card is a column now with its
  footer pushed to the bottom, so a row of cards lines up; the chip keeps one
  line and the row wraps instead of the label.
- **The credits group heading and its description floated apart.** They were
  one `space-between` row, so the description sat in the middle of the page
  with an empty column beside it. It is a caption under its heading, flush
  with the cards it introduces.
- **One of four people cards had no avatar tile.** Three carried a picture or
  a mark and the fourth carried two bare letters, so the avatar column read as
  a gap. Every avatar is framed the same way.
- **Five quick links in a two-column phone grid left the fifth alone in a
  row.** The last card takes the row.
- **A placeholder that did not fit stopped mid-word.** It is cut with an
  ellipsis, which is what "Ask a question to explore t" was.
- **Credit cards moved on hover.** They translated 2-3px like the rest of the
  card system used to; they now change their edge and shadow and stay put.
- **The credits page had no cards.** `experience.css` turns a source list, a
  credit list and a contents rail into rows — a hairline, no box — with
  `!important`. That is right for a list and wrong for the credits page, where
  the same class sits inside a three-column grid: the box was removed and the
  page became three columns of loose text with a line under them. A card in a
  grid is a card again; the row treatment stays for rows.
- **Every category icon had a grey square behind it.** The tiles were
  neumorphic — a clay face, a 14px radius, two inset shadows and a drop shadow.
  Clearing the background left the shadows, so a square floated behind each
  glyph. The shadow is cleared too, and every icon now sits in one fixed box on
  one centre line, at one size per role.
- **A loading spinner drew across half the page.** The rule that sizes an icon
  to fill its tile caught `.state .ic` as well, and its 34px spinner was
  stretched to the whole card. The spinner is excluded by name.
- **Two contrast and 118 link failures, from axe.** The version stamp on the
  chat page was drawn at 72% opacity, which turned a 5.6:1 grey into 3.12:1;
  links inside sentences were distinguished by colour alone on ten pages and
  are underlined now. axe reports no serious or critical violation on the site.
- **A bare "Search:" link on the empty Ask page.** It pointed at a search for
  no question. It only renders when there is a question to search for, and the
  hero's trust line no longer stacks above the page's own label.
- **The credits page's labels were pills.** "AN INDEPENDENT KNOWLEDGE PROJECT"
  sat in a rounded grey bar that wrapped onto two lines and hung over the card
  edge on a phone; the maker's 150px portrait pushed the name a screen down. The
  labels are captions, the maker is a byline, and the identity banner is a card
  instead of a two-stop radial wash.
- **Eight topic cards in two columns on a 390px phone** are 170px wide, which
  wraps "Science & Technology" and clips "Computer Science". One column below
  620px, for topics, categories and question cards.

### Changed
- **A fetched article is read in the site's own architecture.** The live reader
  rendered an article as prose while every other surface — the answer view, the
  published article pages, the translated reader — read in lines. The owner
  asked for one shape: a fetched article now splits each section into sentence
  lines under its numbered heading, through the same `paragraphsToPoints`
  splitter the published pages already ran, so a sentence keeps its own links
  and citation markers and there is one citation handling on the site, not two.
  Pictures, tables, the fact box and the references are left as they are; a
  picture is not a sentence.
- **The phone article no longer opens with chrome.** Seven stacked lines of
  metadata, five action buttons in three rows, eight language buttons and an
  open contents rail of 47 links sat between the title and the first sentence —
  about 1,600px, so a reader never saw the article. Now: the metadata is one
  line, the actions are one row that scrolls sideways, the language bar and the
  contents rail fold on a narrow screen, the fact box folds under the picture,
  and the lead picture is capped at 200px. The first sentences are on the first
  screen.
- The "Ranked by relevance · N of M sentences matched" line is back, as one
  quiet note above the sections. It was removed for being a claim about the
  page rather than the article; the owner reads it as the reason the order can
  be trusted, which is a fair reading, so it returns at caption size.

### Added
- **The design was rebuilt from three studies, not from taste.** The previous
  pass had a direction but it was one opinion, and it left the site flat: bands
  with no card, a 40-character reading column on the article page, and a page
  sheet that ran full width with 400px of empty card beside every paragraph.
  This pass starts from measurement. Six published design systems (IBM Carbon,
  Atlassian, GOV.UK, Material 3, Radix Colors, Open Props) were read at the
  source for the colour ramp; Wikipedia's Vector 2022, Stripe Docs and MDN were
  measured live at four viewports for the layout; and four design skills were
  installed under `.agents/skills/` for the craft rules. `assets/css/unslop.css`
  now carries a measured palette (warm paper `#FAF6EC`, ink `#14120D`, one
  blue-indigo accent `#1E4FA3`, every text role ≥ 4.5:1 on both the page and the
  card), a nine-step type scale (prose 17/27 at 66ch, interface 15/22), the
  8/16/24/32/48/64/96 spacing steps, and a card system with a real hierarchy.
- **The article page reads at 66 characters again.** Its columns were
  208 / 433 / 252 at 1440 — a 40-character line, because the fact box floated
  inside a prose box that was itself capped at the reading measure. The contents
  rail and the tools rail now give that width back (`--article-rail`,
  `--wiki-tools`), and the tools rail stands down below 1600px.
- **The page sheet hugs its text.** `/help/`, `/how-it-works/`, `/topics/` and
  `/questions/` ran a full-width card with the prose pinned to the left edge.
  It is now the reading measure plus its padding, centred, with the page head on
  the same measure so the two do not start at different left edges. The width
  needed an `!important` to beat one in `app.css`; that is noted where it sits.

### Added
- **Four design skills, vendored with their licences:** `heydamir/unslop`
  (CC BY 4.0), `jakob-meyer/unaverage` (Apache-2.0), `plugin87/ux-ui-agent-skills`
  (MIT, six skills and four rule files), `oil-oil/oil-ui` (MIT). Text only — no
  images, no build scripts, no browser automation. `.agents/skills/INSTALL.md`
  records what each one contributes and what was deliberately left out.
- `docs/DESIGN.md` now carries the measured ramp, the type and spacing scales
  and the rules the direction sets, so a later change cannot undo it by accident.

### Removed
- **The site has a design direction: the reading room.** The interface was a
  cool-blue dashboard: gradient text in the headline, two radial washes and a
  masked grid behind every page, nine uppercase wide-tracked labels, teal
  competing with indigo as a second accent, and every band on the home page
  wrapped in its own rounded card, so three columns of equal cards left nothing
  to lead. `assets/css/unslop.css` is the new sheet and it is loaded last on
  every page, unlayered, so it settles the ramp, the type and the surfaces over
  the legacy sheets without a single `!important` on a layout rule. Light is
  warm paper, dark is ink, the accent is the brand's indigo used once or twice
  per screen, headings are the existing serif at weight 500, and meta lines —
  source credits, view counts, the clock — are set in mono so a fact reads as a
  fact. The method is unslop by Damir Sokolovsky, CC BY 4.0, vendored under
  `.agents/skills/unslop/` with its credit intact; `docs/DESIGN.md` records the
  direction next to the tokens it overrides.

### Removed
- **The decoration that was pretending to be information.** The trend rail drew
  a sparkline on every row from one of four fixed polylines, so every fifth row
  repeated the first and the shape described nothing; `trendRow` is rank, name
  and views now. The rail's "Today's wisdom" card quoted the opening line of the
  same article the "Article of the day" section shows a few hundred pixels to
  the left, so the rail starts with what is actually new. The "Article of the
  day" badge inside the "Article of the day" section said the same words twice.
  The research desk painted four icon families (violet, saffron, cyan, green)
  on tiles that all meant "a suggestion".
- **The twelve-key second provider is gone.** `functions/api/chat.js` read
  `OPENROUTER_API_KEY_1..12` (plus the unnumbered legacy name), rotated them per
  request, parked the ones that answered 429 or 401, and fell back to a free-model
  list when Workers AI failed. The site now has one provider and one binding:
  Cloudflare Workers AI. The key reader, the rotation cursor, the cooldown map,
  the free-model list and the fallback branch were deleted, along with the
  `openRouter` field on the health route, the two OpenRouter entries in the
  Settings model picker, the key names in `.env.example`, `.dev.vars.example` and
  `cloudflare.env.example`, the `openrouter.ai` entry in `_headers`, and the
  optional Worker's copy of the same fallback. The site audit now fails if an
  example env file names a provider key at all, which is the opposite of the rule
  it enforced before — the check and the code cannot drift apart again.

### Added
- **`/api/research`: the question is understood and searched before it is
  answered.** Every message now goes through a search layer that does what a
  search-grounded assistant does, on the server where there is no CORS: it
  classifies the question (definition, comparison, how-to, news, task), fans it
  out into two to four short queries — the question itself, each side of a
  comparison, the named entities, and a news query when the question is
  time-sensitive — optionally asks a small Workers AI planner for the subtopics
  and validates its reply, then searches Wikipedia in the reader's language and
  in English, Wikidata, the DuckDuckGo instant answer and GDELT news
  concurrently. Results are de-duplicated by URL, scored by how much of the
  question each one covers, capped at eight and numbered. A slow or broken
  upstream contributes nothing; it never fails the question.
- **Numbered citations, a source card and follow-ups under every researched
  answer.** The reply is written from the numbered evidence and cites it as
  `[1]`, `[2]`; those markers render as small chips that open the numbered
  source list and highlight the row they came from. Three follow-up questions
  follow the answer, and the whole set survives a reload because it is stored
  with the message.
- **Research is on by default.** `deepSearch` used to be an off-by-default
  toggle, so a reader had to know it existed before an answer could cite
  anything. It now defaults to on, keeps its switch (relabelled "Research the
  web before answering"), and the older in-browser connectors still run as the
  fallback if `/api/research` cannot be reached.

### Fixed
- **Every image on the site now has a real alt text.** Bing Webmaster Tools
  reported "Alt attribute for images is missing" on all twenty-three article
  pages. Nothing was actually missing an attribute: the shared header logo, the
  Amigo launcher, every related-topic card and a number of Wikipedia figures
  shipped `alt=""`, which the scanner treats as missing. 166 images across 31
  pages were given a description: the site name for the brand mark, "Amigo, the
  assistant" for the launcher, the topic name for a card, and the caption, the
  table caption, the section heading or the file name for a figure.
- **The generator can no longer write an empty alt.** `scripts/gen_articles.py`
  treated `alt=""` as "already has alt" and skipped it, and its own templates
  hard-coded `alt=""` on the brand mark and the card thumbnails. Empty is now
  handled as missing, the templates emit real text, and a caption is only
  borrowed by a picture that has no other picture, table or heading between them.
- **`scripts/stamp-build.mjs` and `amigo/app.js` had the same empty alt** on the
  injected launcher and the chat-list mark; both now carry a description.
- **`scripts/health-check.mjs` now fails on `alt=""`,** not only on a missing
  attribute, so the defect cannot come back unnoticed.
- **Two of the four surface presets still painted the retired palette.** Dark
  clay used `#1d1730` and dark glass `rgba(25,20,34,.72)` — hue 248–254° against
  the 221° navy page — so a reader who chose either got violet cards on a blue
  site. Light clay used `#fdfbf7`, hue 40° on the same blue page. All four
  presets now take their face from the theme's own `--surface` and `--im-glass`,
  which is what soft and balanced already did.
- **The article panel was carrying the container treatment.** `.panel` is in the
  multimorphism list, and on an article page it is the surface every paragraph
  sits on, so the glass preset put a blurred translucent sheet behind 900 px of
  prose. The panel keeps its face and its corner and loses the blur, and under
  glass it takes the opaque theme surface instead.
- **`prefers-reduced-transparency` did not reach the glass preset.** The block
  set `--surface-face` on `:root`, which the preset's own
  `:root[data-surface-style="glass"]` outranked, so a reader who asked the system
  for less transparency kept a 16 px blur. The block now overrides the preset.
- **`bundle-972da44e4d.css` is gone.** Nine of the twenty-two article pages
  loaded it while the other thirteen loaded `bundle-a03b30fb2c.css`, and those
  nine then loaded `refine.css`, `brand-refresh.css` and `experience.css` again
  as separate sheets — two cascades for one page family, and 422 KB of duplicate
  stylesheet. Every article page now loads the one bundle, and the repo's own
  "no stylesheet ships that no page asks for" test is what found it.
- **The "Quick facts" box no longer repeats the infobox on a wide screen.**
  Thirteen pages carried both, with the same rows in each; the second copy cost
  the reading column about 300 px. It stands down at 1200 px and above, where
  the infobox is beside the text, and stays as the lead-in below that.

### Added
- **The reference frame: a navigation column, the contents, the tools.** The
  article page had a contents rail and a tools panel but no site navigation, so
  it began at the window edge and did not read like a reference page. At 1280 px
  and wider it is now three regions — a 152 px pinned navigation column, the
  contents rail at 208 px beside the text, and the 216 px tools column — with
  the title, the tabs and the related links set flush with the text rather than
  with the window. The tools column folds between 1280 and 1440 px, where it
  would cost the article its measure. Below 1280 px the page is the one column
  it was.
- **Search in the article header,** which is what a reference site's header is
  for. The form submits into the hash router (`#/search?q=…`) rather than
  reloading the page with a query the app ignores.
- **An Appearance group in the tools column** — one theme switch and one entry
  to the display settings, alongside the page tools that were already there.
- **`scripts/wiki-frame.mjs`** applies the frame to the whole article library
  and is idempotent (`--check` reports instead of writing), and
  **`test/wiki-frame.test.mjs`** fails if a page, a bundle or a preset drifts
  back. `npm run check` now includes the frame check.

## [6.12.5] - 2026-12-03

### Fixed
- **Clicking the search card painted blue rings around it.** Focusing the field
  drew a 2px accent-blue outline around the textarea *and* a second accent-blue
  outline around the whole card, plus a focus halo whose shadow spread outward
  from the middle of the box. Three separate rules produced them: the field
  outline in `experience.css`, the card outline on `:has(:focus-visible)` in
  `mobile.css`, and `box-shadow: 0 0 0 3px` focus halos on the card and the
  field. The card is now a plain surface — one solid fill, one hairline border,
  one static shadow — and focus moves only that hairline, to a neutral ink tone
  rather than accent blue. Nothing grows, glows or animates on click.
- **The suggestion panel grew out of the field's centre.** `.suggest` ran a
  `growFromOrigin` scale animation, so the list appeared to expand from the
  middle of the search box. It now appears at full size, on a solid surface
  with a hairline border and no accent tint.
- **Blue flashed on every control that was clicked.** The global `:focus-visible`
  ring was accent blue. It is ink now, so a pointer click no longer draws a
  coloured line across the page; keyboard readers still get a visible ring.
- **The selected Ask/Find pill was unreadable in the dark theme.** The label was
  `#eef2fb` on a near-white fill — about 1.05:1. A selected control now names
  its ink and its fill together from the same tokens.
- **The type-ahead list was never actually painted.** `.glass` carried
  `contain: layout style paint`, and the search form is a `.glass` element, so
  paint containment clipped the suggestion panel to the card's own box. The
  list was laid out, sized, reported as `display: block; opacity: 1` — and drawn
  nowhere; `document.elementFromPoint` over its area returned the chip row
  underneath. `contain` is now `layout style`, and the card rises above the
  chips, clock and depth row while its list is open.
- **The research page still rang on click.** Its composer sits inside
  `.rc-composer-dock`, whose own `:focus-within` rule (an id and three classes,
  so it outranked the earlier fix) drew a teal `0 0 0 3px` halo, and the library
  filter drew a navy one. Both are neutral hairlines now.

### Changed
- Two older `.searchbar .mode-btn` rules that tinted the selected pill accent
  blue over copper text were dead — every composer is inside `.composer`, which
  the later neutral rule covers — and they contradicted it. Removed, with the
  now-unused `--vd-ring` token.

### Added
- `test/reader-feedback-improvements.test.mjs` now fails if a ring, halo or
  outline comes back around the search card, if the field draws an outline, if
  the suggestion panel animates again, if `contain: paint` comes back on
  `.glass`, or if the open card stops rising above the controls under it.

## [6.12.0] - 2026-12-02

### Fixed
- **The hero image belonged to a different subject than the article.** A film
  article on Wikiquote ("The Avengers (2012 film)") opened under a photograph
  captioned "Al-Naser Restaurant" — a shawarma restaurant used as an
  illustration beside one quotation further down the page. There were two
  causes and both are fixed: `splitArticle` no longer falls back to
  `images[0]`, the first picture anywhere in the document, and the
  `pageimages` API answer is now accepted only when it names a file the
  article itself puts in its infobox or its lead section. When nothing
  qualifies, no hero image is drawn. `answer.js` had the same `images[0]`
  fallback and is fixed with it.
- A raw upload file name is no longer printed as an image caption. The image
  still links to its Commons file page, where the real description lives.

### Changed
- **Microsoft Clarity removed.** The analytics loader file, its `<script>` tag
  on all 22 pages, its three Content-Security-Policy allowances
  (`www.clarity.ms`, `scripts.clarity.ms`, `*.clarity.ms` in `script-src`,
  `img-src` and `connect-src`) and the `stamp-build.mjs` step that re-injected
  it on every build are all gone. The site now loads no third-party analytics
  and no session replay. The Privacy page, `llms.txt`, `README.md`,
  `docs/SECURITY.md` and `docs/CONTRIBUTING.md` were updated to say so.
- The article is split once per load instead of once per repaint.

### Added
- `test/lead-image.test.mjs` locks the hero-image rule shut: a body picture is
  not a lead picture, an infobox or lead-section picture is, and thumbnail
  widths/hosts for one file compare equal.
- `test/csp-connect-src.test.mjs` now fails the build if the analytics script,
  its CSP hosts, its per-page tag or its build injection ever come back.

## [6.11.35] - 2026-12-01

### Fixed
- Amigo now preserves attached and generated image payloads in IndexedDB instead of silently dropping images above 250 KB. IndexedDB writes are serialized and awaited; localStorage is a text-only fallback with an explicit warning when media cannot be retained.
- Chat sends and history mutations wait for IndexedDB hydration, preventing an early send from overwriting older saved conversations. Legacy history is removed only after a successful full-fidelity migration.
- The Pages chat endpoint now accepts image-bearing requests under an 8 MiB body ceiling, validates base64 image URLs, and enforces four images / 5 MiB of combined image context. The client sends newest images first and keeps older images in the transcript without resending them indefinitely.
- The standalone Amigo Worker now prunes/evicts individual caller records rather than clearing every caller's rate-limit history when its map grows.
- Added regression tests for image persistence/fallback, history hydration and awaited writes, larger chat image payloads, image bounds, and Worker throttle-map eviction.


### Fixed
- **The new frame leaned left and the article reader was redrawn.** The
  composition filled the window with the rails pinned to its edges, so the
  reading column sat off centre on a wide screen. The whole frame is one
  centred column now, and the hero, the composer and the card grids sit
  centred inside it. The article reader is excluded from the design layer
  entirely: its spread, its type, its heading rules and its links are the ones
  it had before.
- **The answer-depth label collided with its first chip.** The label is on the
  chips' centre line with a gap of its own.

### Changed
- **A new design system, authored for this site.** `assets/css/design/` holds
  three files and nothing else decides the look: `tokens.css` (the palette, the
  type pairing, one 4px spacing ladder, card/control/tile radii, three shadows,
  the content width and the reading measure), `base.css` (one reset, one type
  scale, one link treatment, one focus ring, one section-heading pattern) and
  `components.css` (header, navigation, buttons, chips, cards, grids, lists,
  forms, the article reader and the footer). `scripts/stamp-build.mjs` links
  the three after every legacy sheet, so one authority decides what a card,
  a control and a heading are on all 31 pages.
  The legacy sheets resolve their own variable names — `--bg`, `--surface`,
  `--text`, `--accent`, `--border`, `--im-*`, `--clay-*`, `--glass-*` — from
  the new tokens, so the palette, the radii and the shadows change everywhere
  without editing twenty-three files. Clay, glass and neumorphic relief are
  neutralised rather than removed, so a tile cannot draw a shadow the design
  does not have.
  The palette is new: warm bone paper, near-black ink, one deep pine accent and
  a terracotta second, with a dark theme built from the same names. The display
  face is a book serif resolved from the reader's own system, so no webfont
  request delays the first paint.
  Card geometry is now one rule for every card family: a hairline edge, a 12px
  corner, 20px of inner air, no shadow at rest and no translation on hover. A
  card inside a grid keeps its box — the legacy rule that turned any credit
  list into hairlines no longer reaches a grid.
  `THIRD-PARTY-NOTICES.md` records the development-only packages and the
  projects read for reference, with their licences.


### Changed
- **One final visual layer for the whole site.** `assets/css/visual-consistency.css`
  is linked after the shared overrides on every entry point by
  `scripts/stamp-build.mjs`, and carries the same build id as the rest of the
  site. It owns cross-page card geometry (radius, border, surface, restrained
  elevation), a hover treatment that changes the edge and shadow instead of
  translating the card, the frame around the existing hexagonal brand mark so
  its white facets stay legible on light and dark surfaces, logo sizing in the
  main site, standalone article headers, the Research Desk and the Amigo chat
  header, one optical box for icon-only controls, smaller-screen corner sizing
  and reduced-motion behaviour. Presentation only: no route, section, feature,
  content, interaction id or behaviour changed, and the supplied logo artwork
  is untouched. `test/visual-consistency.test.mjs` covers the injection order,
  the shared card rules and the logo frame. The 31 HTML entry points, the four
  stylesheet bundles, `assets/version.json`, `assets/js/config.js` and
  `sitemap.xml` were regenerated by the existing build scripts.

### Fixed
- **Every provider logo on Sources & attribution lost an edge.** The image was
  drawn at the size of its tile and then clipped by the tile's own 5px
  padding, so the Cloudflare cloud, the Commons mark and the Translate glyph
  were cut. The image is inset by the padding and contained now, and the whole
  logo shows.
- **The credits page was open text with lines under it.** `experience.css`
  turns any credit list into hairlines, which is right for a citation list and
  wrong for a grid of people and projects: the maker, the four people cards and
  the project stack lost their boxes. Inside a grid a card is a card again, and
  the row treatment stays for rows.
- **The research page sat 8px inside every other page, and 12px off the right
  edge of a phone.** It was the one route whose reset never reached `<body>`,
  so the browser's own margin stayed; the main column then added 10px of side
  padding to a `width: 100%` content box. The page frame is reset once for the
  whole site and the column is border-box, so the heading, the scroll area and
  the composer line up with the rails above and below them.
- **A row of credit cards showed its licence lines at three different heights,
  and one role chip wrapped to two lines.** The card is a column now with its
  footer pushed to the bottom, so a row of cards lines up; the chip keeps one
  line and the row wraps instead of the label.
- **The credits group heading and its description floated apart.** They were
  one `space-between` row, so the description sat in the middle of the page
  with an empty column beside it. It is a caption under its heading, flush
  with the cards it introduces.
- **One of four people cards had no avatar tile.** Three carried a picture or
  a mark and the fourth carried two bare letters, so the avatar column read as
  a gap. Every avatar is framed the same way.
- **Five quick links in a two-column phone grid left the fifth alone in a
  row.** The last card takes the row.
- **A placeholder that did not fit stopped mid-word.** It is cut with an
  ellipsis, which is what "Ask a question to explore t" was.
- **Credit cards moved on hover.** They translated 2-3px like the rest of the
  card system used to; they now change their edge and shadow and stay put.
- **The credits page had no cards.** `experience.css` turns a source list, a
  credit list and a contents rail into rows — a hairline, no box — with
  `!important`. That is right for a list and wrong for the credits page, where
  the same class sits inside a three-column grid: the box was removed and the
  page became three columns of loose text with a line under them. A card in a
  grid is a card again; the row treatment stays for rows.
- **Every category icon had a grey square behind it.** The tiles were
  neumorphic — a clay face, a 14px radius, two inset shadows and a drop shadow.
  Clearing the background left the shadows, so a square floated behind each
  glyph. The shadow is cleared too, and every icon now sits in one fixed box on
  one centre line, at one size per role.
- **A loading spinner drew across half the page.** The rule that sizes an icon
  to fill its tile caught `.state .ic` as well, and its 34px spinner was
  stretched to the whole card. The spinner is excluded by name.
- **Two contrast and 118 link failures, from axe.** The version stamp on the
  chat page was drawn at 72% opacity, which turned a 5.6:1 grey into 3.12:1;
  links inside sentences were distinguished by colour alone on ten pages and
  are underlined now. axe reports no serious or critical violation on the site.
- **A bare "Search:" link on the empty Ask page.** It pointed at a search for
  no question. It only renders when there is a question to search for, and the
  hero's trust line no longer stacks above the page's own label.
- **The credits page's labels were pills.** "AN INDEPENDENT KNOWLEDGE PROJECT"
  sat in a rounded grey bar that wrapped onto two lines and hung over the card
  edge on a phone; the maker's 150px portrait pushed the name a screen down. The
  labels are captions, the maker is a byline, and the identity banner is a card
  instead of a two-stop radial wash.
- **Eight topic cards in two columns on a 390px phone** are 170px wide, which
  wraps "Science & Technology" and clips "Computer Science". One column below
  620px, for topics, categories and question cards.

### Changed
- **A fetched article is read in the site's own architecture.** The live reader
  rendered an article as prose while every other surface — the answer view, the
  published article pages, the translated reader — read in lines. The owner
  asked for one shape: a fetched article now splits each section into sentence
  lines under its numbered heading, through the same `paragraphsToPoints`
  splitter the published pages already ran, so a sentence keeps its own links
  and citation markers and there is one citation handling on the site, not two.
  Pictures, tables, the fact box and the references are left as they are; a
  picture is not a sentence.
- **The phone article no longer opens with chrome.** Seven stacked lines of
  metadata, five action buttons in three rows, eight language buttons and an
  open contents rail of 47 links sat between the title and the first sentence —
  about 1,600px, so a reader never saw the article. Now: the metadata is one
  line, the actions are one row that scrolls sideways, the language bar and the
  contents rail fold on a narrow screen, the fact box folds under the picture,
  and the lead picture is capped at 200px. The first sentences are on the first
  screen.
- The "Ranked by relevance · N of M sentences matched" line is back, as one
  quiet note above the sections. It was removed for being a claim about the
  page rather than the article; the owner reads it as the reason the order can
  be trusted, which is a fair reading, so it returns at caption size.

### Added
- **The design was rebuilt from three studies, not from taste.** The previous
  pass had a direction but it was one opinion, and it left the site flat: bands
  with no card, a 40-character reading column on the article page, and a page
  sheet that ran full width with 400px of empty card beside every paragraph.
  This pass starts from measurement. Six published design systems (IBM Carbon,
  Atlassian, GOV.UK, Material 3, Radix Colors, Open Props) were read at the
  source for the colour ramp; Wikipedia's Vector 2022, Stripe Docs and MDN were
  measured live at four viewports for the layout; and four design skills were
  installed under `.agents/skills/` for the craft rules. `assets/css/unslop.css`
  now carries a measured palette (warm paper `#FAF6EC`, ink `#14120D`, one
  blue-indigo accent `#1E4FA3`, every text role ≥ 4.5:1 on both the page and the
  card), a nine-step type scale (prose 17/27 at 66ch, interface 15/22), the
  8/16/24/32/48/64/96 spacing steps, and a card system with a real hierarchy.
- **The article page reads at 66 characters again.** Its columns were
  208 / 433 / 252 at 1440 — a 40-character line, because the fact box floated
  inside a prose box that was itself capped at the reading measure. The contents
  rail and the tools rail now give that width back (`--article-rail`,
  `--wiki-tools`), and the tools rail stands down below 1600px.
- **The page sheet hugs its text.** `/help/`, `/how-it-works/`, `/topics/` and
  `/questions/` ran a full-width card with the prose pinned to the left edge.
  It is now the reading measure plus its padding, centred, with the page head on
  the same measure so the two do not start at different left edges. The width
  needed an `!important` to beat one in `app.css`; that is noted where it sits.

### Added
- **Four design skills, vendored with their licences:** `heydamir/unslop`
  (CC BY 4.0), `jakob-meyer/unaverage` (Apache-2.0), `plugin87/ux-ui-agent-skills`
  (MIT, six skills and four rule files), `oil-oil/oil-ui` (MIT). Text only — no
  images, no build scripts, no browser automation. `.agents/skills/INSTALL.md`
  records what each one contributes and what was deliberately left out.
- `docs/DESIGN.md` now carries the measured ramp, the type and spacing scales
  and the rules the direction sets, so a later change cannot undo it by accident.

### Removed
- **The site has a design direction: the reading room.** The interface was a
  cool-blue dashboard: gradient text in the headline, two radial washes and a
  masked grid behind every page, nine uppercase wide-tracked labels, teal
  competing with indigo as a second accent, and every band on the home page
  wrapped in its own rounded card, so three columns of equal cards left nothing
  to lead. `assets/css/unslop.css` is the new sheet and it is loaded last on
  every page, unlayered, so it settles the ramp, the type and the surfaces over
  the legacy sheets without a single `!important` on a layout rule. Light is
  warm paper, dark is ink, the accent is the brand's indigo used once or twice
  per screen, headings are the existing serif at weight 500, and meta lines —
  source credits, view counts, the clock — are set in mono so a fact reads as a
  fact. The method is unslop by Damir Sokolovsky, CC BY 4.0, vendored under
  `.agents/skills/unslop/` with its credit intact; `docs/DESIGN.md` records the
  direction next to the tokens it overrides.

### Removed
- **The decoration that was pretending to be information.** The trend rail drew
  a sparkline on every row from one of four fixed polylines, so every fifth row
  repeated the first and the shape described nothing; `trendRow` is rank, name
  and views now. The rail's "Today's wisdom" card quoted the opening line of the
  same article the "Article of the day" section shows a few hundred pixels to
  the left, so the rail starts with what is actually new. The "Article of the
  day" badge inside the "Article of the day" section said the same words twice.
  The research desk painted four icon families (violet, saffron, cyan, green)
  on tiles that all meant "a suggestion".
- **The twelve-key second provider is gone.** `functions/api/chat.js` read
  `OPENROUTER_API_KEY_1..12` (plus the unnumbered legacy name), rotated them per
  request, parked the ones that answered 429 or 401, and fell back to a free-model
  list when Workers AI failed. The site now has one provider and one binding:
  Cloudflare Workers AI. The key reader, the rotation cursor, the cooldown map,
  the free-model list and the fallback branch were deleted, along with the
  `openRouter` field on the health route, the two OpenRouter entries in the
  Settings model picker, the key names in `.env.example`, `.dev.vars.example` and
  `cloudflare.env.example`, the `openrouter.ai` entry in `_headers`, and the
  optional Worker's copy of the same fallback. The site audit now fails if an
  example env file names a provider key at all, which is the opposite of the rule
  it enforced before — the check and the code cannot drift apart again.

### Added
- **`/api/research`: the question is understood and searched before it is
  answered.** Every message now goes through a search layer that does what a
  search-grounded assistant does, on the server where there is no CORS: it
  classifies the question (definition, comparison, how-to, news, task), fans it
  out into two to four short queries — the question itself, each side of a
  comparison, the named entities, and a news query when the question is
  time-sensitive — optionally asks a small Workers AI planner for the subtopics
  and validates its reply, then searches Wikipedia in the reader's language and
  in English, Wikidata, the DuckDuckGo instant answer and GDELT news
  concurrently. Results are de-duplicated by URL, scored by how much of the
  question each one covers, capped at eight and numbered. A slow or broken
  upstream contributes nothing; it never fails the question.
- **Numbered citations, a source card and follow-ups under every researched
  answer.** The reply is written from the numbered evidence and cites it as
  `[1]`, `[2]`; those markers render as small chips that open the numbered
  source list and highlight the row they came from. Three follow-up questions
  follow the answer, and the whole set survives a reload because it is stored
  with the message.
- **Research is on by default.** `deepSearch` used to be an off-by-default
  toggle, so a reader had to know it existed before an answer could cite
  anything. It now defaults to on, keeps its switch (relabelled "Research the
  web before answering"), and the older in-browser connectors still run as the
  fallback if `/api/research` cannot be reached.

### Fixed
- **Every image on the site now has a real alt text.** Bing Webmaster Tools
  reported "Alt attribute for images is missing" on all twenty-three article
  pages. Nothing was actually missing an attribute: the shared header logo, the
  Amigo launcher, every related-topic card and a number of Wikipedia figures
  shipped `alt=""`, which the scanner treats as missing. 166 images across 31
  pages were given a description: the site name for the brand mark, "Amigo, the
  assistant" for the launcher, the topic name for a card, and the caption, the
  table caption, the section heading or the file name for a figure.
- **The generator can no longer write an empty alt.** `scripts/gen_articles.py`
  treated `alt=""` as "already has alt" and skipped it, and its own templates
  hard-coded `alt=""` on the brand mark and the card thumbnails. Empty is now
  handled as missing, the templates emit real text, and a caption is only
  borrowed by a picture that has no other picture, table or heading between them.
- **`scripts/stamp-build.mjs` and `amigo/app.js` had the same empty alt** on the
  injected launcher and the chat-list mark; both now carry a description.
- **`scripts/health-check.mjs` now fails on `alt=""`,** not only on a missing
  attribute, so the defect cannot come back unnoticed.
- **Two of the four surface presets still painted the retired palette.** Dark
  clay used `#1d1730` and dark glass `rgba(25,20,34,.72)` — hue 248–254° against
  the 221° navy page — so a reader who chose either got violet cards on a blue
  site. Light clay used `#fdfbf7`, hue 40° on the same blue page. All four
  presets now take their face from the theme's own `--surface` and `--im-glass`,
  which is what soft and balanced already did.
- **The article panel was carrying the container treatment.** `.panel` is in the
  multimorphism list, and on an article page it is the surface every paragraph
  sits on, so the glass preset put a blurred translucent sheet behind 900 px of
  prose. The panel keeps its face and its corner and loses the blur, and under
  glass it takes the opaque theme surface instead.
- **`prefers-reduced-transparency` did not reach the glass preset.** The block
  set `--surface-face` on `:root`, which the preset's own
  `:root[data-surface-style="glass"]` outranked, so a reader who asked the system
  for less transparency kept a 16 px blur. The block now overrides the preset.
- **`bundle-972da44e4d.css` is gone.** Nine of the twenty-two article pages
  loaded it while the other thirteen loaded `bundle-a03b30fb2c.css`, and those
  nine then loaded `refine.css`, `brand-refresh.css` and `experience.css` again
  as separate sheets — two cascades for one page family, and 422 KB of duplicate
  stylesheet. Every article page now loads the one bundle, and the repo's own
  "no stylesheet ships that no page asks for" test is what found it.
- **The "Quick facts" box no longer repeats the infobox on a wide screen.**
  Thirteen pages carried both, with the same rows in each; the second copy cost
  the reading column about 300 px. It stands down at 1200 px and above, where
  the infobox is beside the text, and stays as the lead-in below that.

### Added
- **The reference frame: a navigation column, the contents, the tools.** The
  article page had a contents rail and a tools panel but no site navigation, so
  it began at the window edge and did not read like a reference page. At 1280 px
  and wider it is now three regions — a 152 px pinned navigation column, the
  contents rail at 208 px beside the text, and the 216 px tools column — with
  the title, the tabs and the related links set flush with the text rather than
  with the window. The tools column folds between 1280 and 1440 px, where it
  would cost the article its measure. Below 1280 px the page is the one column
  it was.
- **Search in the article header,** which is what a reference site's header is
  for. The form submits into the hash router (`#/search?q=…`) rather than
  reloading the page with a query the app ignores.
- **An Appearance group in the tools column** — one theme switch and one entry
  to the display settings, alongside the page tools that were already there.
- **`scripts/wiki-frame.mjs`** applies the frame to the whole article library
  and is idempotent (`--check` reports instead of writing), and
  **`test/wiki-frame.test.mjs`** fails if a page, a bundle or a preset drifts
  back. `npm run check` now includes the frame check.

## [6.12.5] - 2026-12-03

### Fixed
- **Clicking the search card painted blue rings around it.** Focusing the field
  drew a 2px accent-blue outline around the textarea *and* a second accent-blue
  outline around the whole card, plus a focus halo whose shadow spread outward
  from the middle of the box. Three separate rules produced them: the field
  outline in `experience.css`, the card outline on `:has(:focus-visible)` in
  `mobile.css`, and `box-shadow: 0 0 0 3px` focus halos on the card and the
  field. The card is now a plain surface — one solid fill, one hairline border,
  one static shadow — and focus moves only that hairline, to a neutral ink tone
  rather than accent blue. Nothing grows, glows or animates on click.
- **The suggestion panel grew out of the field's centre.** `.suggest` ran a
  `growFromOrigin` scale animation, so the list appeared to expand from the
  middle of the search box. It now appears at full size, on a solid surface
  with a hairline border and no accent tint.
- **Blue flashed on every control that was clicked.** The global `:focus-visible`
  ring was accent blue. It is ink now, so a pointer click no longer draws a
  coloured line across the page; keyboard readers still get a visible ring.
- **The selected Ask/Find pill was unreadable in the dark theme.** The label was
  `#eef2fb` on a near-white fill — about 1.05:1. A selected control now names
  its ink and its fill together from the same tokens.
- **The type-ahead list was never actually painted.** `.glass` carried
  `contain: layout style paint`, and the search form is a `.glass` element, so
  paint containment clipped the suggestion panel to the card's own box. The
  list was laid out, sized, reported as `display: block; opacity: 1` — and drawn
  nowhere; `document.elementFromPoint` over its area returned the chip row
  underneath. `contain` is now `layout style`, and the card rises above the
  chips, clock and depth row while its list is open.
- **The research page still rang on click.** Its composer sits inside
  `.rc-composer-dock`, whose own `:focus-within` rule (an id and three classes,
  so it outranked the earlier fix) drew a teal `0 0 0 3px` halo, and the library
  filter drew a navy one. Both are neutral hairlines now.

### Changed
- Two older `.searchbar .mode-btn` rules that tinted the selected pill accent
  blue over copper text were dead — every composer is inside `.composer`, which
  the later neutral rule covers — and they contradicted it. Removed, with the
  now-unused `--vd-ring` token.

### Added
- `test/reader-feedback-improvements.test.mjs` now fails if a ring, halo or
  outline comes back around the search card, if the field draws an outline, if
  the suggestion panel animates again, if `contain: paint` comes back on
  `.glass`, or if the open card stops rising above the controls under it.

## [6.12.0] - 2026-12-02

### Fixed
- **The hero image belonged to a different subject than the article.** A film
  article on Wikiquote ("The Avengers (2012 film)") opened under a photograph
  captioned "Al-Naser Restaurant" — a shawarma restaurant used as an
  illustration beside one quotation further down the page. There were two
  causes and both are fixed: `splitArticle` no longer falls back to
  `images[0]`, the first picture anywhere in the document, and the
  `pageimages` API answer is now accepted only when it names a file the
  article itself puts in its infobox or its lead section. When nothing
  qualifies, no hero image is drawn. `answer.js` had the same `images[0]`
  fallback and is fixed with it.
- A raw upload file name is no longer printed as an image caption. The image
  still links to its Commons file page, where the real description lives.

### Changed
- **Microsoft Clarity removed.** The analytics loader file, its `<script>` tag
  on all 22 pages, its three Content-Security-Policy allowances
  (`www.clarity.ms`, `scripts.clarity.ms`, `*.clarity.ms` in `script-src`,
  `img-src` and `connect-src`) and the `stamp-build.mjs` step that re-injected
  it on every build are all gone. The site now loads no third-party analytics
  and no session replay. The Privacy page, `llms.txt`, `README.md`,
  `docs/SECURITY.md` and `docs/CONTRIBUTING.md` were updated to say so.
- The article is split once per load instead of once per repaint.

### Added
- `test/lead-image.test.mjs` locks the hero-image rule shut: a body picture is
  not a lead picture, an infobox or lead-section picture is, and thumbnail
  widths/hosts for one file compare equal.
- `test/csp-connect-src.test.mjs` now fails the build if the analytics script,
  its CSP hosts, its per-page tag or its build injection ever come back.

## [6.11.35] - 2026-12-01

### Fixed
- Amigo now preserves attached and generated image payloads in IndexedDB instead of silently dropping images above 250 KB. IndexedDB writes are serialized and awaited; localStorage is a text-only fallback with an explicit warning when media cannot be retained.
- Chat sends and history mutations wait for IndexedDB hydration, preventing an early send from overwriting older saved conversations. Legacy history is removed only after a successful full-fidelity migration.
- The Pages chat endpoint now accepts image-bearing requests under an 8 MiB body ceiling, validates base64 image URLs, and enforces four images / 5 MiB of combined image context. The client sends newest images first and keeps older images in the transcript without resending them indefinitely.
- The standalone Amigo Worker now prunes/evicts individual caller records rather than clearing every caller's rate-limit history when its map grows.
- Added regression tests for image persistence/fallback, history hydration and awaited writes, larger chat image payloads, image bounds, and Worker throttle-map eviction.


### Fixed
- **A rule was drawn under everything.** Links were underlined site-wide and
  section headings carried a hairline, so every name, list row and footer link
  had a line beneath it. Links are the accent colour now and draw nothing; only
  a link inside a sentence keeps an underline, and hover adds one everywhere
  else. Headings and the credit licence line draw no rule either.
- **Amigo said its name twice and leaned left.** Measured at 1440: the rail held
  0-286 and the conversation ran to 1440, so the chat sat off centre; the
  wordmark appeared in the rail and again in the header beside a menu button;
  five icon buttons crowded the right edge; the build line was pinned against
  the composer. The shell is one centred 1280px object, the wordmark appears
  once per viewport (rail on desktop, header on mobile), the header is one row
  of 40px controls, and the transcript, composer and build line share the same
  900px axis.


### Fixed
- **The new frame leaned left and the article reader was redrawn.** The
  composition filled the window with the rails pinned to its edges, so the
  reading column sat off centre on a wide screen. The whole frame is one
  centred column now, and the hero, the composer and the card grids sit
  centred inside it. The article reader is excluded from the design layer
  entirely: its spread, its type, its heading rules and its links are the ones
  it had before.
- **The answer-depth label collided with its first chip.** The label is on the
  chips' centre line with a gap of its own.

### Changed
- **A new design system, authored for this site.** `assets/css/design/` holds
  three files and nothing else decides the look: `tokens.css` (the palette, the
  type pairing, one 4px spacing ladder, card/control/tile radii, three shadows,
  the content width and the reading measure), `base.css` (one reset, one type
  scale, one link treatment, one focus ring, one section-heading pattern) and
  `components.css` (header, navigation, buttons, chips, cards, grids, lists,
  forms, the article reader and the footer). `scripts/stamp-build.mjs` links
  the three after every legacy sheet, so one authority decides what a card,
  a control and a heading are on all 31 pages.
  The legacy sheets resolve their own variable names — `--bg`, `--surface`,
  `--text`, `--accent`, `--border`, `--im-*`, `--clay-*`, `--glass-*` — from
  the new tokens, so the palette, the radii and the shadows change everywhere
  without editing twenty-three files. Clay, glass and neumorphic relief are
  neutralised rather than removed, so a tile cannot draw a shadow the design
  does not have.
  The palette is new: warm bone paper, near-black ink, one deep pine accent and
  a terracotta second, with a dark theme built from the same names. The display
  face is a book serif resolved from the reader's own system, so no webfont
  request delays the first paint.
  Card geometry is now one rule for every card family: a hairline edge, a 12px
  corner, 20px of inner air, no shadow at rest and no translation on hover. A
  card inside a grid keeps its box — the legacy rule that turned any credit
  list into hairlines no longer reaches a grid.
  `THIRD-PARTY-NOTICES.md` records the development-only packages and the
  projects read for reference, with their licences.


### Changed
- **One final visual layer for the whole site.** `assets/css/visual-consistency.css`
  is linked after the shared overrides on every entry point by
  `scripts/stamp-build.mjs`, and carries the same build id as the rest of the
  site. It owns cross-page card geometry (radius, border, surface, restrained
  elevation), a hover treatment that changes the edge and shadow instead of
  translating the card, the frame around the existing hexagonal brand mark so
  its white facets stay legible on light and dark surfaces, logo sizing in the
  main site, standalone article headers, the Research Desk and the Amigo chat
  header, one optical box for icon-only controls, smaller-screen corner sizing
  and reduced-motion behaviour. Presentation only: no route, section, feature,
  content, interaction id or behaviour changed, and the supplied logo artwork
  is untouched. `test/visual-consistency.test.mjs` covers the injection order,
  the shared card rules and the logo frame. The 31 HTML entry points, the four
  stylesheet bundles, `assets/version.json`, `assets/js/config.js` and
  `sitemap.xml` were regenerated by the existing build scripts.

### Fixed
- **Every provider logo on Sources & attribution lost an edge.** The image was
  drawn at the size of its tile and then clipped by the tile's own 5px
  padding, so the Cloudflare cloud, the Commons mark and the Translate glyph
  were cut. The image is inset by the padding and contained now, and the whole
  logo shows.
- **The credits page was open text with lines under it.** `experience.css`
  turns any credit list into hairlines, which is right for a citation list and
  wrong for a grid of people and projects: the maker, the four people cards and
  the project stack lost their boxes. Inside a grid a card is a card again, and
  the row treatment stays for rows.
- **The research page sat 8px inside every other page, and 12px off the right
  edge of a phone.** It was the one route whose reset never reached `<body>`,
  so the browser's own margin stayed; the main column then added 10px of side
  padding to a `width: 100%` content box. The page frame is reset once for the
  whole site and the column is border-box, so the heading, the scroll area and
  the composer line up with the rails above and below them.
- **A row of credit cards showed its licence lines at three different heights,
  and one role chip wrapped to two lines.** The card is a column now with its
  footer pushed to the bottom, so a row of cards lines up; the chip keeps one
  line and the row wraps instead of the label.
- **The credits group heading and its description floated apart.** They were
  one `space-between` row, so the description sat in the middle of the page
  with an empty column beside it. It is a caption under its heading, flush
  with the cards it introduces.
- **One of four people cards had no avatar tile.** Three carried a picture or
  a mark and the fourth carried two bare letters, so the avatar column read as
  a gap. Every avatar is framed the same way.
- **Five quick links in a two-column phone grid left the fifth alone in a
  row.** The last card takes the row.
- **A placeholder that did not fit stopped mid-word.** It is cut with an
  ellipsis, which is what "Ask a question to explore t" was.
- **Credit cards moved on hover.** They translated 2-3px like the rest of the
  card system used to; they now change their edge and shadow and stay put.
- **The credits page had no cards.** `experience.css` turns a source list, a
  credit list and a contents rail into rows — a hairline, no box — with
  `!important`. That is right for a list and wrong for the credits page, where
  the same class sits inside a three-column grid: the box was removed and the
  page became three columns of loose text with a line under them. A card in a
  grid is a card again; the row treatment stays for rows.
- **Every category icon had a grey square behind it.** The tiles were
  neumorphic — a clay face, a 14px radius, two inset shadows and a drop shadow.
  Clearing the background left the shadows, so a square floated behind each
  glyph. The shadow is cleared too, and every icon now sits in one fixed box on
  one centre line, at one size per role.
- **A loading spinner drew across half the page.** The rule that sizes an icon
  to fill its tile caught `.state .ic` as well, and its 34px spinner was
  stretched to the whole card. The spinner is excluded by name.
- **Two contrast and 118 link failures, from axe.** The version stamp on the
  chat page was drawn at 72% opacity, which turned a 5.6:1 grey into 3.12:1;
  links inside sentences were distinguished by colour alone on ten pages and
  are underlined now. axe reports no serious or critical violation on the site.
- **A bare "Search:" link on the empty Ask page.** It pointed at a search for
  no question. It only renders when there is a question to search for, and the
  hero's trust line no longer stacks above the page's own label.
- **The credits page's labels were pills.** "AN INDEPENDENT KNOWLEDGE PROJECT"
  sat in a rounded grey bar that wrapped onto two lines and hung over the card
  edge on a phone; the maker's 150px portrait pushed the name a screen down. The
  labels are captions, the maker is a byline, and the identity banner is a card
  instead of a two-stop radial wash.
- **Eight topic cards in two columns on a 390px phone** are 170px wide, which
  wraps "Science & Technology" and clips "Computer Science". One column below
  620px, for topics, categories and question cards.

### Changed
- **A fetched article is read in the site's own architecture.** The live reader
  rendered an article as prose while every other surface — the answer view, the
  published article pages, the translated reader — read in lines. The owner
  asked for one shape: a fetched article now splits each section into sentence
  lines under its numbered heading, through the same `paragraphsToPoints`
  splitter the published pages already ran, so a sentence keeps its own links
  and citation markers and there is one citation handling on the site, not two.
  Pictures, tables, the fact box and the references are left as they are; a
  picture is not a sentence.
- **The phone article no longer opens with chrome.** Seven stacked lines of
  metadata, five action buttons in three rows, eight language buttons and an
  open contents rail of 47 links sat between the title and the first sentence —
  about 1,600px, so a reader never saw the article. Now: the metadata is one
  line, the actions are one row that scrolls sideways, the language bar and the
  contents rail fold on a narrow screen, the fact box folds under the picture,
  and the lead picture is capped at 200px. The first sentences are on the first
  screen.
- The "Ranked by relevance · N of M sentences matched" line is back, as one
  quiet note above the sections. It was removed for being a claim about the
  page rather than the article; the owner reads it as the reason the order can
  be trusted, which is a fair reading, so it returns at caption size.

### Added
- **The design was rebuilt from three studies, not from taste.** The previous
  pass had a direction but it was one opinion, and it left the site flat: bands
  with no card, a 40-character reading column on the article page, and a page
  sheet that ran full width with 400px of empty card beside every paragraph.
  This pass starts from measurement. Six published design systems (IBM Carbon,
  Atlassian, GOV.UK, Material 3, Radix Colors, Open Props) were read at the
  source for the colour ramp; Wikipedia's Vector 2022, Stripe Docs and MDN were
  measured live at four viewports for the layout; and four design skills were
  installed under `.agents/skills/` for the craft rules. `assets/css/unslop.css`
  now carries a measured palette (warm paper `#FAF6EC`, ink `#14120D`, one
  blue-indigo accent `#1E4FA3`, every text role ≥ 4.5:1 on both the page and the
  card), a nine-step type scale (prose 17/27 at 66ch, interface 15/22), the
  8/16/24/32/48/64/96 spacing steps, and a card system with a real hierarchy.
- **The article page reads at 66 characters again.** Its columns were
  208 / 433 / 252 at 1440 — a 40-character line, because the fact box floated
  inside a prose box that was itself capped at the reading measure. The contents
  rail and the tools rail now give that width back (`--article-rail`,
  `--wiki-tools`), and the tools rail stands down below 1600px.
- **The page sheet hugs its text.** `/help/`, `/how-it-works/`, `/topics/` and
  `/questions/` ran a full-width card with the prose pinned to the left edge.
  It is now the reading measure plus its padding, centred, with the page head on
  the same measure so the two do not start at different left edges. The width
  needed an `!important` to beat one in `app.css`; that is noted where it sits.

### Added
- **Four design skills, vendored with their licences:** `heydamir/unslop`
  (CC BY 4.0), `jakob-meyer/unaverage` (Apache-2.0), `plugin87/ux-ui-agent-skills`
  (MIT, six skills and four rule files), `oil-oil/oil-ui` (MIT). Text only — no
  images, no build scripts, no browser automation. `.agents/skills/INSTALL.md`
  records what each one contributes and what was deliberately left out.
- `docs/DESIGN.md` now carries the measured ramp, the type and spacing scales
  and the rules the direction sets, so a later change cannot undo it by accident.

### Removed
- **The site has a design direction: the reading room.** The interface was a
  cool-blue dashboard: gradient text in the headline, two radial washes and a
  masked grid behind every page, nine uppercase wide-tracked labels, teal
  competing with indigo as a second accent, and every band on the home page
  wrapped in its own rounded card, so three columns of equal cards left nothing
  to lead. `assets/css/unslop.css` is the new sheet and it is loaded last on
  every page, unlayered, so it settles the ramp, the type and the surfaces over
  the legacy sheets without a single `!important` on a layout rule. Light is
  warm paper, dark is ink, the accent is the brand's indigo used once or twice
  per screen, headings are the existing serif at weight 500, and meta lines —
  source credits, view counts, the clock — are set in mono so a fact reads as a
  fact. The method is unslop by Damir Sokolovsky, CC BY 4.0, vendored under
  `.agents/skills/unslop/` with its credit intact; `docs/DESIGN.md` records the
  direction next to the tokens it overrides.

### Removed
- **The decoration that was pretending to be information.** The trend rail drew
  a sparkline on every row from one of four fixed polylines, so every fifth row
  repeated the first and the shape described nothing; `trendRow` is rank, name
  and views now. The rail's "Today's wisdom" card quoted the opening line of the
  same article the "Article of the day" section shows a few hundred pixels to
  the left, so the rail starts with what is actually new. The "Article of the
  day" badge inside the "Article of the day" section said the same words twice.
  The research desk painted four icon families (violet, saffron, cyan, green)
  on tiles that all meant "a suggestion".
- **The twelve-key second provider is gone.** `functions/api/chat.js` read
  `OPENROUTER_API_KEY_1..12` (plus the unnumbered legacy name), rotated them per
  request, parked the ones that answered 429 or 401, and fell back to a free-model
  list when Workers AI failed. The site now has one provider and one binding:
  Cloudflare Workers AI. The key reader, the rotation cursor, the cooldown map,
  the free-model list and the fallback branch were deleted, along with the
  `openRouter` field on the health route, the two OpenRouter entries in the
  Settings model picker, the key names in `.env.example`, `.dev.vars.example` and
  `cloudflare.env.example`, the `openrouter.ai` entry in `_headers`, and the
  optional Worker's copy of the same fallback. The site audit now fails if an
  example env file names a provider key at all, which is the opposite of the rule
  it enforced before — the check and the code cannot drift apart again.

### Added
- **`/api/research`: the question is understood and searched before it is
  answered.** Every message now goes through a search layer that does what a
  search-grounded assistant does, on the server where there is no CORS: it
  classifies the question (definition, comparison, how-to, news, task), fans it
  out into two to four short queries — the question itself, each side of a
  comparison, the named entities, and a news query when the question is
  time-sensitive — optionally asks a small Workers AI planner for the subtopics
  and validates its reply, then searches Wikipedia in the reader's language and
  in English, Wikidata, the DuckDuckGo instant answer and GDELT news
  concurrently. Results are de-duplicated by URL, scored by how much of the
  question each one covers, capped at eight and numbered. A slow or broken
  upstream contributes nothing; it never fails the question.
- **Numbered citations, a source card and follow-ups under every researched
  answer.** The reply is written from the numbered evidence and cites it as
  `[1]`, `[2]`; those markers render as small chips that open the numbered
  source list and highlight the row they came from. Three follow-up questions
  follow the answer, and the whole set survives a reload because it is stored
  with the message.
- **Research is on by default.** `deepSearch` used to be an off-by-default
  toggle, so a reader had to know it existed before an answer could cite
  anything. It now defaults to on, keeps its switch (relabelled "Research the
  web before answering"), and the older in-browser connectors still run as the
  fallback if `/api/research` cannot be reached.

### Fixed
- **Every image on the site now has a real alt text.** Bing Webmaster Tools
  reported "Alt attribute for images is missing" on all twenty-three article
  pages. Nothing was actually missing an attribute: the shared header logo, the
  Amigo launcher, every related-topic card and a number of Wikipedia figures
  shipped `alt=""`, which the scanner treats as missing. 166 images across 31
  pages were given a description: the site name for the brand mark, "Amigo, the
  assistant" for the launcher, the topic name for a card, and the caption, the
  table caption, the section heading or the file name for a figure.
- **The generator can no longer write an empty alt.** `scripts/gen_articles.py`
  treated `alt=""` as "already has alt" and skipped it, and its own templates
  hard-coded `alt=""` on the brand mark and the card thumbnails. Empty is now
  handled as missing, the templates emit real text, and a caption is only
  borrowed by a picture that has no other picture, table or heading between them.
- **`scripts/stamp-build.mjs` and `amigo/app.js` had the same empty alt** on the
  injected launcher and the chat-list mark; both now carry a description.
- **`scripts/health-check.mjs` now fails on `alt=""`,** not only on a missing
  attribute, so the defect cannot come back unnoticed.
- **Two of the four surface presets still painted the retired palette.** Dark
  clay used `#1d1730` and dark glass `rgba(25,20,34,.72)` — hue 248–254° against
  the 221° navy page — so a reader who chose either got violet cards on a blue
  site. Light clay used `#fdfbf7`, hue 40° on the same blue page. All four
  presets now take their face from the theme's own `--surface` and `--im-glass`,
  which is what soft and balanced already did.
- **The article panel was carrying the container treatment.** `.panel` is in the
  multimorphism list, and on an article page it is the surface every paragraph
  sits on, so the glass preset put a blurred translucent sheet behind 900 px of
  prose. The panel keeps its face and its corner and loses the blur, and under
  glass it takes the opaque theme surface instead.
- **`prefers-reduced-transparency` did not reach the glass preset.** The block
  set `--surface-face` on `:root`, which the preset's own
  `:root[data-surface-style="glass"]` outranked, so a reader who asked the system
  for less transparency kept a 16 px blur. The block now overrides the preset.
- **`bundle-972da44e4d.css` is gone.** Nine of the twenty-two article pages
  loaded it while the other thirteen loaded `bundle-a03b30fb2c.css`, and those
  nine then loaded `refine.css`, `brand-refresh.css` and `experience.css` again
  as separate sheets — two cascades for one page family, and 422 KB of duplicate
  stylesheet. Every article page now loads the one bundle, and the repo's own
  "no stylesheet ships that no page asks for" test is what found it.
- **The "Quick facts" box no longer repeats the infobox on a wide screen.**
  Thirteen pages carried both, with the same rows in each; the second copy cost
  the reading column about 300 px. It stands down at 1200 px and above, where
  the infobox is beside the text, and stays as the lead-in below that.

### Added
- **The reference frame: a navigation column, the contents, the tools.** The
  article page had a contents rail and a tools panel but no site navigation, so
  it began at the window edge and did not read like a reference page. At 1280 px
  and wider it is now three regions — a 152 px pinned navigation column, the
  contents rail at 208 px beside the text, and the 216 px tools column — with
  the title, the tabs and the related links set flush with the text rather than
  with the window. The tools column folds between 1280 and 1440 px, where it
  would cost the article its measure. Below 1280 px the page is the one column
  it was.
- **Search in the article header,** which is what a reference site's header is
  for. The form submits into the hash router (`#/search?q=…`) rather than
  reloading the page with a query the app ignores.
- **An Appearance group in the tools column** — one theme switch and one entry
  to the display settings, alongside the page tools that were already there.
- **`scripts/wiki-frame.mjs`** applies the frame to the whole article library
  and is idempotent (`--check` reports instead of writing), and
  **`test/wiki-frame.test.mjs`** fails if a page, a bundle or a preset drifts
  back. `npm run check` now includes the frame check.

## [6.12.5] - 2026-12-03

### Fixed
- **Clicking the search card painted blue rings around it.** Focusing the field
  drew a 2px accent-blue outline around the textarea *and* a second accent-blue
  outline around the whole card, plus a focus halo whose shadow spread outward
  from the middle of the box. Three separate rules produced them: the field
  outline in `experience.css`, the card outline on `:has(:focus-visible)` in
  `mobile.css`, and `box-shadow: 0 0 0 3px` focus halos on the card and the
  field. The card is now a plain surface — one solid fill, one hairline border,
  one static shadow — and focus moves only that hairline, to a neutral ink tone
  rather than accent blue. Nothing grows, glows or animates on click.
- **The suggestion panel grew out of the field's centre.** `.suggest` ran a
  `growFromOrigin` scale animation, so the list appeared to expand from the
  middle of the search box. It now appears at full size, on a solid surface
  with a hairline border and no accent tint.
- **Blue flashed on every control that was clicked.** The global `:focus-visible`
  ring was accent blue. It is ink now, so a pointer click no longer draws a
  coloured line across the page; keyboard readers still get a visible ring.
- **The selected Ask/Find pill was unreadable in the dark theme.** The label was
  `#eef2fb` on a near-white fill — about 1.05:1. A selected control now names
  its ink and its fill together from the same tokens.
- **The type-ahead list was never actually painted.** `.glass` carried
  `contain: layout style paint`, and the search form is a `.glass` element, so
  paint containment clipped the suggestion panel to the card's own box. The
  list was laid out, sized, reported as `display: block; opacity: 1` — and drawn
  nowhere; `document.elementFromPoint` over its area returned the chip row
  underneath. `contain` is now `layout style`, and the card rises above the
  chips, clock and depth row while its list is open.
- **The research page still rang on click.** Its composer sits inside
  `.rc-composer-dock`, whose own `:focus-within` rule (an id and three classes,
  so it outranked the earlier fix) drew a teal `0 0 0 3px` halo, and the library
  filter drew a navy one. Both are neutral hairlines now.

### Changed
- Two older `.searchbar .mode-btn` rules that tinted the selected pill accent
  blue over copper text were dead — every composer is inside `.composer`, which
  the later neutral rule covers — and they contradicted it. Removed, with the
  now-unused `--vd-ring` token.

### Added
- `test/reader-feedback-improvements.test.mjs` now fails if a ring, halo or
  outline comes back around the search card, if the field draws an outline, if
  the suggestion panel animates again, if `contain: paint` comes back on
  `.glass`, or if the open card stops rising above the controls under it.

## [6.12.0] - 2026-12-02

### Fixed
- **The hero image belonged to a different subject than the article.** A film
  article on Wikiquote ("The Avengers (2012 film)") opened under a photograph
  captioned "Al-Naser Restaurant" — a shawarma restaurant used as an
  illustration beside one quotation further down the page. There were two
  causes and both are fixed: `splitArticle` no longer falls back to
  `images[0]`, the first picture anywhere in the document, and the
  `pageimages` API answer is now accepted only when it names a file the
  article itself puts in its infobox or its lead section. When nothing
  qualifies, no hero image is drawn. `answer.js` had the same `images[0]`
  fallback and is fixed with it.
- A raw upload file name is no longer printed as an image caption. The image
  still links to its Commons file page, where the real description lives.

### Changed
- **Microsoft Clarity removed.** The analytics loader file, its `<script>` tag
  on all 22 pages, its three Content-Security-Policy allowances
  (`www.clarity.ms`, `scripts.clarity.ms`, `*.clarity.ms` in `script-src`,
  `img-src` and `connect-src`) and the `stamp-build.mjs` step that re-injected
  it on every build are all gone. The site now loads no third-party analytics
  and no session replay. The Privacy page, `llms.txt`, `README.md`,
  `docs/SECURITY.md` and `docs/CONTRIBUTING.md` were updated to say so.
- The article is split once per load instead of once per repaint.

### Added
- `test/lead-image.test.mjs` locks the hero-image rule shut: a body picture is
  not a lead picture, an infobox or lead-section picture is, and thumbnail
  widths/hosts for one file compare equal.
- `test/csp-connect-src.test.mjs` now fails the build if the analytics script,
  its CSP hosts, its per-page tag or its build injection ever come back.

## [6.11.35] - 2026-12-01

### Fixed
- Amigo now preserves attached and generated image payloads in IndexedDB instead of silently dropping images above 250 KB. IndexedDB writes are serialized and awaited; localStorage is a text-only fallback with an explicit warning when media cannot be retained.
- Chat sends and history mutations wait for IndexedDB hydration, preventing an early send from overwriting older saved conversations. Legacy history is removed only after a successful full-fidelity migration.
- The Pages chat endpoint now accepts image-bearing requests under an 8 MiB body ceiling, validates base64 image URLs, and enforces four images / 5 MiB of combined image context. The client sends newest images first and keeps older images in the transcript without resending them indefinitely.
- The standalone Amigo Worker now prunes/evicts individual caller records rather than clearing every caller's rate-limit history when its map grows.
- Added regression tests for image persistence/fallback, history hydration and awaited writes, larger chat image payloads, image bounds, and Worker throttle-map eviction.


### Fixed
- **The new frame leaned left and the article reader was redrawn.** The
  composition filled the window with the rails pinned to its edges, so the
  reading column sat off centre on a wide screen. The whole frame is one
  centred column now, and the hero, the composer and the card grids sit
  centred inside it. The article reader is excluded from the design layer
  entirely: its spread, its type, its heading rules and its links are the ones
  it had before.
- **The answer-depth label collided with its first chip.** The label is on the
  chips' centre line with a gap of its own.

### Changed
- **A new design system, authored for this site.** `assets/css/design/` holds
  three files and nothing else decides the look: `tokens.css` (the palette, the
  type pairing, one 4px spacing ladder, card/control/tile radii, three shadows,
  the content width and the reading measure), `base.css` (one reset, one type
  scale, one link treatment, one focus ring, one section-heading pattern) and
  `components.css` (header, navigation, buttons, chips, cards, grids, lists,
  forms, the article reader and the footer). `scripts/stamp-build.mjs` links
  the three after every legacy sheet, so one authority decides what a card,
  a control and a heading are on all 31 pages.
  The legacy sheets resolve their own variable names — `--bg`, `--surface`,
  `--text`, `--accent`, `--border`, `--im-*`, `--clay-*`, `--glass-*` — from
  the new tokens, so the palette, the radii and the shadows change everywhere
  without editing twenty-three files. Clay, glass and neumorphic relief are
  neutralised rather than removed, so a tile cannot draw a shadow the design
  does not have.
  The palette is new: warm bone paper, near-black ink, one deep pine accent and
  a terracotta second, with a dark theme built from the same names. The display
  face is a book serif resolved from the reader's own system, so no webfont
  request delays the first paint.
  Card geometry is now one rule for every card family: a hairline edge, a 12px
  corner, 20px of inner air, no shadow at rest and no translation on hover. A
  card inside a grid keeps its box — the legacy rule that turned any credit
  list into hairlines no longer reaches a grid.
  `THIRD-PARTY-NOTICES.md` records the development-only packages and the
  projects read for reference, with their licences.


### Changed
- **One final visual layer for the whole site.** `assets/css/visual-consistency.css`
  is linked after the shared overrides on every entry point by
  `scripts/stamp-build.mjs`, and carries the same build id as the rest of the
  site. It owns cross-page card geometry (radius, border, surface, restrained
  elevation), a hover treatment that changes the edge and shadow instead of
  translating the card, the frame around the existing hexagonal brand mark so
  its white facets stay legible on light and dark surfaces, logo sizing in the
  main site, standalone article headers, the Research Desk and the Amigo chat
  header, one optical box for icon-only controls, smaller-screen corner sizing
  and reduced-motion behaviour. Presentation only: no route, section, feature,
  content, interaction id or behaviour changed, and the supplied logo artwork
  is untouched. `test/visual-consistency.test.mjs` covers the injection order,
  the shared card rules and the logo frame. The 31 HTML entry points, the four
  stylesheet bundles, `assets/version.json`, `assets/js/config.js` and
  `sitemap.xml` were regenerated by the existing build scripts.

### Fixed
- **Every provider logo on Sources & attribution lost an edge.** The image was
  drawn at the size of its tile and then clipped by the tile's own 5px
  padding, so the Cloudflare cloud, the Commons mark and the Translate glyph
  were cut. The image is inset by the padding and contained now, and the whole
  logo shows.
- **The credits page was open text with lines under it.** `experience.css`
  turns any credit list into hairlines, which is right for a citation list and
  wrong for a grid of people and projects: the maker, the four people cards and
  the project stack lost their boxes. Inside a grid a card is a card again, and
  the row treatment stays for rows.
- **The research page sat 8px inside every other page, and 12px off the right
  edge of a phone.** It was the one route whose reset never reached `<body>`,
  so the browser's own margin stayed; the main column then added 10px of side
  padding to a `width: 100%` content box. The page frame is reset once for the
  whole site and the column is border-box, so the heading, the scroll area and
  the composer line up with the rails above and below them.
- **A row of credit cards showed its licence lines at three different heights,
  and one role chip wrapped to two lines.** The card is a column now with its
  footer pushed to the bottom, so a row of cards lines up; the chip keeps one
  line and the row wraps instead of the label.
- **The credits group heading and its description floated apart.** They were
  one `space-between` row, so the description sat in the middle of the page
  with an empty column beside it. It is a caption under its heading, flush
  with the cards it introduces.
- **One of four people cards had no avatar tile.** Three carried a picture or
  a mark and the fourth carried two bare letters, so the avatar column read as
  a gap. Every avatar is framed the same way.
- **Five quick links in a two-column phone grid left the fifth alone in a
  row.** The last card takes the row.
- **A placeholder that did not fit stopped mid-word.** It is cut with an
  ellipsis, which is what "Ask a question to explore t" was.
- **Credit cards moved on hover.** They translated 2-3px like the rest of the
  card system used to; they now change their edge and shadow and stay put.
- **The credits page had no cards.** `experience.css` turns a source list, a
  credit list and a contents rail into rows — a hairline, no box — with
  `!important`. That is right for a list and wrong for the credits page, where
  the same class sits inside a three-column grid: the box was removed and the
  page became three columns of loose text with a line under them. A card in a
  grid is a card again; the row treatment stays for rows.
- **Every category icon had a grey square behind it.** The tiles were
  neumorphic — a clay face, a 14px radius, two inset shadows and a drop shadow.
  Clearing the background left the shadows, so a square floated behind each
  glyph. The shadow is cleared too, and every icon now sits in one fixed box on
  one centre line, at one size per role.
- **A loading spinner drew across half the page.** The rule that sizes an icon
  to fill its tile caught `.state .ic` as well, and its 34px spinner was
  stretched to the whole card. The spinner is excluded by name.
- **Two contrast and 118 link failures, from axe.** The version stamp on the
  chat page was drawn at 72% opacity, which turned a 5.6:1 grey into 3.12:1;
  links inside sentences were distinguished by colour alone on ten pages and
  are underlined now. axe reports no serious or critical violation on the site.
- **A bare "Search:" link on the empty Ask page.** It pointed at a search for
  no question. It only renders when there is a question to search for, and the
  hero's trust line no longer stacks above the page's own label.
- **The credits page's labels were pills.** "AN INDEPENDENT KNOWLEDGE PROJECT"
  sat in a rounded grey bar that wrapped onto two lines and hung over the card
  edge on a phone; the maker's 150px portrait pushed the name a screen down. The
  labels are captions, the maker is a byline, and the identity banner is a card
  instead of a two-stop radial wash.
- **Eight topic cards in two columns on a 390px phone** are 170px wide, which
  wraps "Science & Technology" and clips "Computer Science". One column below
  620px, for topics, categories and question cards.

### Changed
- **A fetched article is read in the site's own architecture.** The live reader
  rendered an article as prose while every other surface — the answer view, the
  published article pages, the translated reader — read in lines. The owner
  asked for one shape: a fetched article now splits each section into sentence
  lines under its numbered heading, through the same `paragraphsToPoints`
  splitter the published pages already ran, so a sentence keeps its own links
  and citation markers and there is one citation handling on the site, not two.
  Pictures, tables, the fact box and the references are left as they are; a
  picture is not a sentence.
- **The phone article no longer opens with chrome.** Seven stacked lines of
  metadata, five action buttons in three rows, eight language buttons and an
  open contents rail of 47 links sat between the title and the first sentence —
  about 1,600px, so a reader never saw the article. Now: the metadata is one
  line, the actions are one row that scrolls sideways, the language bar and the
  contents rail fold on a narrow screen, the fact box folds under the picture,
  and the lead picture is capped at 200px. The first sentences are on the first
  screen.
- The "Ranked by relevance · N of M sentences matched" line is back, as one
  quiet note above the sections. It was removed for being a claim about the
  page rather than the article; the owner reads it as the reason the order can
  be trusted, which is a fair reading, so it returns at caption size.

### Added
- **The design was rebuilt from three studies, not from taste.** The previous
  pass had a direction but it was one opinion, and it left the site flat: bands
  with no card, a 40-character reading column on the article page, and a page
  sheet that ran full width with 400px of empty card beside every paragraph.
  This pass starts from measurement. Six published design systems (IBM Carbon,
  Atlassian, GOV.UK, Material 3, Radix Colors, Open Props) were read at the
  source for the colour ramp; Wikipedia's Vector 2022, Stripe Docs and MDN were
  measured live at four viewports for the layout; and four design skills were
  installed under `.agents/skills/` for the craft rules. `assets/css/unslop.css`
  now carries a measured palette (warm paper `#FAF6EC`, ink `#14120D`, one
  blue-indigo accent `#1E4FA3`, every text role ≥ 4.5:1 on both the page and the
  card), a nine-step type scale (prose 17/27 at 66ch, interface 15/22), the
  8/16/24/32/48/64/96 spacing steps, and a card system with a real hierarchy.
- **The article page reads at 66 characters again.** Its columns were
  208 / 433 / 252 at 1440 — a 40-character line, because the fact box floated
  inside a prose box that was itself capped at the reading measure. The contents
  rail and the tools rail now give that width back (`--article-rail`,
  `--wiki-tools`), and the tools rail stands down below 1600px.
- **The page sheet hugs its text.** `/help/`, `/how-it-works/`, `/topics/` and
  `/questions/` ran a full-width card with the prose pinned to the left edge.
  It is now the reading measure plus its padding, centred, with the page head on
  the same measure so the two do not start at different left edges. The width
  needed an `!important` to beat one in `app.css`; that is noted where it sits.

### Added
- **Four design skills, vendored with their licences:** `heydamir/unslop`
  (CC BY 4.0), `jakob-meyer/unaverage` (Apache-2.0), `plugin87/ux-ui-agent-skills`
  (MIT, six skills and four rule files), `oil-oil/oil-ui` (MIT). Text only — no
  images, no build scripts, no browser automation. `.agents/skills/INSTALL.md`
  records what each one contributes and what was deliberately left out.
- `docs/DESIGN.md` now carries the measured ramp, the type and spacing scales
  and the rules the direction sets, so a later change cannot undo it by accident.

### Removed
- **The site has a design direction: the reading room.** The interface was a
  cool-blue dashboard: gradient text in the headline, two radial washes and a
  masked grid behind every page, nine uppercase wide-tracked labels, teal
  competing with indigo as a second accent, and every band on the home page
  wrapped in its own rounded card, so three columns of equal cards left nothing
  to lead. `assets/css/unslop.css` is the new sheet and it is loaded last on
  every page, unlayered, so it settles the ramp, the type and the surfaces over
  the legacy sheets without a single `!important` on a layout rule. Light is
  warm paper, dark is ink, the accent is the brand's indigo used once or twice
  per screen, headings are the existing serif at weight 500, and meta lines —
  source credits, view counts, the clock — are set in mono so a fact reads as a
  fact. The method is unslop by Damir Sokolovsky, CC BY 4.0, vendored under
  `.agents/skills/unslop/` with its credit intact; `docs/DESIGN.md` records the
  direction next to the tokens it overrides.

### Removed
- **The decoration that was pretending to be information.** The trend rail drew
  a sparkline on every row from one of four fixed polylines, so every fifth row
  repeated the first and the shape described nothing; `trendRow` is rank, name
  and views now. The rail's "Today's wisdom" card quoted the opening line of the
  same article the "Article of the day" section shows a few hundred pixels to
  the left, so the rail starts with what is actually new. The "Article of the
  day" badge inside the "Article of the day" section said the same words twice.
  The research desk painted four icon families (violet, saffron, cyan, green)
  on tiles that all meant "a suggestion".
- **The twelve-key second provider is gone.** `functions/api/chat.js` read
  `OPENROUTER_API_KEY_1..12` (plus the unnumbered legacy name), rotated them per
  request, parked the ones that answered 429 or 401, and fell back to a free-model
  list when Workers AI failed. The site now has one provider and one binding:
  Cloudflare Workers AI. The key reader, the rotation cursor, the cooldown map,
  the free-model list and the fallback branch were deleted, along with the
  `openRouter` field on the health route, the two OpenRouter entries in the
  Settings model picker, the key names in `.env.example`, `.dev.vars.example` and
  `cloudflare.env.example`, the `openrouter.ai` entry in `_headers`, and the
  optional Worker's copy of the same fallback. The site audit now fails if an
  example env file names a provider key at all, which is the opposite of the rule
  it enforced before — the check and the code cannot drift apart again.

### Added
- **`/api/research`: the question is understood and searched before it is
  answered.** Every message now goes through a search layer that does what a
  search-grounded assistant does, on the server where there is no CORS: it
  classifies the question (definition, comparison, how-to, news, task), fans it
  out into two to four short queries — the question itself, each side of a
  comparison, the named entities, and a news query when the question is
  time-sensitive — optionally asks a small Workers AI planner for the subtopics
  and validates its reply, then searches Wikipedia in the reader's language and
  in English, Wikidata, the DuckDuckGo instant answer and GDELT news
  concurrently. Results are de-duplicated by URL, scored by how much of the
  question each one covers, capped at eight and numbered. A slow or broken
  upstream contributes nothing; it never fails the question.
- **Numbered citations, a source card and follow-ups under every researched
  answer.** The reply is written from the numbered evidence and cites it as
  `[1]`, `[2]`; those markers render as small chips that open the numbered
  source list and highlight the row they came from. Three follow-up questions
  follow the answer, and the whole set survives a reload because it is stored
  with the message.
- **Research is on by default.** `deepSearch` used to be an off-by-default
  toggle, so a reader had to know it existed before an answer could cite
  anything. It now defaults to on, keeps its switch (relabelled "Research the
  web before answering"), and the older in-browser connectors still run as the
  fallback if `/api/research` cannot be reached.

### Fixed
- **Every image on the site now has a real alt text.** Bing Webmaster Tools
  reported "Alt attribute for images is missing" on all twenty-three article
  pages. Nothing was actually missing an attribute: the shared header logo, the
  Amigo launcher, every related-topic card and a number of Wikipedia figures
  shipped `alt=""`, which the scanner treats as missing. 166 images across 31
  pages were given a description: the site name for the brand mark, "Amigo, the
  assistant" for the launcher, the topic name for a card, and the caption, the
  table caption, the section heading or the file name for a figure.
- **The generator can no longer write an empty alt.** `scripts/gen_articles.py`
  treated `alt=""` as "already has alt" and skipped it, and its own templates
  hard-coded `alt=""` on the brand mark and the card thumbnails. Empty is now
  handled as missing, the templates emit real text, and a caption is only
  borrowed by a picture that has no other picture, table or heading between them.
- **`scripts/stamp-build.mjs` and `amigo/app.js` had the same empty alt** on the
  injected launcher and the chat-list mark; both now carry a description.
- **`scripts/health-check.mjs` now fails on `alt=""`,** not only on a missing
  attribute, so the defect cannot come back unnoticed.
- **Two of the four surface presets still painted the retired palette.** Dark
  clay used `#1d1730` and dark glass `rgba(25,20,34,.72)` — hue 248–254° against
  the 221° navy page — so a reader who chose either got violet cards on a blue
  site. Light clay used `#fdfbf7`, hue 40° on the same blue page. All four
  presets now take their face from the theme's own `--surface` and `--im-glass`,
  which is what soft and balanced already did.
- **The article panel was carrying the container treatment.** `.panel` is in the
  multimorphism list, and on an article page it is the surface every paragraph
  sits on, so the glass preset put a blurred translucent sheet behind 900 px of
  prose. The panel keeps its face and its corner and loses the blur, and under
  glass it takes the opaque theme surface instead.
- **`prefers-reduced-transparency` did not reach the glass preset.** The block
  set `--surface-face` on `:root`, which the preset's own
  `:root[data-surface-style="glass"]` outranked, so a reader who asked the system
  for less transparency kept a 16 px blur. The block now overrides the preset.
- **`bundle-972da44e4d.css` is gone.** Nine of the twenty-two article pages
  loaded it while the other thirteen loaded `bundle-a03b30fb2c.css`, and those
  nine then loaded `refine.css`, `brand-refresh.css` and `experience.css` again
  as separate sheets — two cascades for one page family, and 422 KB of duplicate
  stylesheet. Every article page now loads the one bundle, and the repo's own
  "no stylesheet ships that no page asks for" test is what found it.
- **The "Quick facts" box no longer repeats the infobox on a wide screen.**
  Thirteen pages carried both, with the same rows in each; the second copy cost
  the reading column about 300 px. It stands down at 1200 px and above, where
  the infobox is beside the text, and stays as the lead-in below that.

### Added
- **The reference frame: a navigation column, the contents, the tools.** The
  article page had a contents rail and a tools panel but no site navigation, so
  it began at the window edge and did not read like a reference page. At 1280 px
  and wider it is now three regions — a 152 px pinned navigation column, the
  contents rail at 208 px beside the text, and the 216 px tools column — with
  the title, the tabs and the related links set flush with the text rather than
  with the window. The tools column folds between 1280 and 1440 px, where it
  would cost the article its measure. Below 1280 px the page is the one column
  it was.
- **Search in the article header,** which is what a reference site's header is
  for. The form submits into the hash router (`#/search?q=…`) rather than
  reloading the page with a query the app ignores.
- **An Appearance group in the tools column** — one theme switch and one entry
  to the display settings, alongside the page tools that were already there.
- **`scripts/wiki-frame.mjs`** applies the frame to the whole article library
  and is idempotent (`--check` reports instead of writing), and
  **`test/wiki-frame.test.mjs`** fails if a page, a bundle or a preset drifts
  back. `npm run check` now includes the frame check.

## [6.12.5] - 2026-12-03

### Fixed
- **Clicking the search card painted blue rings around it.** Focusing the field
  drew a 2px accent-blue outline around the textarea *and* a second accent-blue
  outline around the whole card, plus a focus halo whose shadow spread outward
  from the middle of the box. Three separate rules produced them: the field
  outline in `experience.css`, the card outline on `:has(:focus-visible)` in
  `mobile.css`, and `box-shadow: 0 0 0 3px` focus halos on the card and the
  field. The card is now a plain surface — one solid fill, one hairline border,
  one static shadow — and focus moves only that hairline, to a neutral ink tone
  rather than accent blue. Nothing grows, glows or animates on click.
- **The suggestion panel grew out of the field's centre.** `.suggest` ran a
  `growFromOrigin` scale animation, so the list appeared to expand from the
  middle of the search box. It now appears at full size, on a solid surface
  with a hairline border and no accent tint.
- **Blue flashed on every control that was clicked.** The global `:focus-visible`
  ring was accent blue. It is ink now, so a pointer click no longer draws a
  coloured line across the page; keyboard readers still get a visible ring.
- **The selected Ask/Find pill was unreadable in the dark theme.** The label was
  `#eef2fb` on a near-white fill — about 1.05:1. A selected control now names
  its ink and its fill together from the same tokens.
- **The type-ahead list was never actually painted.** `.glass` carried
  `contain: layout style paint`, and the search form is a `.glass` element, so
  paint containment clipped the suggestion panel to the card's own box. The
  list was laid out, sized, reported as `display: block; opacity: 1` — and drawn
  nowhere; `document.elementFromPoint` over its area returned the chip row
  underneath. `contain` is now `layout style`, and the card rises above the
  chips, clock and depth row while its list is open.
- **The research page still rang on click.** Its composer sits inside
  `.rc-composer-dock`, whose own `:focus-within` rule (an id and three classes,
  so it outranked the earlier fix) drew a teal `0 0 0 3px` halo, and the library
  filter drew a navy one. Both are neutral hairlines now.

### Changed
- Two older `.searchbar .mode-btn` rules that tinted the selected pill accent
  blue over copper text were dead — every composer is inside `.composer`, which
  the later neutral rule covers — and they contradicted it. Removed, with the
  now-unused `--vd-ring` token.

### Added
- `test/reader-feedback-improvements.test.mjs` now fails if a ring, halo or
  outline comes back around the search card, if the field draws an outline, if
  the suggestion panel animates again, if `contain: paint` comes back on
  `.glass`, or if the open card stops rising above the controls under it.

## [6.12.0] - 2026-12-02

### Fixed
- **The hero image belonged to a different subject than the article.** A film
  article on Wikiquote ("The Avengers (2012 film)") opened under a photograph
  captioned "Al-Naser Restaurant" — a shawarma restaurant used as an
  illustration beside one quotation further down the page. There were two
  causes and both are fixed: `splitArticle` no longer falls back to
  `images[0]`, the first picture anywhere in the document, and the
  `pageimages` API answer is now accepted only when it names a file the
  article itself puts in its infobox or its lead section. When nothing
  qualifies, no hero image is drawn. `answer.js` had the same `images[0]`
  fallback and is fixed with it.
- A raw upload file name is no longer printed as an image caption. The image
  still links to its Commons file page, where the real description lives.

### Changed
- **Microsoft Clarity removed.** The analytics loader file, its `<script>` tag
  on all 22 pages, its three Content-Security-Policy allowances
  (`www.clarity.ms`, `scripts.clarity.ms`, `*.clarity.ms` in `script-src`,
  `img-src` and `connect-src`) and the `stamp-build.mjs` step that re-injected
  it on every build are all gone. The site now loads no third-party analytics
  and no session replay. The Privacy page, `llms.txt`, `README.md`,
  `docs/SECURITY.md` and `docs/CONTRIBUTING.md` were updated to say so.
- The article is split once per load instead of once per repaint.

### Added
- `test/lead-image.test.mjs` locks the hero-image rule shut: a body picture is
  not a lead picture, an infobox or lead-section picture is, and thumbnail
  widths/hosts for one file compare equal.
- `test/csp-connect-src.test.mjs` now fails the build if the analytics script,
  its CSP hosts, its per-page tag or its build injection ever come back.

## [6.11.35] - 2026-12-01

### Fixed
- Amigo now preserves attached and generated image payloads in IndexedDB instead of silently dropping images above 250 KB. IndexedDB writes are serialized and awaited; localStorage is a text-only fallback with an explicit warning when media cannot be retained.
- Chat sends and history mutations wait for IndexedDB hydration, preventing an early send from overwriting older saved conversations. Legacy history is removed only after a successful full-fidelity migration.
- The Pages chat endpoint now accepts image-bearing requests under an 8 MiB body ceiling, validates base64 image URLs, and enforces four images / 5 MiB of combined image context. The client sends newest images first and keeps older images in the transcript without resending them indefinitely.
- The standalone Amigo Worker now prunes/evicts individual caller records rather than clearing every caller's rate-limit history when its map grows.
- Added regression tests for image persistence/fallback, history hydration and awaited writes, larger chat image payloads, image bounds, and Worker throttle-map eviction.

## [Unreleased]

### Fixed
- **The browser checks were the CI failures.** Three of the five "Run failed"
  emails were `ci / browser`, and two of those were the sweep counting a 404
  from a preview that has no Functions. The deeper cause was that every browser
  check still waited on a live Wikimedia read: `back-nav-check` and
  `site-smoke` intercepted `wikipedia.org` but not `/api/wiki`, which is where
  the client now reads from first, so each run depended on a 404, a fallback and
  the network. Both now answer `/api/wiki` from the same canned payloads the
  checks already carry, which is what makes them deterministic again.
- **The settings dialog was not a dialog.** It declares `aria-modal="true"` but
  opened without moving focus, let Tab walk out into the page behind it, and
  ignored Escape. Focus now enters the dialog, Tab cycles inside it, Escape
  closes it and focus returns to the button that opened it.
- **A finished answer was never announced.** The conversation log is
  `aria-live="off"` so half-written answers are not read out, which left a
  screen-reader user with no word that the reply had arrived. The status region
  says "Amigo has answered" when the request completes.
- **The Android keyboard covered the composer.** The viewport meta now declares
  `interactive-widget=resizes-content`, so the shell shrinks instead of hiding
  the input behind the keyboard.

### Added
- **IndexNow.** A key file at the site root and `scripts/indexnow.mjs`, run by
  the `indexnow` workflow after a push to main, tell Bing (and every other
  IndexNow engine) which URLs changed. Importing the property from Search
  Console covers ownership and the sitemap, but not IndexNow.

### Fixed
- **A deleted chat came back after a reload.** History is written to IndexedDB
  and mirrored into localStorage, and deleting only cleared the mirror — the
  database still held the conversation and `migrateHistory` read it straight
  back. Deleting now removes both stores and the auto-title key, and asks about
  the chat by its own title instead of the skill's name.
- **A saved chat was not repainted on reload.** The pane was drawn from the
  empty localStorage mirror before the database answered, so a reader saw the
  welcome screen with their chat sitting in the drawer. The refresh repaints the
  conversation once the real history is in.
- **Every delete button was blank.** `svgIcon('trash')` and `svgIcon('image')`
  named glyphs the icon table did not have, so both drew an empty `<svg>`.
- **Every drawer row painted a 192px logo.** A stray unterminated selector
  (`.searching .searching`) swallowed the rule that sizes the row mark.
- **The main app still called Wikipedia first.** `assets/js/wiki-proxy.js` was
  source-first, so the CORS errors and the robots.txt refusals survived on the
  reading pages even after the chat was fixed. It now reads through `/api/wiki`
  first and only tries the source if the reader fails; a 429 from the reader is
  passed through as the answer.
- **Ten sitemap image entries and every article figure pointed at
  `thumb.wikimedia.org`**, a host Wikimedia does not serve. They point at
  `upload.wikimedia.org`.
- **Article pages carried no breadcrumb data** and their `Article` node had no
  `mainEntityOfPage` and no publisher logo. Both are there now, matching the
  breadcrumb the page already showed.
- `_headers` still advertised the deleted `/assets/mascot/*` cache block,
  `llms.txt` still described the old direct-to-Wikimedia route, and the help and
  how-it-works descriptions still said "veridell".

### Removed
- **The fox.** Amigo's origami character is gone from every page, the chat
  header, the sidebar rows, the welcome, the waiting bubble, the error line and
  the signature on each reply. The nine pose PNGs, `assets/js/mascot.js` and the
  tests that pinned the artwork were deleted with it, and a test now fails if a
  page, a stylesheet or the chat loads it again. The site's own hexagon marks
  the assistant instead, at 22px in a launcher and 26px in the chat header.

### Fixed
- **A wall of CORS errors in the console, and a wall of "Googlebot blocked by
  robots.txt" in Search.** Every Wikimedia read went to `en.wikipedia.org` from
  the page first and only fell back to `/api/wiki` when the browser refused it,
  so the refusal was what the console and URL Inspection recorded. The read now
  goes to `/api/wiki` first — same origin, no preflight, no robots.txt refusal —
  and the source itself is only tried if our own reader fails.
- **Deleting a chat lived two taps away.** Every row in the saved-chats drawer
  now carries its own delete button, beside the chat it deletes, with the
  settings list still there for anyone who looks for it there.
- **The logo showed as an empty box.** Every header `<img>` offered
  `veridellindo-round.svg` as its only `1x` srcset candidate, and that wrapper
  referenced an external PNG. An SVG loaded through `<img>` runs in secure
  static mode, where the browser refuses to fetch anything external, so the
  mark rendered as nothing. Both SVG wrappers embed their pixels again, and the
  header now offers a real raster ladder (`logo-96/192/384.png` at 1x/2x/3x).
- **Nothing versioned the brand URLs.** `_headers` gives
  `/assets/img/brand/*` a one-day cache and the filenames never change, so a
  browser that had seen the previous mark kept it. `stamp:build` now stamps
  `?v=<build>` onto every brand URL in every page, which is what makes a logo
  replacement visible on the next load.
- **The structured-data logo declared 512×512 but pointed at a 256px SVG.** It
  points at `logo-512.png`, which is the size it claims.
- `stampBrandUrls` first shipped with its regex in a module-level `const` above
  the loops that call it, so the temporal dead zone threw and silently skipped
  every page. The regex is built inside the function now.

### Changed
- **The chat has no character.** The botanical companion is gone: nine pose
  assets deleted, the per-message avatar and its mood map removed, the welcome
  illustration dropped and the welcome rebuilt as one column. The assistant is
  identified by its name and signature line; the waiting state is three dots,
  which report progress rather than a personality. The welcome copy no longer
  promises a companion.
- **The chat's action icons come from one set.** Listen, stop, copy, thumbs and
  download carried their own inline `<svg>` strings and had drifted — the
  download arrow at stroke 2, the stop square with a square corner, everything
  else at 1.75 and round. `svgIcon()` is the only way to draw one now, and the
  three remaining 2px strokes in the page markup were normalised.
- `docs/DESIGN.md` records that a mascot must not come back.


### Changed
- **The supplied hexagonal mark is the logo, everywhere.** `logo-master.png` is
  now the supplied artwork, cut from its white field and carried on a
  transparent one; every icon, app icon, maskable icon, favicon, tab SVG and
  social card is generated from it by `npm run brand-assets`. The old
  `veridellindo-round.svg` — a hand-embedded blue circle with a lotus, a star
  and an open book — is produced from the master too, so the icon in the tab is
  the same drawing as the mark beside it. It also stopped shipping 312 KB of
  base64 and references the raster instead.
- **The palette follows the mark.** Indigo `#4338ca`, blue `#2f4bd8` and
  `#1a63d8` replace the orange–coral–magenta–violet identity; cyan `#12aec8`
  and teal are the secondary family. Cool white `#f5f8fd` and deep navy
  `#070d1a` replace the lilac and plum fields, and the design-system tokens,
  the research desk, the chat surfaces and the generated social card were
  retuned with them.
- **Pink is gone from every gradient**, including the launcher, primary buttons,
  the send button, the download button and the microphone's recording state,
  which is a true red now rather than a crimson-pink.
- Gradient stops that carry white text end at `#1a63d8`: the previous cyan end
  measured 2.2:1 against white.
- The default accent family is labelled **Indigo** instead of **Forest** — it
  has been blue since the mark changed. The stored value stays `forest`, so no
  reader's saved choice is reset.
- `docs/DESIGN.md` and the README describe the new mark and palette.

### Fixed
- **A citation marker no longer leaves the article.** Every `<sup>` marker is
  `<a href="#ref-3">`, and the hash router treated any fragment as a route, so
  pressing `[1]` replaced the article with the not-found view. In-page anchors
  are now scrolled to (and focused) instead of routed, and a fragment with no
  matching element is swallowed rather than parsed as an address.
- **Amigo's live research reached none of its providers.** The
  `Content-Security-Policy` in `_headers` had no `connect-src` entry for
  DuckDuckGo, the GitHub search API, Open-Meteo (weather and geocoding) or HN
  Algolia, so the browser blocked every one of those lookups. All five are
  allowed now, and `test/csp-connect-src.test.mjs` fails if a provider is added
  to the client without being added to the policy.
- **The 429 from `/api/chat` advertised no wait.** `json(body, status, extra)`
  took only two arguments, so the `Retry-After` the caller passed was dropped.
- **The OpenRouter key rotation advanced more than once per request.** The only
  accessor had the rotation as a side effect and was called for the
  `hasOpenRouter` check, again inside `runOpenRouter`, and once per GET health
  check. `listOpenRouterKeys()` is the pure read; `openRouterKeys()` rotates.
- **`X-Forwarded-For` was used whole as the rate-limit bucket**, so a client
  could send its own chain and get a fresh allowance per request. The first
  entry is the caller.
- **A non-list in local storage crashed the views.** `getBookmarks()` and
  `getHistory()` returned whatever JSON was stored; an object made `.some`
  throw inside `isBookmarked`. Both now return a list or nothing.
- **The active bottom-nav tab lost its colour.** `mobile.css` used
  `var(--accent-ink)`, a token no theme defines, with no fallback — invalid at
  computed-value time, so the label inherited the muted grey.
- Removed a duplicated `og:image` and `twitter:image` from nine pages.

## [6.11.0] — 28 November 2026

### Added
- Introduced **Veri**, a non-human, non-robot botanical companion based on the
  supplied leaf mascot. Nine transparent WebP poses cover welcome, idle, wave,
  thinking, warmth, explanation, celebration, listening and joy.
- Added a large character-led greeting to the knowledge home page and Amigo's
  empty state, plus a compact character avatar on every assistant message.
- Linked the mascot's pose to request lifecycle states (thinking, responding,
  completed, stopped and error); image generation gets a separate celebration
  pose. All motion respects `prefers-reduced-motion`.
- Added `assets/css/experience.css` as the site-wide, cache-busted experience
  layer and widened desktop article panels modestly while preserving the TOC
  rail, one-column mobile flow and readable line measure.
- Added dependency-free regression tests for the mascot assets, state mapping,
  responsive rules, reduced motion and build-stamp integration.

### Changed
- Updated `docs/DESIGN.md` to distinguish the product mark, assistant name and
  Veri mascot. The supplied Veridellindo logo remains the product identity.
- Added the 6.11.0 audit record to `docs/` and the documentation index.

### Verified
- `npm run doctor`: all six checks passed. `npm run check`: all 40 modules parsed,
  all imports resolved, and 22 HTML pages / 47 JavaScript files passed the site audit.
- The five new Veri integration tests pass. The full suite reports 215 passing
  tests; six test files cannot load because `jsdom` is absent after the local
  dependency-install attempt timed out. This is an environment limitation, not
  a passing full-suite claim; details are in `docs/DEEP-AUDIT-6.11.0.md`.
- `npm run audit:deep` reports no problems and one existing warning: 73
  `!important` rules in `assets/css/mobile.css`.

## [6.10.67] — 27 November 2026

### Fixed
- Replaced the retired Workers AI `@cf/meta/llama-3.2-3b-instruct` selection with
  Cloudflare’s recommended `@cf/google/gemma-4-26b-a4b-it` model across the
  Pages API, Amigo selector and optional standalone Worker. Existing browser
  settings that selected the retired model are migrated automatically.
- Corrected the Amigo engine label so Gemma 4 is not displayed as Llama 3.3.
- Added shared security and no-cache headers to Pages Function responses;
  `_headers` alone does not cover Functions-generated responses.
- Refined the rounded glass composer and suggestion panel across the main
  search surface, themes and Amigo chat, including reduced-transparency fallbacks.
- Corrected Workers AI comments so the included daily allocation is not
  described as unlimited/free usage.
- Made build stamping work from downloaded source archives without `.git` by
  assigning a deterministic snapshot fingerprint while preserving real Git SHAs
  in normal checkouts.

### Verified
- Added regression coverage for the Gemma model catalogue/routing, legacy
  setting migration, Pages Function response headers and SSE preservation.
- Full source review and final test/audit results are recorded in
  `docs/REVIEW-2026-11-27.md`.

## [6.10.65] — 27 November 2026

### Security
- **`ci` declares its token scope.** The workflow had no `permissions` block, so
  it ran with whatever the repository default grants. It now asks for
  `contents: read` — all it has ever needed, since it only checks out and tests.
- **`ci` and `deploy` jobs now have a wall clock.** `verify` stops at 20 minutes,
  `browser` at 30 and the manual `deploy` job at 15. A hung browser install or a
  stalled `pages deploy` used to hold a runner for up to six hours.

### Verified
- All five workflows now carry an explicit least-privilege `permissions` block
  and a per-job timeout; each file was parsed as YAML after the edit.
- `npm run verify` passes (234 tests) on the stamped tree.

## [6.10.57] — 25 November 2026

### Changed
- Bump the site version so this maintenance update is visible in the footer and build stamp.
- Keep the package manifest, lockfile and site configuration on the same semantic version.

### Verified
- Version workflow checks the package, lockfile, site configuration and every generated HTML build marker against the exact commit.

## [6.10.54] — 22 November 2026

The release where the reading model, the surfaces and the brand were settled.

### Changed
- **Answers and articles read in Q&A lines**: one sentence per line, ending at
  its full stop. The Core answer and Key points sections were removed from every
  surface; a sentence over ~360 characters is broken at a semicolon or comma.
- **Multimorphism is one system** in one sheet, applied by default (`soft`),
  with each preset carrying its own face, shadow, border, blur and corner
  radius. It reaches every container surface and no reading surface.
- **Brand**: one master produces every icon size, the maskable icon, the
  favicon and the social card; every brand URL carries the build, so a cached
  copy cannot outlive a logo change.
- **Ask page**: Workers AI (Pages Function `/api/answer`) phrases the question
  each section answers and orders its lines, with a strict grounding check and
  the page's own ranking as the fallback.

### Fixed
- The floating Amigo launcher is shown at every width and can be dragged up or
  down; the chat rail has one working control per layout.
- The send arrow is centred on the circle's centre, not beside the label.
- Contributor initials no longer print through a logo; a failed avatar falls
  back to the initials instead of an empty circle.
- Thirteen article pages said "Veridellindo" — the retired name — in their titles,
  structured data, header and footer.
- Dead weight removed: six unused exports, two unreferenced modules
  (`library-search.js`, `ollama-client.js`), seven orphaned mascot images, and
  the key-points CSS the removal orphaned.

### Note
Releases 6.2.0 – 6.10.43 were shipped without changelog entries; their commits
are in the git log, and this file resumes here.

## [6.1.0] — 14 November 2026

The release that makes the repository as orderly as the site. No reading
behaviour changed; everything here is about finding things, keeping them
consistent, and noticing drift before a reader does.

### Added

- **`npm run doctor`** — one command that runs the push-time checks in the
  order that fails fastest and prints a single verdict. `npm run doctor:full`
  adds the 270-test suite. Wired into CI and into the weekly health run.
- **`docs/`** — the working documents in one folder with an index
  (`docs/README.md`), so the repository root holds the front door, the licence
  and the changelog rather than eight loose markdown files.
- **`docs/MAINTENANCE.md`** — the runbook: what to run, how often, what each
  failure means, how to add an article, how to release, and what must never be
  committed.
- **`CODE_OF_CONDUCT.md`** — including the one rule specific to this project:
  a change that lets the product present an uncited claim as sourced is out of
  scope.
- **`.editorconfig`** — two-space indent, LF, a final newline, and the one
  exception that matters: markdown keeps its trailing double spaces, because
  they are hard line breaks.
- **`CHANGELOG.md`** — this file.

### Changed

- `CONTRIBUTING.md`, `DESIGN.md`, `AUDIT.md`, `QUALITY.md` and `SECURITY.md`
  moved into `docs/`. Git history follows them; the old root paths are gone
  rather than duplicated, so there is one copy of each document.
- The README now carries a repository map and a short "keeping it organised"
  section that points at the runbook instead of restating it.

### Removed

- Four empty directories (`data/`, `src/`, `styles/`, `tests/`) left behind by
  the previous rewrite. Git never tracked them, but they made a fresh checkout
  look like it had two of everything.

### Verified

`npm run check` — 48 modules, 22 pages, one version. `npm test` — 270 passed,
0 failed. `npm run doctor:full` — all green.

## [6.0.0] — 14 November 2026

The rebuild. The whole site was brought onto one identity and one checked set of
pages, on the capability set of the earlier Encyclopaedia Mundi tree, under the
repository name that was already published.

### Added

- **A new mark** — a faceted V on the forest-to-copper tile, with a single dot
  beneath the point for the source. Shipped as SVG and at 48, 96, 180, 192 and
  512 px, plus a maskable icon and a 1200×630 social card drawn from the same
  geometry.
- **`test/identity.test.mjs`** — nine checks that read the files that ship and
  fail if a page loses its skip link or its canonical, if a stylesheet ships
  unreferenced, if the old product name returns, if a brand asset goes missing,
  or if the package, the manifest and `wrangler.toml` disagree on one name.
- **Preconnect** to the three Wikimedia hosts a page actually calls, from the
  document head.
- **Structured data** on `articles/`, `chat/`, `help/`, `how-it-works/` and
  `research/`, matching the shape the article and topic pages already used.

### Changed

- **One name everywhere** — product, package, Pages project, manifest, storage
  keys, meta tags and canonical host are all `veridell`; the repository stays
  `galeoindus/veridellindo`.
- **One promise** — *Every answer, with its source.* replaces *From question to
  understanding* in the manifest, `config.js`, `i18n.js` and the structured
  data.
- **All 22 pages** now carry a skip link that lands on a landmark that exists.
  `research/` gained the addressable `<main>` it never had.
- The site now ships the full capability set of the earlier tree: the research
  desk, the library across sister projects, on-this-day, topics, the twelve
  content languages and the Amigo chat surface.

### Fixed

- The social card read `indusmova`, with a wordmark two renames out of date. It
  was shipping on every link preview.

## Earlier

The site ran as Encyclopaedia Mundi through 5.29–5.34 before this repository
carried it. Those releases added the AI Mode chat surface, question-aware model
routing, the site guide that answers questions about the product itself from the
product's own facts, and free-only OpenRouter routing. Their detail lives in
`docs/AUDIT.md`, which is append-only.


## 7.0.1 — Home cards and contribution layout

- Rebuilt the homepage surface hierarchy around white editorial cards with consistent spacing. Question, category, trending and how-it-works items now have individual card boundaries.
- Gave Sources & attribution its own page layout and centered provider marks in fixed, contained logo wells.
- Reworked Credits & contributors cards into a consistent vertical layout: centered marks/avatars, aligned type, matching card heights and predictable spacing.
- Added explicit separation between the final contributor card (Dependabot) and the attribution note below it; removed the cramped divider relationship.
- Preserved Google Search Console and Bing Webmaster Tools verification metadata.
