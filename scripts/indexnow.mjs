#!/usr/bin/env node
/**
 * Veridellindo — tell Bing (and every other IndexNow engine) what changed.
 *
 * Importing a site from Google Search Console gives Bing the property and the
 * sitemap, but it does not give the site IndexNow, which is the only way to say
 * "this URL changed, look at it now" instead of waiting for a crawl. IndexNow
 * needs two things: a key file at the site root, and a POST naming the URLs.
 *
 * The key lives in `<key>.txt` at the repository root, which is published as-is,
 * so `https://veridellindo.pages.dev/<key>.txt` is the key location.
 *
 *   node scripts/indexnow.mjs            # every URL in sitemap.xml
 *   node scripts/indexnow.mjs --dry-run  # print what would be sent
 *
 * It never fails a build: a search engine that is slow or refuses the ping is
 * not a reason to call a release broken, so every outcome is reported and the
 * process exits 0.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOST = process.env.INDEXNOW_HOST || 'veridellindo.pages.dev';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const dryRun = process.argv.includes('--dry-run');

const keyFile = readdirSync(ROOT).find((name) => /^[a-f0-9]{32}\.txt$/.test(name));
if (!keyFile) {
  console.log('indexnow: no key file at the root — nothing sent.');
  process.exit(0);
}
const key = readFileSync(resolve(ROOT, keyFile), 'utf8').trim();

let urlList = [];
try {
  const sitemap = readFileSync(resolve(ROOT, 'sitemap.xml'), 'utf8');
  urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
} catch {
  console.log('indexnow: no sitemap.xml to read — nothing sent.');
  process.exit(0);
}
if (!urlList.length) {
  console.log('indexnow: the sitemap lists no URLs — nothing sent.');
  process.exit(0);
}

const payload = { host: HOST, key, keyLocation: `https://${HOST}/${keyFile}`, urlList };
if (dryRun) {
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

try {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  console.log(`indexnow: ${urlList.length} URLs submitted — HTTP ${response.status}`);
} catch (err) {
  console.log(`indexnow: the ping did not go through (${err && err.message ? err.message : err}) — nothing to retry.`);
}
process.exit(0);
