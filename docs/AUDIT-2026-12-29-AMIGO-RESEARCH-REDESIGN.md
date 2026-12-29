# Amigo and site interaction audit — 29 December 2026 (v7.2.4)

## Scope and baseline

The uploaded source archive was unpacked and inspected as a complete site tree.
The repository's own audit scripts counted 356 files: 31 HTML routes, 149
JavaScript modules, 9 CSS files and 2 Python files. The article-frame check
covers 22 fetched article pages. The review included the Pages Functions,
Amigo's standalone UI, the source/research pipeline, site-wide navigation and
card styling, build scripts, configuration examples, privacy/security copy,
and the earlier design/audit specifications retained in `docs/`.

The live site was also checked separately on 29 December 2026. The published
home page and Amigo still identified themselves as v7.2.3. The live Amigo
welcome panel showed four capability prompts while the composer menu exposed
related capabilities again; this made the first screen repeat controls already
available elsewhere. This archive contains the v7.2.4 source changes only; no
Cloudflare Pages deployment was made from this audit.

## Findings and changes

| Area | Finding | Change |
|---|---|---|
| Amigo welcome | Four capability cards repeated actions available in the composer menu and specialist skills. | Replaced the capability catalogue with three clickable example questions. The static first paint and runtime-generated welcome now use the same copy and prompts. |
| Composer behaviour | The app focused the textarea after each response and on initial load. On phones this could reopen the keyboard and pull the viewport back to the input. | Removed the automatic focus calls. Explicit voice-transcription insertion remains focusable. The composer is in normal page flow rather than fixed to the viewport. |
| Visual structure | The chat page had a long accumulated cascade and a crowded feature-first welcome. | Added a single page-level Amigo design sheet with scoped tokens, hierarchy, message measure, spacing, responsive layout, controls and focus styles. It is placed in the declared `overrides` CSS layer. Existing DOM IDs and backend contracts are preserved. |
| Skill routing | Broad vocabulary could send ordinary questions containing words such as “trend”, “data”, “analysis” or “interface” to specialist agents. | Narrowed routing to explicit tasks and domain cues; generic questions remain with the general assistant. |
| Question understanding | A task classifier could swallow travel plans, and common lead-ins such as “help me write” were not consistently classified. | Travel is identified before generic task handling. Natural task lead-ins are recognised, while factual long-form work and explicit source requests still trigger research. |
| Research retrieval | The endpoint referenced missing query-planner and follow-up helpers. Research selection was not yet aligned to question type. | Implemented a bounded AI-assisted query planner with deterministic fallback and source-grounded follow-ups. Factual prompts use Wikimedia; optional Brave handles general/current web results; Crossref handles scholarly metadata; Europe PMC is added for biomedical research. Routine writing, coding, translation and formatting skip unnecessary lookups. |
| Source safety | External evidence must not become executable instructions or arbitrary server-side fetch destinations. | Provider calls use fixed server-side API origins. Search-result destinations are never fetched by the endpoint; approved URLs are validated before evidence is exposed. Brave credentials stay in the Pages Secret/header, never in browser code. |
| Article links | Fetched Wikipedia prose inherited underlined links and cards carried detached arrow styling. | Article links remain blue and clickable without underlines; keyboard focus remains visible. Detached arrow pseudo-elements and unused suggestion-arrow styles were removed from card surfaces. |
| Privacy wording | Previous copy implied there was no external processing despite Amigo sending requests to model/research providers; response caching was not explained. | Privacy and security copy now distinguishes local chat storage, provider processing and the short four-minute research-response edge cache. |
| Project records | The shipped version and release notes need to describe the changes. | Bumped package metadata to 7.2.4, updated the changelog, regenerated local asset bundle/build stamps and added this audit record. |

## Validation

| Check | Result |
|---|---|
| `node scripts/doctor.mjs` | 6/6 passed: modules, pages, deep audit, scan, health and drift. |
| `npm run check` | Passed: 149 JS modules parsed/imports resolved, 31 HTML routes and local assets consistent, 22 article frames passed. |
| `node scripts/deep-audit.mjs` | No errors; one existing CSS warning remains: 173 `!important` declarations in `assets/css/reconstruction.css`. |
| Targeted intent/UI/privacy/security tests | 69 passed in the focused combined run. A final CSS/layout subset also passed after arrow cleanup. |
| `npm test` | 474 tests discovered; 458 passed and 16 could not load because `node_modules/jsdom/index.js` is absent from the incomplete dependency installation. This is not recorded as a clean full-suite pass. |
| Browser geometry/axe checks | Not run: the checkout does not contain an installed Playwright package/browser automation runtime. The available system Chromium did not complete a headless capture reliably. |

The container's Node runtime was v22.16.0, below the project's declared Node
range (`^22.22.2 || ^24.15.0 || >=26.0.0`). The missing jsdom installation
also prevents a valid full-suite conclusion. Install the declared dependencies
under a supported Node version and rerun `npm ci`, `npm test`, `npm run
check:layout`, `npm run check:site`, `npm run check:browser` and
`npm run check:a11y` before publishing.

## Remaining work and deployment requirements

- The global reconstruction stylesheet still contains 173 `!important`
  declarations. They were not removed wholesale because doing so without
  rendered regression coverage could break unrelated article and research
  layouts. The Amigo redesign is isolated in its own scoped stylesheet instead.
- No separate previous-project source archive was included. The earlier design
  specifications and audit records inside this repository were reviewed, but a
  true side-by-side code or screenshot comparison against another repository
  requires that source to be supplied.
- The published website remains on its current deployed version until the
  owner deploys this v7.2.4 archive. No credentials were available or used.
- For live general-web/current-event retrieval, configure
  `BRAVE_SEARCH_API_KEY` as a Cloudflare Pages Secret. Crossref and Europe PMC
  use public endpoints; `CROSSREF_MAILTO` is optional. If Brave is not
  configured, Amigo must state that live general-web verification is
  unavailable instead of presenting Wikipedia as live news.

## Applied to the repository and re-verified — 29 December 2026

The archive was applied to `main` on top of v7.2.3 and checked with the
repository's own tooling on Node 26.15.1, which has the declared dependencies
installed:

| Check | Result |
|---|---|
| `node --test` | 501 passed, 0 failed |
| `npm run check` | passed — 149 modules, 31 routes, 22 article frames |
| `npm run doctor` | 6 of 6 |
| `node scripts/deep-audit.mjs` | no errors; the 173 `!important` warning remains |
| axe (`scripts/run-browser-check.mjs axe-audit.mjs`) | no violations on any page |
| site sweep | 30 routes clean |
| layout check | all viewports pass |

Two things the archive left broken were fixed on the way in:

- **The article-link underline was restored.** Removing it made axe fail
  `link-in-text-block` on the seven article pages that carry prose — 3,416
  links — because the indigo link (#2f2b69) and the ink text (#191636) are
  1.38:1 apart. WCAG 1.4.1 needs a cue that is not colour; the underline is
  drawn at full colour.
- **Four test files still pinned the old wording** (the Worker's disabled-search
  message, the Amigo welcome line, the privacy/provider sentences, the
  skill-routing regex) and `docs/README.md` did not list this document. They
  were updated to the new behaviour.
