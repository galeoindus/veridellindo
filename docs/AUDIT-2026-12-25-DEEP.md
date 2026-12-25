# Deep scan — 25 December 2026 (v7.1.48, commit a3a7070)

An independent pass over the shipped tree, the live deployment and the release
record, run on a fresh clone. Every line below names the command or the service
that shows it. What could not be checked here is listed at the end rather than
left out.

## What was checked, and what it said

| Area | Method | Result |
|---|---|---|
| Unit suite | `node --test` on a fresh clone | 451 tests, 451 pass (452 after the new headers test) |
| Repository checks | `npm run check` | 144 modules parse, 31 HTML pages, 22 article frames — clean |
| Doctor | `node scripts/doctor.mjs` | 6 of 6 green (modules, pages, deep, scan, health, drift) |
| Deep audit | `npm run audit:deep` | no problems; one warning (146 `!important` in `reconstruction.css`) |
| Deep scan | `node scripts/deep-scan.mjs` | no problems; notes only (`var` in `error-report.js`, one non-literal `innerHTML`) |
| HTML structure (independent) | jsdom parse of all 31 pages: title, description, canonical, h1 count, heading order, JSON-LD, image alt and dimensions, duplicate ids, local links | 0 issues; `404.html` has no canonical, which is correct for a 404 |
| Markdown links | every relative link in every `.md` | 0 broken |
| Sitemap | 30 URLs against 29 pages on disk | exact match; no orphan page, no dead URL |
| Release index | `node scripts/release-index.mjs --check` (full history) | current, 177 versions |
| Changelog sections | every version in the index against `^## <version>` headings | **13 versions had none** — fixed below |
| `_headers` document rules | every route block against the policy stated in the file | **5 routes missed two headers** — fixed below |
| Dependencies | `npm audit` at the root and in `amigo-worker` | root clean; `amigo-worker` had 6 advisories — fixed below |
| Live deployment | Cloudflare API: `pages/projects/veridellindo/deployments` | production at the pushed commit, stage `deploy`, status `success` |
| Live API | `GET /api/chat`, `GET /api/wiki?u=…` | chat reports Workers AI bound; the Wikimedia proxy answers a real query |
| Live key file | `GET /034eccabd5af7d3a96b4ac27006df64d.txt` | served, matches its filename (IndexNow verifiable) |
| Live build stamp | `GET /assets/version.json` | `7.1.48`, commit `2c2aa2b`, built 2026-12-25T05:41:10Z |
| 404 handling | `GET /nonexistent-page-xyz` | real 404, not a soft 200 |
| Search Console | sitemaps + URL inspection on 10 URLs | sitemap `isPending` since 17 Dec; home, `/articles/`, `/articles/Yoga/` **indexed**; `/topics/`, `/questions/`, `/research/`, `/amigo/`, `/how-it-works/`, `/articles/ISRO/` "URL is unknown to Google"; `/help/` crawled 8 Dec, not indexed |
| GitHub | releases, tags, PRs | 20 releases titled "version bump" with a false "no functional change" body — fixed below |

## Found and fixed

### 1. Thirteen versions had no changelog section, and twenty Releases said nothing changed

`7.1.38`–`7.1.48`, `7.1.32` and `7.1.27` were in `RELEASES.md` and had GitHub
Releases, but no section in `CHANGELOG.md`. `release.yml` reads the section to
write the Release body and falls back to "Automatic version bump — no
functional change beyond the build stamp" when there is none, so twenty
Releases (these thirteen plus seven older ones that did have a section) told
readers the release changed nothing. The changelog preamble's claim that every
version in the index has a section was false for the same reason.

Each of the eleven (7.1.38–7.1.48) has a full write-up in its own release
commit; that text is now its section, copied rather than retyped. 7.1.32 and
7.1.27 are automatic patch bumps with no write-up of their own and carry the
commit list `release-index.mjs --notes` generates. The preamble now names the
3.0.0–5.34 history table as the one exception. The [Unreleased] block also
carried two `### Fixed` headings; the second is gone.

`RELEASES.md` was regenerated (its Notes column reads the new sections), and
the 15 Releases whose section is real content were edited to carry it, with
the title back to the plain tag. The five releases whose section really does
say "Version bump: the build stamp and nothing else" were left alone — there
the old body was accurate.

### 2. Five document routes missed two of the three cache headers

`/topics/`, `/questions/`, `/help/`, `/how-it-works/` and `/research/` carried
`Cache-Control: no-cache, must-revalidate, max-age=0` but not
`CDN-Cache-Control: no-store` or `Pragma: no-cache`, which `/`, `/amigo/` and
`/articles/*` carry. The policy is written at the top of the HTML section of
`_headers`: the browser revalidates every document and the edge keeps nothing,
so a corrected page is live on the next request. Those five alone could be
served stale from the edge.

Added, and `test/security-headers.test.mjs` gained a test that walks every
document route block and fails if one is missing any of the three headers. The
test was confirmed to fail against the old file and pass against the new one.

### 3. Dependencies behind on both lockfiles

- `parse5` 8.1.0 → 8.1.1 (the tokenizer/serializer security release jsdom
  pulls in) and `ws` 8.23.1 → 8.23.3 — both open Dependabot PRs (#11, #6) whose
  CI had never run. Applied on main in `0dc2d98e`, verified with the full
  suite; the two PRs are closed in favour of that commit.
- `amigo-worker/package-lock.json` pinned `wrangler` 4.86.0, whose tree brought
  in vulnerable `sharp`, `undici`, `ws` and `esbuild` — 5 high and 1 low in
  `npm audit`. `wrangler` is 4.177.0 now and that directory audits 0. No
  runtime change: `wrangler` is a dev tool for the optional Worker.

### 4. Dependabot PR #7 (jsdom 29 → 31.3.0) is left open on purpose

jsdom 31.3.0 declares `^22.22.2 || ^24.15.0 || >=26.0.0`, and
`test/engines.test.mjs` fails until `package.json`, `package-lock.json`,
`README.md` and `docs/MAINTENANCE.md` all carry that range. It also cannot be
verified on Node 20 (undici in jsdom 31 calls zstd, which Node 20 lacks), so it
needs a run on Node 22+ before merging. A comment saying so is on the PR.

## Connector checks that found nothing to fix

- **Cloudflare** — the `veridellindo` Pages project is healthy; both commits
  pushed in this pass reached production with status `success`.
- **Google Search Console** — the sitemap was resubmitted after the pass.
  `/topics/`, `/questions/`, `/research/`, `/amigo/`, `/how-it-works/` and
  `/articles/ISRO/` are "unknown to Google" and `/help/` is crawled but not
  indexed. That is discovery, not markup: every one of them is in the sitemap,
  canonical, allowed by robots.txt and linked from the home page or the nav.
  Nothing in the tree needs changing for it.
- **Google Analytics** — the connected account has no property, so there is no
  traffic data to read.
- **Sentry** — no projects are visible to the connected token.

## Not checked here

- **The browser gates** (`check:layout`, `check:site`, `check:browser`,
  `check:a11y`). Chromium in this sandbox dies with a trace/breakpoint trap on
  launch, with and without `--no-sandbox --disable-dev-shm-usage --single-process`,
  so the five Playwright checks could not run. They are the CI `browser` job's
  job and were last green on main before this pass.
- **The live response headers.** The sandbox's egress allowlist does not include
  `veridellindo.pages.dev`, so the deployed `_headers` could not be read back
  with `curl`. The `_headers` change is verified against the file and its test,
  and deployed (the commit is live), but the header on the wire was not read.
- **Node 26.** The sandbox runs Node 20.20.2 and the project declares
  `^22.13.0 || >=24.0.0`; every check above ran on Node 20 and passed, and CI
  runs the same commands on Node 26.
