# Design skills, vendored

The design method this site is built on. Four skills, each copied as text only —
no images, no build scripts, no browser automation — with its licence and credit
intact. Nothing here runs at build time; these are the checklists and the
vocabulary the direction in `assets/css/unslop.css` was made against.

| Folder | Upstream | Licence | What it contributes |
|---|---|---|---|
| `unslop/` | [heydamir/unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)) | CC BY 4.0 | The audit. `references/signs.md` is the 20-group list of what makes an interface look machine-made — gradient text, glows, uppercase tracked labels, emoji icons, equal cards — each paired with its fix. `references/tokens.md` carries the spacing, type, radius and motion starting values. |
| `unaverage/` | [jakob-meyer/unaverage](https://github.com/jakob-meyer/unaverage) | Apache-2.0 | The craft. `references/craft.md`, `fonts.md`, `copy.md` and `accessibility.md` are the tightest guidance of the four: hierarchy, optical alignment, type pairing, and the copy rules that keep an interface from sounding like a brochure. |
| `ux-ui-review/` | [plugin87/ux-ui-agent-skills](https://github.com/plugin87/ux-ui-agent-skills) | MIT | The gates. Six skills (`a11y-audit`, `critique`, `design-review`, `design-qa`, `ux-writing`, `design-tokens`) and four rule files, of which `rules/typography-and-spacing.md` is the one this site follows: a 4px base, outer spacing greater than inner, 65ch measure. |
| `oil-ui/` | [oil-oil/oil-ui](https://github.com/oil-oil/oil-ui) | MIT | The exploration. `references/design-direction.md` and `layout-and-viewport.md` are how a direction is chosen and compared before a screen is built, which is what produced the reading-room direction. |

## What was deliberately left out

- `unaverage`'s `templates/`, `scripts/` and `assets/` — a deck template and its
  tooling. A template HTML file sitting in the tree is also a page the site's own
  tests walk, and five of them failed on it (no skip link, no canonical, no
  build id). It was removed rather than excluded in five places.
- `ux-ui-agent-skills`' other twenty skills — 60 MB and 2,721 files for six that
  apply here. Copy the rest from upstream if they are ever wanted.
- `oil-ui`'s screenshot-refine loop — it needs a browser this repository does not
  ship, and the review is done in CI instead.
- `gnurio/refactoring-ui-plugin` — its licence says all rights reserved, so it
  was read and not copied.

## Design systems read but not vendored

`argyleink/open-props`, `alphagov/govuk-frontend`, `edwardtufte/tufte-css`,
`picocss/pico`, `csstools/sanitize.css`, `sindresorhus/modern-normalize` and
`radix-ui/colors` were all verified and considered. None of their stylesheets is
vendored: this site already has a reset, a normalisation layer and a cascade
contract of its own (`@layer reset, tokens, base, …` in `amigo/app.css` and every
bundle), and adding a second classless framework or a second reset would fight it
rather than improve it. Their rules were read and applied as values in
`assets/css/unslop.css` — the 4px spacing base, the 12-step colour roles, the
measure, the focus ring.

## To update

Copy the text files from upstream again; do not edit them here, so the next copy
is a clean one. Record the new commit in this file when you do.
