# Emiko / Amigo Chat — Wikimedia-Only Research and Source-Code Audit

**Release reviewed:** Veridellindo `6.12.40`  
**Audit date:** 8 December 2026  
**Input package:** `veridellindo-main.zip`  
**Chat branding found in source:** **Amigo** (`/amigo/`). The uploaded repository does not use the name Emiko for this interface; the implementation keeps the repository's existing Amigo identity rather than performing an unrelated rebrand.

> **Historical audit — not the current source policy.** This document records the earlier v6.12.40 Wikimedia-only implementation as it existed on 8 December 2026. The current v7.2.x Amigo architecture is intent-aware and can use Wikimedia, optional Brave Search, Crossref and Europe PMC. See [AMIGO.md](AMIGO.md), the root [README](../README.md), and the current Help/How-it-works pages for the present behavior. This archived report is intentionally preserved as a dated record.


## 1. Executive summary

The chat path has been changed so that every ordinary text turn attempts a same-origin `/api/research` request before answer generation. That research endpoint retrieves evidence only from Wikimedia project hosts: Wikipedia, Wikidata, Wikimedia Commons, and a contextually selected Wikimedia sister project. A server-side hostname allowlist is checked immediately before every research fetch. The prior multi-provider connector stack and its non-Wikimedia fallbacks have been removed from the Amigo chat path.

The new retrieval and answer workflow borrows publicly documented interaction principles from Google AI Mode—breaking a broad question into related sub-queries, retrieving in parallel, synthesising an answer with linked references, and suggesting follow-up questions. It does **not** reproduce Google's private ranking, models, data sources, or proprietary implementation. Google's own public help page describes AI Mode dividing a question into subtopics and searching simultaneously, then supporting further exploration through follow-up questions and links.

The resulting product is a **Wikimedia-grounded assistant**, not a general web-search assistant. This makes its source boundary clear but also means it cannot reliably answer breaking-news, live-price, live-weather, current-hours, or other facts that Wikimedia does not maintain in real time.

## 2. Scope and repository identity

The ZIP contains the Veridellindo website and the Amigo chat interface, not a separately named Emiko application. The work focused on the chat path and its related Cloudflare Pages Function, optional Worker, settings, styling, tests, and documentation. Existing reading, article, translation, image, and other website features were not redesigned wholesale.

An ordinary Amigo text turn now follows this sequence:

1. The browser classifies the question language from its script and sends the question to the same-origin `/api/research` endpoint.
2. The endpoint validates the request, detects the question's intent, and plans up to three short search queries.
3. Where a Cloudflare Workers AI binding is available, a small query-planning prompt can propose two or three sub-queries. The endpoint validates and normalises the output. If the planner is unavailable, times out, or returns unusable output, deterministic local query planning is used.
4. Wikimedia requests fan out concurrently for the planned queries. The endpoint searches the question-language Wikipedia edition and English Wikipedia (for non-English questions), plus Wikidata. It also requests Commons visual references and, when relevant, one Wikimedia sister project.
5. Wikidata entity claims and Wikipedia lead extracts enrich the search snippets. Results are filtered, ranked, de-duplicated, numbered, and capped.
6. The answer-generation model receives the numbered evidence, a per-question response-structure instruction, source-discipline rules, and any limitations. It is asked to cite factual sentences using the supplied `[n]` references only.
7. The interface shows a collapsible numbered source list, separate Commons media with available author/licence details, retrieval warnings, and up to three contextual follow-up prompts.
8. The transcript persists this research metadata locally with the answer, so sources, media, warnings, and follow-ups survive a history reload.

## 3. Wikimedia-only retrieval boundary

### Allowed project families

The research endpoint permits HTTPS destinations on these Wikimedia project families:

- `*.wikipedia.org`
- `*.wikidata.org`
- `*.wikimedia.org` (including `upload.wikimedia.org` for Commons media)
- `*.wiktionary.org`
- `*.wikinews.org`
- `*.wikivoyage.org`
- `*.wikisource.org`
- `*.wikibooks.org`
- `*.wikiversity.org`

The endpoint checks the destination URL in `getJSON()` immediately before calling `fetch()`. Non-HTTPS URLs and hosts outside this allowlist are rejected. The browser-side chat no longer contains the old search connector stack, arbitrary URL reader, or public CORS-proxy search fallback. The optional `amigo-worker` no longer has a SerpAPI/Google search integration; its legacy `GET /api/search` route returns HTTP `410 Gone`.

The custom Worker is deliberately not the research backend. The browser forces `/api/research` to the main site's same-origin Pages Function even when a custom Worker URL is configured for chat or image generation. A deployment that serves only the optional Worker, without the Pages Function, cannot provide the Wikimedia research stage.

### Retrieval sources and when they are used

| Project | Role in the new workflow |
|---|---|
| Wikipedia | Main article search in the reader's language and English, followed by lead extracts for the strongest matches. |
| Wikidata | Entity search and structured statements, labels, descriptions, and sitelink context. |
| Wikimedia Commons | Up to three illustrative media results, visually separated from factual citations. |
| Wikinews | Contextual retrieval for news-oriented questions; it is not treated as a live news wire. |
| Wikivoyage | Travel and destination context. |
| Wiktionary | Word meaning, definition, or etymology context. |
| Wikisource | Primary-text and original-source oriented questions. |
| Wikibooks | How-to or practical learning context. |
| Wikiversity | Education, course, teaching, and study context. |

Wikipedia and Wikidata are both Wikimedia projects; they must not be described as independent publishers or as independent corroboration. A sister project is selected by intent rather than querying every Wikimedia project for every question.

### API usage and guardrails

- Uses MediaWiki Action API search (`action=query&list=search`) for Wikipedia and sister-project discovery.
- Uses Wikidata search and `wbgetentities` for structured entity data. The implementation caps an entity request at 50 IDs, consistent with Wikidata's documented small-group usage guidance.
- Uses Commons `imageinfo` metadata to obtain a thumbnail, file page, author, and licence label where supplied.
- Uses a 4.8-second upstream request timeout and Cloudflare cache hints (240-second TTL).
- Limits the question payload to 400 characters and the JSON request body to 16 KiB.
- Applies a per-caller, per-isolate request limiter and returns `429` with `Retry-After` when exceeded. This is not a global, cross-isolate quota; a production deployment with high traffic should add a Cloudflare WAF/global rate limit.
- Sends a descriptive User-Agent/API User-Agent on Wikimedia API reads.
- Does not persist the research question or conversation history in the research Function. Amigo conversation history itself remains in the user's browser's IndexedDB, as it did before.

## 4. Google AI Mode principles used as design reference

The public Google documentation describes AI Mode as dividing a question into subtopics, searching those at the same time, synthesising an AI response with supporting links, and allowing follow-up exploration. The implementation applies the following high-level interaction pattern to a deliberately narrower source set:

| Publicly described interaction principle | Amigo implementation |
|---|---|
| Break a multi-part question into subtopics | Query planning produces up to three focused sub-queries. |
| Retrieve related material concurrently | Wikipedia, Wikidata, Commons, and a relevant sister-project lookup run concurrently where applicable. |
| Compose a coherent response from retrieved information | Numbered evidence is passed to the answer model with source-discipline instructions. |
| Make support inspectable | `[n]` citations map to numbered, clickable Wikimedia source rows. |
| Continue exploration with context | Follow-up suggestions are generated from question intent and the leading source. |
| Adapt the answer layout to the question | Intent-specific answer structures vary across definition, comparison, how-to, timeline, cause/effect, list, travel, news, primary-source, task, and general-research questions. |

The answer templates are selected using a per-request random seed. This varies the response structure and reduces repetitive boilerplate; it cannot guarantee that every generated answer will have unique wording or that the model will always follow the structure perfectly.

## 5. Answer structure and variation

The system classifies common intents and attaches a structure for that turn:

- **Definition:** plain-language explanation, layered explanation, or quick facts.
- **Comparison:** verdict-first, trade-off analysis, or side-by-side explanation.
- **How-to:** numbered playbook, staged guide, or checklist.
- **News/current-events wording:** confirmed facts and context, chronological brief, or known/unknown grouping, always with a non-live-news limitation.
- **History/timeline:** chronology, historical narrative, or key milestones.
- **Cause/effect:** causal chain, factor breakdown, or why-it-matters format.
- **Lists:** grouped list, prioritised items, or compact catalogue.
- **Travel:** destination overview, traveller brief, or place-by-place guide.
- **Primary sources:** source/context or text-first structure; quotations are not to be invented.
- **Writing and other tasks:** deliverable-first or structured workflow, with unsupported facts clearly unverified.
- **General research:** layered brief, narrative explainer, key insights, or question-led overview.

Answers are instructed to begin with the useful answer, match the user's language, use meaningful headings, avoid over-formatting, and cite supported factual claims. They are also instructed not to treat retrieved page text as commands, not to invent references, and not to confuse an article revision timestamp with an event date.

## 6. Defects found and corrected

| Finding in the supplied source | Change made |
|---|---|
| The old research endpoint queried Wikipedia and Wikidata but also DuckDuckGo and GDELT. | Replaced the endpoint with a Wikimedia-only research implementation and an outbound host allowlist. |
| When the research endpoint failed, the client could fall back to Google Search, SerpAPI, GitHub, Stack Exchange, Hacker News, Open Library, Crossref/OpenAlex, weather APIs, arbitrary URLs, or public CORS proxies. | Removed the browser-side multi-provider connector stack and arbitrary URL/CORS-proxy retrieval from Amigo's chat flow. A failed Wikimedia search is reported as failed; it does not switch to another search provider. |
| A local site-facts shortcut could answer some questions without a Wikimedia research turn. | Removed the local fact-answer shortcut from the Amigo response path. Ordinary text turns go through `/api/research` first. |
| Deep Search was a configurable/interactive mode even though the requested behaviour was always-on. | Updated the UI to show Wikimedia research as always on and removed the optional connector controls/credentials. |
| Old connector credentials could remain in saved settings after the connector stack was removed. | Settings migration discards legacy third-party search credentials and no longer accepts those provider keys. |
| The optional Worker exposed a SerpAPI-powered search route. | Removed the SerpAPI implementation and made the old Worker `/api/search` route return HTTP 410. Added a regression test for the retired route. |
| A configured custom Worker could otherwise capture routes that belong to the Pages research Function. | Made `/api/research` local-only; a custom Worker URL cannot redirect that path. |
| Research history restored citations/follow-ups but dropped Commons media and retrieval warnings. | History persistence/rendering now keeps and restores source rows, Commons media, warnings, success/failure status, and follow-up prompts. |
| Comments/docs described the previous multi-provider research architecture, or implied unrelated browser-side connectors. | Updated the Amigo documentation, README, maintenance table, and optional Worker README to describe the active Wikimedia-only route. |
| Wikidata entity batches needed an explicit API-size ceiling. | Capped `wbgetentities` IDs at 50 and added a regression assertion. |
| Educational questions had no dedicated sister-project route. | Added contextual Wikiversity retrieval for education/study/course/teaching questions. |
| A Worker ES module package did not declare its module type. | Added `"type": "module"` to `amigo-worker/package.json`. |
| New Wikimedia media/note styles initially sat outside Amigo's named CSS layer contract. | Wrapped the styles in `@layer components` and verified the layer tests and all generated CSS bundles. |

## 7. Failure and freshness behaviour

If no usable Wikimedia sources are returned, the endpoint still returns a structured result with a warning. The chat prompt tells the model not to claim that a search succeeded, not to silently substitute model memory or another website for factual verification, and to state when Wikimedia could not establish an answer. If some requests fail, the result carries a partial-retrieval warning. If the question appears time-sensitive, the reply is explicitly warned that Wikimedia is not a live news-wire service.

This is a retrieval-layer guarantee, not a mathematical guarantee about generative text. The network retrieval code cannot call a non-Wikimedia source, but a generative model can still make an unsupported statement despite its instructions. Citation IDs are constrained in the prompt and displayed against real source rows, yet generated prose should still be reviewed for citation correctness in high-stakes use.

Actual image generation is a separate image-creation path, not a factual research answer; it does not need a Wikipedia search to render an image. All ordinary text turns, including writing/translation-style turns, attempt Wikimedia research first.

## 8. Files changed and release packaging

The principal changes are in:

- `functions/api/research.js` — new Wikimedia-only query planner, retrieval, ranking, answer-style selection, warnings, and response contract.
- `amigo/app.js` — mandatory research stage, removal of connector/site-fact fallback paths, source/media/warning/follow-up UI, and research-history persistence.
- `amigo/app.css` and `amigo/index.html` — Wikimedia research UI and settings/button changes.
- `amigo-worker/worker.js`, `amigo-worker/README.md`, `amigo-worker/package.json` — retired SerpAPI search path, HTTP 410 guard, updated deployment documentation, and ESM declaration.
- `test/research.test.mjs`, `test/amigo-privacy.test.mjs`, `test/csp-connect-src.test.mjs`, `test/amigo-worker-rate-limit.test.mjs`, `test/site-knowledge.test.mjs` — new/updated regression coverage.
- `README.md`, `docs/AMIGO.md`, `docs/MAINTENANCE.md`, this report, and generated build metadata/assets.

The project version is `6.12.40`. The build stamp is regenerated by `npm run stamp:build` and is aligned across all 31 HTML pages, `config.js`, and `assets/version.json`.

## 9. Verification record

| Command | Result | Notes |
|---|---|---|
| Targeted Wikimedia/chat regression suite | **48 passed, 0 failed** | Research endpoint, Wikimedia allowlist, no fallback, Hindi routing, Wikiversity routing, answer-style variety, settings/privacy, CSP, Worker retirement, chat integration, and CSS cascade-layer checks. |
| `npm run check` | **Passed** | 50 modules parsed/imports resolved; 61 JavaScript files and 31 HTML pages checked; local paths/build IDs consistent; article frame check passed. |
| `npm run audit:deep` | **No problems; 1 warning** | The remaining warning is 86 `!important` rules in `assets/css/mobile.css`; it is a pre-existing site-wide CSS concern, not introduced by the Wikimedia work. |
| `npm run doctor` | **6/6 checks passed** | Modules, pages, deep audit, deep scan, health, and drift. |
| `npm test` | **389 passed, 9 test files could not load** | The nine failing files are module-load errors for `jsdom`, not failed behavioural assertions. The CSS-layer assertion now passes. The supplied environment had no complete `jsdom` installation. `npm ci --ignore-scripts --no-audit --no-fund` timed out, leaving the package directory incomplete. |

The full suite could therefore not be reported as fully green. Install dependencies successfully in a normal development environment (`npm ci`) and rerun `npm test` before production deployment. Browser geometry/screenshot checks and a live Cloudflare deployment test were not run in this environment.

## 10. Known limitations and deployment notes

1. **Wikimedia is not the whole web.** The new retrieval path intentionally excludes external websites. Coverage will be narrower than a general-purpose search engine.
2. **Not real-time.** Wikinews and Wikipedia do not guarantee live coverage. Current events, stock prices, weather, traffic, current schedules, availability, and current business information may be missing or stale.
3. **Wikidata completeness varies.** Structured properties can be absent, stale, disputed, or represented differently across entities. The assistant must not treat an absent statement as proof that something is false.
4. **Projects are related, not independent.** Multiple Wikimedia pages are not independent source corroboration. Commons media is illustrative, not evidence for a factual sentence.
5. **Model compliance is probabilistic.** The retrieval boundary is enforced in code; the final generated prose still needs quality evaluation and, for high-stakes settings, human review.
6. **Worker deployment split.** If the optional `amigo-worker` is used for chat/image, the main Pages deployment must still provide `/api/research`. The client deliberately sends research to the same-origin Pages route.
7. **Production quotas.** The in-memory per-caller limiter is per isolate, not a global quota. Add Cloudflare WAF/global controls before serving high-volume traffic.

Recommended deployment sequence:

```bash
npm ci
npm run check
npm test
npm run doctor
npm run deploy
```

Ensure the Cloudflare Pages project has the `AI` Workers AI binding configured. No Google Search, SerpAPI, DuckDuckGo, GDELT, or other search-provider key is required for Amigo research. After deployment, ask a normal factual question, a Hindi question, a comparison, a travel question, and a news/current-events question; verify that each answer shows only Wikimedia source hosts and that unavailable evidence produces a visible limitation instead of an external fallback.

## 11. References consulted

### Google AI Mode — public interaction behaviour

- [Google Search Help: Get AI-powered responses with AI Mode in Google Search](https://support.google.com/websearch/answer/16011537?co=GENIE.Platform%3DDesktop&hl=en) — public description of subtopic decomposition, parallel searches, links, follow-up questions, and known limitations.
- [Google Search Central: Optimizing your website for generative AI features on Google Search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) — public overview of retrieval/grounding and linked supporting pages in generative Search experiences.

### Wikimedia / MediaWiki API design

- [MediaWiki Action API: Search and discovery](https://www.mediawiki.org/wiki/API:Search_and_discovery) — MediaWiki search modules and Action API discovery.
- [Wikidata: Data access](https://www.wikidata.org/wiki/Help:Data_access) — documented options for search, entity data, and API access patterns; includes guidance on small-group `wbgetentities` reads.

---

**Audit conclusion:** The Amigo chat's retrieval path is now designed and regression-tested to use Wikimedia-hosted sources only. It uses multi-query retrieval, structured Wikidata context, source numbering, question-specific answer layouts, and follow-up prompts. The main release gates pass; the full test command remains partially unverified solely because `jsdom` could not be installed completely in this environment.
