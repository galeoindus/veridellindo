# unslop, vendored

The design method used for Veridellindo's reading-room direction.

- Upstream: https://github.com/heydamir/unslop
- Author: Damir Sokolovsky ([@heydamir](https://x.com/heydamir))
- Licence: CC BY 4.0 — the credit above stays in every copy, as the licence asks

Vendored as text only: `SKILL.md`, `references/*.md` and `LICENSE`. The upstream
repository's example images, the Playwright snapshot scripts and the story-video
script are not included — none of them is used by this site, and the video path
needs Playwright plus ffmpeg at build time.

To update, copy those files from the upstream repository again; do not edit them
here, so the next copy is a clean one.

Where the method landed in this codebase:

- `assets/css/unslop.css` — the direction itself: ramp, type, surfaces, controls.
- `assets/css/mobile.css` — the search card's geometry, which only that sheet owns.
- `assets/js/components.js` — the trend sparkline that was removed.
- `assets/js/views/home.js` — the duplicate "Article of the day" badge that was removed.
- `docs/DESIGN.md` — the direction, recorded next to the tokens it overrides.
