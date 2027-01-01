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
 * A search engine that is slow or refuses the ping is not a reason to call a
 * release broken, so a network failure or a 5xx/429 from the endpoint is
 * reported and the process exits 0. A missing key file or an unreadable
 * sitemap is different: that is this repository being wrong, not the engine
 * being busy, so it exits 1 and the workflow says so. The two were the same
 * before, which is why a rotated or deleted key stayed invisible forever.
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
  console.error('indexnow: no <key>.txt at the repository root — the site cannot be verified to IndexNow.');
  process.exit(1);
}
const key = readFileSync(resolve(ROOT, keyFile), 'utf8').trim();

let urlList = [];
try {
  const sitemap = readFileSync(resolve(ROOT, 'sitemap.xml'), 'utf8');
  urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
} catch {
  console.error('indexnow: sitemap.xml is missing or unreadable — there is nothing to submit.');
  process.exit(1);
}
if (!urlList.length) {
  console.error('indexnow: sitemap.xml lists no URLs — that is a broken sitemap, not a slow engine.');
  process.exit(1);
}

const payload = { host: HOST, key, keyLocation: `https://${HOST}/${keyFile}`, urlList };
if (dryRun) {
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

try {
  /* The key file's contents and the sitemap's URLs are the payload IndexNow
     requires — the key is how the engine proves the submitter controls the
     host — and the endpoint is IndexNow's own. Nothing else from disk is sent.
     The suppression below sits on the line the alert is reported on (the body
     of the request): one line above the fetch call it is ignored. */
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    // codeql[js/file-access-to-http]
    body: JSON.stringify(payload),
  });
  if (response.status >= 500 || response.status === 429) {
    console.log(`indexnow: ${urlList.length} URLs submitted — HTTP ${response.status}, the engine is busy; not a build failure.`);
    process.exit(0);
  }
  if (response.status >= 400) {
    console.error(`indexnow: ${urlList.length} URLs rejected — HTTP ${response.status}. The key file, its location or the host is wrong.`);
    process.exit(1);
  }
  console.log(`indexnow: ${urlList.length} URLs submitted — HTTP ${response.status}`);
} catch (err) {
  console.log(`indexnow: the ping did not go through (${err && err.message ? err.message : err}) — nothing to retry.`);
}
process.exit(0);
