# Veridellindo 7.0.0 — Release and audit

Date: 10 December 2026  
Source: `veridellindo-main.zip` supplied by the site owner  
Build: Version 7.0.0

## Release intent

A major editorial reconstruction of the presentation layer and article-reading experience. The target is a modern reference library with a durable encyclopedic character: quiet paper-and-ink surfaces, restrained accent colour, serif reading typography, measured columns and information hierarchy. This is not a generic AI dashboard or marketing-template redesign.

## Delivered changes

### Sitewide design

- Replaced the previous design-token palette with a coherent paper/ink palette for light and dark themes.
- Added `assets/css/editorial-v7.css` as the final editorial layer across site routes. The build script keeps it separate from legacy generated bundles so that it remains the last stylesheet.
- Removed glossy/glass/gradient-heavy presentation from the new visual direction; used restrained borders, flat reading surfaces, consistent spacing and modest corner radii.
- Added responsive rules for the homepage, article reader, side navigation, Amigo and utility surfaces.
- Replaced the crawler/no-JavaScript home introduction with a concise editorial introduction and direct browse links.

### Home information architecture

- Reordered the home SPA around one primary question entry point.
- Removed repeated quick-action cards and the duplicate second ask band.
- Retained the featured article, popular questions, Picture of the Day, categories, trending content and explanatory section.

### Article presentation and images

- Applied a Wikipedia-inspired article layout with readable line length, serif prose, clear section hierarchy, table handling, references, article navigation and page tools.
- Preserved the current 22 static article pages' Wikimedia image URL order and figure-class order. This is regression-guarded by `test/fixtures/article-media-baseline.json` and `test/editorial-v7.test.mjs`.
- Mapped MediaWiki left, right, centre and none alignment classes to corresponding layout behaviour. Default-size thumbnails retain a conventional right-side position in LTR pages. Images are never cropped by the reader layer.
- Changed future article generation to prefer the actual Wikimedia-hosted image embedded in the source article's infobox; pageimages remains the fallback and continues to serve search-card/social metadata.
- Kept current generated article HTML and its images in their original document order; the generator change affects a future content refresh, not the current published content snapshot.

### Amigo interaction honesty

- Changed the always-on Wikimedia research indicator from a non-functional button to an informational note.
- Preserved the app's existing interaction IDs, message flow, history, upload, settings and backend integration.

### Search ownership and QA architecture

- Preserved the Google verification value exactly: `vx-SPrX576HQHzdPve8olT2NBU5I4eBHy7rnqO-1dfk`.
- Preserved the Bing verification value exactly: `4639DD412ABA73E6E1F03C91C3FED52C`.
- Preserved the existing test suite and repository checks; added seven regression tests for release version, verification tags, homepage duplication, Amigo indicator semantics, image alignment, current article media sequence and generator image selection.

## Validation performed

- New v7 regression suite: **7/7 passed** (runs without `jsdom`).
- Focused identity, privacy and Wikimedia evidence tests: **38/38 passed**.
- Full project run: **416 passed out of 425 reported**. The remaining **9 test files** (`amigo-accessibility`, `amigo-document`, `amigo-streaming`, `lead-image`, `picture-of-day`, `router-anchors`, `search-view`, `store` and `translate-panel`) could not load because `node_modules/jsdom/index.js` is missing in the supplied runtime. They are dependency-blocked, not assertion failures in those test cases.
- `npm run check`: passed. It parsed the repository's modules, verified imports, checked **62 JavaScript files and 31 HTML pages**, verified local assets/build IDs and confirmed that every article carries the reference frame.
- `npm run audit:deep`: no blocking problems; **3 CSS maintenance warnings** remain. The v7 stylesheet currently uses `!important` to take precedence over conflicting legacy component declarations. This is documented technical debt for a later measured migration of those older layers; it has not been hidden by changing the audit rules.
- A complete headless-browser visual review is not claimed: Chromium/browser runner is unavailable in this execution environment. The source was statically checked; deployment and live production behaviour were not tested from this workspace.

## Important boundaries

- The supplied project source was rebuilt locally; no deployment was made to Cloudflare Pages.
- The external Google/Bing verification tokens were not edited. No change was made to the public site ownership or DNS.
- The source article content, existing images, source references and credits were not intentionally rewritten. Their current media sequence and figure-class sequence is guarded by an automated regression test.
- The visual system reproduces the semantics of Wikipedia alignment and article structure; responsive viewport widths mean it is not a pixel-for-pixel copy of Wikipedia.

## Release commands

```sh
npm test
npm run check
npm run audit:deep
node --test test/editorial-v7.test.mjs
```
