# Veridellindo 7.1.0 — Aurora Editorial design

## Design direction

This release replaces the previous neutral, Wikipedia-like visual language with a distinctive Veridellindo identity. The palette is anchored in the existing logo's blue, violet and teal, with warm coral and gold used as supporting colours. The interface is intended to feel like a modern knowledge publication rather than a clone of Wikipedia or a generic AI dashboard.

## Morphic techniques and placement

- **Glassmorphism:** sticky masthead, contents rail, mobile navigation and search surface. Blur and translucency are limited to navigational or floating controls.
- **Soft neumorphism:** search controls, compact article actions and selected utility surfaces, with restrained paired shadows rather than low-contrast text.
- **Clay-inspired depth:** subject tiles and feature surfaces use soft inset highlights, rounded geometry and layered colour rather than plastic-looking universal cards.
- **Aurora gradients:** home discovery backdrop, title accent, article source header and Amigo call-to-action.
- **Bento-like grouping:** subject and popular-article collections are grouped into responsive card grids.
- **Editorial document styling:** the article body remains a normal, full-height flow. It is not enclosed in a fixed-height card, clipped panel or scroll-within-scroll container. Headings, lists, images, infoboxes, tables and references retain readable contrast and hierarchy.

## Responsive behaviour

Desktop uses a sticky contents rail beside the article. Tablet collapses the reader into a single column while retaining a floating infobox beside the lead where there is enough width. Small phones place infoboxes and figures in the full content flow and expose the contents panel as a compact disclosure. Tables scroll horizontally inside their own wrapper.

## Preserved systems

The release keeps the Wikimedia API client and parser, Cloudflare Pages Functions and middleware, Amigo chat runtime, existing route structure, public article pages, sitemap/robots metadata, PWA manifest, canonical host and the Google/Bing site-verification tokens. The verification token values were not edited.

## Local preview and deployment

Use Node.js 22.12 or newer. Run `npm install`, then `npm run dev` for a local Cloudflare Pages preview. Run `npm test` for the repository tests, and use `npm run deploy` only after verifying the local preview and authenticating Wrangler for the correct Cloudflare account.
