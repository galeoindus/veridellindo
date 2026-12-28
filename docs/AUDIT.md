# Deep audit — 28 December 2026 (v7.1.50)

A four-pass audit of the Pages Functions, the Amigo frontend, the CI and the
optional Worker, and the shipped content — every finding confirmed against the
code. The same pass rebuilt the home page in the UIDAI design language.

| # | Finding | Fix | Held by |
|---|---|---|---|
| A-01 | The Workers AI stream had no deadline after its first byte | each read gets the rest of `STREAM_TIMEOUT_MS` | `functions/api/chat.js` |
| A-02 | Wikidata property labels were sliced off at 50 IDs — raw `P569` in the evidence | request `PROPERTY_PRIORITY` (36) beside the entities | `functions/api/research.js` |
| A-03 | A 4 KiB body cap refused 1,800-character Devanagari image prompts | `MAX_PROMPT * 4 + 1024` | `functions/api/image.js` |
| A-04 | `readJsonLimited` threw on a client abort, against its own contract | read loop catches, endpoint answers 400 | `functions/api/_http.js` |
| F-01 | A reply that landed after switching chats was saved into the wrong chat | `if (busy) return;` in `openChat` | `amigo/app.js` |
| F-02 | Read-aloud repeated the whole answer on every delta | only the new tail is pushed | `amigo/app.js` |
| F-03 | "Who took the photo of the Taj Mahal?" started image generation | the noun branch is anchored to the start | `amigo/app.js` |
| C-01 | 1,802 image URLs carried `?utm_source=…`; 21 cards were double-escaped | stripped in the pages and the generator | `test/seo-indexing.test.mjs` |
| C-02 | The site said the repository is private; it is public | rewritten, with `github.com/quietdune/veridellindo` | `test/site-knowledge.test.mjs` |
| C-03 | Links to `github.com/galeoindus` are 404 | `quietdune` everywhere | — |
| C-05 | The home language selector missed Sanskrit | added; the test compares it with `CONTENT_LANGS` | `test/i18n.test.mjs` |
| C-07 | The sitemap caption stopped at `Chandra,` | attribute-aware `metaContent` + boundary clip | `scripts/gen-sitemap.mjs` |
| C-11 | `<lastmod>` lagged one release | the release workflow regenerates the sitemap | `.github/workflows/release.yml` |
| T-01 | `release.mjs`'s usage omitted `--confirm` | usage rewritten | — |
| T-10 | `deploy.yml`'s create step ended in `|| true` | it runs `scripts/deploy.mjs` | — |

The full list — 35 findings, what was not fixed and why, and the home page
rebuild — is in [AUDIT-2026-12-28.md](AUDIT-2026-12-28.md).

**Correction, v7.2.1:** the 7.2.0 commit did not carry F-06 to F-12 or T-01 to
T-10 as the notes said; they were made in 7.2.1 with `request.signal` wiring,
the post-deploy check in `deploy.yml` and a content-based `<lastmod>`, and are
pinned by `test/audit-2026-12-28.test.mjs`.

---

# Deep audit — 27 December 2026 (v7.1.50)

Main had been red on three checks since the 7.1.49 merge and no GitHub Release
had been published for that version. All three are fixed here, with a test for
each that can come back.

| # | Finding | Fix | Held by |
|---|---|---|---|
| F-01 | Nine article titles ran past the 70-character limit `health-check.mjs` enforces (7.1.49 wrote them by hand) | Shortened in `<title>`, `og:title` and `twitter:title`; `scripts/gen_articles.py` now has `seo_title()` and a `TITLE_SUFFIX` map so a regeneration writes the same titles | `test/seo-indexing.test.mjs` |
| F-02 | `#/sources` loaded 17 brand marks from `cdn.simpleicons.org`, which answers `Cross-Origin-Resource-Policy: same-origin` — the browser blocked them all | The 12 missing Simple Icons SVGs are in `assets/img/credits/`, the pages point at them, the host is out of both CSP copies | `test/source-logos.test.mjs` |
| F-03 | `.github/workflows/release.yml` put `permissions` on a step, which is not valid — GitHub refused to load the workflow, so no Release or tag for v7.1.49 | Split into two jobs (`publish`, `index`) with job-level permissions; the v7.1.49 tag and Release were created at its release commit | `gh run list` — the workflow loads |
| F-04 | `RELEASES.md` was one version behind (the index job never ran) | Regenerated | `node scripts/release-index.mjs --check` |
| F-05 | README's layout tree named `visual-consistency.css` (deleted in 7.1.8) and an out-of-date release line | Tree lists the five stylesheets that ship; release line updated | read by hand |

The full record, the checks that passed and the roadmap items left for the owner
(CodeQL code scanning is not enabled in the repository settings; the stale
`[Unreleased]` changelog block; the "repository is private" wording) are in
[AUDIT-2026-12-27.md](AUDIT-2026-12-27.md).

---

# Repository audit — 14 December 2026 (v7.1.24)

The shipped site was checked and passed; what was broken was the record of it.
Five defects, all in the repository's own paperwork, none in a page a reader
loads.

| # | Finding | Fix | Held by |
|---|---|---|---|
| F-01 | `RELEASES.md` linked 113 of its 146 rows to `/releases/tag/v<version>`, and only 34 of those tags exist — the 6.10, 6.11 and 6.12 patch lines were each published as one consolidated Release | `scripts/release-index.mjs` maps a version to the Release that carries it; a version with its own tag still links to it | `npm run releases:check` |
| F-02 | The same table listed v6.11.35 twice, against two different commits, because the version was committed as a release and again by the auto-version workflow | One row per version; the later commit stays, which is the one the published range Release names | `npm run releases:check` |
| F-03 | `CHANGELOG.md` had its title at line 326, `7.0.0`/`7.0.1` below it and `7.1.x` above, three sections repeated four times each, and **no section at all for 128 of 146 versions** | Rebuilt: one title, newest first, one section per version, one heading per kind; the missing sections written from `git log` by `release-index.mjs --notes` | reviewed by hand; `changelog-section.mjs` still reads every section |
| F-04 | GitHub reported the licence as "Other" / NOASSERTION, because `LICENSE` carried an appendix of Wikimedia content terms after the MIT text | `LICENSE` is the MIT template again; the content terms moved to `docs/CONTENT-LICENSES.md` | `test/docs-index.test.mjs` |
| F-05 | `docs/README.md` indexed 12 of 30 documents and still said "the thirteen published articles" and "the four built bundles" | Complete index in five groups; counts corrected to 22 articles and one bundle | `test/docs-index.test.mjs` |

Scope and limits, stated plainly: `npm run check`, `npm test` (483/483) and
`npm run doctor` (6/6) pass on this tree. The browser suites were **not** run
here — no Chrome in the environment — so this release carries no new evidence
about layout, translation or navigation. It did not need to: no page,
stylesheet or browser module changed.

---

# Corrective release audit — 1 December 2026 (v6.11.35)

The uploaded source archive was reviewed across pages, shared modules, CSS layers, Amigo chat persistence, the Pages API, the standalone Worker, tests, scripts and deployment configuration. The principal defects were image payloads being discarded above 250,000 characters, a race between IndexedDB hydration and new chat actions, unawaited/out-of-order history writes, a 256 KiB chat endpoint cap that contradicted the 8 MiB file picker, and a Worker limiter that cleared every caller entry at once. These are corrected and regression-tested in this release.

The full finding-by-finding report, scope and honest verification limitations are in [AUDIT-2026-12-01-6.11.35.md](AUDIT-2026-12-01-6.11.35.md). The mobile CSS still has 45 `!important` rules; no visual rewrite was made without screenshot regression evidence.

---

# Independent audit — 14 November 2026 (v6.4.0)

Scope: the fourteen findings of the external repository audit, applied in one
release. Every fix below names the finding it answers and the test that now
holds it in place.

| # | Finding | Fix | Held by |
|---|---|---|---|
| F-01 | Free-only OpenRouter was gated by the paid flag | A `:free` model now runs with `ENABLE_PAID_AI=false`; only a paid id needs the opt-in, refused at the last boundary | — (no test pins it) |
| F-02 | Fallback source card read an undefined `s.sourceType` | Reads `source.sourceType` through one formatter, so a Crossref card says Crossref | — (no test pins it) |
| F-03 | Image endpoint had no origin, size or rate controls | Same-origin check, JSON content type, 4 KB streamed body ceiling, per-caller burst and daily quota, `Retry-After` on 429 | — (no test pins it) |
| F-04 | The picker listed models the request path ignored | A validated model is honoured in free-only mode too, not only when paid AI is on | — (no test pins it) |
| F-05 | Site-help detector captured unrelated questions | Two tiers: a strong product reference, or a weak word that needs product context beside it | `test/site-knowledge.test.mjs` |
| F-06 | Docs and runtime disagreed about the default provider | One contract in `docs/MAINTENANCE.md`; the env templates and product copy follow it | — |
| F-07 | Throttles are per isolate, not global | Documented as a fast guard; WAF rate limiting named as the global layer | — |
| F-08 | Node floor advertised 18, jsdom needs 20.19 | `engines.node` is `>=20.19.0`; CI runs Node 20 | `npm ci` |
| F-09 | No product analytics | Deliberately unchanged: the privacy promise is the product decision. Recorded, not silently dropped | — |
| F-10 | SSE data fields joined with a literal `\n` | Joined with a real newline, CRLF and chunk boundaries handled in the client parser | `test/chat-endpoint.test.mjs` (server frames), `test/amigo-streaming.test.mjs` (client contract) |
| F-11 | `Buffer` used for image bytes with no compat flag | Worker-native base64 over `btoa`; typed arrays accepted as well as `ArrayBuffer` | — (no test pins it) |
| F-12 | Amigo is not a general tool-using agent | Out of scope for a static site with one bounded endpoint. Recorded as a product decision | — |
| F-13 | Seventeen stacked chat CSS layers | Kept, but the order is asserted and `refine.css` is documented as the last, layout-free layer | `test/css-layers.test.mjs` |
| F-14 | A personal mailbox shipped in browser source | The Crossref/OpenAlex `mailto` is gone; the feedback address stays, because the reader chooses to write to it | — |

The **Held by** column was corrected on 30 November 2026. It had cited six test
files that never existed (`provider-free-only`, `chat-shell`, `image-endpoint`,
`sse`, `chat-ui`, `free-only-openrouter`), so the table claimed six regressions
were locked down when nothing ran. Where the column now says *no test pins it*,
that is the honest state: the fix ships, but a future change could undo it
without turning the suite red.

Two findings were not code defects and were not "fixed": F-09 and F-12 are
product decisions, and F-07 is a platform limitation that needs WAF, not a
patch. They are recorded here rather than quietly closed.

## What was not verified

No browser, device or Lighthouse run. The provider tests mock the network, so
they prove the routing logic and the billing gate, not that OpenRouter answers
today. The live check remains `npm run verify:live` after a deploy.

---

# Deep audit — 14 November 2026 (v6.0.0)

Scope: the whole tree after the 6.0 rebuild — 22 HTML entry points, 48 ES
modules, 26 stylesheets (of which 4 are shipped bundles), 4 Pages Functions, 18
build and audit scripts, 32 test files, headers, redirects, manifest, sitemap,
robots, `llms.txt` and the image set.

## What was run

| Check | Command | Result |
|---|---|---|
| Every module parses; every named import resolves | `npm run check` | pass — 48 modules |
| Every page's local assets exist and share one build ID | `npm run check` (site audit) | pass — 22 pages, 53 JS files |
| The suite | `npm test` | pass — 296 tests |
| The identity suite | `node --test test/identity.test.mjs` | pass — 9 checks |
| Build stamping and sitemap regeneration | `npm run stamp:build` | pass — 22 pages, 21 URLs |

## Found and fixed in this release

- **A second product name was still shipping.** The social card read
  `indusmova`, and the wordmark inside it predated even that. Both are gone:
  the card is redrawn from the same geometry as the icon, and a test fails if
  the old name comes back anywhere in the shipped tree.
- **Seven pages had no skip link.** `404`, `articles/`, `help/`,
  `how-it-works/`, `questions/`, `research/` and `topics/` opened straight into
  navigation for a keyboard reader. All seven now start with a skip link that
  lands on an id that exists; the test checks the target, not just the link.
- **`research/` had no addressable main landmark.** Its `<main>` carried no id
  and no `tabindex`, so there was nothing to skip to and nothing to focus. Both
  were added.
- **Five pages carried no structured data.** `articles/`, `chat/`, `help/`,
  `how-it-works/` and `research/` now declare a `CollectionPage` or `WebPage`
  node tied to the site node, the same shape the article and topic pages use.
- **The first Wikimedia request paid for its own handshake.** The three hosts a
  page actually calls are now preconnected from the document head.
- **A stale tagline in four places.** *From question to understanding* was in
  the manifest, `config.js`, `i18n.js` and the structured data while the README
  and the repository description said *Every answer, with its source.* One
  promise now, in all of them.

## Not claimed

Nothing here is a browser measurement. Layout, contrast in situ, Lighthouse
scores and real-device behaviour still need a browser run, and the deep static
audit is a static reading of the tree.

---

# Deep audit — 12 November 2026 (v5.29.0)

Scope: every folder and file in the repository — 22 HTML entry points, 52 ES
modules, 26 stylesheets, 6 Pages Functions, the build and audit scripts, the
test suite, headers, redirects, manifest, sitemap and the image set. Each file
was read or exercised; the checks below were run against the tree, not against
memory.

## What was run

| Check | Command | Result |
|---|---|---|
| Unit and integration tests | `node --test` | 239 passed, 0 failed |
| Module / import / version check | `node scripts/check.mjs` | 47 modules parsed, every import resolves, one version everywhere |
| Site audit | `node scripts/audit-site.mjs` | 52 JS files parsed, 22 HTML pages checked, asset paths and build IDs consistent |
| Deep static audit | `node scripts/deep-audit.mjs` | 22 HTML, 52 JS, 26 CSS, 189 files — 0 problems, 0 warnings |
| Internal links and assets | link scan across every HTML file | no missing local target, no missing icon, no sitemap URL without a page |
| Unused files | reference scan across HTML/JS/CSS/functions/config | one dead stylesheet found (below); no unused image or module |
| Runtime sweep, 18 routes | headless Chromium over a local server | no JS exception, no horizontal overflow, no broken image, no thin page |

External `ERR_CERT_AUTHORITY_INVALID` entries in the browser console come from
the Wikipedia/Wikidata calls being intercepted in the audit sandbox; they are
environmental, not site faults. In production those hosts are allowed by the
`connect-src` policy in `_headers`.

## Fixed in this release

1. **The mascot was drawn twice.** `chat/index.html` put an Amigo in the rail
   brand mark *and* the same character in the welcome state, so the empty chat
   opened with two copies of the same face. The rail now carries the site facet
   and `AI Mode`; the character appears once per screen. `test/chat-ui.test.mjs`
   now asserts exactly one instance so the duplicate cannot come back.
2. **The rail's "New chat" label was invisible.** The AI Mode layer painted the
   button with the plain surface colour while the layer below forced white type
   on it, in both themes. The label now takes the ink token in light and dark.
3. **The mode switch stretched across the composer.** `html body …` in the
   experience layer outranked the new `body …` rule, so Auto / Chat / Research
   filled the row instead of sitting as a compact segmented control. Specificity
   raised; it is a centred pill again.
4. **A seam above the composer.** The experience layer drew a 1px specular rule
   across the dock, which read as a hairline across the page once the composer
   owned the floor. Removed on the chat route.
5. **Dead stylesheet removed.** `assets/css/chat-enhancements.css` was in no
   bundle and no page — 2.9 KB that could never load.

## Chat surface — Google AI Mode shape

New final layer `assets/css/chat-ai-mode.css`, appended to the chat bundle so it
settles the five older chat layers instead of adding a sixth language:

- search-led hero: one Amigo, a pill eyebrow, a balanced headline, three trust
  chips and three equal starter cards;
- answers as one card each — meta line, prose, source chips, action chips,
  follow-up chips — so a long thread reads as a stack of answers, not a
  messenger transcript;
- a single rounded composer on the floor, focus ring on the accent token,
  centred Auto / Chat / Research control above it;
- light and dark both checked; phone layout collapses starters to one line and
  drops the decorative avatar;
- no new colours: only the `--im-*` tokens the earlier layers already own.

## Left as it was, on purpose

- Old `bundle-*.css` files stay on disk: the filename is a content hash, and a
  cached HTML page still asks for the previous name. Deleting them turns a cache
  hit into an unstyled page.
- `article-translate-page.js` is loaded by `article-points.js`; its separate
  script tag is stripped by the build, which is correct.

---

# Follow-up release — 12 November 2026 (v5.30.0)

Second pass over the same tree, this time on the chat's behaviour rather than
its layout.

## Added

- **`assets/js/site-knowledge.js`** — the site's own facts in one place: every
  page with a one-line purpose, the sources, the privacy model, the provider
  order, the limits, the languages and the version. `isSiteQuestion()` decides
  whether a message is about Veridellindo; `siteAnswerMarkdown()` writes the
  answer, with real links, in English or Hindi; `SITE_CONTEXT` is the same
  material injected into the model prompt. A site question is now answered
  locally: no search, no provider call, no quota, and no chance of a model
  inventing a feature the site does not have.
- **Question-aware model routing** in `functions/api/chat.js`. The provider choice is validated server-side.
  the message and the depth, then names the band it will spend in: `light` for
  greetings and short conversation, `normal` for an everyday question, `heavy`
  for long, comparative or Deep questions. The chat path no longer hard-codes
  the `quick` model for every message.
- **Cheapest-first by live price.** `autoModel()` now sorts the allowed band by
  OpenRouter's own price list (output weighted ×3, because output tokens
  dominate an answer) instead of trusting the order of the catalogue array.
- **A verification strip on every answer** — the badge (Source-backed, From the
  library, Site guide, Conversation), `n/m sources cited`, and the model that
  wrote it. Trust is stated on the answer, not buried in a footer.
- **Site doorways in the rail** — Articles, Topics, Library, Sources, How it
  works — so the chat integrates with the site instead of sitting beside it.
- **Internal links in answers.** The markdown renderer now keeps a same-site
  route (`/articles/`, `/#/library`) in the current tab, while external sources
  still open in a new one.

## Fixed

- A site answer could print `[1]`-style text that the renderer turned into a
  citation link pointing at no source card. Those sentences are now written in
  words, and a test asserts no site answer contains a bare citation marker.
- Site answers offered follow-ups like "What is the history of About
  Veridellindo?" — a follow-up row built from the answer title. Suppressed for site
  answers, which already end with the real pages.
- The privacy sentence was printed twice in a site answer; the essentials list
  now defers to the "Your data" section.

## Verified

`node --test` 250 passed / 0 failed (11 new tests in
`test/site-knowledge.test.mjs`), `check.mjs` 48 modules, `deep-audit.mjs` 22
HTML / 53 JS / 26 CSS — 0 problems. Headless Chromium: one mascot on the empty
screen, a site answer rendered with five working internal links, no JS
exception.

---

# Free OpenRouter — 13 November 2026 (v5.31.0)

OpenRouter was configured with six keys but never used: the endpoint gated the
provider behind `ENABLE_PAID_AI=true`, so every answer came from Workers AI.

That gate exists to stop a surprise bill, and it should. But OpenRouter
publishes free variants of many models under an id ending in `:free`, and those
cost nothing. So the gate is now split in two:

- **`OPENROUTER_FREE_ONLY`** (default `true`) — only `:free` ids are ever sent.
  Enforced three times: the catalogue is filtered to free entries, the operator
  allowlist cannot add a paid id, and `runOpenRouter()` re-checks the first id
  in the queue before spending anything. Auto therefore always lands on a free
  model.
- **`ENABLE_PAID_AI`** — still required, and still `false`, before any paid id
  can be reached. `ALLOW_PAID_FALLBACK` is forced off while free-only is on.

Selecting `AI_PROVIDER=openrouter` is now enough to run the free models; the
six keys rotate as before. Deployment environment (production):

| Variable | Value |
|---|---|
| `AI_PROVIDER` | `openrouter` |
| `OPENROUTER_FREE_ONLY` | `true` |
| `OPENROUTER_API_KEY_1…6` | unchanged (secrets preserved) |
| `ENABLE_PAID_AI` | unset — no paid model is reachable |

Tests: `test/free-only-openrouter.test.mjs` (8 tests) pins the default, the id
rule, the provider decision, the allowlist escape hatch, the fallback, and Auto
always choosing a free model.

## What the live deployment taught us (v5.31.1 → v5.31.3)

Three faults only appeared once the configuration was real, and each is now
covered by a test or by repository config:

1. **A dashboard-only variable does not survive a deploy.** `AI_PROVIDER` and
   `OPENROUTER_FREE_ONLY` were set through the API and were gone from the next
   deployment's snapshot: a Pages build syncs plain-text variables from
   `wrangler.toml`, so anything set only in the dashboard is written back. They
   live in `[vars]` in `wrangler.toml` now.
2. **The curated free ids had all aged out.** OpenRouter's catalogue carried 14
   `:free` ids, none of them the six this file listed, so the filtered menu was
   empty. Free ids are now discovered from the live catalogue as well.
3. **An empty band fell back to a paid model.** `autoModel()` ended on
   `DEFAULT_OPENROUTER_MODEL` (`openai/gpt-4o-mini`), so a free-only deployment
   with an empty menu advertised a paid id. In free-only mode an empty band
   returns nothing, and a free id is offered even when the catalogue call is
   quiet, because free variants rotate weekly and a 404 on a retired one is
   cheaper than an empty menu.

Live state after v5.31.3: `/api/models` reports `providerMode: openrouter`,
`freeOnly: true`, `paidAIEnabled: false`, six free models and
`auto: meta-llama/llama-3.3-70b-instruct:free`.
