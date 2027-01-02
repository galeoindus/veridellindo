# Changelog

Every release that changed the shipped site, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[semantic versioning](https://semver.org/): a major version means the reading
model or the identity changed, a minor means a surface was added, a patch means
something was fixed.

The build id on every page is `<version>-<commit>`, written by
`npm run stamp:build`. If the two disagree, the page was hand-edited.

Every version this repository has released has a section here, and every
version that has a section is in [`RELEASES.md`](RELEASES.md) — a version whose
entry is a commit list was written up from `git log` by
`scripts/release-index.mjs --notes`, never by hand. The 3.0.0–5.34 line in the
history table at the top of that file predates this repository and is in
[`HISTORY.md`](HISTORY.md).

## [Unreleased]

### CodeQL suppressions take effect, the release job goes green, one search box everywhere

- **The three open CodeQL alerts (`js/file-access-to-http`) could never be
  suppressed.** `scripts/probe.mjs`, `scripts/indexnow.mjs` and
  `scripts/axe-audit.mjs` each carry a `// codeql[js/file-access-to-http]`
  comment on the line before the flagged statement, but a suppression comment
  only counts when the language's `AlertSuppression` query runs beside the
  alert queries — and `security-extended` does not include it. The CodeQL
  workflow now adds `codeql/javascript-queries:AlertSuppression.ql` (and the
  Python equivalent) through the `packs` input, so the comments are read and
  the three intentional local flows (Chromium's DevTools socket on 127.0.0.1
  and the IndexNow ping) are recorded as suppressed instead of staying open.
- **The `release` workflow failed on every push.** Its `index` job opened a
  pull request with `peter-evans/create-pull-request`, and the repository does
  not allow GitHub Actions to create pull requests, so every run ended with
  "GitHub Actions is not permitted to create or approve pull requests". The
  job now commits the regenerated `RELEASES.md` and `sitemap.xml` straight to
  main (the main ruleset blocks only deletion and force-push, so an ordinary
  push is allowed).
- **The search box is the same everywhere.** The home page's search box has a
  "Try exploring" row of suggested topics under it; the search page (`#/search`)
  and the ask page (`#/ask`) showed the same box with nothing under it. Both
  now render the same hint strip, built by one shared helper
  (`searchHints()` in `assets/js/reconstruction/app.js`), so every search entry
  point looks and behaves the same on every screen size.

### Security review: every open CodeQL alert closed, and the defects behind them

The Security tab had sixteen open code-scanning alerts and three Dependabot
alerts on `ws`. All sixteen and all three are gone; where an alert pointed at
a real fault the fault is fixed rather than the alert hidden.

- **`api.js` put an unvalidated language code into a Wikimedia URL** —
  `mostRead()` interpolated `lang` straight into the pageviews path while every
  other URL in the module passed through `safeLang()`. Both URL builders and
  the pageviews path now go through `langLabel()`: the allow-list first, then
  `encodeURIComponent`. This is what the two `js/client-side-request-forgery`
  alerts were about.
- **The IndexNow ping's suppression comment sat on the wrong line** — the alert
  is reported on the request body, so `// codeql[js/file-access-to-http]` one
  line above the `fetch` did nothing; it is now on the body line. The other two
  comments (probe.mjs, axe-audit.mjs) already suppressed correctly.
- **`release-days.mjs` escaped `|` without escaping the backslash first**, so a
  note ending in `\` swallowed the pipe that closes its table cell.
- **`unify-chrome.mjs` replaced `<ellipse` with itself** — a no-op left over
  from an earlier edit.
- **Eight test assertions could never fail** (unanchored host regexes and a URL
  substring check): the tests now compare whole hostname tokens and exact URL
  tokens, so a look-alike host is not mistaken for the real one.
- **`ws` is 8.23.4 in both lockfiles** (root devDependency, and the transitive
  copy under wrangler via an `overrides` entry), closing three high-severity
  DoS advisories. `npm audit` reports 0 in both projects.

### Defects found by the file-by-file audit

- **The article generator could not run** — `FOOT.format()` was missing
  `build=BUILD` (KeyError on the first article) and the articles index f-string
  rendered the `build()` function object into the logo URL. Both fixed.
- **116 in-article links carried a percent-encoded section fragment in the
  title** (`/#/article/Chandrayaan-2%23Vikram_lander`), so every one of them
  asked Wikipedia for a page that does not exist. The generator drops the
  fragment now, and the route parser strips a stray `#…` from the title too.
- **11,809 in-body links to published articles still used the hash route**;
  they now use the page URL (`/articles/Chandrayaan-2/`), which is what
  `article_frame.py`'s rewrite was written for and `--check` never verified.
- **`articles/Periodic_table` had three stray `</div>` and a stray
  `</td></tr></tbody></table>`**, which closed the article container two
  thousand lines early. Removed; every article page is tag-balanced again.
- **`build-watch.js` emptied all of CacheStorage** on a reader who had ever
  opened an article (deleting the app's own article cache) and then forced a
  reload. Only caches an old service worker wrote are removed now.
- **`launcher-drag.js` applied a saved offset unclamped** on first load, so the
  Amigo button could land off-screen with no way back.
- **The MyMemory fallback sent `langpair=auto|hi`** and never checked
  `responseStatus`, so its error sentence could be written into the article as
  the translation. The page now states its language and the status is checked.
- **`/api/wiki` copied the upstream Content-Type**, so a Wikimedia endpoint
  answering `text/html` rendered as a document on this site's origin; it is
  always `application/json` now. `rvtoken` escaped the token guard
  (`/token/i` now), and a relative redirect was answered 502 instead of being
  resolved against the target.
- **Rate-limit buckets came from the first `X-Forwarded-For` entry**, which is
  the client's own; Cloudflare appends the address it saw to the end.
- **`--warm` was never defined**, so the kicker colour declaration was dropped;
  it is `--vd-warm`.
- **`article_frame.py --check` passed silently without beautifulsoup4** (no
  groups → nothing to insert → nothing behind). It fails loudly now, and CI
  installs `requirements.txt` before `verify`.

### Phone layouts measured, and every overflow fixed

A pass over all 30 routes at 320, 360, 390, 414, 480, 560, 768, 980, 1024, 1280
and 1440px in Chromium, measuring element boxes rather than eyeballing
screenshots. Seven layout faults came out of it; each is fixed where it is
produced, not patched per page.

- **The masthead overflowed every page under 400px** — four controls (search,
  language, theme, display preferences) plus the wordmark measured 410px on a
  360px screen, so the last button sat off the right edge and the page scrolled
  sideways. `design/system.css` now steps the tools to 36px (32px at 320–360px),
  fixes the language select at 54px instead of the width of its widest option,
  and the home page's own UIDAI masthead in `home-uidai.css` repeats the same
  step-down — its two-class selectors outranked the shared rule.
- **The brand mark was sliced** — a 48px glyph inside the 34px phone plate, cut
  by the plate's `overflow:hidden`. The mark now fills its plate at every size.
- **The display-preferences gear** (injected by `global-theme.js` with its own
  class list) kept the old gradient face and a 40px box beside 36px neighbours;
  it is the same flat control as the rest of the row.
- **Amigo's title was covered by the agent picker** on phones: the picker sat at
  131–183px over the title at 95–148px. Under 430px the title yields its space
  and stays in the document for screen readers.
- **The legal pages' corner blob** (`.legal-doc::before`, the last Aurora
  decoration the design layer had not switched off) overlapped the first
  paragraph; it is now part of the decoration kill-list.
- **The credits fact cards clipped their text** — the "Content licences" card
  cut its paragraph at the card edge, because a flex column with
  `align-items:flex-start` sizes children to min-content and one URL is 201px
  in a 165px card. The children now stretch and the paragraph wraps.
- **Chandrayaan-3 scrolled sideways on a phone.** Its wide table is inside the
  `.table-scroll` scroller, but the `sr-only` spans in the "N/a" cells are
  absolutely positioned with the viewport as their containing block, so they
  escaped the scroller at x≈417px and widened the page. The scroller is now a
  containing block (`position:relative`).
- **The mobile dock was a 37px strip of 17px text**; each link is now a 44px
  touch target (dock 54px) and the page reserves 76px for it.
- **Home grid alignment**: the "Start here" row of three cards sat in its own
  three-column grid and never lined up with the four cards above it — it now
  shares that grid, with the green help card spanning two columns; and the eight
  subject tiles fill two rows of four at ≥1180px instead of 3+3+2.

Checks: `npm run check`, `npm run doctor`, `npm test` on Node 22 (536/536),
`site-sweep` (30 routes), `amigo-layout-check` (6 viewports), `site-smoke`,
`back-nav-check`, `translate-check`, `interaction-check` and `axe-audit` (no
violations) all pass; a scripted sweep of 30 routes × 6 viewports reports no
horizontal overflow, no clipped text and no duplicate ids.

### One masthead, one design language, on every page

The site had six different mastheads (home carried a theme toggle and a
language select, the utility pages an empty tools row that JS filled in later,
the article pages a search field, the 404 a lone text glyph) and two different
mobile docks — the Research desk was not reachable from its own dock. The
article library, the reader, the topic pages and the Amigo welcome still ran the
old Aurora layer: gradient buttons, blurred colour blobs, glass panels and a
different corner radius on every block.

- **`scripts/unify-chrome.mjs`** (new, idempotent, wired into `npm run articles`
  and `npm run check`) writes one masthead and one mobile dock into all 30 site
  pages, keeping only `aria-current`. The markup is the home page's, plus the
  header search the article pages carried, so every page now has search,
  Wikipedia language, theme toggle and the display preferences control in the
  same order.
- **`assets/js/header-search.js`** (new) binds the masthead search once for the
  whole site. The handler used to live in `article-tools.js`, which only the 22
  article pages load.
- **`assets/css/design/system.css`** (new, loaded last on every page) finishes
  the flat indigo language: flat surfaces with one hairline and one soft shadow,
  no gradient buttons or gradient text, no decorative colour blobs, one radius
  scale (control 10 / card 16 / panel 24 / pill 999), Newsreader for every page
  title (the Research Desk and Amigo welcome included), one eyebrow style, one
  icon tile, and hover / pressed / focus-visible feedback on every control.
- **`assets/css/design/tokens.css`** is now linked by every page (it was Amigo's
  alone), so the `--vd-*` palette is the documented source for all routes.
- **Amigo's welcome** is left-aligned with a serif title on a flat card; the
  dashed mascot ring and the radial wash are gone.
- **Mobile masthead**: the search field collapses to a 40px search button, the
  wordmark and mark step down a size — the theme toggle no longer sits past the
  right edge of a 360px phone.
- In-text links in the utility pages are underlined, not colour-only.

Checks: `npm run check`, `npm run test:core` (536/536), `site-smoke`,
`interaction-check` and `axe-audit` (no violations on any page) all pass.

### The two-figure mark is back, drawn in code and coloured by the theme

The snowflake replaced the site's original mark on 31 December; the owner asked
for the original back, drawn in code so it stays legible in either theme.

- **`scripts/build-brand-vector.py`** now draws the two figures clasping one
  another: one outline and one head, the second figure the same geometry turned
  180°, so the halves cannot drift apart. `assets/img/brand/logo-vector.svg` and
  every raster rebuilt from it (`scripts/brand-assets.mjs`) carry the mark again.
- **The mark is inline code on every page**: `scripts/unify-chrome.mjs` lifts the
  geometry into one `<symbol id="vd-mark">` per page, `<use>`d by the header, the
  footer, the launcher and Amigo. Its fills are the theme tokens
  `--vd-mark-1` / `--vd-mark-2` — blue `#1e3bb0` and amber `#c97a06` on the light
  page (8.1:1 and 3.0:1 on `#f3f2f2`), `#8fa8ff` and `#ffb84d` on the dark one
  (8.5:1 and 11.3:1 on `#0c0b1d`). The amber is one step deeper than the
  artwork's `#F59E11`, which measured 1.9:1 on the page ground.
- README, `docs/DESIGN.md` and `llms.txt` describe the mark again; the brand
  tests assert the inline symbol and the token fills instead of an `<img>`.

## 7.3.2 — 2026-12-31

### One indigo system, everywhere

The palette had drifted: Amigo's token file, Amigo's chat skin, the Research
Desk and a handful of leftover gradient colours still carried other indigos, a
cream-and-green skin and an old teal. Everything now answers to the one indigo
palette from `assets/css/reconstruction.css` — #2f2b69, #efeef8, #398151,
#191636, #f3f2f2 (and the same family in the dark theme).

- **Research Desk** (`assets/css/research-chat.css`): the `#research-app`
  palette was a cream-and-green skin that overrode the shared mapping. It is
  now the indigo palette in both themes, and the teal label colours moved to
  indigo / dark lavender.
- **Amigo** (`assets/css/design/tokens.css`, `amigo/redesign.css`): the `--vd-*`
  tokens were the old 7.1 indigo (#315ed8 family, navy dark theme) and the
  7.3.1 chat skin a third blue (#3847ad, #f6f7fc). Both now carry the site
  palette, including the agent-card tints and the dark agent pill.
- **Shared sheet** (`assets/css/reconstruction.css`): the retired Aurora
  colours (#315ed8, #6950d7, #139d9d, #7252da, #9db6ff, #258eac, #7653e8) and
  the old blue/teal card glows are mapped to indigo and green. Article links
  are #2f2b69 (hover #398151, dark #cbc7ff).
- **Home page dark buttons**: the dark theme now uses the system's dark accent
  (#cbc7ff with #191636 text) instead of a separate purple (#5c55c4).
- **Light theme tokens**: `brand-refresh.css` now declares the whole `--im-*`
  family in the light theme too (the Research Desk only worked through inline
  fallbacks before).

### Brand mark and Amigo launcher on every page

- Every page's footer now carries the brand mark (the 22 article pages, the
  static info pages, the article library and the Research Desk; the article
  generator template was updated too so a regeneration keeps it).
- The Amigo launcher and `launcher-drag.js` were added to the four pages that
  had neither: the home page, 404, the article library and the Research Desk.
- `scripts/gen_articles.py` emits the footer mark for regenerated articles.

### Motion

- `assets/js/motion.js` re-arms the hero and the numbers-band counters when the
  home app renders them after boot (they used to be wired once at load, before
  the content existed), reveals article figures, the contents panel and the
  reference list, and toggles `.is-scrolled` on the sticky masthead (a hairline
  shadow appears once the page scrolls).
- New `test/indigo-system.test.mjs` holds the palette, the footer mark, the
  launcher and the motion wiring.

## 7.3.1 — 2026-12-31

### Added — Amigo Agent Studio and robot mascot

- Added an original, self-hosted robot mascot asset at
  `assets/img/brand/amigo-agent-mascot.webp`, optimized as a transparent 640px
  WebP. It appears in the welcome panel, the header agent control and the
  searchable Agent Studio dialog.
- Added a searchable Agent Studio over the existing 31-skill catalogue, with
  Smart routing and explicit specialist selection. The existing skill router
  and backend endpoints remain the source of agent behaviour.
- Manual agent selection is retained in local settings across reloads. The
  picker includes Escape/Tab handling, focus return and an inert background.

### Changed — quieter, more consistent surfaces

- Brought Amigo's UI accent closer to the site's indigo identity, with a clean
  welcome panel, more deliberate mascot framing, improved prompt cards, and
  compact responsive agent controls. The dark theme and reduced-motion
  preferences remain supported.
- Replaced the repeated large pastel corner tiles across shared cards with a
  softer, smaller brand glow so the card content and article images carry the
  visual hierarchy.
- The Amigo chat rail now uses the selected skill's icon, making saved
  specialist chats easier to distinguish. No mascot is repeated beside each
  answer.

### Fixed — welcome markup and persistence

- Removed the duplicate `aria-hidden` attribute from the JS-rendered welcome
  image and aligned its image dimensions, cache-busting and accessible
  treatment with the static welcome state.
- Settings Save no longer silently resets a manually selected agent to Auto.
- Updated design, product and maintenance documentation to describe the shipped
  mascot and Agent Studio rather than the older no-character implementation.

### Applied to the repository (31 December)

- The v7.3.1 snapshot from the delivered archive is applied on top of 7.3.0.
- One Amigo character everywhere: the home page's Amigo promo card now shows
  the same robot (`amigo-agent-mascot.webp`) as the chat and Agent Studio; the
  superseded vector `amigo-mascot.svg` is removed, and the dead 7.3.0 mascot
  CSS block in `amigo/redesign.css` is gone.
- The Agent Studio search field now has an accessible name
  (`aria-label="Search agents by name or task"`). The header Agents control
  takes its accessible name from its visible text ("Agents" + the current
  choice) instead of an `aria-label` that broke label-in-name; the fuller
  wording moved to its `title`. The composer is a labelled `region` again, so
  the axe landmark check stays clean.
- `sitemap.xml` keeps its 2026-12-31 lastmod dates; the build id is stamped
  from the repository commit by `npm run stamp:build`.

### Scope notes

- This project contains no shopping-cart, basket or checkout subsystem. The
  existing card UI was cleaned up; no e-commerce flow, payments or inventory
  were invented for a knowledge-reading site.
- The Pages Functions and optional `amigo-worker` were reviewed and left intact;
  they already enforce request limits, origin checks, model allowlists and
  upstream timeouts.
- This is a source snapshot, not a live deployment. The live Pages site still
  reports v7.2.6; this archive carries v7.3.1. See the dated audit report.

## 7.3.0 — 2026-12-30

### Reverted — the 8.0.0 Paper Editorial repaint

The 8.0.0 redesign (warm ivory "Paper Editorial", the Anthropic-style DESIGN.md
direction) is reverted in full: the indigo/UIDAI design the owner built on
28 December is the site's look again. `git revert` of 7f0a6d7 and 734acd5, then
the polish below on top of it.

### Added — Amigo's mascot

- `assets/img/brand/amigo-mascot.svg` — Amigo's face: the brand's blue body,
  the amber loop of the knot as a halo, a small amber sprout. Self-contained
  SVG, two CSS animations (bob, blink) that stop under `prefers-reduced-motion`.
- Shown in the Amigo welcome panel (static markup in `amigo/index.html` and the
  JS-rendered hero in `amigo/app.js`) and on the home page's Amigo promo card
  (it replaces the ✦ glyph). Decorative, so `alt=""` + `aria-hidden="true"`.

### Added — motion layer and reading serif

- GSAP 3.15.1 + ScrollTrigger, self-hosted in `assets/js/vendor/gsap/` (no CDN
  request), and `assets/js/motion.js`: hero entrance stagger, a scroll reveal
  for sections, a count-up for the numbers band, a MutationObserver for the
  blocks the home page renders after boot. Bails out without GSAP or with
  reduced motion; the Amigo workspace is excluded. Loaded by 30 pages.
- Newsreader (SIL OFL 1.1), self-hosted Latin woff2 subsets in
  `assets/fonts/` with `font-display: swap`, used for display headings and
  article paragraphs through `--title-font`; the UI stays in the system sans.
  Listed in `THIRD-PARTY-NOTICES.md` together with GSAP.

### Fixed — from the audits

- **The home page's styles and its 22-link article index stayed on every SPA
  route** (`app.js` `renderCurrent` never removed `body.home-uidai` and never
  hid `.home-articles`). Both now follow the home route; `.home-articles[hidden]`
  is `display:none`.
- **Duplicate navigation at 768px on the home page**: `.home-uidai .primary-nav`
  beat the shared `display:none` below 820px; the positional nth-child hack is
  gone.
- **Language `<select>` options were `#191636` on `#1b1a3c` in dark mode**
  (1.04:1) — now `var(--u-ink)`.
- **`--u-lavender-line` `#D6D6E8` was 1.43:1 on white** and was the only border
  of the search box, the language select, the theme button and the topic chips
  (WCAG 1.4.11) — now `#8F8DAE` (3.2:1).
- **The brand-mark circle never rendered**: `brand-refresh.css` loads before
  `reconstruction.css`, so its `border-radius: 50%` lost to the square rule;
  raised with `html body` specificity and the stale comment corrected.
- The featured article credit printed the raw language code ("en edition") —
  now `langRecord(language).name`.
- `.home-featured-link` / `.home-picture-source` had no hover or focus state —
  added, plus a dark-mode hover.
- The search input was 15.5px / 14.5px, which makes iOS Safari zoom on focus —
  now 16px.
- `aria-label` on the generic `.home-editorial-grid` div → `role="group"`; the
  nested "Article of the day" / "Picture of the day" headings are `h3`; the
  brand logo in the header link is `alt="" aria-hidden="true"` (the wordmark
  names the link).
- The home `.page-frame` width now matches the header gutter at every breakpoint.
- Copy: the title, the home eyebrow and the hero headline now say what the site
  does ("Read Wikipedia articles, with every sentence sourced"), the Amigo
  footer line and the 404 description were corrected, and the topics index no
  longer claims a Wikidata search it does not run.

### Added — tests

- `test/mascot-motion.test.mjs`: the mascot SVG (size, viewBox, no raster, no
  external href, reduced-motion guard), its three usages and attributes, the
  Newsreader faces and token, the motion script's guards, and the load order on
  every page.

## 7.2.8 — 2026-12-30

### Fixed — the reference list showed "0" on every entry

- **The reference numbers were CSS generated content whose counter never
  existed.** `.wiki-prose .reference-list { counter-reset: ref }` and its
  `counter-increment` were scoped to `.wiki-prose`, but the list renders in
  `.article-endmatter` — a sibling of `.wiki-prose` — so the reset never
  matched, `counter(ref)` resolved to 0 and every badge on all 22 article pages
  read "0". The unscoped `li::before` rule also printed 0 in Amigo's answer
  view. A screen reader never heard the number at all: generated content is not
  in the accessible name.
- The number is now real text in the item (`span.ref-num`) in the live reader
  (`makeEndmatter`), the 22 published articles, the generator and Amigo's
  answer view — it cannot fall out of scope again. Each item is a two-column
  grid with an auto-sized badge column, so a three-digit number stays inside
  its pill.
- Added a back link: the first marker that cites an entry carries
  `id="cite-ref-N"` (`cite-note-N` for notes) and the row links back to it;
  an entry no marker cites gets no link. Applied to the 22 pages, the reader
  and `scripts/gen_articles.py`.
- The sections are named (`aria-labelledby`) and the list carries
  `role="list"` / `role="listitem"`, which `list-style: none` and the grid
  layout had silently taken away.
- The badge ring now clears 3:1 in both themes (`#8a85b0` light, `#77739f`
  dark — it was 1.25:1 and 1.36:1), the badge type is larger, the list steps
  up to 13px, the jump target gets a focus ring, the double scroll offset
  (`scroll-margin-top` on the item plus `scroll-padding-top` on `html`) is
  gone, and a print stylesheet keeps the number and its ring on paper.
- `parse.js`: a marker pointing at a reference with no text no longer mints an
  empty numbered row; a `#cite_ref` href (which never resolves) is no longer
  treated as a target; identical citation texts collapse to one entry;
  `splitArticle()` now returns `notes`, so the `[note N]` links are no longer
  dead.
- Amigo: the notes heading is translated (`t('notes')`) instead of hard-coded
  English, and the references/notes lists use the same numbered markup.
- `test/reference-badges.test.mjs` now checks the markup contract on all 22
  pages (number matches its id, roles, back links resolve, no `counter(ref)`
  in the stylesheet) instead of asserting that a counter rule exists.

## 7.2.7 — 2026-12-30

### Integrated maintenance release (based on the uploaded v7.2.6 source)

- **The settings dialog icon was a 310px graphic.** The heading's inline SVG
  (`svg.modal-ic`) had no width or height rule anywhere, so a viewBox-only SVG
  stretched to the full width of the dialog and pushed the AI engine, voice and
  saved-chat fields off a phone screen. It is now 20px beside the "Settings"
  heading (`amigo/redesign.css`), and `test/amigo-layout.test.mjs` pins the size.
- The settings dialog's four action buttons now wrap on a phone: without
  `flex-wrap` the row's `justify-content: flex-end` pushed "Clear all history"
  past the left edge of the dialog and cut it off.
- The research warning no longer prints "1 source lookup(s) failed": the count
  is now pluralised ("1 source lookup failed", "2 source lookups failed").
- **The new article link blue failed the axe colour-contrast sweep.** `#4267db`
  measured 4.35:1 on the `#efeef8` related-topic chips (4.5:1 required) and the
  colour was fixed for the light theme only. It is now `#315ed8` (4.9:1 on the
  chip, 5.6:1 on white, 3.1:1 against the article ink) with a light-blue
  `#9db6ff` variant for the dark theme.
- Carried forward the conversation's Amigo welcome, composer, routing,
  multi-source research, source validation and privacy improvements while
  preserving the newer v7.2.6 source tree.
- Reworked the article-link treatment: Wikipedia links are blue and clickable
  without underlines, and generated article/source actions use direct text
  labels without detached outbound-arrow glyphs.
- Consolidated legacy global CSS overrides and removed 186 unnecessary
  `!important` declarations from the uploaded v7.2.6 source. Six remain for MediaWiki thumbnail sizing, the
  global hidden state and reduced-motion enforcement. Amigo, Research Desk,
  Research Chat and Amigo redesign stylesheets now contain no `!important`.
- Removed the unreferenced Cloudflare provider PNG; the active SVG attribution
  asset and dynamically loaded Amigo skills remain in the repository.
- Updated Help, How-it-works, README and privacy language so the Wikimedia
  reader, Wikipedia-focused Research Desk and multi-source Amigo are described
  accurately as separate tools.
- Fixed the SEO health checker so apostrophes inside quoted meta descriptions
  do not truncate character counts; CSS priority counts ignore comments.
- Added regression coverage for CSS cascade, dead assets, generated direct
  labels, no-underline article links and SEO meta parsing.

### Validation

- `npm run check`, repository health check and audit scripts are run on this
  integrated source archive before packaging.
- Browser screenshot/geometry tests require the project's browser tooling and
  are not claimed as passed unless the runtime is available.

## 7.2.6 — 2026-12-29

### Removed — the floating reading-progress line

- The 3px read-progress bar is gone. It was fixed 62px from the top of the viewport; on a phone the header scrolls away, so it floated in the middle of the text as a thin indigo line that grew as you scrolled. The article view no longer creates it, the scroll listener and `updateReadProgress()` are removed from `app.js`, and the `.read-progress` rules are gone from `reconstruction.css`.

## 7.2.5 — 2026-12-29

### Changed — the home header is one row again

- **The lavender nav strip under the masthead is gone.** The five nav links and the two controls — the theme toggle and the Wikipedia language select — now sit in the same bar as the logo and the name, on its right, the way every other page's header already works. The options were on a second strip of their own, below the name.
- `index.html` moves the `<nav class="primary-nav">` and the `.nav-tools` group inside `.header-inner`; `home-uidai.css` drops the strip's band, borders, full-width padding and scroll box.
- On a narrow screen the nav now follows the rest of the site: Topics and Research drop out under 820px, the nav hides under 560px (the mobile bottom bar carries Home, Explore, Articles and Amigo), and the two controls stay in the header row. No width overflows.
- `test/home-header.test.mjs` pins the single-row header: brand, nav and tools in one row, no strip, labels intact.

## 7.2.4 — 2026-12-29

### Changed — Amigo conversation design and intent-aware research

- Rebuilt the Amigo workspace surface around one page-level design system,
  with a calmer hierarchy, consistent spacing, responsive message layout and
  a composer that remains in normal document flow.
- Removed the duplicate capability catalogue from the welcome screen. Three
  example questions now act as direct prompt buttons and match the first-load
  fallback markup.
- Stopped the app from forcing focus back to the message textarea after a
  reply or at page load; mobile users no longer get pulled back to the composer
  by an unsolicited focus call. Explicit voice transcription still places the
  transcript in the input.
- Tightened automatic skill routing so generic terms such as “trend”, “data”,
  “analysis” and “interface” do not hijack ordinary questions.
- Made research intent-aware: transformation tasks skip lookup; factual
  questions use relevant Wikimedia references; current/general web research
  can use optional server-side Brave Search; scholarly and biomedical prompts
  can also use Crossref and Europe PMC. Added constrained query planning with
  deterministic fallback and source-grounded follow-up prompts.
- Removed detached decorative arrow glyphs from clickable navigation and
  article-card actions.
- Clarified privacy copy about external provider processing and the four-minute
  edge response cache.

### Fixed

- Implemented missing research query-planner and follow-up helpers that the
  retrieval endpoint already referenced.
- Made travel requests resolve as research rather than being swallowed by
  generic task classification.
- Expanded intent tests for natural lead-ins such as “help me write” and
  “help me debug”.
- **The article-link underline stays.** The 7.2.4 archive had removed it; axe
  then failed every article page that carries prose — 3,416 links across seven
  pages — because the indigo link (#2f2b69) and the ink text (#191636) are
  1.38:1 apart, so colour was the only cue (WCAG 1.4.1). Restored at full
  colour, and `test/amigo-layout.test.mjs` pins it.
- The tests that pinned the old worker message, the old welcome copy, the old
  privacy wording and the old skill-routing regex were updated to the new
  behaviour, and the new audit record is listed in `docs/README.md`.

### Validation

- `node --test` — 501 passed, 0 failed (Node 26.15.1).
- `npm run check` — 149 JavaScript modules, 31 HTML routes, 22 article frames.
- `npm run doctor` — 6 of 6; `node scripts/deep-audit.mjs` — no errors, the one
  existing warning (173 `!important` rules in `reconstruction.css`).
- Browser checks — axe: no violations on any page; site sweep: 30 routes clean;
  layout check: all viewports pass.

## 7.2.3 — 2026-12-28

### Changed — the home header, without the dark strip

- **The dark utility bar above the masthead is gone.** It printed "Veridellindo — an independent knowledge reader" over a masthead that already says Veridellindo, and took a whole row to do it.
- **The theme toggle and the Wikipedia language select moved into the nav strip**, right-aligned at the end of the lavender bar. Same ids, same labels, same keyboard order. On a narrow screen the strip wraps into two rows instead of scrolling sideways, so both controls stay on screen.
- `--u-topbar` and the `.utility-*` rules are removed from `home-uidai.css`; `test/home-header.test.mjs` pins the header shape (no utility bar, both controls inside the nav, labels intact).

## 7.2.2 — 2026-12-28

### Added — the release line starts where the site says it starts

- **`v3.0.0`, 23 October 2026, is a tag now.** The Credits page and `HISTORY.md` name v3.0.0 as the first public release, and the tag list began at v6.0.0 — so the site said one thing and the repository another. There is no commit from the previous repository to point at, so `v3.0.0` is an annotated tag dated 23 October 2026 and anchored on this repository's first commit (`79093324`), and its message says so. From `v6.0.0` (14 November 2026) every version still carries a tag on its own release commit.
- **The Cloudflare Pages date** is recorded: the project was created at 11:25 UTC on 14 November 2026 and its first production deployment followed at 11:25:56 UTC — the same day as this repository's first commit. It is in `HISTORY.md` and on the Credits page.
- `RELEASES.md` links now point at `github.com/quietdune/veridellindo` — the account was renamed from `galeoindus`, and the "Names it has carried" line said it was still `galeoindus`. The "Where the tags start" paragraph says the line starts at v3.0.0, and the v3.0.0 row links its tag.

### Fixed

- **The Credits page was ten days behind.** It showed "Released 18 December 2026" beside v7.2.1 (28 December) — the date was typed in and never moved with the version; `CREDITS_ASOF` said 18 December too. Both read 28 December 2026 now.

## 7.2.1 — 2026-12-28

### Fixed — the 7.2.0 notes named fixes the commit did not carry

The 7.2.0 changelog and `docs/AUDIT-2026-12-28.md` listed seventeen fixes the
commit did not actually contain — the code still had the old behaviour. They
are made here, and `test/audit-2026-12-28.test.mjs` pins each one.

**Amigo** (`amigo/app.js`):

- **Every successful attachment open announced "your browser blocked the new
  tab".** `window.open(url, "_blank", "noopener")` returns `null` by
  specification, so `if (!win)` was always true. The check is gone.
- **An attachment chip opened its `data:` URL directly**, which Chromium
  refuses as a top-level document; it goes through `openDataUrlInTab` now.
- **`handleFiles` left a FileReader error as an unhandled rejection** — the
  read was awaited with no catch and the call was fire-and-forget.
- **A no-model answer was labelled "Amigo · AI"**; `no-model` now reads
  "Wikimedia sources · no model".
- **`autoTitle` ran before the assistant message was pushed**, so it never saw
  the reply it says it uses. All three call sites now follow the push.
- **Escape did not close the tool menu**, and Enter confirming an IME
  composition sent the message mid-word — both fixed in the same handlers.
- **"Amigo is thinking" was announced twice per turn**; one announcement, from
  the request state.

**Tooling and workflows:**

- `scripts/release.mjs`'s usage block omitted `--confirm` — the documented
  commands exit 2. Rewritten.
- `back-nav-check.mjs` and `translate-check.mjs` said "not part of CI";
  `ci.yml` runs both. Corrected.
- `gen-sitemap.mjs` claimed `<xhtml:link>` alternates it never emits;
  `weekly-audit.mjs` claimed an orphan-page check it does not have;
  `axe-audit.mjs` said "every page" and audits 16 of 31 — each docstring now
  says what the script does.
- `amigo-layout-check.mjs` and `site-sweep.mjs` ignored `BASE`, which the
  runner sets — they read it.
- `health-check.mjs` read ids and `rel="canonical"` in one quoting style only.
- `deploy.yml` cancelled an in-flight production publish
  (`cancel-in-progress: true`) and its create-project step ended in `|| true`,
  which swallowed every failure. The step tolerates only "already exists" now.
- `indexnow.yml`'s header said it never fails the build; the script exits 1 on
  a rejected key. Corrected.

**Content:** `Ãyurveda` in the Ayurveda reference list → `Āyurveda`.

### Fixed — three items 7.2.0 had left open

- **A cancelled request now cancels the outbound model call.**
  `request.signal` is passed through `chat.js` into `withTimeout` and the
  OpenRouter `fetch` (`AbortSignal.any([signal, AbortSignal.timeout(ms)])`),
  and into the image endpoint's own race.
- **`deploy.yml` runs `scripts/post-deploy-check.mjs` after it publishes** —
  the live `assets/version.json` must name the commit that was pushed (six
  attempts, 15 s apart).
- **`<lastmod>` is dated by the last commit that changed a page's content**,
  not by its build stamp: the release commit rewrites the stamp on every page,
  which is why all thirty URLs used to carry the release date.

## 7.2.0 — 2026-12-28

### Changed — the home page rebuilt in the UIDAI design language

The front page was restyled from `uidai.gov.in`, read on 28 December 2026: its
branding block (colours, fonts, radii, shadows) and a full-page screenshot,
with the colours sampled from the screenshot to confirm them.

- **The palette is UIDAI's**: primary `#2F2B69`, ink `#191636`, dark top bar
  `#1C1B3A`, lavender panel `#EFEEF8` (nav strip `#F2F0FC`, line `#D6D6E8`),
  mint `#EDF7F2`, green band `#398151`, grey hero `#F3F2F2`. Every text pair
  was measured: ink on lavender 15.1:1, muted on white 6.9:1, white on the
  green band 4.7:1, white on the primary button 12.6:1.
- **The structure follows it too**: a dark utility bar (note left, theme toggle
  and language select right) inside the `header` landmark; a white masthead
  with the brand and a lavender nav strip whose active item is a white pill; a
  grey rounded hero with a serif title and a pill search box; a **Start here**
  lavender panel with four white 12px service cards (icon, title, one line,
  round arrow) and a row of three — Amigo assistant, How it works, and a mint
  "Need help? Help & FAQ" card; **Today**, **Explore by subject** and
  **Popular right now** in the same card system; a green numbers band (22
  published articles, 117 languages, 0 analytics scripts); **Go beyond the
  article**; the crawlable article index; the footer.
- **New sheet `assets/css/home-uidai.css`**, loaded by `index.html` only and
  scoped to `body.home-uidai`, so no other page changes. `renderHome()` in
  `assets/js/reconstruction/app.js` renders the same structure and the static
  HTML carries it for a reader without JavaScript. The dark theme has its own
  token block and was rendered and read.
- `docs/DESIGN.md`'s stylesheet table and the README layout tree list the new
  sheet; `scripts/stamp-build.mjs` classifies it (kept separate, after
  `reconstruction.css`).

### Fixed — the 28 December deep audit

A fresh clone was read in four passes (Pages Functions, the Amigo frontend,
the CI and the optional Worker, the shipped content and SEO files). The full
record is `docs/AUDIT-2026-12-28.md`.

- **The Workers AI stream had no deadline after its first byte.** Each read now
  gets what is left of the same `STREAM_TIMEOUT_MS` budget the OpenRouter
  stream is aborted on (`functions/api/chat.js`).
- **Wikidata property labels were sliced off.** 54 property IDs were
  concatenated with the entities and cut to 50, so P569 (date of birth), P570,
  P1082 and P1412 came back unlabelled and the raw `P569` was written into the
  evidence. `PROPERTY_PRIORITY` (36) is requested beside the entities (≤5)
  now (`functions/api/research.js`).
- **A 4 KiB body cap refused 1,800-character Devanagari image prompts** with
  413 — the real ceiling was ~1,361 characters. `MAX_BODY_BYTES = MAX_PROMPT *
  4 + 1024` (`functions/api/image.js`).
- **`readJsonLimited` threw on a client abort** although its comment says it
  never throws for a client's input; the rejection became a 500. The read loop
  catches and the endpoint answers 400 (`functions/api/_http.js`). "Workers AI
  is not bound" is an exposed configuration error on both paths.
- **A reply that landed after the reader switched chats** was pushed and saved
  into the chat that was current at the end — `openChat` has a `busy` guard
  now (`amigo/app.js`).
- **Read-aloud repeated the answer**: the stream hands over the whole answer so
  far and the voice stream appends what it is given; only the new tail is
  pushed now.
- **`wantsImage` hijacked factual questions** ("Who took the photo of the Taj
  Mahal?") into image generation, and **`routeSkill` matched `ui`/`ux` inside
  ordinary words** (build, guide, quick) — both anchored.
- **Citation markers, the tool menu, IME Enter, the attachment chip, the
  attachment read, the no-model label, the auto-title order and a doubled
  announcement** — the frontend's smaller defects, fixed together.
- **1,802 image URLs on the 23 article files carried the Wikimedia API's
  `?utm_source=…` query**, and 21 cards in `articles/index.html` were
  double-escaped. Stripped in the pages and in `scripts/gen_articles.py`;
  `test/seo-indexing.test.mjs` holds it.
- **The site said the repository is private** (llms.txt, site-knowledge.js,
  pages.js, README, CONTRIBUTING, SECURITY); it is public. Rewritten to name
  `github.com/quietdune/veridellindo`, and the tests updated with it. Every
  link to `github.com/galeoindus` is a 404 — the account was renamed to
  `quietdune` — and now points there.
- **The home language selector offered eleven languages** while
  `CONTENT_LANGS` and the research desk offer twelve: Sanskrit was unreachable
  from the front page. Added, with a test that compares the two lists.
- **The sitemap's Chandrayaan-2 caption stopped at `Chandra,`** — `metaContent`
  ended a single-quoted attribute at the double quote inside it. The reader is
  attribute-aware and captions clip at a sentence or word boundary. The release
  workflow's index job regenerates the sitemap now, so `<lastmod>` no longer
  lags a release.
- `CHANGELOG.md` carried a second copy of its own intro paragraph; `.assetsignore`
  missed `.gitattributes` and `.nvmrc`; `Ãyurveda` in the Ayurveda references;
  README said "452 tests"; `docs/QUALITY.md` named 7.1.48 as current.
- The tooling's own statements: `release.mjs`'s usage omitted `--confirm`,
  two browser checks said "not part of CI", `gen-sitemap.mjs` claimed
  `<xhtml:link>` alternates it never emits, `weekly-audit.mjs` claimed an
  orphan-page check it does not have, `axe-audit.mjs` said "every page" and
  audits 16 of 31, two checks ignored `BASE`, `deploy.yml` cancelled an
  in-flight publish and its create step ended in `|| true` (which
  `scripts/deploy.mjs` documents as the bug it fixed), `indexnow.yml`'s header
  said it never fails the build, and `health-check.mjs` read ids and
  `rel="canonical"` in one quoting style only.
- `test/runtime-policy.test.mjs` said `release.yml` never sets up Node — it
  does, and the pin list now includes it.

## 7.1.50 — 2026-12-27

### Fixed — the red CI, the invalid release workflow and the blocked source logos

The 7.1.49 merge left `main` red on three checks and published no GitHub
Release. This release closes all three and adds a test for each.

- **Nine article titles ran past the 70-character limit `health-check.mjs`
  enforces**, so `npm run doctor` failed on the `health` check. Ayurveda,
  Climate change, Indian independence movement, Mahatma Gandhi, Periodic
  table, Photosynthesis, Solar System, Unified Payments Interface and World
  Wide Web now carry shorter descriptions in `<title>`, `og:title` and
  `twitter:title` alike. 7.1.49 had written the descriptive titles into the 22
  HTML files by hand and `scripts/gen_articles.py` still emitted
  `<title>{title} — Veridellindo</title>`, so a regeneration would have
  reverted them: the generator now has `seo_title()` and a `TITLE_SUFFIX` map.
  `test/seo-indexing.test.mjs` pins the length and that the three tags agree.
- **`#/sources` fetched 17 brand marks from `cdn.simpleicons.org`**, which
  answers `Cross-Origin-Resource-Policy: same-origin`, so the browser refused
  every one and the site-wide smoke check reported
  `ERR_BLOCKED_BY_RESPONSE.NotSameOrigin`. The twelve missing Simple Icons
  SVGs (CC0 1.0) now ship in `assets/img/credits/`, the two pages point at
  them, and the host is out of both CSP copies. `test/source-logos.test.mjs`
  holds it.
- **`.github/workflows/release.yml` was not a valid workflow file.** It put
  `permissions` on the `create-pull-request` step; that key is workflow- or
  job-level only, so GitHub refused to load the file, every run failed at 0 s
  and no Release or tag was created for v7.1.49. The workflow is two jobs now
  — `publish` (`contents: write`) and `index` (`contents: write`,
  `pull-requests: write`). The missing v7.1.49 tag and Release were created at
  its release commit `25b14d90`.
- **`RELEASES.md` was one version behind** (the index job that writes it never
  ran) — regenerated.
- **README's layout tree named `assets/css/visual-consistency.css`**, deleted
  in 7.1.8, and described `assets/css/design/` as more than `tokens.css`; the
  release line still said 7.1.48 and 18 December.
- The sitemap's `<lastmod>` was a release behind and is regenerated by the
  release stamp.

Record: `docs/AUDIT-2026-12-27.md`. Left for the owner: code scanning is not
enabled in the repository settings, so the CodeQL workflow fails on every push;
the `[Unreleased]` block below is ~750 lines of notes for releases already
shipped; five documents still call the repository private.

## 7.1.49 — 2026-12-26

### Fixed — the indexing audit: every article linked, every article distinct

The technical SEO and Google indexing audit of 26 December found the pages
indexable but weakly linked and thinly distinct. This release closes the
technical half.

- **No article linked to another article.** The article-frame rewrite dropped
  the generator's "Related topics" grid, so all 22 pages were linked from
  nothing but `/articles/` and the home page. Each article now ends with a
  "Related articles" list of three siblings from its own subject group, as
  ordinary `/articles/<Slug>/` anchors. `scripts/article_frame.py` adds the
  block in place (it never rebuilds a framed `<main>`: a rebuild of the Periodic
  table's nested tables lost 14,000 words), and `--check` covers it.
- **11,841 in-body links pointed at `/#/article/...`.** A fragment is the home
  page to a crawler. The 32 links whose target is a page this site publishes now
  go to `/articles/<Slug>/`; the rest are unchanged.
- **The topics and questions hubs linked to no article at all.** `/topics/` now
  lists the published articles under each category, and `/questions/` links the
  five questions that have an article behind them.
- **The article head read like a cut-off sentence.** Titles were "Taj Mahal —
  Veridellindo"; they are now "Taj Mahal — Marble mausoleum in Agra, India |
  Veridellindo". Descriptions ended in "…" mid-sentence; where a whole sentence
  fits in 158 characters it is used, and the clipped fallback stays otherwise.
- **Each article carries a short original editorial note.** "Why this matters"
  (scripts/editorial-notes.json) is Veridellindo's own paragraph, not copied
  from the Wikimedia source — the audit's duplicate-content finding.
- **Sitemap:** `<lastmod>` was 18 December on pages last changed on the 21st
  (regenerated from git), and `<image:loc>` carried the Wikimedia API's
  `?utm_source=…` tracking query, now stripped.
- A 404 already returns a real 404 with `noindex`, `_headers` carries no
  `noindex`, and every page has a self-canonical and `index,follow` — checked,
  no change needed.

## [Unreleased]


### Fixed — OpenRouter is tried first, and Workers AI answers when it fails

- **Auto answered with an error instead of falling back.** `resolveTextProvider`
  picked OpenRouter when `OPENROUTER_API_KEY` existed and a failing OpenRouter
  call (a 429, a timeout) ended the turn as a 503 while the `AI` binding sat
  unused. `functions/api/_ai.js` now has `textProviderChain(env, requested)`:
  auto is `['openrouter', 'workers-ai']`, an explicit choice is that provider
  alone. Both `runTextCompletion` and the `/api/chat` streaming path walk the
  chain, and the response carries `fallbackReason` when Workers AI answered
  instead. A stream that already sent text is not restarted on the other
  provider — a failure after the first delta is still an error.
- **The non-streaming Workers AI path skipped the model allowlist and the
  vision model.** `runOnce` called `runTextCompletion` with the client's model
  string for `provider: 'workers-ai'`, so a model outside `WORKERS_MODELS` was
  sent to `env.AI.run` and an image request still used Gemma 4 instead of
  `@cf/meta/llama-4-scout-17b-16e-instruct`. That path now goes through the
  endpoint's own `runWorkersAI`/`pickModel`, as the streaming path already did.
- **Docs and copy said failures never switch providers.** `README.md`,
  `docs/MAINTENANCE.md` (which also named a `pickProvider` that does not
  exist), `docs/AMIGO.md` and the Amigo engine hint now describe the chain and
  the fallback.

### Fixed — jsdom 31 landed, and the Node floor it needs did not

- **PR #7 merged jsdom 29.1.1 → 31.3.0 into main and the suite went red.**
  `test/engines.test.mjs` compares `engines.node` against jsdom's own range, and
  jsdom 31 accepts `^22.22.2 || ^24.15.0 || >=26.0.0`; the repository still
  declared `^22.13.0 || >=24.0.0`, and `test/runtime-policy.test.mjs` pins that
  literal. The range is now jsdom's, in `package.json`, `package-lock.json`,
  `README.md`, `docs/MAINTENANCE.md` and the two tests. `node --test` on Node
  24.19.0: 452 pass, 0 fail.
- **Four versions in the release index had no tag**: 6.10.54, 6.10.67, 6.11.0
  and 6.12.0 — each arrived in a commit that did other work, so no `release:`
  subject existed to tag. They are tagged at the commit that sets their version
  in `package.json`, which is the same commit the index row names.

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
- **Four design skills, vendored with their licences:** `heydamir/unslop`
  (CC BY 4.0), `jakob-meyer/unaverage` (Apache-2.0), `plugin87/ux-ui-agent-skills`
  (MIT, six skills and four rule files), `oil-oil/oil-ui` (MIT). Text only — no
  images, no build scripts, no browser automation. `.agents/skills/INSTALL.md`
  records what each one contributes and what was deliberately left out.
- `docs/DESIGN.md` now carries the measured ramp, the type and spacing scales
  and the rules the direction sets, so a later change cannot undo it by accident.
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
- **IndexNow.** A key file at the site root and `scripts/indexnow.mjs`, run by
  the `indexnow` workflow after a push to main, tell Bing (and every other
  IndexNow engine) which URLs changed. Importing the property from Search
  Console covers ownership and the sitemap, but not IndexNow.

### Changed

- **The enhancement report's three changes are in.** The homepage editorial grid
  is one column at every width, so Article of the Day is always first and
  Picture of the Day follows it — the alternating card tint no longer applies to
  those two panels, and the duplicated mobile overrides are gone. The share card
  is redrawn on a light indigo-to-white-to-teal field with a white logo tile and
  a navy wordmark, and `meta.js` stamps the build fingerprint onto the social
  image URL so a preview consumer can tell the new card from a cached one. The
  Amigo page's image description now says light indigo and teal, which is what
  the card actually is.
- **Article responses survive a page reload.** `api.js` keeps full article
  responses in Cache Storage under `veridellindo-wiki-articles-v1`, expiring
  after the same hour the in-memory cache uses and bounded to 12 entries with
  oldest-first eviction. A reload restores the response into memory instead of
  asking Wikimedia again; private mode, a missing Cache Storage or a quota
  failure all fall back to the memory-and-network path without an error. Two new
  tests hold it: `test/article-cache.test.mjs` loads the module twice to model a
  reload, and `test/home-editorial-stack.test.mjs` holds the daily-feature order.

- **The daily featured card looks the same on a laptop as on a phone.** On a wide
  screen it put a cropped thumbnail beside the copy while a phone put the whole
  photograph above it, so one story read as two designs and the desktop card
  left a block of empty space under the button. It is the phone arrangement at
  every width now: the picture at its own proportions across the card, the
  kicker, title, extract and link beneath it. The picture-of-the-day card keeps
  its own crop, which is a photograph, not an article.

- **The mark is the supplied vector, adopted as it arrived.** The logo package
  ships `logo.svg` — two paths in `#1E3BB0` and `#F59E11`, exactly two-fold
  symmetric — so the repository now carries that file as its master
  (`assets/img/brand/logo-vector.svg`) instead of tracing a JPEG. Nothing is
  recoloured: the previous pipeline compressed both colours into a luminance
  band to clear 3:1 on white and on the dark page, and that band is what made
  the amber read as brown. `scripts/brand-assets.mjs` renders every raster from
  this vector at its own size, and `docs/DESIGN.md` states the measured
  contrast as it actually is — blue 9.1:1 on white and 2.1:1 on dark, amber the
  reverse — with the dark theme lifting the artwork by one filter. The JPEG
  source, the tracer and the raster-master builder are gone; there is one
  master and one producer.

- **The mark is drawn, not sampled.** The artwork arrived as a JPEG, so every
  edge carried a two-pixel blend of ink and background and every PNG below it
  was a resample of that blur — which is why the logo looked soft on a large
  screen and worse when zoomed. `scripts/build-brand-vector.py` traces the two
  figures into one filled path each (two masks, blurred and re-thresholded so
  the tracer follows a curve rather than 2,048 one-pixel steps), and
  `scripts/brand-assets.mjs` now renders every raster from that vector at its
  own size. The header loads `logo-vector.svg` itself, so it stays sharp at any
  zoom; the two SVG wrappers carry paths instead of a base64 bitmap.
- **The mark is bigger where it identifies the site.** The header box goes from
  44px to 52px (38/42px on narrow screens), the lockup to 48px, and the dark
  theme lift drops from 1.9 to 1.15 — the traced colours already clear 3:1 on
  the dark page, so the old lift only washed the amber out.
- **A missing photograph is no longer the size of the photograph.** The
  popular-article card had no `.card-thumb` rule at all and its `article-card`
  counterpart used `object-fit: cover`, so the mark that stands in for a
  Wikimedia thumbnail filled the whole 16:9 well and read as a giant logo. A
  stand-in now keeps mark size on the card's own tint, and the picture well is
  a fixed frame in both card systems.
- **Release tags cover the releases.** 113 versions were in the index and on no
  tag, so most of the Releases page links resolved to nothing. Every release
  commit now carries its version tag, starting at `v6.0.0` — the first release
  cut in this repository — and the index says where the tags start and which
  names the project has carried, including the owner's record of *Galeo Indus*.

- **The mark is the blue-and-amber figure pair, and the accent follows it.**
  The supplied artwork replaces the crossed knot everywhere the identity
  appears: the header lockup, every assistant launcher, the favicon set and the
  `.ico`, the 180/192/384/512 PNG ladder, the maskable app icon, both
  self-contained SVG wrappers and the social card — all regenerated from one
  master by `scripts/brand-assets.mjs`, so no two surfaces can drift apart
  again. The artwork now travels with the repository (`logo-source.jpg`) and
  `scripts/build-brand-master.py` takes its path as an argument instead of
  reading a scratch file that only existed on one machine; it also drops the
  corner sparkle the drawing tool left in the artwork, which a bare area test
  had let through and which would have been baked into the 48px favicon. The
  warm accent in `tokens.css`, `reconstruction.css` and `brand-refresh.css`
  moves from teal to amber, measured: `#b45309` is 5.0:1 on white and 4.7:1 on
  the page, `#f0b45e` is 9.6:1 on the dark page.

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
- **The fox.** Amigo's origami character is gone from every page, the chat
  header, the sidebar rows, the welcome, the waiting bubble, the error line and
  the signature on each reply. The nine pose PNGs, `assets/js/mascot.js` and the
  tests that pinned the artwork were deleted with it, and a test now fails if a
  page, a stylesheet or the chat loads it again. The site's own hexagon marks
  the assistant instead, at 22px in a launcher and 26px in the chat header.

### Fixed

- **A Python wheel was shipped with the site.** `pip download` once ran inside
  the repository root, and `vtracer-1.0.0-…whl` (1.2 MB) was committed and
  published with everything else — a build artefact, not source, fetchable from
  the site. Removed, and `*.whl`/`*.zip` are in `.gitignore` and `.assetsignore`
  so a stray download cannot be published again.
- **Dead CSS removed rather than left to mislead.** Seventeen classes had rules
  but no markup and no script: `.toc-rail`, `.topic-block`, `.status-dot`,
  `.site-link`, `.brand-lockup`, `.browse-row`, `.credit-stat`, `.support-card`,
  `.hero-card`, `.page-note`, `.reference-back`, `.static-article-layout`,
  `.header-tool-link` (its last user, the duplicate "Ask Amigo", went two
  releases ago), `.chat-top`, `.credit-fact-grid`, `.credit-stat-row` and
  `.support-section`. The rules are gone from `reconstruction.css`,
  `research-desk.css` and `research-chat.css`, and the bundle is rebuilt.

- **The version no longer moves on its own, and cannot be made to.** The
  automatic patch bump was already off; it is now locked. `scripts/release.mjs`
  refuses to run without an explicit `--confirm`, and `test/version-lock.test.mjs`
  fails the build if any workflow step calls the release script or `npm version`,
  or if the version in `package.json` has no changelog note explaining it. The
  published version is the one a person wrote down, in the commit that carries
  the change.
- **CI was red because of the heading I removed.** Dropping the duplicate
  `sr-only` h2 on `/how-it-works/` left the page jumping from h1 to h3, and the
  health check caught it on the next push — which is the check doing its job.
  The four steps are h2 now, and their style follows them.
- **Search Console: the sitemap was submitted but never fetched.** Every URL in
  `sitemap.xml` matches a page on disk (30 of 30, nothing missing, nothing
  stale), `robots.txt` allows everything and names the sitemap, and each article
  carries `index, follow` with a self-referencing canonical. What Search Console
  reported was `isPending` on a sitemap submitted on 16 December, and
  "URL is unknown to Google" for `/articles/`, `/topics/`, `/questions/` and
  `/how-it-works/` — discovery, not a defect in the markup. The sitemap has been
  resubmitted, and the pages are linked from the home page and the footer so a
  crawl has a path to them.

- **Twenty-eight selectors that were declared twice in the base stylesheet are
  declared once.** `reconstruction.css` grew by accretion: `.result-row` was
  written nine times, `.browse-row` and the credits cards eight, `.panel` and
  `.q-card` six. Each rewrite silently overrode the one before it, so reading
  the file told you nothing about what a card actually looked like. The
  declarations are merged in place — later value wins, property order kept — and
  the result was checked against the rendered page, not just the parser.

- **The second half of the duplicate audit.** The research desk kept its query
  composer dock on every view, so Reading list and Recent searches showed two
  search boxes side by side; the dock now belongs to the search view. The
  selection toolbar repeated the rail's Compare and Clear — it keeps Export.
  A whole dead topbar generation (`.topbar`, `.brand-copy`, `.status-dot`,
  `.site-link`) came out of `research-desk.css`, along with the two enhance
  hooks that queried it and always got null.
- **The article toolbar was styled twice.** It carries `article-actions` for the
  scripts, and the `.article-actions` rule set fought the `.article-toolbar` one
  over margin, gap and radius — which is why the Translate button never matched
  its neighbours. The generic rule is scoped with `:not(.article-toolbar)` now,
  and Translate is inserted before the statistics line instead of after it.
- **Translating an article cloned the page, not the article.** `.article-content`
  also holds the contents panel, so one translation produced a second 47-link
  TOC and a second set of ids (`article-top`, `references`, `ref-1…ref-225`).
  Only `.article-document` is cloned, and ids stay with the original so a
  translated citation still lands on the one reference list.
- **Dead code that read as features.** The `[data-cite]`, `[data-share]` and
  `[data-print]` handlers in `article-tools.js` were bound to controls no page
  contains; the alt-dedupe in `article-points.js` ran on `.prose`, a class these
  pages do not use. Both removed or repointed.
- **Smaller duplicates across the static pages.** The inline "Feedback" link
  repeated the button below it; "Sources & attribution" was a body button and a
  footer link on the same screen; an `sr-only` h2 repeated the h1 on three
  pages; eight question cards split five-to-three between search and ask with
  nothing saying which did what, and now all ask; the 404's "Search" link went
  to the home view rather than to search; the dead `has-bottom-nav` class is
  gone from 26 pages. `brand-refresh.css` also carried a `:root` block that
  never won a single declaration — removed rather than left to mislead.

- **The duplicates the audits found, removed at the source.** Five read-only
  audits (help/info pages, the research desk, the 22 article pages, the global
  chrome, and the CSS/JS) found the same fault in every corner: one action,
  several doors. This pass closes the ones a reader meets first — the "Search"
  button that repeated the field's own label and submitted to nothing; the
  two-item tab strip that repeated the contents panel; the header's second
  "Ask Amigo" beside a nav that already had Amigo; "Topics" pointing at two
  different pages; the header nav and the bottom dock both on screen from 561
  to 820px, with the launcher painted over the dock; the research rail's
  "New search" tripled into the results and library rows; a dead second
  honesty note; and a magnifier drawn twice in the same search box. The
  article search field now routes to the site's own search instead of
  reloading the article, and `gen_articles.py` and `article_frame.py` no longer
  re-add what the pages had removed.

- **An article page offered the same action more than once.** "Ask Amigo"
  appeared in the header, again in the article toolbar, and a third time as the
  floating launcher — three doors to one room, on all 22 published articles. The
  toolbar copy is gone (it belongs to Save, Read on Wikipedia and the metadata
  line), the header keeps one, and the floating launcher stands down below
  760px where the bottom navigation already has an Amigo tab and the button was
  sitting on top of the first picture.
- **A missing picture's stand-in had been cut down to a speck.** The mark that
  replaces a Wikimedia thumbnail that never arrives was 46px in a 400px card,
  which read as a rendering fault rather than a deliberate placeholder. It is
  72px in the card system and 10% padding in the article-card well now.

- **The card rhythm was uneven and the label sat at the wrong edge.** Measured
  on a 390px screen: the role chip was pushed to the card's right edge above the
  name, so it read as a stray badge; the gap under the name was 27px while the
  gap above the licence was 12px; and the text column began a few pixels below
  the tile's top edge. The chip hugs the same left edge as the name, the column
  has one 6px rhythm (4px on a phone), the licence and the link have their own
  measured margins, and the text starts level with the tile.
- **The marks on Credits & sources sat at a different height on every card.**
  The mark shared one flex row with the role chip, so a chip that wrapped on a
  long label pushed that card's mark down while its neighbours stayed up; the
  cards also had no shared column, so the text started wherever the mark ended.
  The mark is a direct child of the card now and the text is one column beside
  it: a 48px square tile on the left (40px on a phone), the chip, the name, the
  description, the licence and the link stacked in one column, on one left edge,
  in every card on both pages.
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
- **The new frame leaned left and the article reader was redrawn.** The
  composition filled the window with the rails pinned to its edges, so the
  reading column sat off centre on a wide screen. The whole frame is one
  centred column now, and the hero, the composer and the card grids sit
  centred inside it. The article reader is excluded from the design layer
  entirely: its spread, its type, its heading rules and its links are the ones
  it had before.
- **The answer-depth label collided with its first chip.** The label is on the
  chips' centre line with a gap of its own.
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

- **A `lang` from the URL hash could name the host.** `#/article/Foo?lang=…`
  put its value straight into `https://{lang}.wikipedia.org/…`, so a `?` in it
  ended the authority: `https://evil.com?.wikipedia.org/wiki/Foo` parses with
  the host `evil.com`, which made the reader's "Read on Wikipedia" button an
  open redirect on this origin. Both `assets/js/reconstruction/app.js` and
  `assets/js/api.js` now validate the code against `^[a-z]{2,3}(-[a-z0-9]+)*$`
  before it can reach a hostname, and fall back to the current language.
- **The image endpoint echoed the provider's error text.** `amigo-worker`'s
  `/v1/images/generations` returned `error.message` verbatim, which carries the
  account id, the internal model id and the request id. It now returns a fixed
  sentence and logs the detail, as the Pages functions already did.
- **`robots.txt` blocked the site's own data.** `Disallow: /*.json$` covered
  `/assets/data/library.json`, which `amigo/app.js` fetches to build the
  assistant's site knowledge. Only `/package.json` and `/package-lock.json` are
  kept out now.
- **Two declaration blocks in `research-desk.css` had no selector**, so every
  browser dropped them. Removed, in the sheet and in the bundle it was built
  into.
- **`body.dark body.dark` could never match**, so the search placeholder kept
  its default colour in dark mode. It is `body.dark` again.
- **`grid-column:auto !important` on the credits group beat the `grid-column:2`
  set on its own members**, so the two-column credit card never rendered while
  the test that checks `grid-template-columns` passed. The `!important` is gone.
- **`.assetsignore` excluded `.dev.vars.example` but not `.dev.vars`.** The
  deploy publishes the repository root, so a local deploy with a populated
  `.dev.vars` published its keys. `.dev.vars`, `.dev.vars.*`, `.env` and
  `.env.*` are excluded now.
- **`/topics/` wrapped `<h3>` and `<p>` inside a `<span>`** on all eight cards,
  which no browser may honour and no parser reports. They are `<div>`s now.
- **Five pieces of help copy described controls that do not exist**: an `EN`
  button, a `हिं` interface-language button, an `R` shortcut, a "Bookmarks"
  button in an action row labelled "Save", and a sentence that ended at "use.".
  `how-it-works` also said chat "searches the web" (it queries Wikimedia only)
  and named a pageviews API the site never calls.
- **`THIRD-PARTY-NOTICES.md` claimed no third-party JavaScript ran at runtime**
  while `rank.js` loads transformers.js and `amigo/app.js` loads pdf.js, both
  from a CDN. Both are listed now, with their licences.
- `release.yml` moved from `actions/checkout@v4` to `v7`, like the other seven
  workflows. `articles/DNA/` no longer ships a raw `{{{class}}}` template
  parameter. `/amigo/` gained the `robots` meta the other thirty pages carry,
  `role="group"` on the suggestion grid, and an engine-status element that is
  empty until the app fills it.

### Fixed — the release record had holes, and five pages missed the cache policy

- **Eleven releases were published with no changelog section, and their GitHub
  Releases said "no functional change beyond the build stamp".** 7.1.38 to
  7.1.48 each shipped a full write-up in the release commit's own message, but
  the section was never copied into this file, so `release.yml` fell back to
  its automatic-bump note and the Releases page told readers nothing had
  changed. Each version now has its section here, written from its release
  commit (nothing retyped), and the same text is on the Release. 7.1.32 and
  7.1.27 — automatic patch bumps with no write-up of their own — carry the
  commit list `release-index.mjs --notes` generates for them. The preamble's
  claim that every version in the index has a section is true now; it names
  the 3.0.0–5.34 history table as the one exception.
- **The [Unreleased] section had two `### Fixed` headings.** The second is
  gone; its list runs on under the first.
- **Five document routes were missing two of the three cache headers.**
  `/topics/`, `/questions/`, `/help/`, `/how-it-works/` and `/research/` had
  `Cache-Control: no-cache` but not `CDN-Cache-Control: no-store` or
  `Pragma: no-cache`, which the other three document rules (`/`, `/amigo/`,
  `/articles/*`) carry — so those five alone could be served stale from the
  edge. Added, and `test/security-headers.test.mjs` now fails if any document
  route is missing one of the three.
- **Two dev dependencies were a version behind.** `parse5` 8.1.0 → 8.1.1 (the
  tokenizer and serializer security release jsdom pulls in) and `ws`
  8.23.1 → 8.23.3. Both were open Dependabot pull requests whose CI had never
  run.
- **The optional Worker's lockfile carried six advisories.** `amigo-worker`
  pinned `wrangler` 4.86.0, whose tree brought in vulnerable `sharp`,
  `undici`, `ws` and `esbuild`. `wrangler` is 4.177.0 now and `npm audit` in
  that directory reports 0. The root project audits clean too.

## 7.1.48 — 2026-12-18

### Fixed — deep audit: a shipped wheel out, dead CSS out

A pip download once ran inside the repository root, and a 1.2 MB vtracer wheel
was committed and published with the site. It is removed, and *.whl and *.zip
are in .gitignore and .assetsignore so a stray download cannot be published
again.

Seventeen CSS classes had rules but no markup and no script — toc-rail,
topic-block, status-dot, site-link, brand-lockup, browse-row, credit-stat,
support-card, hero-card, page-note, reference-back, static-article-layout,
header-tool-link, chat-top, credit-fact-grid, credit-stat-row, support-section.
The rules are gone from all three sheets and the bundle is rebuilt.

Audited and found clean: duplicate ids, image alt text, heading order,
aria-labelledby and label targets, internal links, block-inside-p nesting,
target=_blank without noopener, secrets, CSP hosts (the ones outside it are
article citations, not fetches), contrast of every text token (15.7 / 5.6 / 5.0
/ 5.6 on surface), console statements, TODO markers, and runtime console errors
on all ten entry pages. Doctor 6/6, 478 tests pass.

## 7.1.47 — 2026-12-18

### Changed — the enhancement report's changes, applied

Homepage: the editorial grid is one column at every width, so Article of the Day
is always first and Picture of the Day follows. The alternating card tint no
longer applies to those two panels, and the duplicated mobile overrides are
gone.

Share card: redrawn on a light indigo-to-white-to-teal field with a white logo
tile and a navy wordmark; meta.js stamps the build fingerprint onto the social
image URL so a cached preview is distinguishable. Amigo's image description now
says light indigo and teal.

Article reuse: api.js keeps full article responses in Cache Storage
(veridellindo-wiki-articles-v1), one-hour expiry matching the memory TTL,
bounded to 12 entries with oldest-first eviction, and silent fallback in private
mode or on quota failure. Two new tests hold the cache and the daily-feature
order.

Doctor 6/6, 478 tests pass.

## 7.1.46 — 2026-12-17

### Changed — one featured card, the same on a laptop and a phone

The daily featured card put a cropped thumbnail beside the copy on a wide
screen and the whole photograph above it on a phone, so one story read as two
different designs, and the desktop card left a block of empty space under the
button. It is the phone arrangement at every width now: picture across the card
at its own proportions, kicker, title, extract and link beneath it.

The picture-of-the-day card keeps its crop — that is a photograph, not an
article. Doctor: 6 of 6. Tests: 473.

## 7.1.45 — 2026-12-17

### Fixed — the version is locked, and CI's heading failure is fixed

release.mjs refuses to run without an explicit --confirm, and
test/version-lock.test.mjs fails the build if any workflow step calls the
release script or npm version, or if the version has no changelog note. The
published version is the one a person wrote down, in the commit that carries
the change.

CI went red on my own change: removing the duplicate sr-only h2 on
/how-it-works/ left the page jumping h1 -> h3. The four steps are h2 now and
their style follows them. Doctor is green again (6 of 6).

Search Console: every URL in sitemap.xml matches a page on disk (30 of 30),
robots.txt allows everything and names the sitemap, each article carries
index, follow and a self-referencing canonical. What GSC reports is isPending
on a sitemap submitted on 16 December plus 'URL is unknown to Google' for
/articles/, /topics/, /questions/ and /how-it-works/ — discovery, not markup.
The sitemap has been resubmitted.

## 7.1.44 — 2026-12-17

### Fixed — twenty-eight selectors declared twice, declared once

reconstruction.css grew by accretion: .result-row was written nine times,
.browse-row and the credits cards eight, .panel and .q-card six. Each rewrite
overrode the one before it, so the file no longer said what a card looked like.
Declarations are merged in place — later value wins, property order kept — and
the result was checked against the rendered page (home, research, help) and the
470 tests, not just the parser.

Measured and deliberately not changed in this pass: 100 exports nothing imports
(no module is orphaned; pruning per-export is internal and regression-prone),
the five .btn-primary rules (each is a surface-specific variant, not a copy) and
the cascade-layer re-order (moving the base sheet under a layer would let
brand-refresh.css outrank it and repaint the site — a design decision, not a
cleanup).

## 7.1.43 — 2026-12-17

### Fixed — the second half of the duplicate audit

Research: the composer dock held the query form on every view, so Reading list
and Recent searches showed two search boxes side by side — the dock belongs to
the search view now. The selection toolbar repeated the rail's Compare and
Clear and keeps Export. A dead topbar generation and the two enhance hooks that
queried it (always null) are gone.

Articles: the toolbar carries article-actions for the scripts, and that rule
set fought the article-toolbar one over margin, gap and radius, which is why
Translate never matched its neighbours; the generic rule is scoped with
:not(.article-toolbar) and Translate is inserted before the stats line.
Translating cloned .article-content, which holds the contents panel — a second
47-link TOC and a second set of ids. Only .article-document is cloned, ids stay
with the original. The dead data-cite/data-share/data-print handlers and the
.prose selector that never matched are removed or repointed.

Pages: inline Feedback link, the body Sources button beside the footer link, an
sr-only h2 repeating the h1 on three pages, eight question cards split between
search and ask (now all ask), the 404 search link, and the dead has-bottom-nav
class on 26 pages. brand-refresh.css lost a :root block that never won.

## 7.1.42 — 2026-12-17

### Fixed — one door per action, closed at the source

Five read-only audits (help/info pages, the research desk, the 22 article
pages, the global chrome, CSS/JS) found the same fault everywhere: one action
offered from several doors. This pass closes the ones a reader meets first.

Articles: the 'Search' button repeated the field's own label and submitted to
nothing — the form had no action and no handler; it routes to /#/search now.
The two-item tab strip repeated the contents panel and its aria-current never
moved, so it is gone. The endmatter Wikipedia link repeated the toolbar's.
'Read on Wikipedia' stays once.

Chrome: the header's second 'Ask Amigo' is gone beside a nav that already has
Amigo; 'Topics' pointed at two different pages and now always means /topics/;
the header nav and the bottom dock were both on screen from 561 to 820px, with
the launcher painted over the dock's own Amigo tab — below 820px the dock is
the only navigation.

Research: 'New search' was tripled into the results and library rows, and a
dead honesty note was still in the markup. The rail keeps the one button.

Generators: gen_articles.py still emitted the CTAs the pages had dropped, and
article_frame.py still emitted the tab strip, so the next regeneration would
have restored every duplicate. Both templates now match the pages.

## 7.1.41 — 2026-12-17

### Changed — one door to Amigo, and a stand-in you can see

Every article page offered Ask Amigo three times: the header, the article
toolbar and the floating launcher. The toolbar copy is gone, the header keeps
one, and the launcher stands down below 760px where the bottom navigation
already has an Amigo tab and the button sat on top of the first picture.

The mark that stands in for a Wikimedia thumbnail that never arrives had been
cut to 46px in a 400px card; it is 72px in the card system and 10% padding in
the article-card well, so it reads as a placeholder rather than a fault.

## 7.1.40 — 2026-12-17

### Changed — the mark is the supplied vector, adopted as it arrived

The logo package ships logo.svg: two paths in #1E3BB0 and #F59E11, exactly
two-fold symmetric. That file is the master now, kept unchanged — the previous
pipeline traced a JPEG and compressed both colours into a luminance band so the
mark would clear 3:1 on white and on dark, and that band is what made the amber
read as brown.

scripts/brand-assets.mjs renders every raster from the vector at its own size
and takes the wrapper viewBox from the master; the social card's lift drops to
1.1 so the amber stays the brand's amber on navy. The JPEG source, the tracer
and the raster-master builder are gone: one master, one producer.

docs/DESIGN.md now states the measured contrast as it is — blue 9.1:1 on white
and 2.1:1 on dark, amber the reverse — and the dark theme lifts the artwork by
one filter instead of shipping a second file.

## 7.1.39 — 2026-12-17

### Changed — the mark is drawn, not sampled; the stand-in stays small

The artwork arrived as a JPEG, so every edge carried a two-pixel blend and every
PNG below it was a resample of that blur. scripts/build-brand-vector.py traces
the two figures into one filled path each and brand-assets.mjs renders every
raster from that vector at its own size; the header loads the vector itself, so
it stays sharp at any zoom, and both SVG wrappers carry paths instead of a
base64 bitmap.

The header box goes 44px -> 52px (48px lockup), and the dark-theme lift drops
from 1.9 to 1.15 because the traced colours already clear 3:1 on the dark page.

The popular-article card had no .card-thumb rule and its article-card sibling
used object-fit: cover, so the mark standing in for a missing Wikimedia photo
filled the whole 16:9 well. A stand-in keeps mark size now, in both card systems.

113 versions were in the release index and on no tag, so most Releases links
resolved to nothing; every release commit carries its tag now, starting at
v6.0.0, and the index says where the tags start and which names came before.

## 7.1.38 — 2026-12-17

### Changed — the blue-and-amber mark, and the accent follows it

The supplied artwork replaces the crossed knot on every surface that carries
the identity: header lockup, assistant launchers, favicon set and .ico, the
PNG ladder, the maskable app icon, both self-contained SVG wrappers and the
social card — all rebuilt from one master by scripts/brand-assets.mjs.

The artwork now lives in the repository (assets/img/brand/logo-source.jpg) and
scripts/build-brand-master.py takes its path as an argument instead of reading
/scratch/input, which existed on one machine only. It also drops the corner
sparkle the drawing tool left behind: the old 0.2% area rule let that island
through, and it would have been baked into the 48px favicon.

The warm accent moves from teal to amber, measured rather than guessed:
#b45309 is 5.0:1 on white and 4.7:1 on the page; #f0b45e is 9.6:1 on dark.

## 7.1.37 — 2026-12-16

### Fixed — Google had one page of this site, and no way to find the other thirty

Search Console, read directly: the homepage is **submitted and indexed**, last
crawled 7 December. Every other URL — all 22 articles, Amigo, the research desk
— came back **"URL is unknown to Google"**. The sitemap had been submitted and
never downloaded.

The cause was in the markup, not in the index. Articles have two addresses:
`/#/article/Chess` is a hash route inside the app and is not a page to a
crawler; `/articles/Chess/` is the real one. The home page carried **zero**
links to any `/articles/<Title>/` path, and the only page that linked them was
`/articles/`, which is itself only reachable from the footer. The one URL Google
knows was a dead end.

`scripts/home-links.mjs` now writes a `<nav>` of all 22 articles, by their real
paths, into the home page — after `</main>`, because the app re-renders `<main>`
on load and would replace anything static inside it. It is generated from the
articles that exist, so it cannot drift, and `test/identity.test.mjs` fails if
the block disappears or if an article is missing from it.

The sitemap was resubmitted to Search Console as part of this release.

### Validation

- `npm test` — 470 tests, 470 pass. `npm run check`, `npm run doctor` (6/6).
- 62 page-loads — 31 pages in light and dark — through axe-core plus overflow
  and hidden-element checks: 0 problems.
- Search Console: homepage `PASS / Submitted and indexed`, canonical matches,
  robots allowed, fetch successful.

## 7.1.36 — 2026-12-16

### Changed — the mark is the supplied knot

The identity is now the interlocking knot: two crossed loops in blue and teal,
drawn so the rings pass over and under each other. Every surface that carried
the previous mark carries this one — six logo sizes, four favicon sizes,
`favicon.ico` at the root and at `/assets`, both self-contained SVG wrappers,
the maskable app icon and the social card.

**It is tuned for contrast, not just for looks.** As supplied, the artwork runs
from a pale cyan to a deep blue: the pale end vanishes on a white page, the deep
end on a near-black one. `scripts/build-brand-master.py` maps the palette into a
luminance band of 0.083–0.25, which clears the 3:1 non-text threshold on the
page, on pure white, and — lifted by one CSS filter that follows the site's own
theme toggle, not the operating system's — on the dark page. Measured on the
shipped asset: **3.04:1 light, 3.28:1 on white, 3.94:1 dark.**

The social card was rebuilt for the same reason: its field was derived from the
mark's own average colour, which for a blue mark is blue, and the artwork sank
into it. The field is a navy ramp and the mark is lifted on the card.

### Added — the project's history is on the front page now

The repository read as if the project began at v6.0.0. `HISTORY.md` has moved to
the repository root, so it appears in the file list rather than inside `docs/`,
and `README.md` opens with a four-row table: founded 20 October 2026, v3.0.0 on
23 October, the 3.1–5.34 era, and v6.0.0 on 14 November when this repository
began. `llms.txt` carries the same lineage for AI crawlers, and `RELEASES.md`
already opens with it.

Nothing is invented: the 3.0.0 → 5.34 commits are in a previous repository that
answers 404, and every row says so.

### Validation

- `npm test` — 469 tests, 469 pass. `npm run check`, `npm run doctor` (6/6).
- 62 page-loads — all 31 pages in light and dark — audited with axe-core
  (WCAG 2.0/2.1 A and AA) plus overflow and hidden-element checks: **0 problems.**

## 7.1.35 — 2026-12-16

### Fixed — the Stop button was on screen before anything was sent

`#stop` carries `hidden` in the markup and is only revealed while a reply is
streaming. It was visible from the first paint, because `.toolbtn { display:
grid }` is an author rule and `[hidden] { display: none }` is only a
user-agent one — the class won. A single `[hidden] { display: none !important }`
in `reconstruction.css` makes the attribute mean what it says for every element
on the site, not just this button. Measured in the browser: `hidden=true,
display=none` at load, `display=grid` while a reply streams, `none` again after.

### Fixed — the send arrow sat 7.5px right of centre

`.composer #send` carried `padding: 0 20px` — padding for a button with a word
in it. Inside a 44px box that left a 4px content area, the 19px arrow overflowed
it, and the arrow's centre landed 7.5px right of the button's. It is a square
46px box with `place-items: center` and no horizontal padding now; the measured
offset is **0.00px** in both themes.

### Fixed — the dark theme's accent failed WCAG AA

`--amigo-accent` stayed `#2f4bd8` in the dark theme, on a `#111a2e` card: 2.58:1.
axe reported it as a serious `color-contrast` violation on the chat label, and
the same token colours links and small labels across the chat surface. The dark
theme now carries `#8fa3ff`, the same hue lightened to 6.18:1.

### Fixed — links that were distinguishable only by colour

axe's `link-in-text-block` failed on 223 links in the periodic table, and on
links in image captions: the underline rule was scoped to `.wiki-prose`, and the
published article pages carry their body in `.article-page`. Every link inside
an article is underlined now, at full colour rather than the 24%-opacity
underline axe rightly treats as colour-only; the toolbar, tabs, contents rail and
source pill are excluded because they are buttons, not links in a sentence.

### Fixed — fifteen malformed definition lists

Wikipedia writes chemical equations as `<dl><dd>CO2 + 2H2A …</dd></dl>` — a
definition list used as an indent, with no term. axe reports each as a serious
`definition-list` violation across three articles. `scripts/article_frame.py`
converts a `<dl>` that has no `<dt>` into a div (content untouched, existing
indent styling applies) and leaves a real definition list alone.

### Checked — every page, in both themes

62 page-loads — all 31 pages in light and in dark — were audited with axe-core
(WCAG 2.0/2.1 A and AA) and measured for horizontal overflow and for `hidden`
elements that still paint. **0 problems.** The chat flow was driven end to end
against a mocked stream: the send button disables, the Stop button appears,
aborts, and disappears when the answer lands.

### Validation

- `npm run check`, `npm run doctor` (6/6), `npm test` — 469 tests, 469 pass.
- axe across 62 page-loads in two themes — 0 violations.

## 7.1.34 — 2026-12-15

### Removed — thirteen stylesheets that no page loaded (about 470 KB)

`assets/css/` carried twenty-one sheets. Five were fetched: `brand-refresh.css`
and `reconstruction.css` on all 31 pages, the research bundle on one page, the
design tokens on Amigo. The other thirteen — `amigo-ui`, `article-layout`,
`design-system`, `editorial-v7`, `experience`, `mobile`, `polish`,
`preferences`, `refine`, `styles`, `system`, `unslop`, `visual-consistency` —
were loaded by nothing and shipped to the CDN anyway.

They are gone, and so is everything that existed only to hold them up:

- **The build code that injected them.** `scripts/stamp-build.mjs` carried ten
  blocks, each guarded by `!isReconstructed`. Every page links
  `reconstruction.css`, so not one block could fire — dead code guarding dead
  files. What remains is the one sheet a page can genuinely lack, the design
  tokens.
- **Seventeen tests.** `css-ownership.test.mjs` and `visual-consistency.test.mjs`
  were entirely about sheets that no longer exist; the other five lost the
  assertions that read a deleted file and kept the ones that read a live one.
  `css-ownership.test.mjs` was already testing a retired component: it required
  `.searchbar` in `mobile.css`, and the live search field is `.search-box` in
  `reconstruction.css`.
- `docs/DESIGN.md`'s measured table now names eight sheets, not twenty-one.

`unslop.css` was the next design direction and was never wired to a page. If
that direction returns it comes back as a linked sheet with its rules under
test, not as 61 KB sitting on disk.

### Removed — 1.4 MB of vendored agent skills

`.agents/` held two third-party skill packages (81 files) that no build step,
test or page read. They were excluded from the deploy, so they were repository
weight only.

### Removed — three stale handover notes and one unused image

`DEPLOY-RECONSTRUCTION-HI.md`, `QA-REPORT-HI-7.1.0.md` and
`RECONSTRUCTION-NOTES.md` described the 7.1.0 handover, were referenced by
nothing, and duplicated what `docs/AURORA-EDITORIAL-DESIGN-v7.1.0.md`,
`docs/QUALITY.md` and `docs/DESIGN.md` already record — while being 33 releases
out of date. `assets/img/partners/sarvam-wordmark-white.svg` was referenced by
no page.

The repository goes from **432 tracked files and 12 MB to 333 files and 9.3 MB**.

### Validation

- `npm run check`, `npm run doctor` (6/6) — pass.
- `npm test` — 469 tests, 469 pass. The count fell from 486 because the
  seventeen assertions that only read a deleted stylesheet went with it; no
  test covering a live file was removed.
- `npm run check:browser` — 28 views, 0 problems; `axe-audit.mjs` — 0
  violations on all 15 audited pages. The site renders identically, which is
  what deleting files nobody loaded should do.

## 7.1.33 — 2026-12-14

### Removed — the automatic version bump

`.github/workflows/automatic-version-bump.yml` raised the patch number on its
own after every green CI run. The effect was that one change moved the version
**twice**: a push that already carried `release: vX.Y.Z` was followed a minute
later by a second, empty `release: vX.(Y+1) [auto-version]` commit that changed
nothing but the stamp, and published a release with no note and no content. Every
release in this repository since 6.2.0 is one of those pairs.

The workflow is deleted, and `.github/workflows/release.yml` no longer listens
for it. A version is now raised by `npm run release` in the same commit as the
change it describes — which is what the manual releases already did, minus the
second one that arrived afterwards.

Nothing else changes: `release.yml` still publishes the GitHub Release for
whatever version `main` carries, `version.yml` still verifies the stamp on every
push, and a version that already has a Release is still skipped.

### Changed

- `README.md` says how a version is raised now, and why the bot is gone.
- `test/runtime-policy.test.mjs` checks `release.yml` in place of the deleted
  workflow; `.github/dependabot.yml` and `scripts/release-index.mjs` no longer
  name a workflow that does not exist.

### Validation

- `npm test` — 487 tests, 487 pass.
- `npm run check`, `npm run doctor` (6/6), `npm run releases:check`.
- `grep -r automatic-version-bump` over the shipped tree: no hits outside the
  changelog and the release index, which are history.

## 7.1.32 — 2026-12-14

### Changed — an automatic patch release

Cut by the auto-version workflow that ran after a green CI, so it carries no
write-up of its own. The two commits it holds:

- refresh the release index for v7.1.31
- point a withdrawn release at its commit, not a 404

## 7.1.31 — 2026-12-14

### Fixed — the v7.1.30 tag was cut one commit early

The v7.1.30 GitHub Release was created against `main` a moment before its own
commit landed, so its tag points at `e3b6b75b` — the release-index refresh for
7.1.29 — and carries none of the engine correction that version is named for.
The tag cannot be moved: the repository's rules make releases immutable, and a
forced tag push is declined.

This release carries the same correction at the commit that actually contains
it. Nothing else changed. The v7.1.30 notes were corrected in place, and its
body now says which commit its tag landed on.

### Validation

- `npm test` — 487 tests, 487 pass.
- `npm run check`, `npm run doctor` (6/6), `npm run releases:check`.
- `node -p "require('./package.json').engines.node"` → `^22.13.0 || >=24.0.0`.

## 7.1.30 — 2026-12-14

### Fixed — the engine range from 7.1.29 was wrong, and so was the sentence about it

7.1.29 replaced `engines.node` with `^20.19.0 || ^22.13.0 || >=24.0.0` and said
`npm ci --engine-strict` "failed on a machine that runs every check". Both were
wrong.

- **The range reached onto an end-of-life runtime.** Node 20 is EOL, no workflow
  installs it, and `test/runtime-policy.test.mjs` exists to keep it out. Adding
  it back to `engines` invited readers onto a runtime the project does not
  support. The range is `^22.13.0 || >=24.0.0` — `jsdom`'s range without its
  Node 20 line.
- **The sentence described the wrong failure.** `npm ci --engine-strict` still
  fails on this sandbox's Node 20.20.2, and it *should*: that is the policy
  working, not a bug. The defect was narrower and real — the old `>=22.12.0`
  allowed 22.12.0, which `jsdom` rejects.

`test/engines.test.mjs` now derives the expected range from `jsdom` instead of
typing it, and `test/runtime-policy.test.mjs` agrees with it. The 7.1.29 section
above was rewritten in place, because it was published minutes earlier and a
release note that describes a change wrongly is worse than no note; the
published v7.1.29 Release carries the same correction.

### Validation

- `npm test` — 487 tests, 487 pass.
- `npm run check`, `npm run doctor` (6/6), `npm run releases:check`.
- `node -p "require('./package.json').engines.node"` → `^22.13.0 || >=24.0.0`,
  and the same string in `package-lock.json`.

## 7.1.29 — 2026-12-14

### Fixed — 21 accessibility violations on three article pages

`axe` reported `image-redundant-alt` on 21 nodes across
`/articles/Ashoka/`, `/articles/Chess/` and `/articles/Cricket/`: Wikipedia
writes `<img alt="Examples of castling">` inside a figure whose caption reads
exactly that, so a screen reader announces the picture twice. The same pairing
appears in three different markups — `<figure>`/`<figcaption>`, the older
`<div class="thumb">`/`thumbcaption`, and a gallery's `gallerytext` — and with
both quote styles, because a caption containing a double quote makes the source
use `alt='…'`.

`scripts/article_frame.py` now empties the alt of an image whose caption
already says the same words, and marks it `aria-hidden="true"`, which is what
the project's own health check requires of an empty alt. The comparison is
deliberately conservative: whitespace before punctuation and around quotes is
closed up first, because stripping a tag leaves a space behind
(`the Jardin du Luxembourg , Paris`), and nothing else is normalised, so two
different sentences never collapse into a match. It is idempotent — it also
repairs pages that were emptied before the marker existed — so `--check` stays
honest. **21 violations → 0.**

### Fixed — `engines.node` allowed a Node line the test harness rejects

`package.json` declared `>=22.12.0`. `jsdom` — the DOM test harness, and the
narrowest dependency here — supports `^20.19.0 || ^22.13.0 || >=24.0.0`, so the
project allowed **22.12.0, which a dependency the suite runs on does not
support**, and refused the 20.19 line that jsdom still accepts.

The declared range is now `^22.13.0 || >=24.0.0` — jsdom's range with its Node
20 line removed, because Node 20 is end-of-life and no workflow installs it.
`test/engines.test.mjs` derives that expectation from jsdom instead of typing
it, so the question is asked again when jsdom moves; `test/runtime-policy.test.mjs`
keeps its literal in step.

### Checked — the browser suites, which the 7.1.24 entry wrongly said could not run

A headless Chromium is installed here and was reachable all along; the earlier
"no Chrome in this environment" note was wrong, and `docs/QUALITY.md` records
the correction rather than deleting it. Against this tree:

- `axe-audit.mjs` — **0 violations** on all 15 audited pages.
- `check:layout` — six viewports, 320×700 to 1280×800, no problems.
- `check:browser` — 28 views, 0 problems.
- `check:site` — 30 routes clean.
- An independent pass over all 31 pages: canonical and description present
  everywhere, no duplicate titles, descriptions or canonicals, sitemap covers
  all 30 routes, structured data parses on every page with the required fields,
  and all 929 article images carry width and height (no layout shift).

### Validation

- `npm run check`, `npm run doctor` (6/6), `npm test` — 487 tests, 487 pass.
- `npm ci --engine-strict` — the command that failed before this release.
- `npm run check:a11y`, `check:layout`, `check:browser`, `check:site` — all pass.

## 7.1.28 — 2026-12-14

### Changed — the mark is the supplied lotus, not the hexagon

The identity is now the lotus flame inside a ring, taken from the ten colourways
supplied for it. Every surface that carried the hexagonal emblem carries this
one: the 48, 96, 180, 192, 384 and 512px marks, the four favicon sizes, the
`favicon.ico` at the repository root and at `/assets/favicon.ico`, both
self-contained SVG wrappers, the maskable app icon and the social card.

**The colour is chosen, not inherited.** The ten supplied files are red,
orange-pink, gold, two teals, a muted navy, and the violet/blue family. The site
is indigo-blue-cyan-teal, so the master blends the three that belong to it —
violet `#7C3AED` at the head, the site accent `#315ED8` through the body, cyan
`#22B8E6`, teal `#14B8A6` at the base — and leaves the warm ones out. A red or
gold mark would fight every surface the site has.

**The white field is gone, and the edge with it.** The supplied files are JPEGs
on white, so a naive cut-out keeps the antialiased pixels, and those are a blend
of ink and white — the pale fringe that makes a mark look torn out. The new
`scripts/build-brand-master.py` builds the alpha from *how far from white* each
pixel is, then **replaces the colour entirely** with a generated gradient: the
shape comes from the mask and the colour from the gradient, so no sampled white
can survive. A median pass removes the specks JPEG ringing leaves in the field,
the mark is cropped to its own ink and re-centred with a 4% margin, and the
master is resampled to 1024px so the curve is smooth rather than stepped at 48.

**The maskable icon had a blue mark on a blue field.** The old generator took
the mark's average colour as the icon's field, which worked for a multi-colour
hexagon and fails for a blue mark. It is a fixed navy `#0B1220` now — the same
field the social card uses, so the icon and the card read as one identity.

**The plate behind the header mark is gone.** The mark used to sit on a tinted
tile with a neumorphic shadow, because the old artwork had white facets that
needed a background to show against. This mark carries its own colour and its
own transparency, so the tile only washed it out. The 44px box stays — it is the
touch target and the line the wordmark aligns to — with nothing painted in it.

### Added

- `scripts/build-brand-master.py` — the only producer of `logo-master.png`, so
  the mark is reproducible from the supplied artwork instead of being an export
  nobody can re-derive.
- A check in `test/identity.test.mjs` that reads the master's pixels: the four
  corners must be transparent, no opaque near-white pixel may exist anywhere in
  the mark, and the ink must be centred within 1% of the square. That is the
  white field, the fringe and the off-centre mark, held as facts rather than
  looked at once.

### Changed — every description of the mark

`README.md`, `docs/DESIGN.md`, `assets/css/brand-refresh.css`,
`assets/css/visual-consistency.css`, `amigo/app.css`, `amigo/app.js` and
`amigo/redesign.css` described a hexagonal emblem with white facets. They
describe the lotus now. The dated audit and review records in `docs/` are
history and were not rewritten.

### Validation

- `npm run check` — 151 modules parsed, 31 pages audited, 22 article frames.
- `npm test` — 484 tests, 484 pass (483 before this release, 1 new).
- The master was inspected on white, on navy and at 16, 48 and 96px before it
  was accepted: no fringe on either surface, and the 16px tab icon reads as a
  gradient disc with the flame silhouette rather than as noise.

## 7.1.27 — 2026-12-14

### Changed — an automatic patch release

Cut by the auto-version workflow that ran after a green CI, so it carries no
write-up of its own. The one commit it holds: refresh the release index for
v7.1.26.

## 7.1.26 — 2026-12-14

### Fixed — six published versions were missing from the record

`RELEASES.md` and `CHANGELOG.md` both skipped **6.0.0, 6.1.0, 6.10.54, 6.10.67,
6.11.0 and 6.12.0**. They shipped without a `release:` commit — 6.0.0 and 6.1.0
arrived inside the commits that rebuilt the site — and the index only read
`release:` subjects, so a version could ship and leave no row.

The changelog is now what says a version exists, and the commit is read from the
oldest commit that sets `"version": "<v>"` in `package.json`. Nothing is typed by
hand; a version that cannot be tied to a commit is reported instead of guessed.
The index went from 148 to **154 versions**, and every row links to a release
that exists.

### Fixed — the project's history was buried under 147 rows

The `Before this repository` section sat at the bottom of `RELEASES.md`, under
every version row, so anyone opening the file or the Releases tab saw v6.2.0
first and concluded the project began there. It began on 20 October 2026 at
v3.0.0, under the name `indusmova`, then Encyclopaedia Mundi, then Veridell.

That section is the first thing in the file now. `docs/HISTORY.md` carries the
whole lineage and separates what this repository can prove from what is the
owner's record — the 3.0.0 → 5.34 commits are in a repository that answers 404,
and nothing here pretends otherwise. v6.0.0 and v6.1.0 have GitHub Releases of
their own, so the Releases page no longer starts at 6.2.0.

### Fixed — the changelog dropped six curated sections (regression from 7.1.24)

The 7.1.24 rebuild took its version list from `RELEASES.md`. That list was
missing the six versions above, so the rebuild deleted their curated sections
even though the text was in the file it was rebuilding from. Data loss, and it
was introduced by the release that was meant to repair the changelog.

The rebuild now merges the curated sections with the index instead of trusting
either alone.

### Fixed — thirteen stylesheets ship and load nowhere

`assets/css/` holds 21 sheets; the pages link five. `brand-refresh.css` and
`reconstruction.css` on all 31 pages, `bundle-e75b07654a.css` on
`research/index.html`, `design/tokens.css` on `amigo/index.html`. The other
thirteen — about **447 KB** — are fetched by nothing, and are published anyway
because `.assetsignore` does not exclude the folder.

`scripts/stamp-build.mjs` carries ten injection blocks for those sheets, guarded
by `!isReconstructed`. Every page links `reconstruction.css`, so the guard is
true for all 31 and none of the blocks can fire — while their comments said
"Loaded last so it settles every page onto the same system". The code stays,
because the first route without the reconstruction sheet needs it; the comments
now say what is true, and `docs/DESIGN.md` has a measured table naming the five
sheets that load and the thirteen that do not.

### Added

- `docs/HISTORY.md` — the lineage, and the evidence behind each line of it.
- `docs/AUDIT-2026-12-14-DEEP.md` — what this pass checked, what it fixed, and
  what it could not verify.
- GitHub Releases for v6.0.0 and v6.1.0, at their own commits.

### Validation

- `npm run check` — 151 modules parsed, 31 pages audited, 22 article frames.
- `npm test` — 483 tests, 483 pass.
- `npm run doctor` — all 6 checks passed.
- `npm run releases:check` — 154 versions, 0 dead release links, 0 duplicate rows.
- An independent HTML pass over all 31 pages: duplicate ids, missing `alt`,
  unlabelled inputs, `href="#…"` with no target — **0 issues**.

## 7.1.25 — 2026-12-14

### Fixed

- the release index took a heading as a version's note

### Documentation

- refresh the release index for v7.1.24

## 7.1.24 — 2026-12-14

- The `# Changelog` title sat at line 326, in the middle of the file, so the
- `7.0.1` and `7.0.0` were below that title while `7.1.x` was above it, so the
- `6.12.5`, `6.12.0` and `6.11.35` each appeared **four times**, three of the
- Two `[Unreleased]` blocks carried eight repeated `### Fixed` headings between
- **128 of the 146 published versions had no section at all**, including every
- `npm run check` — 151 modules parsed, 31 pages audited, 22 article frames.
- `npm test` — 483 tests, 483 pass (479 before this release, 4 new).
- `npm run doctor` — all 6 checks passed.
- `npm run releases:check` — RELEASES.md is current, 0 dead release links

## 7.1.23 — 2026-12-14

- contain wide article tables
- refresh the release index for v7.1.22
- clear the CodeQL code-scanning alerts in code, not by dismissal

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

## 7.1.17 — 2026-12-13

- Version bump: the build stamp and nothing else.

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

## 7.1.15 — 2026-12-13

- Version bump: the build stamp and nothing else.

## 7.1.14 — 2026-12-13

- Version bump: the build stamp and nothing else.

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

## 7.1.11 — 2026-12-13

- Version bump: the build stamp and nothing else.

## 7.1.10 — 2026-12-13

### Changed
- **Terms of use, Privacy, About and Accessibility are one card each.** They were split into a card per paragraph, which chopped one document into five boxes. The whole text now reads inside a single card, numbered point by point, with a hairline between the points and the cross-links as a footer row inside the same card.
- **A failed picture shows the brand mark at a readable size.** When a Wikimedia image did not arrive, the square logo was dropped into a 16:9 frame with `object-fit: cover`, so it stretched across the whole picture area. It now sits centred at a modest size on the frame's own tint.

### Validation
- Added regressions for the single-card legal document and the fallback mark's sizing; `npm run check` and 529 tests pass.

## 7.1.9 — 2026-12-13

- Version bump: the build stamp and nothing else.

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

## 7.1.7 — 2026-12-13

- remove unstyled legacy docks from public info pages
- remove legacy docks from generated article pages
- keep shared card accents behind content
- clarify project releases and repository structure
- record v7.1.6 project and design improvements
- refresh repository map for current architecture
- cover project history and site-wide card accents
- extend colourful card corners site-wide

## 7.1.6 — 2026-12-13

### Changed
- Extended the shared colourful corner accents from the Credits page to the site's reusable card families, including category, topic, answer, result and source cards.
- Added a repository structure overview to Credits & contributors, describing the browser app, design system, Pages Functions, Amigo, published content, QA tooling and project operations.
- Corrected the contributor timeline to identify v7.1.6 as the current release on 13 December 2026.

### Validation
- Added regression coverage for the current release milestone, repository map and shared card accent selectors.

## 7.1.5 — 2026-12-12

- show open-source project logos in attribution catalogue

## 7.1.4 — 2026-12-12

- correct citation regression assertion
- assert reference id template used by generator
- match actual article reference id generation
- give Wikipedia reference numbers circular badges
- audit Python syntax and declare article generator dependencies

## 7.1.3 — 2026-12-12

- add verified Bing backlink and SEO review

## 7.1.2 — 2026-12-12

- record audit findings and correct provider setup

## 7.1.1 — 2026-12-12

- the old pages take the home page's design
- Amigo's shell takes the home page's canvas, type and controls
- unify page design and restore article history
- restore full-article translation in the reader
- unify the editorial experience across Veridellindo
- add secure OpenRouter text provider
- improve credits, source attribution and site-aware Amigo
- expand Amigo site guide with contributors and licences
- pictures on the home page, and one card rule for the whole site
- the reference numbers stop sitting on the text
- Credits & contributors on the site's own design, not the old one
- Credits gets the layout its renderer needs, and Retry re-runs the search
- the article search works, and Amigo's composer is the home search box
- the reference numbers are numbers again, not zeroes
- align mobile layout and restore homepage semantic shell
- clarify decorative images and remove stale probe script
- expose homepage theme toggle to shared controls
- surface translation setup and provider errors
- restore static reader tools and Amigo site metadata
- translate article image labels without stalling on UI tooltips
- …and 5 more
- align Amigo architecture with shared AI gateway
- correct optional Amigo Worker capabilities
- cover translation provider fallback in browser checks
- explicitly intercept translation provider requests
- resume intercepted translation requests without blocking CDP
- verify browser translation responses are acknowledged
- handle translation CORS preflight requests
- align article library checks and complete favicon set
- align CI with generated research bundle and stable browser fixtures
- match generated stylesheet bundle links correctly
- stub translation responses before browser network dispatch
- keep translation browser fixture focused on article text and structure
- cover secure OpenRouter gateway
- align source registry assertions with multiline filter
- …and 4 more
- Fix article translation completion for image descriptions
- Restore readable contributor cards after global row reset
- Add regression test for contributor text layout
- Correct whitespace preservation in article translation
- Fix reference navigation, image fallbacks and editorial card layout
- Keep article fragment navigation and daily image proportions
- Use Veridellindo branding for unavailable images
- Add searchable subject filters to the generated article library
- Make library card generation deterministic and syntax-safe
- Correct generated library card line endings
- Add client-side Article Library search and filters
- Refresh Article Library layout and responsive filters
- …and 19 more

## 7.1.0 — 2026-12-12

- Introduced a Veridellindo-specific blue, violet and teal visual identity with an aurora-gradient discovery hero.
- Reworked the glass masthead, tactile search controls, colourful subject tiles, article header, contents rail, infoboxes, figures and references.
- Applied responsive layouts for desktop, tablet and mobile while preserving the continuous, uncapped article document flow.
- Kept Google Search Console and Bing Webmaster verification meta tags unchanged, along with Wikimedia API/Cloudflare Functions and Amigo.

## 7.0.1 — 2026-12-11

- Rebuilt the homepage surface hierarchy around white editorial cards with consistent spacing. Question, category, trending and how-it-works items now have individual card boundaries.
- Gave Sources & attribution its own page layout and centered provider marks in fixed, contained logo wells.
- Reworked Credits & contributors cards into a consistent vertical layout: centered marks/avatars, aligned type, matching card heights and predictable spacing.
- Added explicit separation between the final contributor card (Dependabot) and the attribution note below it; removed the cramped divider relationship.
- Preserved Google Search Console and Bing Webmaster Tools verification metadata.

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

## 6.12.57 — 2026-12-10

- apply the rebuilt site snapshot (v6.12.56)

## 6.12.55 — 2026-12-10

- one rhythm inside the credit and source cards

## 6.12.54 — 2026-12-10

- one card shape for credits and sources

## 6.12.53 — 2026-12-10

- remove the rule under everything and rebuild the Amigo shell

## 6.12.52 — 2026-12-10

- drop the credit-card rewrite that stacked the cards

## 6.12.51 — 2026-12-10

- centre the page frame and leave the article reader alone

## 6.12.50 — 2026-12-10

- a new design system, authored for this site

## 6.12.49 — 2026-12-10

- clipped provider logos and open credit sections

## 6.12.48 — 2026-12-10

- one page frame and one card grid across the site

## 6.12.47 — 2026-12-10

- one final visual consistency layer across the site

## 6.12.46 — 2026-12-09

- cards where cards belong, icons on one line, and the defects axe found

## 6.12.45 — 2026-12-09

- a fetched article reads in lines, and the phone opens with the article
- on a phone the picture and the facts follow the lead, not the title

## 6.12.44 — 2026-12-09

- stamp build id 6.12.43-40475c0 across every page
- stamp build id 6.12.43-04cf946
- stamp build id 6.12.43-4525383
- a reading room, in place of the cool-blue dashboard
- rebuild from measurement — new palette, new type, new rhythm

## 6.12.43 — 2026-12-08

- stop allowing hosts the site no longer calls

## 6.12.42 — 2026-12-08

- answers with no model, and a phone layout that stops overlapping
- restamp to the commit that actually shipped

## 6.12.41 — 2026-12-08

- one provider, and a researched answer with numbered sources
- Wikimedia-only research structure, 6.12.40
- audit pass — repair 20 defects, restore the card system, add floating skill cards
- take the floating skill cards off the picture of the day
- the Amigo launcher was broken on five pages; drop 70 unused CSS classes

## 6.12.39 — 2026-12-07

- give every rendered image a real alt attribute

## 6.12.38 — 2026-12-07

- add Bing Webmaster Tools verification tag

## 6.12.37 — 2026-12-07

- add fresh Google Search Console verification tag

## 6.12.36 — 2026-12-07

- remove Google Search Console verification tag

## 6.12.35 — 2026-12-07

- Replace the tree with the 6.12.34 redesign snapshot
- Point the translation check at the article's new reading column

## 6.12.33 — 2026-12-07

- Record the measurements behind the frame, and the research desk's palette

## 6.12.32 — 2026-12-07

- Give the article page Wikipedia's three regions, and fix the surface presets

## 6.12.31 — 2026-12-07

- Remove the morphism system and the card chrome

## 6.12.30 — 2026-12-07

- Article pages: three regions on a desktop, one column on a phone
- Restore article-tools.js (the two red runs), float the figures, widen the phone

## 6.12.29 — 2026-12-07

- The text itself now fills the column, not just the frame

## 6.12.28 — 2026-12-06

- App article view: the same skeleton the picture shows

## 6.12.27 — 2026-12-06

- Apply the 2026-12-06 review: credits, avatars, mobile contents order

## 6.12.26 — 2026-12-06

- App article view: one infobox — picture and facts together, beside the lead

## 6.12.25 — 2026-12-06

- Wikipedia's own skeleton — tabs, infobox, hatnote, ruled sections

## 6.12.24 — 2026-12-06

- The reference-page head and the section rule, on every route

## 6.12.23 — 2026-12-06

- read in the order a reference article is read

## 6.12.22 — 2026-12-06

- One frame for the whole site, not only the article

## 6.12.21 — 2026-12-06

- pictures in a right-hand column, text wrapping beside them

## 6.12.20 — 2026-12-05

- give an article Wikipedia's spread, and take the widget out of it

## 6.12.19 — 2026-12-05

- Fix the accessibility faults axe-core found on every page

## 6.12.18 — 2026-12-05

- Fix a silently failing browser check and upgrade three reference links

## 6.12.17 — 2026-12-05

- Fix missing alt text on every image (Bing sitemap scan: 23 pages)

## 6.12.16 — 2026-12-05

- the picture of the day was on a path Googlebot is forbidden to read

## 6.12.15 — 2026-12-05

- remove the radius declarations that can no longer win

## 6.12.14 — 2026-12-04

- thirty crawlable URLs, and the Search Console diagnosis

## 6.12.13 — 2026-12-04

- one owner for the card face, and the research toast in its own colours

## 6.12.12 — 2026-12-04

- the documentation contradicted the code, and three checks could not fail

## 6.12.11 — 2026-12-04

- contrast and colour defects from the CSS/HTML audit

## 6.12.10 — 2026-12-04

- defects found auditing every file of 6.12.9

## 6.12.9 — 2026-12-03

- remove the code nothing can reach

## 6.12.8 — 2026-12-03

- twelve defects found in a line-by-line audit, and why there is no Rust

## 6.12.7 — 2026-12-03

- the suggestion list ran off the bottom of the window

## 6.12.6 — 2026-12-03

- the type-ahead list was never painted, and two rings were left

## 6.12.5 — 2026-12-03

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

## 6.12.4 — 2026-12-02

- check the live site every six hours, not only when someone pushes
- make the sitemap floor ten URLs, not twenty

## 6.12.3 — 2026-12-02

- fix the name rule and the two settings the App cannot change

## 6.12.2 — 2026-12-02

- restore the space the research heading lost at its line break
- give the 404 page its twitter:title
- correct the naming claim and the tree root in the README
- record the real schedule and Cloudflare access

## 6.12.1 — 2026-12-02

## 6.12.0 — 2026-12-02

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

## 6.11.45 — 2026-12-02

- close the proxy, generator, a11y and dependency gaps the review found

## 6.11.44 — 2026-12-02

- close the crawler and cache holes the review found, and correct the contract
- stop a CDP navigation race from reddening the browser job

## 6.11.43 — 2026-12-02

- every connected account read once a day, and say where the writes stop

## 6.11.42 — 2026-12-02

- answer the mail, do not park a draft

## 6.11.41 — 2026-12-02

- report in the chat, and add Search Console and the inbox to the contract
- say plainly that the dead homepage link is not ours to fix

## 6.11.40 — 2026-12-02

- write the maintenance contract in Hindi, and cover the whole tree and the account
- back to English, and say plainly what the run now covers

## 6.11.39 — 2026-12-01

- write down the maintenance contract the scheduled agent follows

## 6.11.38 — 2026-12-01

- Microsoft Clarity on every page, disclosed and CSP-allowed

## 6.11.37 — 2026-12-01

- four-agent audit — the reported card and 40 more

## 6.11.36 — 2026-12-01

- Version bump: the build stamp and nothing else.

## 6.11.35 — 2026-12-01

### Fixed
- Amigo now preserves attached and generated image payloads in IndexedDB instead of silently dropping images above 250 KB. IndexedDB writes are serialized and awaited; localStorage is a text-only fallback with an explicit warning when media cannot be retained.
- Chat sends and history mutations wait for IndexedDB hydration, preventing an early send from overwriting older saved conversations. Legacy history is removed only after a successful full-fidelity migration.
- The Pages chat endpoint now accepts image-bearing requests under an 8 MiB body ceiling, validates base64 image URLs, and enforces four images / 5 MiB of combined image context. The client sends newest images first and keeps older images in the transcript without resending them indefinitely.
- The standalone Amigo Worker now prunes/evicts individual caller records rather than clearing every caller's rate-limit history when its map grows.
- Added regression tests for image persistence/fallback, history hydration and awaited writes, larger chat image payloads, image bounds, and Worker throttle-map eviction.

The full finding-by-finding report for this release is
[`docs/AUDIT-2026-12-01-6.11.35.md`](docs/AUDIT-2026-12-01-6.11.35.md).

## 6.11.34 — 2026-12-01

- apply the 1 December audit

## 6.11.33 — 2026-11-30

- send a real Retry-After on every rate-limited endpoint
- sharp 0.35.6, ws 8.23.1
- cancel a superseded run instead of proving an older commit

## 6.11.32 — 2026-11-30

- a spoken Amigo — sentence streaming, prosody and a model slot

## 6.11.31 — 2026-11-30

- drop the non-standard LLMs-Txt directive from robots.txt

## 6.11.30 — 2026-11-30

- keep the section heading, give it its own text
- five-pass whole-repository review, with the fixes it found

## 6.11.29 — 2026-11-30

- A/B test card threw on Calculate and never reached the model

## 6.11.28 — 2026-11-30

- make the browser checks deterministic, and finish the dialog work

## 6.11.27 — 2026-11-29

- a deleted chat stays deleted, and Wikimedia is read through /api/wiki everywhere
- fall back to the source when the reader is not deployed
- a preview's /api 404 is not a page fault

## 6.11.26 — 2026-11-29

- remove the fox everywhere, and read Wikimedia through /api/wiki first

## 6.11.25 — 2026-11-29

- drop the temporary probe; the proxy answers Wikimedia again

## 6.11.24 — 2026-11-29

- the proxy must name itself, or Wikimedia refuses it
- a preview has no Functions, and the smoke test counted their absence as a fault
- temporary probe on /api/wiki to read the upstream status

## 6.11.23 — 2026-11-29

- read Wikimedia through our own origin so Google can render the pages
- white-on-white on the pressed control, and six more contrast faults
- read the source first, use /api/wiki only when it refuses the client

## 6.11.22 — 2026-11-29

- seven findings from the client audit, and the safe-URL guard

## 6.11.21 — 2026-11-29

- Amigo, the origami fox, in the chat and in the launcher

## 6.11.20 — 2026-11-29

- the four things the audit left open

## 6.11.19 — 2026-11-29

- the skip link, the link colour, and four guards that could not see
- the translate check depended on a picture that does not exist

## 6.11.18 — 2026-11-29

- picture of the day, and the defects a four-way audit found

## 6.11.17 — 2026-11-29

- the saved-chat row and the footer wordmark were off-centre

## 6.11.16 — 2026-11-29

- five defects the green checks could not see

## 6.11.15 — 2026-11-29

- the site's own record, and two controls that did nothing

## 6.11.14 — 2026-11-29

- the old mark in the chat header, and the drawer's dead ends

## 6.11.13 — 2026-11-28

- retire the last old-palette assets, one icon family, smooth motion

## 6.11.12 — 2026-11-28

- make the logo actually render, and take the character out of the chat

## 6.11.11 — 2026-11-28

- the supplied hexagonal mark, and a palette that follows it

## 6.11.10 — 2026-11-28

- citation links, blocked research providers, chat limits and CSS token

## 6.11.9 — 2026-11-28

- the project is Veridellindo, not the retired Veridell

## 6.11.8 — 2026-11-28

- the home link has a name, and one tap target was too small

## 6.11.7 — 2026-11-28

- the supplied circular emblem replaces every icon

## 6.11.6 — 2026-11-28

- search card: plain, not boxed; brand: the supplied emblem everywhere

## 6.11.5 — 2026-11-28

- search card: the ring is gone and the card is locked

## 6.11.4 — 2026-11-28

- the front page has no mascot

## 6.11.3 — 2026-11-28

- the character is Amigo, and the motion is a beat rather than a loop

## 6.11.2 — 2026-11-28

- the article renders deterministically, and 28 more !important flags are gone

## 6.11.1 — 2026-11-28

- correct the project name, the CSP claim and the secret-file guard [auto-version]
- v6.11.0 — Veri, the companion character, and the experience layer

## 6.11.0 — 2026-11-28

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

## 6.10.77 — 2026-11-28

- the mascot is out of the chat interface

## 6.10.76 — 2026-11-27

- four more !important flags removed, verified against the rendered page

## 6.10.75 — 2026-11-27

- the mascot moves — pose loops, like a reel advancing a scene

## 6.10.74 — 2026-11-27

- the mascot is back, cut from the sheet supplied, transparent and unboxed

## 6.10.73 — 2026-11-27

- the supplied lotus everywhere; the chat has no mascot and no floating button
- stamp v6.10.72

## 6.10.71 — 2026-11-27

- 36 of the 113 legacy !important flags removed, each proven by render

## 6.10.70 — 2026-11-27

- back to the previous mark, and no cached copy can outlive it
- stamp v6.10.70

## 6.10.68 — 2026-11-27

- v6.10.67 — retired model replaced, Function headers hardened, snapshot stamping
- 19 legacy !important flags removed, proven by pixel comparison

## 6.10.67 — 2026-11-27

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

## 6.10.66 — 2026-11-27

- Version bump: the build stamp and nothing else.

## 6.10.65 — 2026-11-27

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

## 6.10.64 — 2026-11-26

- the new lotus is the mark the browser actually draws
- stamp v6.10.63

## 6.10.62 — 2026-11-26

- the chat page gets the surface sheet, the master ships at half the weight
- stamp v6.10.61
- stamp v6.10.61

## 6.10.61 — 2026-11-26

- the new mark is the only mark; article pages get the surface system
- stamp v6.10.60

## 6.10.59 — 2026-11-25

- add circular Veridellindo SVG identity
- add circular Veridellindo SVG identity
- apply circular gradient logo across site pages
- apply circular gradient logo across site pages
- apply circular gradient logo across site pages
- apply circular gradient logo across site pages
- apply circular gradient logo across site pages
- apply circular gradient logo across article pages
- apply circular gradient logo across article pages
- apply circular gradient logo across article pages
- apply circular gradient logo across article pages
- apply circular gradient logo across article pages
- …and 98 more

## 6.10.58 — 2026-11-25

- automatically bump version after successful main checks

## 6.10.57 — 2026-11-25

### Changed
- Bump the site version so this maintenance update is visible in the footer and build stamp.
- Keep the package manifest, lockfile and site configuration on the same semantic version.

### Verified
- Version workflow checks the package, lockfile, site configuration and every generated HTML build marker against the exact commit.

## 6.10.54 — 2026-11-22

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

## 6.6.0 — 2026-11-15

- deleting a chat from the rail deleted nothing

## 6.5.0 — 2026-11-14

## 6.4.0 — 2026-11-14

- point repository references at renamed repo veridellindo

## 6.3.0 — 2026-11-14

- a paste-ready variable list for Cloudflare Pages

## 6.2.0 — 2026-11-14

- make the site actually work, and stream the chat
- the stylesheet always loads, and the page stops shifting
- Encyclopaedia Mundi — a rewrite of the site
- Publish fresh: no links to any previous host or repository
- the site is now Veridell
- install dependencies before verifying
- front page: article of the day, picture of the day, most read — with pictures
- front page: only a picture-led article of the day
- fix the dead controls, add dictation, attachments and a credits page
- every Wikimedia service on the article page, and the article in other languages
- one card system, three materials, and pictures that sit right
- the day's article has its picture, a new mark, a mascot and a translator
- six OpenRouter keys in a rotation, a working Ollama check, real credit logos
- the maintenance that keeps the site honest
- …and 3 more

## 6.1.0 — 2026-11-14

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

## 6.0.0 — 2026-11-14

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
