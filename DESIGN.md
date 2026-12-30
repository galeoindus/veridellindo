---
name: Veridellindo — Paper Editorial
version: "8.0.0"
updated: 2026-12-30
description: "Veridellindo's design language — a quiet, editorial knowledge library on warm ivory paper, where serif display headings sit over a sans interface, every surface is a flat hairline-ruled block, one terracotta accent is spent sparingly, and two ink bands (the numbers band and the footer) close the page."
source: docs/DESIGN.md, assets/css/reconstruction.css, assets/css/home-uidai.css

colors:
  canvas: "#faf9f5"
  canvas-band: "#f2f0e8"
  surface-card: "#f5f4ed"
  surface-strong: "#efede4"
  ink: "#141413"
  ink-muted: "#5e5d59"
  ink-faint: "#6e6d66"
  hairline: "#dedcd1"
  hairline-strong: "#c2c0b6"
  terracotta: "#b45309"
  link: "#9a4a1f"
  forest: "#2f6b45"
  band: "#141413"
  band-ink: "#faf9f5"
  band-muted: "#b0aea5"
  band-line: "#3d3d3a"

colors-dark:
  canvas: "#141413"
  canvas-band: "#1a1917"
  surface-card: "#1f1e1c"
  surface-strong: "#262624"
  ink: "#faf9f5"
  ink-muted: "#bcbab0"
  ink-faint: "#9c9a90"
  hairline: "#34332f"
  hairline-strong: "#4b4943"
  terracotta: "#e6a15c"
  link: "#f0c27a"
  forest: "#9fd4b2"
  band: "#0d0d0c"

typography:
  display-serif:
    fontFamily: "Iowan Old Style, Palatino Linotype, Book Antiqua, Palatino, Georgia, serif"
    fontSize: clamp(40px, 6.2vw, 78px)
    fontWeight: 500
    lineHeight: 1.04
    letterSpacing: "-0.02em"
  heading-serif:
    fontFamily: serif stack
    fontSize: clamp(26px, 3vw, 40px)
    fontWeight: 500
    lineHeight: 1.12
  body-serif:
    fontFamily: serif stack
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.68
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.58
  eyebrow:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 700
    letterSpacing: "0.16em"
    textTransform: uppercase

rounded:
  card: 12px
  panel: 24px
  pill: 50px
  full: 9999px

components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.band-ink}"
    rounded: 50px
  button-outline:
    border: "1px solid {colors.ink}"
    textColor: "{colors.ink}"
    rounded: 50px
  nav-link:
    textColor: "{colors.ink-muted}"
    rounded: 999px
  card:
    backgroundColor: "{colors.surface-card}"
    border: "1px solid {colors.hairline}"
    rounded: 12px
  section-panel:
    backgroundColor: transparent
    border: "0"
    borderTop: "1px solid {colors.hairline}"
  stats-band:
    backgroundColor: "{colors.band}"
    textColor: "{colors.band-ink}"
    rounded: 24px
  footer:
    backgroundColor: "{colors.band}"
    textColor: "{colors.band-muted}"
---

## Overview

Veridellindo reads like a printed research journal, not a dashboard. The page is
warm ivory paper (`#faf9f5`), the text is near-black ink (`#141413`), and the
chrome has no colour of its own: surfaces are oat (`#f5f4ed`), borders are
hairlines (`#dedcd1`), and the only accent is one terracotta (`#b45309`) spent
on links, the second half of the home title and the eyebrow labels.

Typography carries the identity. Display headings are the serif the brand was
named for (`--title-font`); the interface, labels and metadata stay in Inter;
long-form article paragraphs are set in the same serif at 17px with a 1.68 line
height. The homepage lead is a serif sentence under a serif statement.

Density is low and the grid is strict: a 1440px frame, fluid gutters, sections
separated by 1px hairlines rather than wrapped in boxes, cards in rows of
three or four. The rhythm is light, light, dark: ivory bands end in the ink
numbers band and the ink footer.

## Color roles

- **Canvas** (`#faf9f5`) — every page background. No gradients, no aurora.
- **Band** (`#f2f0e8`) — page-heading and article-head banners; the second paper tone.
- **Card** (`#f5f4ed`) — cards, panels, inputs, the search box, the Amigo band.
- **Strong** (`#efede4`) — chips, icon tiles, hover states.
- **Ink** (`#141413`) — text, the primary button fill, and the two dark bands.
- **Terracotta** (`#b45309`) — the eyebrow, the second half of the home title,
  the Amigo action, the section underline. Never a large fill except the
  caption of an infobox.
- **Link** (`#9a4a1f`) — article and index links, 5.9:1 on the paper.
- **Forest** (`#2f6b45`) — the "green" semantic role (success, secondary accent).

Dark theme mirrors the same roles: canvas `#141413`, card `#1f1e1c`, ink
`#faf9f5`, terracotta `#e6a15c`, link `#f0c27a`. Both themes come from the same
token block in `assets/css/reconstruction.css`; `brand-refresh.css` adds the
user-selected accent families (forest, ocean, violet, amber).

## Typography rules

| Role | Face | Size | Weight |
|---|---|---|---|
| Home statement | serif | `clamp(40px, 6.2vw, 78px)` | 500 |
| Page heading | serif | `clamp(30px, 4vw, 44px)` | 600 |
| Section heading | serif | `clamp(26px, 3vw, 40px)` | 500 |
| Article h2 / h3 | serif | 23–29px / 20px | 600 |
| Article prose | serif | 17px / 1.68 | 400 |
| Interface, labels | Inter | 13–15px | 550–650 |
| Eyebrow | Inter | 12px, 0.16em tracking, uppercase | 700 |

Never set body copy in the serif at less than 16px; never set a display heading
in Inter.

## Component rules

- **Buttons** — one shape: a pill. Primary is ink fill with ivory text
  (`--accent` / `--on-primary`); secondary is an outline pill. No gradients,
  no coloured shadows.
- **Cards** — oat surface, 1px hairline, 12px radius, no shadow. The pastel
  corner tile (`.article-card::before`, `.topic-card::before`) stays, in
  terracotta and forest tints.
- **Sections** — `.u-panel` is a hairline section (border-top, no box); the
  `.u-panel-lavender` variant is an oat band with a 24px radius.
- **Bands** — the numbers band (`.u-stats`) and the footer are ink (`--band`)
  with ivory text and `--band-line` dividers.
- **Search** — a 62px pill on oat paper, 1px hairline, ink button inside.
- **Motion** — GSAP + ScrollTrigger, self-hosted (`assets/js/vendor/gsap`), driven
  by `assets/js/motion.js`: hero stagger, a 18px rise-and-fade for sections as
  they enter the viewport, and a count-up on `.u-stat b`. It returns before
  touching the page when the reader prefers reduced motion.

## Do's and don'ts

- Do use hairlines and space to separate things; don't wrap every section in a
  bordered card.
- Do spend the terracotta once per view; don't tint a whole band with it.
- Do keep the brand mark exactly as supplied (`#1E3BB0` / `#F59E11`); don't
  recolour it.
- Do keep text contrast at 4.5:1 or better in both themes; don't lower
  `--faint` below `#6e6d66` on the ivory page.
- Don't add a second accent hue, a gradient heading, or a glass blur behind
  reading text.

## Where it lives

| File | Role |
|---|---|
| `assets/css/reconstruction.css` | tokens, shared components, article reader, the 8.0 Paper Editorial layer |
| `assets/css/home-uidai.css` | the homepage only (name kept so no page changes) |
| `assets/css/brand-refresh.css` | accent families, the Amigo launcher, article paper rules |
| `assets/css/design/tokens.css` | Amigo workspace tokens |
| `assets/css/research-desk.css`, `research-chat.css` | Research Desk sources, bundled into `bundle-*.css` |
| `assets/js/motion.js` | GSAP entrance, scroll reveal and count-up |
| `assets/js/vendor/gsap/` | self-hosted GSAP 3.15.1 + ScrollTrigger |

Run `npm run stamp:build` after changing any of these so the build id and the
research bundle are regenerated.
