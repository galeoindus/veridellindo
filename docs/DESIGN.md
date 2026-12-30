# Veridellindo design system

Version: 8.0.0  
Product: Veridellindo — a source-led knowledge library  
Assistant: Amigo

## Product character

Veridellindo makes reliable knowledge easier to discover and read. Its homepage is the visual reference for the product: calm, open, modern and welcoming, with an indigo-led identity, clear typography, generous spacing and source-first content. The interface should feel polished without becoming loud or decorative.

The supplied Veridellindo mark remains the single brand identity: two figures
in blue and amber, each reaching around the other, drawn so the clasp between
them is the point — two sources meeting in one answer. The field around the
figures is transparent, so the mark sits on a surface without a plate behind
it.

**The colours are the brand's own, and the measurement is stated as it is.**
The mark is two paths in `#1E3BB0` (blue) and `#F59E11` (amber), as supplied,
with nothing recoloured. Measured against the surfaces it sits on: the blue is
9.1:1 on the white page and 2.1:1 on the dark one; the amber is 2.1:1 on white
and 9.1:1 on dark. Each figure is therefore weak on exactly one surface, which
is what a two-colour logo does — WCAG 1.4.11 exempts logotypes from its
contrast minimum — and the dark theme lifts the artwork by one filter so the
blue figure does not disappear. Nothing about the *text* palette is exempt:
every text role still clears 4.5:1. Amigo is a first-party workspace within the library, not a separate product brand. It uses the same palette, typography, surfaces and interaction language.

## Design principles

1. **Clarity before decoration.** Give the reader one obvious next step and a visible information hierarchy.
2. **One shared visual language.** Use the same colour tokens, type scale, buttons, focus states and card treatment across discovery, articles, research and Amigo.
3. **Evidence stays visible.** Sources, citations, attribution, captions and article structure are product content, not decoration.
4. **Comfortable reading.** Keep article text in a measured column, preserve paragraph rhythm, and keep tables and code scrollable within their own containers.
5. **Mobile is a first-class layout.** Avoid page-level horizontal overflow, keep touch targets comfortable, and reserve bottom navigation space only on pages that actually show it.
6. **Controls must work.** A visible control must perform its labelled action and expose its state to assistive technology.
7. **Keep the quality gates honest.** Fix the cause of a failed check; never remove, skip or weaken a test merely to make CI green.

## Visual system

The live homepage and `assets/css/reconstruction.css` define the current 8.0 **Paper Editorial** visual reference. `assets/css/design/tokens.css` carries its light and dark palette, typography and shared geometry to articles, Research Desk, Amigo and the other static routes. `DESIGN.md` at the repository root is the same system in the agent-readable DESIGN.md format.

| Role | Light | Dark |
|---|---|---|
| Page (ivory) | `#faf9f5` | `#141413` |
| Band (second paper tone) | `#f2f0e8` | `#1a1917` |
| Surface (oat card) | `#f5f4ed` | `#1f1e1c` |
| Soft surface | `#efede4` | `#262624` |
| Main text (ink) | `#141413` | `#faf9f5` |
| Secondary text | `#5e5d59` | `#bcbab0` |
| Faint text | `#6e6d66` | `#9c9a90` |
| Link / terracotta | `#9a4a1f` | `#f0c27a` |
| Accent (buttons) | `#141413` | `#faf9f5` |
| Terracotta accent | `#b45309` | `#e6a15c` |
| Forest accent | `#2f6b45` | `#9fd4b2` |
| Border (hairline) | `#dedcd1` | `#34332f` |
| Ink band (stats, footer) | `#141413` | `#0d0d0c` |

Use Inter first, followed by a platform sans-serif stack, for the interface. Display headings, section headings and long-form article paragraphs use the serif stack (`--title-font`: Iowan Old Style, Palatino, Georgia). Surfaces are flat: oat cards with 1px hairlines and no shadow, sections separated by hairline rules, two ink bands (the numbers band and the footer). There are no gradient buttons, no gradient headings and no aurora behind the hero. Motion is GSAP + ScrollTrigger, self-hosted in `assets/js/vendor/gsap` and driven by `assets/js/motion.js`; it does nothing when the reader prefers reduced motion.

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
| `reconstruction.css` | all 31 pages — the 8.0 Paper Editorial visual reference |
| `home-uidai.css` | `index.html` only — the home page's Paper Editorial layout (30 December 2026) |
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

- `assets/css/brand-refresh.css` — brand and semantic palette tokens, accent families, the Amigo launcher.
- `assets/css/reconstruction.css` — shared 8.0 Paper Editorial tokens, components and the reader.
- `assets/css/home-uidai.css` — the home page only: the paper hero, hairline sections and ink bands.
- `assets/js/motion.js` + `assets/js/vendor/gsap/` — the GSAP entrance, scroll reveal and count-up.
- `assets/js/reconstruction/app.js` — homepage enhancement and client-side routes.
- `amigo/redesign.css` and `amigo/app.css` — Amigo workspace layout and controls.
- `scripts/stamp-build.mjs` — consistent HTML, asset and build identifiers.
- `scripts/doctor.mjs` — consolidated code, metadata, health and drift checks.
