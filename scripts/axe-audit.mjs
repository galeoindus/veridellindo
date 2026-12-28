#!/usr/bin/env node
/* Accessibility audit with axe-core, in a real browser, on the sixteen pages
 * listed below (eight routes, seven article pages, the library and 404) — not
 * all 31 HTML files in the repository.
 *
 *   npm run check:a11y        (starts a server and chromium itself)
 *
 * Runs the WCAG 2.0/2.1 A and AA rules plus axe's best-practice set. A
 * violation with impact "serious" or "critical" exits non-zero; the
 * best-practice notes are printed but do not fail the run.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const PORT = Number(process.env.CDP_PORT || 9250);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* Resolved from the repository root, like every other script: a relative path
 * only worked when the process happened to start in the repo. */
const AXE = readFileSync(join(ROOT, 'node_modules/axe-core/axe.min.js'), 'utf8');

const chrome = spawn(process.env.CHROME_BIN || 'chromium', [
  '--headless=new', '--no-proxy-server', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, '--window-size=1280,900', 'about:blank',
], { stdio: 'ignore' });

let page;
for (let i = 0; i < 80; i += 1) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
    if (page) break;
  } catch { /* not up yet */ }
  await sleep(250);
}
if (!page) { chrome.kill(); throw new Error('chromium did not expose a page target'); }

const ws = new WebSocket(page.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 64 * 1024 * 1024 });
await new Promise((res, rej) => { ws.once('open', res); ws.once('error', rej); });

let id = 0;
const waiting = new Map();
const send = (method, params = {}) => new Promise((res, rej) => {
  const myId = ++id;
  waiting.set(myId, { res, rej });
  /* axe-core's own source is read from node_modules and evaluated in the
     browser — that is what this audit is. The socket is Chromium's DevTools
     endpoint on 127.0.0.1, so no file content leaves this machine. */
  // codeql[js/file-access-to-http]
  ws.send(JSON.stringify({ id: myId, method, params }));
});
ws.on('message', (raw) => {
  const m = JSON.parse(raw.toString());
  if (m.id && waiting.has(m.id)) {
    const { res, rej } = waiting.get(m.id);
    waiting.delete(m.id);
    m.error ? rej(new Error(m.error.message)) : res(m.result);
  }
});
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return { __err: (r.exceptionDetails.exception?.description || '').split('\n')[0] };
  return r.result.value;
};

await send('Page.enable');
await send('Runtime.enable');

const pages = [
  '/', '/amigo/', '/articles/', '/help/', '/how-it-works/', '/questions/', '/research/', '/topics/',
  '/articles/Artificial_intelligence/', '/articles/Ashoka/', '/articles/Chess/', '/articles/Cricket/',
  '/articles/ISRO/', '/articles/Mahatma_Gandhi/', '/articles/Yoga/', '/404.html',
];

const tally = new Map();
let failing = 0;
for (const path of pages) {
  await send('Page.navigate', { url: `${BASE}${path}` }).catch(() => {});
  await sleep(1800);
  await ev(AXE);
  const res = await ev(`axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice'] }, resultTypes: ['violations'] }).then(r => JSON.stringify(r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, sample: v.nodes.slice(0,2).map(n => n.html.slice(0,140)) }))))`);
  if (typeof res !== 'string') { console.log(`${path}: axe failed ${res?.__err || ''}`); failing += 1; continue; }
  const list = JSON.parse(res);
  if (!list.length) { console.log(`ok   ${path}`); continue; }
  console.log(`\n${path}`);
  for (const v of list) {
    console.log(`  [${v.impact}] ${v.id} ×${v.n} — ${v.help}`);
    for (const s of v.sample) console.log(`      ${s}`);
    if (v.impact === 'serious' || v.impact === 'critical') failing += 1;
    const key = `${v.id}|${v.impact}`;
    const t = tally.get(key) || { pages: 0, n: 0, help: v.help, impact: v.impact };
    t.pages += 1; t.n += v.n; tally.set(key, t);
  }
}

console.log('\n=== summary ===');
for (const [k, v] of [...tally.entries()].sort((a, b) => b[1].n - a[1].n)) {
  const [rule] = k.split('|');
  console.log(`${String(v.n).padStart(4)} nodes / ${v.pages} pages  [${v.impact}] ${rule} — ${v.help}`);
}
if (!tally.size) console.log('no violations on any page');
console.log(failing ? `\nFAILED: ${failing} serious or critical violation(s)` : '\nno serious or critical violations');
ws.close();
chrome.kill();
process.exit(failing ? 1 : 0);
