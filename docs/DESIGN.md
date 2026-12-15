# Veridellindo design system

Version: 7.1.0  
Product: Veridellindo — a source-led knowledge library  
Assistant: Amigo

## Product character

Veridellindo makes reliable knowledge easier to discover and read. Its homepage is the visual reference for the product: calm, open, modern and welcoming, with an indigo-led identity, clear typography, generous spacing and source-first content. The interface should feel polished without becoming loud or decorative.

The Veridellindo mark is the supplied honeybee inside an open hexagonal frame,
drawn as flat low-poly facets in honey and ink: amber `#FFC53D` through
`#7A5410`, with `#1C1608` for the darks. The frame is the hive cell and the
open corner is where the reader's question enters; the gaps between the facets
are transparent, so the mark sits on any surface without a plate behind it.

The mark ships as **two masters**, and this is a rule, not a preference:

- `logo-master.png` — honey and ink, for light surfaces.
- `logo-master-dark.png` — the same drawing with its darks lifted to cream
  (`#F6E4BC`, `#EFD9A9`, `#E8CE96`), for the dark theme, the launcher's indigo
  pill and the maskable icon's navy field. On those surfaces the ink darks sit
  at the same value as the surface and the mark collapses into an amber outline.

`brand-refresh.css` swaps the two with a `content: image-set(...)` rule keyed to
`html[data-theme="dark"]`, with a `prefers-color-scheme` fallback for the frame
before the theme controller runs. Honey is the one accent the mark owns; do not
reuse it for buttons, links or status. Amigo is a first-party workspace within the library, not a separate product brand. It uses the same palette, typography, surfaces and interaction language.

## Design principles

1. **Clarity before decoration.** Give the reader one obvious next step and a visible information hierarchy.
2. **One shared visual language.** Use the same colour tokens, type scale, buttons, focus states and card treatment across discovery, articles, research and Amigo.
3. **Evidence stays visible.** Sources, citations, attribution, captions and article structure are product content, not decoration.
4. **Comfortable reading.** Keep article text in a measured column, preserve paragraph rhythm, and keep tables and code scrollable within their own containers.
5. **Mobile is a first-class layout.** Avoid page-level horizontal overflow, keep touch targets comfortable, and reserve bottom navigation space only on pages that actually show it.
6. **Controls must work.** A visible control must perform its labelled action and expose its state to assistive technology.
7. **Keep the quality gates honest.** Fix the cause of a failed check; never remove, skip or weaken a test merely to make CI green.

## Visual system

The live homepage and `assets/css/reconstruction.css` define the current 7.1 visual reference. `assets/css/design/tokens.css` carries its light and dark palette, typography and shared geometry to articles, Research Desk, Amigo and the other static routes.

| Role | Light | Dark |
|---|---|---|
| Page | `#f4f6fc` | `#111827` |
| Secondary page | `#edf1fb` | `#172136` |
| Surface | `#ffffff` | `#1b263a` |
| Soft surface | `#f5f7ff` | `#222f48` |
| Main text | `#18233a` | `#eef3ff` |
| Secondary text | `#5c6880` | `#c0cbe0` |
| Primary accent | `#315ed8` | `#8ba7ff` |
| Secondary accent | `#7653e8` | `#b09aff` |
| Teal accent | `#16b7b2` | `#55d6ce` |
| Border | `rgba(99,116,157,.18)` | `rgba(173,190,231,.14)` |

Use Inter first, followed by a platform sans-serif stack. Display headings are bold and compact; long-form article text uses comfortable line height and a constrained measure. Cards and controls use softly rounded corners, fine borders and restrained shadows. Gradients are reserved for the brand mark, small accents and selected emphasis. Glass effects belong on persistent navigation and floating controls, never behind long passages of reading text.

The main frame is capped at 1440px. Keep gutters fluid and preserve readable measure on wide screens. Test the 320px, 360px, 390px, 768px, 1024px and 1280px viewport widths used by the browser gate. Amigo is a full-height workspace and must not inherit the site's mobile-dock body padding.

## Page architecture

- **Homepage:** `index.html` provides a semantic, useful first-render fallback. `assets/js/reconstruction/app.js` enhances it with discovery, search, subject categories, popular articles, language selection and route handling.
- **Articles:** `articles/*/index.html` remains crawlable and preserves the source article's order, references, figures, captions and attribution.
- **Reader:** article routes add navigation, contents, reading tools and a constrained text measure without rewriting source content.
- **Research:** `research/` provides the research workspace and its existing data/API contracts.
- **Amigo:** `amigo/` retains conversation history, attachments, provider integration and its Cloudflare endpoint. Its shell follows the homepage's indigo, blue and teal palette while preserving its full-height chat layout.
- **Utility and project pages:** help, topics, questions, credits, sources and policy pages share the same type, spacing, surfaces and responsive rules.

A route should keep its existing working functionality when its styling changes. Do not remove a feature simply because it is not visible on the homepage.

## Article and image fidelity

Treat source article HTML as editorial material. Do not reorder sections, paragraphs, references, tables, captions or figures merely to fit a new layout. Preserve Wikimedia `src`, `srcset`, intrinsic dimensions, alt text and captions.

Honor MediaWiki image alignment when present, including `mw-halign-left`, `mw-halign-right`, `mw-halign-center` and `mw-halign-none`, along with legacy thumbnail alignment classes. Images must remain legible and proportional; do not crop article photographs merely to make uniform tiles. Galleries remain galleries and should not float beside paragraph text.

## Search ownership and release metadata

The Google Search Console `google-site-verification` and Bing Webmaster Tools `msvalidate.01` values in the root `index.html` are owner-supplied verification tokens. They are release invariants: do not rotate, rewrite, remove or replace them as part of a design change.

Release tooling may update `veridell-version`, `veridell-build`, `assets/version.json` and cache-busted local asset URLs. It must not alter third-party ownership tokens.

## Accessibility and resilience

- Provide one meaningful `h1` per page, ordered headings, landmarks and a skip-to-content link.
- Give every form control an accessible name; icon-only actions need descriptive labels.
- Preserve visible keyboard focus, sufficient contrast and reduced-motion preferences.
- Keep mobile controls reachable above system safe areas and avoid phantom page padding.
- Show a useful page heading and explanation before client-side rendering completes.
- Handle unavailable APIs, denied local storage and failed media without taking down unrelated page features.
- Keep dark and light themes usable across all routes.

## Build and quality gates

Run the project checks from the repository root before release:

```sh
npm ci
npm run verify
npm run doctor
npm run check:layout
npm run check:site
npm run check:browser
```

The CI workflow is the release gate. The browser matrix must pass at phone, tablet and desktop sizes. A source audit is not a substitute for rendered browser evidence; verify the site in both themes and with keyboard navigation after visual changes.

## Which stylesheets are live

`assets/css/` holds 21 sheets and the site links five of them. This table is
measured from the pages themselves, not from intent — a sheet in this folder is
not automatically a sheet the browser fetches.

| Sheet | Linked by |
|---|---|
| `brand-refresh.css` | all 31 pages |
| `reconstruction.css` | all 31 pages — the 7.1 visual reference |
| `bundle-e75b07654a.css` | `research/index.html` only (built from `research-desk.css` + `research-chat.css`) |
| `design/tokens.css` | `amigo/index.html` only |

**The other thirteen are not loaded by any page**: `amigo-ui.css`,
`article-layout.css`, `design-system.css`, `editorial-v7.css`, `experience.css`,
`mobile.css`, `polish.css`, `preferences.css`, `refine.css`, `styles.css`,
`system.css`, `unslop.css` and `visual-consistency.css` — about 447 KB in the
repository, and published at `/assets/css/<name>.css` because `.assetsignore`
does not exclude the folder.

Two things follow, and both are deliberate rather than an accident nobody
noticed:

- **`unslop.css` is the next design direction, not the current one.** The
  `[Unreleased]` section of `CHANGELOG.md` describes it — warm paper `#FAF6EC`,
  ink `#14120D`, one blue-indigo accent `#1E4FA3`, a nine-step type scale. None
  of it reaches a reader yet, because no page links the sheet. Until a page
  does, the palette a reader sees is the one in `reconstruction.css`
  (`#f4f6fc` page, `#18233a` text), which is what the table above the source
  list documents.
- **`scripts/stamp-build.mjs` carries the injection blocks that would give a
  non-reconstructed page its shared sheets** — system, article-layout, mobile,
  polish, design-system, amigo-ui, preferences, experience, unslop and
  visual-consistency. Every page links `reconstruction.css`, so
  `isReconstructed` is true for all 31 and none of those blocks can fire. They
  are kept for the first route that ships without the reconstruction sheet.

A sheet that ships but loads nowhere is not a bug by itself. A comment claiming
it loads everywhere is, and that is what this table replaces.

## Source files of the shared visual language

- `assets/css/brand-refresh.css` — brand and semantic palette tokens.
- `assets/css/reconstruction.css` — homepage reference layout and shared 7.1 presentation.
- `assets/js/reconstruction/app.js` — homepage enhancement and client-side routes.
- `amigo/redesign.css` and `amigo/app.css` — Amigo workspace layout and controls.
- `scripts/stamp-build.mjs` — consistent HTML, asset and build identifiers.
- `scripts/doctor.mjs` — consolidated code, metadata, health and drift checks.
