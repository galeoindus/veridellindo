/* Every host the browser actually fetches must be in the page's own CSP.
 * Research retrieval now runs server-side through the multi-source Pages
 * Function. This test still checks remaining client integrations, while the
 * source-boundary test below prevents old third-party search connectors from
 * returning to the chat bundle. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.git') continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(js|mjs)$/.test(entry)) out.push(path);
  }
  return out;
}

/** The connect-src directive of the site's Content-Security-Policy. */
function directive(name) {
  const headers = readFileSync(join(ROOT, '_headers'), 'utf8');
  const policy = (headers.match(/^\s*Content-Security-Policy:\s*(.+)$/m) || [])[1] || '';
  const value = (policy.match(new RegExp(`(?:^|;\\s*)${name}\\s+([^;]+)`)) || [])[1] || '';
  return value.trim().split(/\s+/).filter(Boolean);
}

const connectSrc = () => directive('connect-src');

/** Client modules, as file paths. */
function clientFiles() {
  return [...walk(join(ROOT, 'assets', 'js')), ...walk(join(ROOT, 'amigo'))];
}

/**
 * Hosts bound to a name first and fetched second.
 *
 * `const u = "https://api.gdeltproject.org/…"; await fetchJSON(u)` puts the
 * host nowhere near the `fetch` call, so a check that only reads
 * `fetch("https://…")` never saw it — which is how four hosts the app calls
 * on every news, Stack Overflow and Google-search lookup stayed out of the
 * policy and were blocked in production without a word.
 */
function urlConstants(source) {
  const map = new Map();
  const re = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(\[[^\]]*\]|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)/g;
  for (const m of source.matchAll(re)) {
    const hosts = [...m[2].matchAll(/https:\/\/[a-z0-9.-]+/gi)].map((h) => h[0].toLowerCase());
    if (!hosts.length) continue;
    // One short name (`u`, `url`) is reused by several functions in the same
    // file, so collect every host bound to the name rather than the last one.
    if (!map.has(m[1])) map.set(m[1], new Set());
    for (const host of hosts) map.get(m[1]).add(host);
  }
  return map;
}

/** Hosts a client module fetches directly, as `https://host` — literal or via a named constant. */
function fetchedHosts() {
  const hosts = new Set();
  for (const file of clientFiles()) {
    const source = readFileSync(file, 'utf8');
    const constants = urlConstants(source);
    // `for (const px of proxies) … fetch(px + url)` — the loop variable stands
    // for every host in the list it walks.
    for (const m of source.matchAll(/for\s*\(\s*const\s+([A-Za-z_$][\w$]*)\s+of\s+([A-Za-z_$][\w$]*)\s*\)/g)) {
      const hosts = constants.get(m[2]);
      if (hosts) constants.set(m[1], new Set(hosts));
    }
    // fetch("https://host"), fetchJSON(`https://host`)
    for (const m of source.matchAll(/(?:fetch|fetchJSON)\(\s*[`'"](https:\/\/[a-z0-9.-]+)/gi)) {
      hosts.add(m[1].toLowerCase());
    }
    // fetch(u), fetchJSON(u), fetch(px + encodeURIComponent(url))
    for (const m of source.matchAll(/(?:fetch|fetchJSON)\(\s*([A-Za-z_$][\w$]*)/g)) {
      for (const host of constants.get(m[1]) || []) hosts.add(host);
    }
    // fetch(`${NEWS_API}/v1/...`) — a host inside a template literal, which the
    // three patterns above all miss. So do the other three ways a page opens a
    // connection: a WebSocket, an EventSource and a sendBeacon.
    // The FIRST interpolation only: `[^`$]*` stops at the `$`, so
    // `${NEWS_API}/v1?q=${q}` yields NEWS_API and not the last variable in it.
    for (const m of source.matchAll(/(?:fetch|fetchJSON)\(\s*`[^`$]*\$\{\s*([A-Za-z_$][\w$]*)/g)) {
      for (const host of constants.get(m[1]) || []) hosts.add(host);
    }
    // A socket or a beacon, with the URL either named or written out.
    for (const m of source.matchAll(/(?:WebSocket|EventSource|sendBeacon)\(\s*(?:'|")(https:\/\/[^'"`]+)/g)) {
      const host = m[1].match(/^https:\/\/[a-z0-9.-]+/i);
      if (host) hosts.add(host[0].toLowerCase());
    }
    for (const m of source.matchAll(/(?:WebSocket|EventSource|sendBeacon)\(\s*(?:`[^`$]*\$\{\s*)?([A-Za-z_$][\w$]*)/g)) {
      for (const host of constants.get(m[1]) || []) hosts.add(host);
    }
  }
  return [...hosts].sort();
}

/** Hosts loaded as a script or a worker — a different directive from connect-src. */
function loadedHosts() {
  const hosts = new Set();
  for (const file of clientFiles()) {
    const source = readFileSync(file, 'utf8');
    const constants = urlConstants(source);
    for (const m of source.matchAll(/(?:\.src\s*=|workerSrc\s*=)\s*([A-Za-z_$][\w$]*)\s*\+/g)) {
      for (const host of constants.get(m[1]) || []) hosts.add(host);
    }
  }
  return [...hosts].sort();
}

/** Does an allow-list entry cover this origin? `https://*.x.org` covers any one label. */
function covered(origin, allowed) {
  const host = origin.replace(/^https:\/\//, '');
  return allowed.some((entry) => {
    const value = entry.replace(/^https:\/\//, '');
    if (value === host) return true;
    if (value.startsWith('*.')) {
      const suffix = value.slice(1);           // ".x.org"
      return host.endsWith(suffix) && host.length > suffix.length;
    }
    return false;
  });
}

test('the policy has a connect-src', () => {
  assert.ok(connectSrc().length > 0, 'no connect-src in _headers');
});

test('every host the client fetches is allowed by connect-src', () => {
  const allowed = connectSrc();
  const missing = fetchedHosts().filter((origin) => !covered(origin, allowed));
  assert.deepEqual(missing, [], `these fetch targets are blocked by the site's own CSP: ${missing.join(', ')}`);
});

test('the browser bundle never embeds server-side search providers or credentials', () => {
  const app = readFileSync(join(ROOT, 'amigo', 'app.js'), 'utf8');
  /* One anchored pattern rather than ten loose ones. An unanchored host
     pattern matched the same name inside a longer host, and the failure said
     nothing about which endpoint was found. */
  const RETIRED = /^.*(?:api\.duckduckgo\.com|api\.github\.com\/search|api\.open-meteo\.com|geocoding-api\.open-meteo\.com|hn\.algolia\.com|api\.gdeltproject\.org|serpapi\.com|googleapis\.com\/customsearch|api\.allorigins\.win|corsproxy\.io).*$/i;
  const found = app.match(RETIRED);
  assert.equal(found, null, `legacy external research endpoint remains: ${found ? found[0].trim().slice(0, 120) : ''}`);
});

/* A host held in a constant is as blocked as a literal one. The connectors this
   catches — GDELT news, Stack Overflow, Google Custom Search and the two public
   CORS proxies used to read a page — all fetch through a named URL, so the
   literal-only check above reported a clean policy while every one of those
   lookups died at the browser. */
test('hosts fetched through a constant are allowed too', () => {
  const allowed = connectSrc();
  const missing = fetchedHosts().filter((origin) => !covered(origin, allowed));
  assert.deepEqual(missing, [], `these fetch targets are blocked by the site's own CSP: ${missing.join(', ')}`);
});

/* pdf.js is pulled from a CDN only when a PDF is attached, and its worker is a
   second script from the same origin. script-src and worker-src decide whether
   either one is allowed to load at all. */
test('every script or worker the client loads is allowed', () => {
  const script = directive('script-src');
  const worker = [...directive('worker-src'), ...directive('child-src')];
  const hosts = loadedHosts();
  assert.ok(hosts.length > 0, 'found no dynamically loaded script host — the check has drifted');
  const missingScript = hosts.filter((origin) => !covered(origin, script));
  const missingWorker = hosts.filter((origin) => !covered(origin, worker));
  assert.deepEqual(missingScript, [], `script-src blocks: ${missingScript.join(', ')}`);
  assert.deepEqual(missingWorker, [], `worker-src blocks: ${missingWorker.join(', ')}`);
});

/* Microsoft Clarity was removed in 6.12.0 at the reader's request. It was the
   only third-party script on the site, so the site now loads no analytics at
   all. These two tests replace the pair that used to assert the opposite: they
   fail the build if the script, its CSP allowances or its per-page tag ever
   come back by accident. */
test('no Clarity host is allowed by any directive', () => {
  const csp = readFileSync(join(ROOT, '_headers'), 'utf8');
  const cspLine = (csp.match(/Content-Security-Policy:[^\n]*/) || [''])[0];
  assert.ok(!/clarity\.ms/i.test(cspLine),
    'the Content-Security-Policy still allows a clarity.ms host');
  assert.ok(!/clarity\.ms/i.test(csp), '_headers still mentions clarity.ms');
});

test('the analytics loader is gone and no page loads it', () => {
  assert.ok(!existsSync(join(ROOT, 'assets', 'js', 'clarity.js')),
    'assets/js/clarity.js still exists');

  const pages = [];
  const collect = (dir) => {
    for (const entry of readdirSync(dir)) {
      if (entry === 'node_modules' || entry === '.git') continue;
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) collect(path);
      else if (entry.endsWith('.html')) pages.push(path);
    }
  };
  collect(ROOT);
  assert.ok(pages.length >= 22, `found only ${pages.length} pages`);
  const offenders = pages
    .filter((page) => /assets\/js\/clarity\.js|clarity\.ms/i.test(readFileSync(page, 'utf8')))
    .map((page) => page.slice(ROOT.length + 1));
  assert.deepEqual(offenders, [], `these pages still reference the analytics script: ${offenders.join(', ')}`);
});

test('the build script does not re-inject an analytics tag', () => {
  const builder = readFileSync(join(ROOT, 'scripts', 'stamp-build.mjs'), 'utf8');
  assert.ok(!/clarity\.js/.test(builder),
    'scripts/stamp-build.mjs still injects the Clarity script on every build');
});
