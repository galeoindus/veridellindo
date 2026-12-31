# Third-party notices

This site ships no third-party CSS framework or icon set. Every stylesheet
under `assets/css/design/`, every component rule and every icon drawn into the
interface chrome is authored for this project and lives in this repository.
Two third-party assets ship with it and are listed below: GSAP (motion) and the
Newsreader typeface (self-hosted woff2 subsets).

Brand marks are the exception, and they are not interface icons: the Credits
and Sources & attribution pages show other owners' logos to identify the
projects and services this site uses. Those marks belong to their owners, are
shown unaltered, and are listed in "Brand marks shown at runtime" below. The
Simple Icons glyphs (`assets/img/credits/*.svg`) come from the `simple-icons`
package, CC0 1.0.

Two JavaScript libraries are loaded at runtime, on demand, and are listed below:
they are fetched from a public CDN only when the feature that needs them is
used, never on page load.

## Shipped with the site

| Asset | Version | Licence | Files |
| --- | --- | --- | --- |
| GSAP + ScrollTrigger | 3.15.1 | GreenSock standard "no charge" licence — https://gsap.com/standard-license | `assets/js/vendor/gsap/`, loaded by every page for `assets/js/motion.js` |
| Newsreader (Latin woff2 subsets: 400, 600, 700 upright and 400 italic) | 6.0.2 (Fontsource) | SIL Open Font License 1.1 | `assets/fonts/newsreader-latin-*.woff2`, declared in `assets/css/reconstruction.css` |

Amigo's mascot (`assets/img/brand/amigo-agent-mascot.webp`) is drawn for this
project in the site's own blue and amber palette; it is not a third-party asset.

## Loaded at runtime, on demand

| Package | Version | Licence | Loaded by |
| --- | --- | --- | --- |
| @huggingface/transformers | 3.0.2 | Apache-2.0 | `assets/js/rank.js` — the optional "Understand meaning" sentence ranker, with the `Xenova/all-MiniLM-L6-v2` weights |
| pdf.js | 3.11.174 | Apache-2.0 | `amigo/app.js` — reading a PDF the reader attaches |

## Brand marks shown at runtime

These are other owners' trademarks, shown only to identify the project or
service named beside them. Nothing here is redistributed as part of this
project's own assets, and each remains under its owner's brand rules.

The table below was checked against the two files that render these pages —
`assets/js/views/pages.js` for Credits and `assets/js/reconstruction/app.js` for
Sources & attribution — so a mark that appears on neither page is not listed,
and every mark that does appear is.

| Mark | Where it is shown | Source |
| --- | --- | --- |
| Wikimedia project marks (Wikipedia, Wikidata, Commons, Wikiquote, Wikisource, Wikibooks, Wikiversity, Wikivoyage, Wiktionary, Wikinews) | Credits, Sources & attribution | local `assets/img/providers/wikipedia.png`, `commons.png` and the Simple Icons SVGs in `assets/img/credits/` (wikipedia, wikidata, wikiquote, wikisource, wikibooks, wikiversity, wikivoyage); `commons.wikimedia.org` file redirects for the Wikinews and Wiktionary logos |
| Wikimedia Foundation mark | Sources & attribution | local `assets/img/credits/wikimediafoundation.svg`, beside the sister projects and the Pageviews API |
| Cloudflare | Credits, Sources & attribution | local `assets/img/credits/cloudflare.svg` (Simple Icons) on both pages |
| OpenRouter | Credits, Sources & attribution | local `assets/img/credits/openrouter.svg`, the official glyph from `openrouter.ai/brand`, unaltered |
| Google Translate | Credits, Sources & attribution | local `assets/img/providers/translate.png` on Credits; local `assets/img/credits/googletranslate.svg` (Simple Icons) on Sources & attribution |
| Mozilla (pdf.js) | Credits | local `assets/img/credits/mozilla.svg` (Simple Icons) |
| GitHub Actions | Credits, Sources & attribution | local `assets/img/credits/githubactions.svg` (Simple Icons) |
| Hugging Face | Credits, Sources & attribution | local `assets/img/credits/huggingface.svg`, used for Transformers.js, all-MiniLM-L6-v2 and the model hub |
| Python, Git, Node.js, sharp | Credits, Sources & attribution | local `assets/img/credits/python.svg`, `git.svg`, `nodedotjs.svg`, `sharp.svg` |
| Project Gutenberg, Internet Archive, PubMed | Sources & attribution | local `assets/img/credits/gutenberg.svg`, `internetarchive.svg` and `pubmed.svg` (Simple Icons) |
| Open Library, Crossref, OpenAlex, Europe PMC, DOAJ, MyMemory | Credits, Sources & attribution | each service's own favicon |
| GitHub organisation avatars (Beautiful Soup, lxml, Chromium, jsdom, axe-core, ws, Dependabot, and the maintainer's own avatar) | Credits, Sources & attribution | `github.com/<owner>.png`, used as an identifier where no separate brand mark is published |
| Sarvam AI | Credits | Sarvam AI's own wordmark, `assets/img/partners/sarvam-wordmark-black.svg` |

## Development-only packages

These are installed by `npm ci` for checks and tests. They are not shipped to
the browser and are not part of the deployed site.

| Package | Version | Licence | Purpose |
| --- | --- | --- | --- |
| axe-core | 4.14.x | MPL-2.0 | Accessibility audit run by `npm run check:a11y` |
| jsdom | 29.x | MIT | DOM tests in `test/` |
| sharp | 0.35.x | Apache-2.0 | Image generation in `scripts/brand-assets.mjs` |
| ws | 8.23.x | MIT | Browser checks over the Chrome DevTools protocol |
| playwright | 1.66.x | Apache-2.0 | Pins the Chromium build the browser checks run against; `ci.yml` installs it with `npx --no-install playwright install`. The checks themselves drive that browser over the DevTools protocol through `ws` |

## Reference only, no code included

The redesign took *rules* from published design guidance and wrote its own
implementation: one 24px icon box with a 2px stroke, one spacing ladder, one
`prefers-reduced-motion` guard, and one card geometry. No CSS, SVG, markup or
font file from another project is copied into this repository. Projects that
were read for reference, with their licences, are recorded in the review notes
in `docs/`:

- Bootstrap — MIT (code), CC BY 3.0 (documentation)
- HTML5 Boilerplate — MIT
- Normalize.css — MIT
- Pure.css — BSD-3-Clause
- Tabler Icons — MIT
- Lucide — ISC (a named Feather-derived subset under MIT)
- AOS — MIT
- Swiper — MIT
- Animate.css — Hippocratic License 2.1 in current versions (not used here)
- React Bits — MIT + Commons Clause (not used here)
- shadcn/ui, Magic UI — MIT (not used here)
- Aceternity UI — free-tier terms not published (not used here)
- Cruip Open React Template — self-declared GPL with a contradictory
  no-redistribution clause (not used here)

## Content and data

Wikipedia article text is CC BY-SA 4.0. Wikidata is CC0 1.0. Wikimedia Commons
files carry their own licence, shown with each image. Provider marks are shown
for identification only and remain the property of their owners.

The full content terms — including what share-alike means for a reused
paragraph and how media is checked file by file — are in
[`docs/CONTENT-LICENSES.md`](docs/CONTENT-LICENSES.md). They are kept out of
`LICENSE` so that file stays the exact MIT text, which is what GitHub reads to
identify the repository's licence.
