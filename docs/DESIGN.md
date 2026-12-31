# Veridellindo design system

Version: 7.1.0  
Product: Veridellindo — a source-led knowledge library  
Assistant: Amigo

## Product character

Veridellindo makes reliable knowledge easier to discover and read. Its homepage is the visual reference for the product: calm, open, modern and welcoming, with an indigo-led identity, clear typography, generous spacing and source-first content. The interface should feel polished without becoming loud or decorative.

The Veridellindo mark is the single brand identity: two figures clasping one
another, one blue and one amber, each reaching round the other — the clasp
between them is the point, two sources meeting in one answer. The field around
it is transparent, so the mark sits on a surface without a plate behind it.

**Drawn in code, coloured by the theme.** `scripts/build-brand-vector.py` defines
one outline and one head and turns that same geometry 180° about the centre for
the second figure, so the two halves are exact. On every page the mark is one
inline `<symbol id="vd-mark">`, `<use>`d by the header, the footer, the launcher
and Amigo, with its two figures filled from the theme tokens: `--vd-mark-1`
`#1e3bb0` and `--vd-mark-2` `#c97a06` on the light page (8.1:1 and 3.0:1 against
`#f3f2f2`), `#8fa8ff` and `#ffb84d` on the dark one (8.5:1 and 11.3:1 against
`#0c0b1d`). The amber is one step deeper than the artwork's `#F59E11`, which
measured 1.9:1 on the page ground. Because the fill is a token, the mark follows
the reader's theme toggle — an `<img>` cannot. The maskable app icon is a light
`#f3f2f2` tile so the blue figure never sinks into a dark field. Nothing about
the *text* palette is exempt: every text role still clears 4.5:1. Amigo is a
first-party workspace within the library, not a separate product brand. It uses
the same palette, typography, surfaces and interaction language.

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

`assets/css/` holds seven files and the site links five of them. This table is
measured from the pages themselves, not from intent.

| Sheet | Linked by |
|---|---|
| `brand-refresh.css` | all 31 pages |
| `reconstruction.css` | all 31 pages — the 7.1 visual reference |
| `home-uidai.css` | `index.html` only — the home page's UIDAI design language (28 December 2026) |
| `bundle-e75b07654a.css` | `research/index.html` only (built from `research-desk.css` + `research-chat.css`) |
| `design/tokens.css` | `amigo/index.html` only |

The other two — `research-desk.css` and `research-chat.css` — are the sources of
that built file rather than sheets a page asks for by name.

**Thirteen sheets used to sit here loaded by nothing**: `amigo-ui`,
`article-layout`, `design-system`, `editorial-v7`, `experience`, `mobile`,
`polish`, `preferences`, `refine`, `styles`, `system`, `unslop` and
`visual-consistency` — about 470 KB that no page fetched. They were removed in
7.1.34, together with the build code that would have injected them and the
seventeen tests that held their rules. `unslop.css` was the next design
direction, and it was never wired to a page; if that direction returns it comes
back as a linked sheet with its rules under test, not as a file on disk.

A sheet that ships but loads nowhere is not a bug by itself. A comment claiming
it loads everywhere is, and this table is what replaced those comments.

## Source files of the shared visual language

- `assets/css/brand-refresh.css` — brand and semantic palette tokens.
- `assets/css/reconstruction.css` — homepage reference layout and shared presentation, plus the `@font-face` rules for the reading serif.
- `assets/css/home-uidai.css` — the home page only: the UIDAI palette, cards and section panels.
- `assets/js/reconstruction/app.js` — homepage enhancement and client-side routes.
- `amigo/redesign.css` and `amigo/app.css` — Amigo workspace layout and controls.
- `scripts/stamp-build.mjs` — consistent HTML, asset and build identifiers.
- `scripts/doctor.mjs` — consolidated code, metadata, health and drift checks.

## Amigo's mascot and agent studio

`assets/img/brand/amigo-agent-mascot.webp` is the chat character: a friendly,
blue-and-cyan robot with a warm amber antenna accent. The optimized transparent
WebP is self-hosted and used in the Amigo welcome panel, compact header agent
control, Agent Studio dialog and the home page's Amigo promo card — one
character everywhere (the earlier vector `amigo-mascot.svg` was retired in
7.3.1). It is decorative wherever it is shown and carries empty alt text plus
`aria-hidden="true"`. The robot does not appear beside every assistant message
and does not replace the typing/status indicator.

The Agent Studio is a searchable view over the existing specialist `SKILLS`
catalogue. It offers Smart routing and the named specialist skills without
creating a second source of truth for agent definitions. A manual choice is
persisted in Amigo settings; Auto remains the default for new users.

## Motion and the reading serif

- **Motion.** `assets/js/motion.js` (GSAP 3.15.1 + ScrollTrigger, self-hosted in
  `assets/js/vendor/gsap/`) gives the hero a short entrance stagger, the
  sections a 18px rise-and-fade as they scroll in (`ScrollTrigger.batch`, once),
  and the numbers band a count-up. It returns before touching the page when
  GSAP is missing or the reader prefers reduced motion, and it leaves the Amigo
  workspace alone. Every page except `amigo/index.html` loads it after the two
  GSAP scripts.
- **Reading serif.** Newsreader (SIL OFL 1.1), self-hosted as Latin woff2
  subsets in `assets/fonts/`, declared with `font-display: swap` and used for
  display headings and article paragraphs via `--title-font`. The UI stays in
  the system sans stack, so the CSP stays `'self'` and no font request leaves
  the site.
