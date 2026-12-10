# Veridellindo Design System

Version: 2.0  
Product: Veridellindo — every answer, with its source

## Identity

**The name.** *Veridellindo* — from *veri-* (true) and *-dell* (a small valley, a
sheltered place). A quiet place where things are checked. The product is
Veridellindo; the conversational assistant is Amigo. There is no mascot: see
**No character** below.

**The mark.** The supplied Veridellindo logo is a hexagonal emblem built from
interlocking cubes: indigo and royal blue on the left, cyan and teal on the
right, with white faces reading as light through the form. Use the same master
artwork — `assets/img/brand/logo-master.png`, cut from the supplied image and
carried on a transparent field — for the site header, browser icons, app icons
and social preview. Every raster is generated from that one master by
`npm run brand-assets`; never hand-export a second drawing of it, and never
replace the brand mark with the mascot.

**No character.** Amigo used to greet readers with a botanical companion: nine
pose assets, an avatar on every assistant turn and a mood map from request
state to pose. It is gone, by the owner's decision — the chat identifies the
assistant with its name and a signature line, and the waiting state is three
dots, which report progress rather than a personality. Do not reintroduce a
mascot, a pose set or an avatar column.

**The tile.** The mark's own gradient is the visual anchor: indigo through
royal blue into blue, on the surfaces that carry text. Use it sparingly for
primary actions, active states and brand accents. Cyan and teal are the
secondary family and stay decorative — a white label on the cyan end of the
gradient is only 2.2:1, so any surface with text on it stops at `#1a63d8`.
Keep reading surfaces quiet, opaque and high contrast so the full-colour logo
remains distinctive.

**The promise.** *Every answer, with its source.* It is the tagline, the
manifest description, the `alternateName` in structured data and the first line
of the README. If a new surface needs a one-line description, use that line
rather than inventing a second one.

**The colours.** Cool white (`#f5f8fd`) and deep navy (`#070d1a`) surfaces
support the indigo, blue, cyan and teal brand gradient. Accent `#2f4bd8` clears
6.3:1 on the light field and `#7ea6ff` clears 8.1:1 on the dark one. Keep
long-form content calm and readable; reserve the brighter gradient for focal
actions and brand moments.

**The type.** A serif display for headings — Iowan Old Style, Palatino, Georgia
and Tiro Devanagari Hindi in that order — and the system sans for everything
else, with Noto Sans Devanagari in the stack so Hindi never falls back to a
Latin face.

## Experience principles

1. **Evidence before decoration.** The interface makes it easy to ask, compare, read and verify. Reading surfaces remain opaque, quiet and high-contrast.
2. **One product, one theme.** `veridell:theme` is the persistent appearance preference shared by the home SPA, Amigo, Research Desk, static article pages and utility pages.
3. **One visual vocabulary.** Components consume semantic tokens; page-specific colour values are exceptions, not a second palette.
4. **Responsive by default.** Start with a single-column reading flow; add navigation rails, grids and secondary panels only when there is room. Preserve document and keyboard order.
5. **Accessible depth.** Colour is never the only indicator of state. Controls keep visible focus, text contrast and touch targets.
6. **One primary action per region.** A landing screen has one obvious next step. Navigation destinations belong in navigation, not repeated as competing cards.

## Design tokens

`assets/css/design/tokens.css` is the source of truth for the shared palette, typography, spacing and geometry. `assets/css/design/base.css` owns global type and reset rules; `assets/css/design/components.css` owns shared components. Legacy aliases are mapped in `tokens.css` so existing pages inherit the same palette without each page inventing its own colours.

| Purpose | Token | Light | Dark |
|---|---|---|---|
| Page | `--vd-bg` | `#f5f8fd` | `#070d1a` |
| Main surface | `--vd-surface` | `#ffffff` | `#111a2e` |
| Raised surface | `--vd-surface-2` | `#e9effb` | `#1a2440` |
| Primary text | `--vd-ink` | `#101a33` | `#eef2fb` |
| Muted text | `--vd-muted` | `#556080` | `#a7b3cd` |
| Border | `--vd-line` | `#dde4f3` | `#243052` |
| Primary action | `--vd-accent` | `#2f4bd8` | `#7ea6ff` |
| Action tint | `--vd-accent-soft` | `#e6ecfd` | `#16264a` |
| Secondary cyan | `--vd-warm` | `#0e93ad` | `#4fd6e6` |

## The direction: an evidence-first research desk

The interface follows the supplied hexagonal mark: cool white and deep navy surfaces, an indigo-blue action colour, and restrained cyan as a secondary accent. The logo remains the only multicolour focal mark. Cards and reading surfaces use solid fills, quiet borders and restrained shadows; gradients, glow and blur are not used behind long-form text.

The home page is deliberately a front door rather than a second site map: a clear question composer, a featured article, a few example questions and topic entry points. Secondary destinations remain available in the navigation. Amigo's starter prompts are general-purpose, and always-on Wikimedia research is disclosed as information instead of being drawn as a fake toggle.

### Layout and typography

- Main prose measure: approximately 66–68 characters; interface text: 15px; long-form body text: 17px with generous line-height.
- Display headings use the serif stack; UI labels and controls use the system sans stack with Devanagari fallbacks.
- Spacing follows a 4px base ladder. Section spacing is larger than component spacing, and cards do not repeat navigation items.
- Radius follows component size: 8–10px for controls, 12–14px for cards and 16–18px for larger panels.
- Cards do not move on hover. Interaction is communicated through border, background or text state.
- The primary button uses the brand indigo. Cyan and teal stay secondary and are not used for small white-on-colour text.

## Multimorphism usage rules

### Glassmorphism

Use only for transient or persistent chrome that sits above content: sticky top bars, floating controls, suggestion popovers, menus and the mobile bottom navigation. Keep a solid background fallback for browsers without `backdrop-filter`, and switch to opaque surfaces when reading comfort is enabled. Never put long paragraphs or small low-contrast labels directly on a blurred/translucent surface.

### Neumorphism

Use very lightly for tactile controls: search/composer wells, icon toggles and a small number of pressed/selected controls. Keep an actual border and a visible focus outline. Do not apply double shadows to every card, because this removes separation and can make controls indistinguishable from decoration.

### Claymorphism

Reserve for one focal surface per screen: homepage hero, welcome card, Article of the Day and a chat empty-state identity area. The clay silhouette must not contain long-form text at low contrast. Avoid stacking several clay cards inside one another.

### Flat/elevated reading surfaces

Article text, source citations, tables, infoboxes and answer bodies should use solid surfaces, restrained borders and clear typographic hierarchy. This is the default for information-dense content.

## Component rules

- Buttons: one semantic primary action per region; icon-only controls have an accessible name and a minimum 44 × 44 px touch target on mobile.
- Inputs: labels/placeholders must meet contrast requirements; focus is shown by border and outline, not glow alone.
- Cards: consistent radius and border; image ratio is consistent within a collection; card hover does not move content enough to disrupt the pointer.
- Navigation: current page is identified by icon/text/state, not colour alone.
- Article pages: prose width around 65–72 characters, high line-height, visible citations and a persistent global theme switch.
- Motion: short and purposeful; respect `prefers-reduced-motion`.
- Themes: never set page-local `data-theme` state without synchronizing the root through `window.IndusTheme`.

## Architecture map

- `assets/css/design/tokens.css`: shared palette, type, spacing and geometry tokens.
- `assets/css/design/base.css`: global reset and type system.
- `assets/css/design/components.css`: shared controls, cards, home and Amigo refinements.
- `assets/css/experience.css`: shared chat-surface styles, the reduced-motion fallback and the controlled article-width enhancement.
- `assets/js/global-theme.js`: single theme controller, localStorage persistence, system preference handling and cross-tab synchronization.
- `assets/js/theme.js`: home-only reading comfort and reading-progress behaviours; it delegates theme state globally.
- `scripts/stamp-build.mjs`: installs the shared CSS/JS on every HTML entry point and cache-busts them during each release.
- `assets/css/*`: legacy page/component sheets. Migrate selectors into semantic tokens over time; do not add new page-local colour palettes.

## Google toolchain to use

- **Google Stitch**: ideation, multiple screen directions, high-fidelity prototypes and a `DESIGN.md` handoff. Use it to validate information architecture and layout variations before large visual changes. https://stitch.withgoogle.com/
- **Google AI Studio + Gemini Interactions API**: prototype answer generation, structured output, streaming and tool/function-calling. Google documents Interactions API as generally available and recommended for new Gemini projects; assess migration separately before changing the current Cloudflare provider. Keep API keys server-side (Cloudflare Function/secret), never in browser source. https://aistudio.google.com/ and https://ai.google.dev/gemini-api/docs/interactions-overview
- **Google Antigravity**: agentic coding workflow for repository-wide implementation, test execution and browser/terminal verification. Treat generated changes as proposals and review diffs/tests before merging. https://antigravity.google/
- **Chrome DevTools**: responsive/device simulation, network throttling, performance tracing, CSS inspection and accessibility debugging. Device simulation approximates mobile and is not a substitute for at least one real-device check. https://developer.chrome.com/docs/devtools/device-mode
- **Lighthouse / Lighthouse CI**: repeatable performance, accessibility, SEO and best-practice audits; add CI budgets to prevent regressions. https://developer.chrome.com/docs/lighthouse/overview
- **Material Symbols**: use a single consistent icon family and optical sizing/weight rather than mixed emoji and unrelated SVG styles. Self-host the required subset for predictable performance. https://developers.google.com/fonts/docs/material_symbols
- **Firebase Studio**: do not choose it for new work. Google disabled new workspace creation and sign-up on June 22, 2026, and announced shutdown for March 22, 2027. Existing workspaces should be migrated to Google AI Studio or Antigravity before shutdown. https://firebase.google.com/docs/studio/migrating-project

## Verification checklist

- [ ] Check theme on home, chat, Research Desk, article detail, topics, help, questions, and 404.
- [ ] Check `auto → light → dark` and system theme changes; verify cross-tab sync.
- [ ] Check at 360 px, 390 px, 768 px, 1024 px and 1440 px widths.
- [ ] Check keyboard-only navigation, focus visibility and accessible names.
- [ ] Check text contrast for both themes (WCAG AA: 4.5:1 normal text; 3:1 large text).
- [ ] Check prefers-reduced-motion, 200% zoom and long article reading.
- [ ] Run unit tests, site audit, deep audit, Lighthouse and a real mobile smoke test.


## Amigo assistant layer

The conversational assistant is named **Amigo**; the knowledge platform remains Veridellindo. The Veridellindo logo identifies the product in the rail and in the chat header, and no character accompanies the assistant — see "No character" above. The typing indicator is a separate progress illustration. Motion has a reduced-motion fallback. The dedicated `amigo/redesign.css` and shared `assets/css/experience.css` layers refine the chat surface while preserving the existing interaction IDs and data flow. The chat has a character-led welcome, starter cards, readable answer surfaces and a rounded composer with upload, microphone, stop and send actions. The rail carries the site's doorways (Articles, Topics, Library, Sources, How it works) so the chat is part of Veridellindo rather than a separate product. Every answer states what it is: a badge (Source-backed, From the library, Site guide, Conversation), how many of its sources are actually cited, and which model wrote it. Preserve the existing source-grounding, URL validation, server-side secret handling, and privacy notice when extending the agent.


## User-controlled reading and surface preferences

The site-wide preferences controller exposes four independent settings: appearance (`auto`, `light`, `dark`), surface style (`balanced`, `glass`, `soft`, `clay`), accent palette (`forest`, `ocean`, `violet`, `amber`), reading width (`compact`, `comfortable`, `wide`) and reading text scale (`standard`, `large`, `larger`). The defaults are balanced surfaces, comfortable width and standard text scale. The controls are persistent across routes and tabs on the same browser profile.

Do not stack every morphic effect on every component. Use glass only for navigation/chrome; use soft/neumorphic depth on controls and input wells; use clay on a limited number of focal cards; keep reading surfaces flat and opaque. In reduced-transparency mode, floating chrome becomes opaque; `prefers-contrast: more` strengthens text/border tokens; Windows forced-colors keeps controls legible. Do not encode essential state by color or shadow alone.

The reading-width preference sets the maximum article and chat column size. Prose, images, infoboxes and tables share the content panel's left and right edges; tables may scroll within their own container when inherently two-dimensional. Text size scaling applies to article prose and assistant answers without scaling the entire CSS root (which could distort controls and navigation).


Accent palettes use semantic foreground/soft-fill pairs rather than recolouring every component independently. The palette foregrounds are designed to maintain text contrast on the standard light and dark page surfaces. The article body and infobox use the same selected reading measure; don't add an independent max-width to article paragraphs.
