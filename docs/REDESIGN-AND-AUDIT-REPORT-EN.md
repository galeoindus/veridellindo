# Veridellindo — Wikipedia-Style Redesign and Code Audit Report

**Release:** 6.12.34  
**Build stamp:** `6.12.34-5809223`  
**Scope:** Article presentation, static article pages, live article reader, article parsing, article translation view, generator, article index, supporting styles and reader controls.

## 1. Executive Summary

Veridellindo has been redesigned around an encyclopaedia-style reading experience inspired by Wikipedia's article information architecture. The article itself is now the primary interface: a clear lead, a single infobox, hierarchical contents navigation, uninterrupted source paragraphs, inline citations, a complete references section, separate editorial notes, and explicit source attribution.

The work was not limited to visual styling. The audit found places where the static article pages, the live single-page reader, and the article generator did not agree with one another. Those gaps have been corrected so that the new structure is present in the published articles, the live reader, the translated reader, and future article generation.

The repository's curated article collection contains **22 article pages**. The article index previously listed only 13 of them; it now links to all 22.

## 2. Audit Scope and Approach

The supplied project archive was extracted into a clean working copy. The review covered the repository structure and the article-related implementation paths, including:

- Static HTML article pages and the `/articles/` index.
- The live SPA article reader and its article parsing/splitting pipeline.
- Reference collection, citation numbering, reference display and translation display.
- The Python static article generator and its HTML templates.
- Article layout, responsive and research-desk stylesheets.
- Reader appearance controls and shared build/version stamping.
- Repository scripts, imports, page assets and existing automated checks.

Automated repository checks scanned 31 HTML pages, 60 JavaScript files and 23 CSS files; the deep audit reported 314 files in its broader inventory. A targeted test file was added for the article redesign. This was a source-code and static-structure audit; it was not a production deployment or a live third-party API test.

## 3. Wikipedia-Style Article Redesign

### 3.1 Article reading layout

The reader now presents the article in a three-rail layout on wide screens:

1. **Contents rail:** an ordered article outline with an Introduction entry, nested heading levels, References, Notes when present, and source attribution.
2. **Reading column:** the article title and lead, one infobox, the original paragraphs, section headings, media, tables, citations and end matter.
3. **Page-tools rail:** real links to References, Notes where present, source attribution and the methodology note where applicable.

The rails are responsive. The central reading column remains the main focus, and the infobox is placed into the lead prose flow so text can wrap beside it on desktop and stack naturally on smaller screens.

### 3.2 Article prose and heading hierarchy

The live reader no longer converts each article paragraph into sentence-by-sentence bullet points. The article is rendered as an article, not as a question-and-answer breakdown. Paragraphs, lists, tables, block quotations, figures and heading levels retain their source order and structure.

Wide tables are wrapped in independently scrollable containers so that a large table does not force the whole reading column wider than the viewport. Consecutive article media blocks can be presented as a responsive gallery grid.

### 3.3 Infobox consolidation

The article image and genuine article facts are combined into one infobox, following the familiar encyclopaedia pattern. In the static pages, the former duplicate arrangement placed a Quick facts card separately from an infobox that mostly contained page metadata. A desktop CSS rule also hid the fact card at wide viewport widths. That rule was removed, and the source markup was consolidated so the article facts are not lost on large screens.

Non-encyclopedic interface metadata such as source/language/reading-time information is no longer presented as if it were a fact about the article subject.

### 3.4 Semantic navigation

Article navigation now uses real in-page anchors for Article and References (and Related topics where present), rather than presenting non-interactive spans as a simulated ARIA tab widget. The live article container is a labelled region, not a false tab panel. Contents and page-tools links point to actual section IDs.

## 4. Citation, Reference and Notes Integrity

### 4.1 Citation numbering and destinations

Citation targets are numbered in the order readers encounter them in the article. Markers in the infobox do not take numbers ahead of citations in the body text. The reader's reference list is aligned with those numbers, and missing targets are not turned into fabricated links.

For the static pages, Wikipedia-style citation backlink fragments (for example, `^ a b c`) were removed from the displayed citation text. The actual source information is retained.

### 4.2 Separate Notes from References

Three curated static articles contained pronunciation/phonetic annotations in their reference lists. Those entries are now displayed in a separate **Notes** section, and their inline markers point to `#note-N` targets. The affected pages were:

- Himalayas
- Mahatma Gandhi
- Photosynthesis

The same conservative classification rule is now used by the live parser: only entries with explicit pronunciation wording or transcription formatting **and** IPA characters are moved into Notes. Ordinary reference records are not reclassified just because they have no URL or contain unusual characters. The live article reader and translation view both render a Notes section and expose its navigation link when notes exist.

### 4.3 Source resolver links

Where a reference explicitly contains a DOI, PMID or PMCID, the static generator now adds the appropriate DOI resolver, PubMed or PubMed Central destination. Existing safe external HTTP(S) links are preserved. The generator does not invent identifiers or links when the source record does not provide them.

## 5. Article Generator and Regeneration Reliability

The Python generator was updated to generate the same article structure as the redesigned static pages:

- Semantic Article/References navigation.
- A unified infobox containing the lead image and genuine quick facts.
- A contents rail with Introduction, article sections, References, Notes when present, and source attribution.
- A separate Notes section.
- Reference links and safe external identifiers.
- Page-tools links that include Notes only when the article has Notes.

The `npm run articles` command now runs the generator, stamps the build, and reapplies/checks the shared article frame. This prevents future regeneration from silently reverting articles to the previous layout or leaving a new page with stale asset versions.

The generator was tested with a synthetic article fixture covering citation remapping, DOI/PubMed links, Notes extraction, infobox nesting and TOC targets. The complete network-backed fetch/regeneration run was not performed because dependencies could not be installed in this environment.

## 6. Article Index Repair

The static `/articles/` index previously showed 13 cards even though 22 article pages existed. The index now lists all 22 articles, and its count, introductory text and Open Graph/Twitter descriptions have been updated accordingly.

A targeted test now asserts that the index contains 22 article cards and that each published article has a corresponding page.

## 7. Supporting UI and Styling Fixes

### 7.1 Research Desk palette

The Research Desk stylesheet contained duplicated and conflicting colour definitions, including a separate legacy palette. Those conflicting blocks were removed and the Research Desk now uses the shared design-system colour aliases with fallbacks. This keeps the research experience visually consistent with the wider application without replacing its own layout or purpose.

### 7.2 Appearance preferences control

The appearance-preferences handler in `assets/js/wiki-tools.js` captured a DOM control before it existed. As a result, the custom theme-ready event could fail to open the preferences panel. The handler now queries the control at the time it is needed, prevents duplicate opens, and retains a timeout fallback.

### 7.3 Release assets

The project version was advanced from `6.12.33` to `6.12.34`. Build references were restamped, stylesheet bundles were rebuilt, and the sitemap was regenerated. The final build stamp is `6.12.34-5809223`.

## 8. Files and Areas Changed

The main edited areas are:

| Area | Files / paths | Purpose |
|---|---|---|
| Live article reader | `assets/js/views/article.js` | Three-rail article layout, real navigation, prose preservation, infobox placement, Notes links |
| Article parser | `assets/js/parse.js` | Explicit pronunciation-note classification and citation target remapping |
| Reference/Notes UI | `assets/js/answerui.js` | Separate reference and Notes renderers |
| Translation reader | `assets/js/article-translate.js` | Notes support in translated articles |
| Article styles | `assets/css/app.css`, `assets/css/experience.css`, `assets/css/research-desk.css` | Citation/Notes styling, factbox visibility, shared Research Desk palette |
| Appearance control | `assets/js/wiki-tools.js` | Fix stale DOM reference in appearance preferences |
| Static generator | `scripts/gen_articles.py` | Regeneratable Wikipedia-style HTML, references/notes and page tools |
| Static pages | `articles/*/index.html` | Semantic navigation, consolidated infoboxes, cleaned references, TOC targets and Notes |
| Article index | `articles/index.html` | Complete 22-article index and accurate counts |
| Project docs and checks | `README.md`, `test/article-reader-redesign.test.mjs`, `docs/REDESIGN-AND-AUDIT-REPORT-EN.md` | Updated documentation and regression coverage |
| Release metadata | `package.json`, `package-lock.json`, `assets/js/config.js`, `assets/version.json`, generated CSS bundles and stamped HTML | Version/build consistency |

## 9. Defects Found and Corrected

| Defect | Impact | Correction |
|---|---|---|
| Article factbox hidden at desktop widths | Readers could lose the actual subject facts on wide screens | Removed the incorrect hide rule and consolidated subject facts into the infobox |
| Image and facts displayed as competing cards | Lead content was pushed down and did not wrap naturally around the infobox | Combined image and facts into one floated infobox in the lead flow |
| Live reader flattened paragraphs into bullets | Long-form article reading no longer resembled an encyclopaedia | Preserved original paragraphs, headings, lists and tables |
| Simulated tab semantics without real tab behavior | Misleading accessibility semantics and navigation | Replaced with semantic in-page navigation anchors and a labelled article region |
| Static index omitted nine existing articles | Visitors could not discover all curated pages from the index | Rebuilt the index to include all 22 articles |
| Pronunciation annotations mixed into bibliographic references | Readers could mistake pronunciation notes for sources | Separated clear IPA/pronunciation annotations into Notes and remapped their links |
| Reference backlink artefacts shown as source text | Citation entries contained navigation noise | Removed backlink fragments while retaining citation content |
| DOI/PMID/PMCID identifiers were not actionable | Readers had to manually search for referenced papers | Added resolver links when an explicit identifier is present |
| Generator output lagged behind the redesigned pages | Regeneration could revert layout and navigation changes | Updated the generator and article-generation command chain |
| Appearance preferences could fail because of a stale DOM reference | Theme preferences did not reliably open after theme initialization | Re-queried the control on demand and added duplicate-open protection |
| Research Desk had duplicated/conflicting palette blocks | Colours could diverge from the shared design system | Consolidated to shared colour tokens with fallbacks |

## 10. Validation Results

The following checks were run against the modified working copy:

| Validation | Result |
|---|---|
| `node --check` on modified JavaScript modules | Passed |
| `python3 -m py_compile scripts/gen_articles.py` | Passed |
| `node --test test/article-reader-redesign.test.mjs` | **3 tests passed, 0 failed** |
| `node scripts/check.mjs` | 50 modules parsed; all imports resolved; no leftover debug code; version consistent |
| `node scripts/audit-site.mjs` | 60 JavaScript files parsed; 31 HTML pages checked; local assets and build IDs consistent |
| `node scripts/wiki-frame.mjs --check` | All article pages carry the expected frame |
| Static article HTML audit | 22 pages; no duplicate IDs or broken in-page anchors; citation targets resolved |
| Static article index audit | 22 article cards |
| CSS syntax parsing with `tinycss2` | 21 CSS files parsed; 0 syntax errors |
| `node scripts/deep-audit.mjs` | 31 HTML, 60 JS, 23 CSS and 314 files scanned; no blocking problems |
| `node scripts/deep-scan.mjs` | 31 HTML, 140 JS, 19 CSS and 299 files scanned; no blocking problems reported |
| `node scripts/stamp-build.mjs` | 31 HTML pages stamped; 4 stylesheet bundles generated; sitemap contains 30 URLs (21 with images) |

### 10.1 Checks that could not be completed

The full `npm test` suite and browser-driven tests were not run. Installing the project dependencies failed: the online install timed out, and the offline npm cache did not contain the required `xmlchars-2.2.0.tgz` package. The targeted redesign tests and dependency-free repository checks passed, but this does **not** establish that every browser or external-service integration test passes.

## 11. Remaining Non-Blocking Findings

The deep audit reported one stylesheet-maintenance warning: `assets/css/mobile.css` contains 86 `!important` declarations. They were not mass-removed because doing so without browser regression coverage could destabilize responsive layouts.

The deep scanner also emitted heuristic notes for:

- A loose-equality pattern in `amigo/app.js` that appears inside a regular-expression replacement expression.
- An `innerHTML` assignment in `assets/js/article-translate.js`; the value is derived from the cleaned, allow-listed article parser output, but the static scanner cannot prove that data flow on its own.
- Existing `var` declarations in `assets/js/error-report.js` and many other low-priority style notes.

These were recorded rather than silently represented as fixed. No blocking import, syntax, local asset, build-stamp or article-anchor failures were found by the checks run.

## 12. Delivery Notes

The accompanying ZIP contains the redesigned source tree, updated static article pages, the article generator, targeted regression tests and this report. The release version is **6.12.34**. The full dependency-backed and browser-driven test suites remain unverified for the installation reason stated above; no production deployment was performed as part of this work.
