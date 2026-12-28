# Quality report — release verification history

> **This is a historical snapshot, not a statement about the current tree.**
> The newest run recorded here was made on **28 December 2026** against
> **Veridellindo 7.1.50**, the version in `package.json`. Each section names
> the date and version it describes; read it as a record of what was run then,
> not as a current verdict.

## Snapshot — 28 December 2026 — Veridellindo 7.1.50

The run below is the newest in this file. It was made on a fresh clone of `main`
at commit `990cfedd` (v7.1.50), on Node 26.15.1, and is the evidence for the
28 December audit (`docs/AUDIT-2026-12-28.md`).

| Check | Command / evidence | Status |
|---|---|---|
| Project health | `npm run doctor` | **pass** — all 6 checks passed (modules, pages, deep, scan, health, drift) |
| Module/import/site check | `npm run check` | **pass** — 146 modules parsed; 49 JavaScript files and 31 HTML pages checked; 22 article frames |
| Full test suite | `node --test` | **pass** — 469 passed, 0 failed before the audit's changes; 471 after v7.2.0 and 488 after v7.2.1 |
| Release index | `npm run releases:check` | **pass** — RELEASES.md current, 179 versions |
| Deep audit | `node scripts/deep-audit.mjs` | **pass** — no problems, 1 warning (146 `!important` in `reconstruction.css`) |
| Dependencies | `npm audit` | **pass** — 0 vulnerabilities |
| Accessibility | `node scripts/run-browser-check.mjs axe-audit.mjs` | **pass** — no violations on any page |
| Browser regression | `back-nav`, `translate`, `interaction`, `site-smoke` | **pass** — 28 views, 0 problems |
| Layout at six viewports | `node scripts/run-browser-check.mjs amigo-layout-check.mjs` | **pass** — 320×700 to 1280×800, no problems |
| Site-wide sweep | `node scripts/run-browser-check.mjs site-sweep.mjs` | **pass** — 30 routes clean |
| Live deployment | `live health` workflow run 52234575608 | **pass** — serving build `7.1.50-990cfed` |
| Lighthouse / Core Web Vitals | — | **not run** — no Lighthouse in this environment |
| Real-device Android / iOS | — | **not run** |

Environment: Node.js 26.15.1, npm 10.8.2, Chromium headless. The browser suites
ran against the files on disk, served on `127.0.0.1:4173` by
`scripts/run-browser-check.mjs`. The sandbox ships Node 20, which `undici` 8 and
therefore `jsdom` 31 refuse: six test files fail to load on it and the suite is
not evidence there, so Node 26 — the version `ci.yml` pins — was installed from
the npm registry for the run.

---

## Snapshot — 14 December 2026 — Veridellindo 7.1.30

The run below is the newest in this file. It was labelled "current" when it was
written; the heading says what it is instead, because a report that keeps
calling itself current ages into a false claim.

| Check | Command / evidence | Status |
|---|---|---|
| Project health | `npm run doctor` | **pass** — all 6 checks passed |
| Module/import/site check | `npm run check` | **pass** — 151 modules parsed; 55 JavaScript files and 31 HTML pages checked; 22 article frames |
| Full test suite | `npm test` | **pass** — 487 passed, 0 failed |
| Engine contract | `test/engines.test.mjs`, `test/runtime-policy.test.mjs` | **pass** — the declared range is derived from `jsdom` and drops its end-of-life Node 20 line |
| Accessibility | `node scripts/run-browser-check.mjs axe-audit.mjs` | **pass** — 0 violations on all 15 audited pages (was 21 nodes of `image-redundant-alt` on 3 article pages) |
| Browser regression | `npm run check:browser` | **pass** — 28 views, 0 problems |
| Layout at six viewports | `npm run check:layout` | **pass** — 320×700 to 1280×800, no problems |
| Site-wide sweep | `npm run check:site` | **pass** — 30 routes clean |
| Dependency install with the engine contract enforced | `npm ci --engine-strict` | **not applicable here** — this sandbox runs Node 20.20.2, which the contract now refuses on purpose (Node 20 is end-of-life). The contract itself is checked by `test/engines.test.mjs` |
| Lighthouse / Core Web Vitals | — | **not run** — no Lighthouse in this environment |
| Real-device Android / iOS | — | **not run** |

Environment: Node.js 20.20.2, npm 10.8.2, Chromium headless (`PUPPETEER_EXECUTABLE_PATH`).
The browser suites above ran here, against the files on disk, served on
`127.0.0.1:4173` by `scripts/run-browser-check.mjs`.

**Correction to the 7.1.24 entry below.** It records the browser suites as
"not run — no Chrome in this environment". That was wrong: a headless Chromium
is installed and reachable, and the 7.1.24 tree would have run the same four
suites. The claim is left in place rather than deleted, because a quality
record that quietly edits its own mistakes is worth less than one that shows
them; the suites were run on this tree and pass.

---

## Previous verification — 14 December 2026 — Veridellindo 7.1.24

| Check | Command / evidence | Status |
|---|---|---|
| Project health | `npm run doctor` | **pass** — all 6 checks passed (modules, pages, deep consistency, code scan, health and drift) |
| Module/import/site check | `npm run check` | **pass** — 151 modules parsed; every import resolves; 55 JavaScript files and 31 HTML pages checked; local asset paths/build IDs consistent; 22 article frames |
| Full test suite | `npm test` | **pass** — 483 passed, 0 failed |
| Release index | `npm run releases:check` | **pass** — RELEASES.md current, 146 versions, 0 dead release links |
| Dependency installation | `npm ci` | **pass** — 0 npm audit vulnerabilities |
| Browser layout | `npm run check:layout` | **not run** — no Chrome in this environment |
| Site-wide browser sweep | `npm run check:site` | **not run** — no Chrome in this environment |
| Browser regression | `npm run check:browser` | **not run** — no Chrome in this environment |
| Lighthouse / Core Web Vitals | — | **not run** |
| Real-device Android / iOS | — | **not run** |

Environment: Node.js 20.20.2, npm 10.8.2. This release changes no page, no
stylesheet and no module the browser runs: it repairs the release index, the
changelog, the licence file and the documentation index, and adds one test file
(`test/docs-index.test.mjs`). The build stamp moved to `7.1.24` because every
release does; that is the only change to the shipped tree.

What this table does **not** prove: the browser suites were not run here, so
nothing in this release is evidence about layout, translation or navigation in
a real browser. They were unchanged by this work, and the previous run against
them still stands for the code they cover.

---

## Previous verification — 12 December 2026 — Veridellindo 7.1.1

| Check | Command / evidence | Status |
|---|---|---|
| Project health | `npm run doctor` | **pass** — all 6 checks passed |
| Module/import/site check | `npm run check` | **pass** — 53 modules parsed; every import resolves; 65 JavaScript files and 31 HTML pages checked; local asset paths/build IDs consistent |
| Full test suite | `npm test` | **pass** — 510 passed, 0 failed |
| Dependency installation | `npm ci` | **pass** — 0 npm audit vulnerabilities |
| Browser layout | `npm run check:layout` | **pass** — Amigo layout at six viewport sizes |
| Site-wide browser sweep | `npm run check:site` | **pass** — 30 routes clean |
| Browser regression | `npm run check:browser` | **pass** — 28 views, 0 problems; Back navigation, translation and interaction checks passed |
| CodeQL | JavaScript/TypeScript and Python | **pass** — both analyses completed successfully |
| Lighthouse / Core Web Vitals | — | **not run** |
| Real-device Android / iOS | — | **not run** |

The source verification ran on commit `f769859e`; the automatic release workflow then incremented the patch version to `7.1.1` in commit `a1687a15` and reran `npm run verify` and `npm run doctor` successfully against the versioned files. The browser suite passed on the source commit; the release commit changes version/build stamps only.

The browser run also verified the restored Feedback and Not Found routes: the Feedback page renders its local report form, and an unknown route renders the designed Not Found state. The Pages production deployment is connected to GitHub's `main` branch and uses the Cloudflare Workers AI `AI` binding.

---

## Previous verification — 2 December 2026 — Veridellindo 6.12.0

| Check | Command / evidence | Status |
|---|---|---|
| Project health | `node scripts/doctor.mjs` | **pass** — all 6 checks passed (modules, pages, deep consistency, code scan, health and drift) |
| Module/import/site check | `node scripts/check.mjs` + `node scripts/audit-site.mjs` | **pass** — 48 modules parsed; every import resolves; 58 JavaScript files and 22 HTML pages checked; local assets/build IDs consistent |
| Full test suite | `npm test` | **pass** — 357 passed, 0 failed |
| Dependency installation | `npm ci` | **pass** — 51 packages from the lockfile, 0 vulnerabilities |
| Browser checks | `node scripts/run-browser-check.mjs` with `back-nav-check`, `translate-check`, `interaction-check`, `site-smoke` | **pass** — page kept, nothing fetched, scroll restored; whole article translated with pictures and layout kept; one question one answer; 28 views, 0 problems |
| Lighthouse / Core Web Vitals | — | **not run** |
| Real-device Android / iOS | — | **not run** |

Environment: Node.js 20.20.2, npm 10.8.2. Package version, stamped build metadata and the `?v=` query on every asset are `6.12.0`. This release removes Microsoft Clarity completely (loader, page tags, CSP allowances and the build-time injection) and rewrites how a hero image is chosen: the article's own infobox or lead picture decides, the `pageimages` API answer is accepted only when it names the same file, and when nothing qualifies no hero is drawn.

What this table does **not** prove: the hero-image rule is tested at the `splitArticle`/`fileKeyOf` layer, not through `trustedLeadImage()`, which is not exported and so cannot be imported by a test. A change to that function could reintroduce the wrong-hero bug with the suite green. Closing that needs the guard exported and four cases added; it is the first item on the next release's list.

---

## Previous verification — 1 December 2026 — Veridellindo 6.11.35

| Check | Command / evidence | Status |
|---|---|---|
| Project health | `node scripts/doctor.mjs` | **pass** — all 6 checks passed (modules, pages, deep consistency, code scan, health and drift) |
| Module/import/site check | `node scripts/check.mjs` + `node scripts/audit-site.mjs` | **pass** — 48 modules parsed; every import resolves; 58 JavaScript files and 22 HTML pages checked; local assets/build IDs consistent |
| Deep audit | `node scripts/deep-audit.mjs` | **pass with 1 warning** — no problems; 45 `!important` declarations remain in `assets/css/mobile.css` |
| Deep code scan | `node scripts/deep-scan.mjs` | **pass** — no blocking problems; heuristic notes only |
| Full test suite | `npm test` | **pass** — 339 passed, 0 failed (includes the new storage, chat-body and Worker rate-limit regressions) |
| Dependency installation | `npm install --no-audit --no-fund` | **pass** — jsdom, sharp and ws installed from the lockfile |
| Browser checks | `node scripts/run-browser-check.mjs site-smoke.mjs` / `interaction-check.mjs` / `amigo-layout-check.mjs` | **pass** — 28 views, 0 problems; interaction checks all PASS; Amigo layout clean at six viewports |
| HTML conformance | `html-validate` over all 22 entry points | **unverified here** — `html-validate` is not a dependency of this repository (it is in neither `package.json` nor `package-lock.json`), so this row cannot be reproduced from the tree; the tool that is installed is `axe-core`, run by `npm run check:a11y` |
| Lighthouse / Core Web Vitals | — | **not run** |
| Real-device Android / iOS | — | **not run** |

Environment: Node.js 20.20.2, npm 10.8.2. Package version, stamped build metadata and the `?v=` query on every asset are `6.11.35`. The release note for the image-persistence, hydration-race, chat-body and Worker-limiter fixes is [`AUDIT-2026-12-01-6.11.35.md`](AUDIT-2026-12-01-6.11.35.md); the HTML/a11y/dead-code pass from the same day is [`AUDIT-2026-12-01-B.md`](AUDIT-2026-12-01-B.md).

What this table does **not** prove: the IndexedDB image path was exercised by the jsdom storage tests and by the browser interaction check, not by a real phone with a real camera roll and a full disk quota. Quota behaviour on a device that refuses `navigator.storage.persist()` is reasoned about, not measured.

---

Verified locally on 22 November 2026 for v6.10.54, on Node.js 20.20.2 and npm 10.8.2.

| Check | Command / evidence | Status |
|---|---|---|
| One-command pass | `npm run doctor:full` | **all 5 checks passed — 95 s** |
| Unit and integration tests | `npm test` | **227 passed, 0 failed, 0 skipped** |
| Module, import and version check | `npm run check` | **pass** — 40 modules parsed, every import resolves, no leftover debug, one version everywhere |
| Site audit | Included in `npm run check` | **pass** — every page checked, local asset paths and build IDs consistent |
| Identity checks | `node --test test/identity.test.mjs` | **pass** — 9 checks over the files that ship |
| Build stamping | `npm run stamp:build` | **pass** — 22 HTML files stamped; version metadata and sitemap regenerated |
| Sitemap | generated by stamping | **pass** — 21 URLs, 12 with images |
| Browser smoke / responsive viewport checks | `npm run smoke` / `npm run check:browser` | **not run in this verification** |
| Lighthouse / Core Web Vitals | — | **not run** |
| Real-device Android / iOS | — | **not run** |
| Screenshot regression baselines | — | **not run** |

## Verification record

- Repository: the project repository (private)
- Branch: `main`
- Product: Veridellindo 6.10.54
- Node.js: `20.20.2`
- npm: `10.8.2`

## What the checks establish

- `npm run doctor` ran its six checks in one pass — modules, pages, the deep file-by-file audit, the code scan, the health check and the drift audit — and all six passed (about 36 s).
- The test suite completed with 227 passing tests and no failures, cancellations or skips.
- The module check parsed 40 modules and verified that every named import resolves to a real export.
- The site audit ran as part of `npm run check` and found no broken local asset path, no mixed build ID and no stale version.
- Build stamping completed for 22 HTML pages and rewrote the sitemap from the files that exist.
- The identity suite read the shipped HTML, JavaScript, CSS, JSON, manifest and text files and confirmed: every page has a skip link whose target exists, every page but the 404 declares a canonical address, every page but the 404 carries structured data, no stylesheet ships unreferenced, the previous product name appears nowhere, every brand asset exists, and the package, the manifest and `wrangler.toml` agree on one name.

## Not claimed

This record does not establish that the production site was visually inspected in a real browser, that every remote API or provider is currently available, or that the interface meets measured Core Web Vitals targets. Browser/device checks, Lighthouse, live provider checks and the deep static audit remain separate verification tasks, and each has to be run again before it can be cited. Do not treat a historical report as current evidence.
