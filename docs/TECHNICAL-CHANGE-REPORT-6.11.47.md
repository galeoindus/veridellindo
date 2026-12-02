# Veridellindo 6.11.47 — Technical Audit and Improvement Report

**Release date:** 2 December 2026  
**Scope:** Source archive `veridellindo-main.zip` supplied for this review  
**Release build:** `6.11.47` (`fcdd56d` build stamp)

## 1. Executive summary

This release is a focused stability, reader-experience, accessibility, feedback, image-persistence and AI-cost improvement pass. The existing architecture was retained rather than replaced. Changes were made in the current application modules, Cloudflare Pages Functions, Amigo client/worker, style layers and regression tests.

The requested reader changes are implemented: the article's **Translate** action is now beside **Markdown** at the top of the reading surface; the search surface no longer changes geometry on pointer focus; the result/submit control is no longer forced into a circular icon shape; and article prose is displayed as sentence-level QA lines, including Hindi danda punctuation. Feedback has been made more actionable and image-history/download reliability has been strengthened.

The default text model for Amigo has been changed to Google Gemma 4 26B on Cloudflare Workers AI, with the larger Llama 3.3 70B model retained as a selectable stronger option. This is a cost-oriented routing change, not a claim that a benchmark proved Gemma more accurate.

## 2. Codebase audit and preservation decisions

The supplied archive contained 328 entries (approximately 8.36 MB). The application is a multi-layer static/SPA site with article rendering, translation, search, Cloudflare Pages Functions, an Amigo chat application, a separately deployable Amigo Worker, stylesheets, data/content pages and tests.

The audit checked the repository structure and local references, JavaScript parsing/import resolution, HTML page assets/build IDs, file consistency, accessibility-related attributes, URL/link references and relevant feature paths. The deep audit examined 288 source/project files across 22 HTML pages, 59 JavaScript files and 23 CSS files.

**No files were deleted.** This was deliberate. The archive includes multiple CSS layers and generated/hashed stylesheet bundles referenced by static pages and potentially cached clients. It also includes the optional `amigo-worker/` deployment target. No candidate was proven safe to delete without risking an old page, cached asset URL or separately hosted integration. Removing files merely to reduce archive size would have been a higher-risk change than the user's brief justified.

## 3. Changes delivered

### 3.1 Article toolbar and translation placement

**Files:**
- `assets/js/views/article.js`
- `assets/js/article-translate-page.js` (reviewed for standalone article-page compatibility)
- `assets/css/mobile.css`

The SPA reader now places **Translate** and **Markdown** in one compact toolbar before the article body. The translation panel opens directly below those actions, rather than being placed after the full article. The control exposes `aria-expanded` and `aria-controls`, and the translation module is created on first open rather than eagerly for every article.

Standalone article pages retain their progressive-enhancement translation control in the existing article action row. The shared translation engine continues to translate headings, paragraphs and table cells while preserving images and layout.

### 3.2 Search-surface stability and card geometry

**File:** `assets/css/mobile.css`

The main search form now keeps its transform, border geometry and transition stable when the pointer clicks or focuses the input. The search surface no longer jumps/expands because of focus styling. The submit control has an explicit rectangular footprint, readable label sizing, and a 12 px radius rather than being forced into a circular icon button.

Keyboard users still receive a visible focus treatment through `:focus-visible`; pointer interaction is visually quieter. This follows the general WCAG principle that keyboard focus must remain perceivable. It is not a formal WCAG conformance certification.

### 3.3 Sentence-by-sentence QA presentation

**File:** `assets/js/parse.js` (with existing rendering entry points retained in `assets/js/article-points.js`, `assets/js/views/article.js` and `assets/js/article-translate.js`)

Article prose is rendered into sentence-level QA lines. Each complete sentence becomes its own line/list item; the previous behaviour that split a long sentence at a comma or semicolon has been removed. Hindi danda `।` and double danda `॥` are recognised as sentence-ending punctuation alongside `.`, `!` and `?`.

The shared pipeline covers standalone article prose, SPA article bodies and translated article bodies. Headings, lists, tables, images, code and other structured/non-prose content remain their respective semantic elements rather than being flattened into sentence text. Incomplete fragments are preserved rather than silently discarded.

### 3.4 Feedback section redesign

**File:** `assets/js/views/pages.js` (styles in `assets/css/mobile.css`)

The form now asks for structured, actionable feedback:
- feedback type (broken feature, incorrect answer, idea, accessibility, performance, translation or other);
- required short summary and details;
- optional reproduction steps, expected result and actual result;
- optional reply email;
- optional diagnostic context (browser, viewport and timestamp).

It validates required fields before creating a report, offers **Copy feedback report** with a clipboard fallback, and offers **Prepare email draft**. Status messages use a live region for assistive technology.

**Important privacy and deployment boundary:** the form currently prepares a report in the user's browser and opens an email draft for review. It does **not** silently upload feedback or persist reports on a server. The UI states this clearly. Server-side feedback collection would require a configured secure backend/storage or email service; none was present in the supplied deployment configuration, so no fake submission endpoint was added.

### 3.5 Generated image history and downloads

**File:** `amigo/app.js`

The existing IndexedDB-based history path was retained and reinforced. Full image data is retained in IndexedDB snapshots; writes are awaited before the UI releases the send flow; the app requests persistent browser storage on a best-effort basis; and the localStorage fallback visibly marks media that could not be retained rather than pretending it was saved.

Image downloads now use descriptive, MIME-aware filenames and Blob URLs. When a temporary Blob URL expires, the download anchor clears its ready marker and restores the original data URL so a later click can recreate a valid Blob URL. This prevents an old, revoked download URL from remaining as a permanently dead link.

Browser storage is quota-managed and browser-specific. `navigator.storage.persist()` is a request, not a guarantee that every browser will retain unlimited image history. Very large histories can still hit device/browser storage limits.

### 3.6 Amigo: lower-cost default and source discipline

**Files:**
- `functions/api/chat.js`
- `amigo/app.js`
- `amigo-worker/worker.js`

The default Workers AI text model is now `@cf/google/gemma-4-26b-a4b-it`. The 70B Llama model remains available as a stronger explicit choice/fallback. Default client generation settings are more bounded (`temperature: 0.4`, `max_tokens: 2048`) to reduce unnecessary long completions. The system prompt now stresses evidence discipline: do not invent citations or URLs, distinguish retrieved evidence from instructions, cite only sources actually retrieved in the current research context, acknowledge uncertainty and avoid unnecessary research for simple questions.

Cloudflare's model pages currently list Gemma 4 26B at **$0.10 per million input tokens / $0.30 per million output tokens**, while Llama 3.3 70B is listed at **$0.293 / $2.253** respectively. At those published rates, the Gemma option is about 2.93× cheaper on input and 7.51× cheaper on output. Prices can change and actual bill depends on token use, account plan, caching and request pattern. Lower price does not itself prove higher answer accuracy; quality should be measured against a representative question set before making a public accuracy claim.

The image-request route continues to use the configured vision-capable model rather than forcing text-only Gemma to handle image input.

### 3.7 Regression and browser-test fixture maintenance

**Files:**
- `test/reader-feedback-improvements.test.mjs` (new)
- `test/chat-endpoint.test.mjs`
- `scripts/translate-check.mjs`
- `scripts/back-nav-check.mjs`
- `scripts/interaction-check.mjs`
- `scripts/site-smoke.mjs`
- `scripts/amigo-layout-check.mjs`

New source-level regression tests cover toolbar order, static/dynamic/translated QA rendering, Hindi punctuation, stable search focus (including its outer hero composer wrapper), feedback validation/privacy, IndexedDB image retention/download URL recovery and the bounded Amigo default model route. The chat endpoint tests verify that Gemma is selected by default while the stronger model remains selectable.

The translate browser fixture now mocks the same-origin `/api/wiki?u=` path used by the current reader. Browser-test Chromium launches now disable proxy use for local preview URLs.

## 4. External design and technical references consulted

This review used current primary/reference material for the relevant design decisions:

1. **GOV.UK Design System — Feedback component:** recommends a low-distraction opportunity to give feedback, normally at the end of a page, and clear explanation of why feedback is requested and what will happen to it. This informed the feedback form's purpose statement and the explicit local-only submission boundary.  
   <https://design-system.service.gov.uk/components/feedback/>
2. **W3C WCAG 2.2 — Focus Appearance / Focus Not Obscured:** informed retaining a visible keyboard focus state even while suppressing disruptive pointer-focus animation. This implementation has not been certified as WCAG conformant.  
   <https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance>
3. **MDN — Storage quotas and eviction criteria:** documents that browser storage quotas and eviction behaviour differ, which is why IndexedDB persistence remains best-effort and failure is surfaced.  
   <https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria>
4. **Cloudflare Workers AI model documentation:** used to compare the currently published Gemma 4 26B and Llama 3.3 70B IDs/features/prices.  
   <https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/>  
   <https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/>

This is a targeted design/technology comparison against primary design-system and platform documentation, not an exhaustive audit of every website in the world.

## 5. Validation results

| Check | Result | Notes |
|---|---:|---|
| `npm run check` | PASS | 49 module/import checks; 59 JS files parsed; 22 HTML pages and local asset/build IDs checked |
| `npm run audit:deep` | PASS with 1 warning | No structural problems; warning reports 70 `!important` declarations in `assets/css/mobile.css` |
| `npm run doctor` | PASS | All 6 checks passed: modules, pages, deep consistency, source scan, page health and drift |
| Regression suite excluding unavailable jsdom fixtures | PASS | 307 tests passed across 40 test files, 0 failed |
| Full `npm test` | PARTIAL | 307 tests passed; 8 DOM-heavy test files could not load because the supplied `node_modules/jsdom` installation was incomplete/missing. Reinstalling `jsdom` timed out in this environment. |
| Chromium browser checks | NOT VERIFIED | The local Chromium run navigated to `chrome-error://chromewebdata/` instead of loading the local preview; therefore visual/browser automation is not claimed as passed. |

The eight test files blocked by the incomplete `jsdom` installation were: `amigo-accessibility`, `amigo-document`, `amigo-streaming`, `picture-of-day`, `router-anchors`, `search-view`, `store` and `translate-panel`.

## 6. Files intentionally not removed

No existing application, generated bundle, content, configuration or deployment files were deleted. The current CSS layering and stamped assets are part of the static pages' loading/caching contract. The standalone Amigo Worker can be used for a separate origin/deployment. The audit did not establish any files as safely removable without deployment-specific verification.

## 7. Deployment and follow-up checks required

This ZIP is a source/build deliverable; it has **not** been deployed to the live Cloudflare Pages site. Before publishing:

1. Install dependencies cleanly from the lockfile (`npm ci`) in CI or a clean development environment.
2. Run `npm test` so the eight jsdom-dependent suites can load, then run `npm run check:browser` and `npm run check:layout` with a working local Chromium/Playwright environment.
3. Confirm the Cloudflare Pages `AI` binding is enabled for the project's deployment. Confirm any optional OpenRouter secrets only if that fallback is intentionally used.
4. Test the feedback form on the deployed domain and decide whether local email/copy preparation is sufficient or whether a secure server-side feedback storage/email integration should be configured.
5. Run a real image-generation/history/download pass on representative desktop and mobile browsers and test quota/error behaviour.
6. Deploy `6.11.47` to a preview first, review article controls/search/QA output/translation/chat, then promote to production.

## 8. Release contents

The deliverable archive contains the updated project source, release-stamped assets, tests and this report. Runtime dependencies (`node_modules`), Git metadata and temporary test shims are excluded. No temporary WebSocket shim or browser debug artifact is included.
