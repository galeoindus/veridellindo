# Veridellindo frontend reconstruction — 7.1 Aurora Editorial

The public home and live article reader use the dedicated frontend in `index.html`, `assets/js/reconstruction/app.js` and `assets/css/reconstruction.css`. The reader fetches the complete Wikimedia article, sanitizes it through the existing parser and lays it out as a natural-flow document. The article text is not converted into cards and is not enclosed in a fixed-height or clipped panel.

## Visual system

Release 7.1.0 introduces the Aurora Editorial direction: a Veridellindo blue/violet/teal palette, atmospheric gradients, frosted glass navigation and contents surfaces, tactile search/actions, and coloured subject tiles. These morphic treatments are deliberately limited to navigation, controls and discovery cards. Long-form content remains a high-contrast editorial document for readability.

## Article rendering model

- The contents rail is generated from the actual article headings.
- Infoboxes and figures stay in the fetched document order; wide layouts float them beside the lead text and narrow phones move them into the full-width flow.
- Tables use their own horizontal overflow wrappers.
- References and notes appear after the complete article body.
- The document and prose containers use natural height and visible overflow; they do not create nested vertical scroll surfaces.

## Preserved systems

The existing Wikimedia client/parser, same-origin `/api/wiki` fallback, Cloudflare Pages Functions and middleware, Amigo route/runtime, existing routes, sitemap, robots directives, structured data, PWA manifest, canonical host, and Google/Bing verification tokens are retained. The Google Search Console and Bing Webmaster token values were not modified.

## Local preview

Use Node.js 22.12 or newer:

```sh
npm install
npm run dev
```

Wrangler Pages dev provides the Cloudflare Functions runtime. A plain static server is useful for visual checks, but API-backed article search and Amigo endpoints need the Pages Functions runtime.

## Deployment

After inspecting the local preview, authenticate Wrangler for the existing Cloudflare account or provide `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the deployment environment, then run `npm run deploy`. Do not commit secrets. The source package is not deployed by this build step; publishing remains an explicit operation.
