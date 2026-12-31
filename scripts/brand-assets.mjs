#!/usr/bin/env node
/* Veridellindo — build every brand raster from one master.
 *
 * The site shipped fourteen hand-exported PNGs of the mark, each made at a
 * different time from a different source file: the favicon was a different
 * drawing from the header mark, and the social card still carried the old
 * palette. This script is now the only producer of those files, so one master
 * replaces the whole set and every size comes from the same artwork.
 *
 * The master is a vector (`logo-vector.svg`, traced once by
 * `scripts/build-brand-vector.py`), so every raster here is rendered from
 * curves at its own size instead of resampled from one bitmap. That is what
 * keeps a 48px favicon and a 512px app icon equally sharp.
 *
 *   node scripts/brand-assets.mjs            # rebuild from assets/img/brand/logo-vector.svg
 *   node scripts/brand-assets.mjs path.svg   # rebuild from another master
 *
 * The master must be square. Everything else — the maskable icon's safe zone,
 * the social card's layout, the multi-size favicon.ico — is derived here.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = join(ROOT, 'assets/img/brand');
const masterPath = process.argv[2] ? resolve(process.argv[2]) : join(BRAND, 'logo-vector.svg');

const master = await readFile(masterPath);
const isVector = masterPath.toLowerCase().endsWith('.svg');
const meta = await sharp(master).metadata();
if (meta.width !== meta.height) throw new Error(`master must be square, got ${meta.width}x${meta.height}`);

/** The mark at one size, rendered from the vector at that size. */
async function mark(size) {
  // Render the vector at (at least) the size being written, then let the resize
  // land on the exact pixel grid. A fixed high density blows past sharp's pixel
  // limit; matching the density to the target keeps every export native.
  const density = isVector ? Math.max(72, Math.ceil((72 * size) / (meta.width || 1024))) : 72;
  return sharp(master, isVector ? { density } : {})
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** The 1024px raster of the master, kept for the tools and tests that read pixels. */
await writeFile(join(BRAND, 'logo-master.png'), await mark(1024));

/* The average colour of the mark's own opaque pixels. The maskable icon needs a
   filled field behind the mark (Android crops it to a shape and shows nothing
   outside the safe zone), and this makes that field part of the identity rather
   than a guess at a hex code. */
async function fieldColour() {
  const { data, info } = await sharp(master).resize(64, 64).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i + 3] < 200) continue;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
  }
  if (!n) return { r: 255, g: 122, b: 61 };
  return { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) };
}

const field = await fieldColour();
const hex = (c) => `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/* --- the plain mark, in the sizes the pages and the manifest ask for ------- */
for (const size of [48, 96, 180, 192, 384, 512]) {
  const png = await mark(size);
  await writeFile(join(BRAND, `logo-${size}.png`), png);
  if ([48, 96, 192, 512].includes(size)) await writeFile(join(BRAND, `favicon-mark-${size}.png`), png);
}

/* --- the maskable icon: the mark inside its 80% safe zone -----------------
   The field is the page's own light ground, not the mark's average colour.
   Averaging a dark indigo mark gives a dark indigo field and the mark
   disappears into it, which is what an earlier icon did. The blue figure is
   drawn dark on light, so its icon is a light tile: #f3f2f2 is --vd-bg and
   the blue then measures 8.1:1 against it. */
const ICON_FIELD = { r: 243, g: 242, b: 242 };
const maskable = await sharp({
  create: { width: 512, height: 512, channels: 4, background: { ...ICON_FIELD, alpha: 1 } },
})
  .composite([{ input: await mark(384), gravity: 'centre' }])
  .png({ compressionLevel: 9 })
  .toBuffer();
await writeFile(join(BRAND, 'logo-maskable-512.png'), maskable);

/* --- favicon.ico: PNG payloads inside an ICO container --------------------
   Browsers accept PNG-compressed ICO entries since IE 11, and every modern
   browser prefers them; this avoids a second image toolchain just for one
   file. The header is 6 bytes, then 16 bytes per entry, then the payloads. */
const icoSizes = [16, 32, 48];
const payloads = await Promise.all(icoSizes.map((s) => mark(s)));
const header = Buffer.alloc(6 + 16 * icoSizes.length);
header.writeUInt16LE(0, 0);                 // reserved
header.writeUInt16LE(1, 2);                 // type: icon
header.writeUInt16LE(icoSizes.length, 4);   // image count
let offset = header.length;
icoSizes.forEach((size, i) => {
  const p = 6 + i * 16;
  header.writeUInt8(size >= 256 ? 0 : size, p);        // width
  header.writeUInt8(size >= 256 ? 0 : size, p + 1);    // height
  header.writeUInt8(0, p + 2);                          // palette
  header.writeUInt8(0, p + 3);                          // reserved
  header.writeUInt16LE(1, p + 4);                       // colour planes
  header.writeUInt16LE(32, p + 6);                      // bits per pixel
  header.writeUInt32LE(payloads[i].length, p + 8);      // payload size
  header.writeUInt32LE(offset, p + 12);                 // payload offset
  offset += payloads[i].length;
});
const ico = Buffer.concat([header, ...payloads]);
await writeFile(join(ROOT, 'favicon.ico'), ico);
// /assets/favicon.ico used to hold a copy of a retired mark; keep that path
// serving the current one so no bookmarked tab icon shows a logo the site no
// longer uses.
await writeFile(join(ROOT, 'assets', 'favicon.ico'), ico);

/* --- the two SVG wrappers ------------------------------------------------
   Both are used where an SVG is the whole document: the tab icon
   (`<link rel="icon" type="image/svg+xml">`) and the 1x entry of a brand-mark
   srcset. An SVG that is loaded through <img> or as a favicon runs in secure
   static mode, and in that mode the browser refuses to fetch anything external
   — so `<image href="logo-512.png">` renders as an empty box. The artwork is
   therefore embedded, and these two files are the only place a copy of the
   pixels lives. Keep them small: a 256px payload is sharp past 5x on a 48px
   mark and keeps the file under 80 KB. */
/* The two SVG files the pages link are the vector master itself, copied with
   the labels each surface needs. An SVG loaded through <img> or as a favicon
   runs in secure static mode and cannot fetch anything external, which is why
   these used to embed a base64 PNG; the paths are inline now, so the file is
   both self-contained and sharp at any zoom. */
const masterSvg = await readFile(join(BRAND, 'logo-vector.svg'), 'utf8');
const masterViewBox = (masterSvg.match(/viewBox="([^"]+)"/) || [])[1] || '0 0 1024 1024';
const vectorBody = masterSvg
  .replace(/^[\s\S]*?<svg\b/i, '<svg')
  .replace(/<title[\s\S]*?<\/title>/, '')
  .replace(/<desc[\s\S]*?<\/desc>/, '');

await writeFile(join(BRAND, 'veridellindo-round.svg'), [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${masterViewBox}" width="1024" height="1024" role="img" aria-labelledby="title desc">`,
  '<title id="title">Veridellindo</title>',
  '<desc id="desc">Two figures, one blue and one amber, each reaching around the other: the clasp between them is the point — two sources meeting in one answer.</desc>',
  vectorBody.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim(),
  '</svg>',
  '',
].join('\n'));

await writeFile(join(BRAND, 'favicon-mark.svg'), [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${masterViewBox}" width="64" height="64" role="img" aria-label="Veridellindo">`,
  vectorBody.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim(),
  '</svg>',
  '',
].join('\n'));

/* --- the social card: light editorial field, with the mark kept distinct --- */
const W = 1200, H = 630;
const card = await sharp({
  create: {
    width: W, height: H, channels: 4,
    background: { r: 242, g: 246, b: 255, alpha: 1 },
  },
})
  .composite([
    {
      input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
        <defs>
          <linearGradient id="field" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#edf2ff"/>
            <stop offset="54%" stop-color="#f8faff"/>
            <stop offset="100%" stop-color="#eaf8f6"/>
          </linearGradient>
          <radialGradient id="blueGlow" cx="12%" cy="18%" r="72%">
            <stop offset="0%" stop-color="#cbd8ff" stop-opacity=".78"/>
            <stop offset="100%" stop-color="#cbd8ff" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="tealGlow" cx="94%" cy="88%" r="62%">
            <stop offset="0%" stop-color="#c9eee7" stop-opacity=".78"/>
            <stop offset="100%" stop-color="#c9eee7" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="${W}" height="${H}" fill="url(#field)"/>
        <rect width="${W}" height="${H}" fill="url(#blueGlow)"/>
        <rect width="${W}" height="${H}" fill="url(#tealGlow)"/>
        <rect x="72" y="124" width="350" height="382" rx="42" fill="#ffffff" fill-opacity=".78" stroke="#dce5fb" stroke-width="2"/>
        <path d="M500 146h76" stroke="#2f2b69" stroke-width="5" stroke-linecap="round"/>
        <text x="500" y="185" font-family="DejaVu Sans, Helvetica, sans-serif" font-size="17" font-weight="700" letter-spacing="3" fill="#52648e">SOURCE-FIRST KNOWLEDGE</text>
        <text x="500" y="292" font-family="DejaVu Serif, Georgia, serif" font-size="68" font-weight="700" fill="#172447">Veridellindo</text>
        <text x="502" y="376" font-family="DejaVu Sans, Helvetica, sans-serif" font-size="34" font-weight="700" fill="#2f2b69">Understand a question.</text>
        <text x="502" y="424" font-family="DejaVu Sans, Helvetica, sans-serif" font-size="34" font-weight="600" fill="#172447">Follow the evidence.</text>
        <path d="M502 464h540" stroke="#d6deef" stroke-width="2"/>
        <text x="502" y="510" font-family="DejaVu Sans, Helvetica, sans-serif" font-size="22" fill="#586987">Cited answers built from Wikipedia and Wikidata.</text>
      </svg>`),
      top: 0, left: 0,
    },
    {
      input: await sharp(await mark(292)).png().toBuffer(),
      top: 169, left: 101,
    },
  ])
  .png({ compressionLevel: 9 })
  .toBuffer();
await writeFile(join(BRAND, 'social-card.png'), card);

process.stdout.write(`brand assets rebuilt from ${masterPath}\n`);
process.stdout.write(`  mark field ${hex(field)} · 7 sizes · maskable · favicon.ico · 2 self-contained SVGs · social-card.png\n`);
