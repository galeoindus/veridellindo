#!/usr/bin/env node
/* Geometry probe: serve the repo, open a page, evaluate an expression. */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const ROOT = '/scratch/work/veridellindo';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8' };
const PORT_SITE = 4199, PORT_CDP = 9355;
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = join(ROOT, normalize(p));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    let buf;
    try { buf = await readFile(f); }
    catch { try { buf = await readFile(join(f, 'index.html')); f = join(f, 'index.html'); } catch { res.writeHead(404).end('nf'); return; } }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  } catch (e) { res.writeHead(500).end(String(e)); }
});
await new Promise((r) => server.listen(PORT_SITE, r));

const url = process.argv[2] || '/';
const width = Number(process.argv[3] || 1440);
const height = Number(process.argv[4] || 900);
const exprFile = process.argv[5];
const expr = exprFile ? await readFile(exprFile, 'utf8') : 'document.title';

const BROWSER = process.env.CHROME_BIN || 'chromium';
const chrome = spawn(BROWSER, ['--headless=new', '--no-proxy-server', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT_CDP}`, `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 80; i += 1) {
  try { const list = await (await fetch(`http://127.0.0.1:${PORT_CDP}/json/list`)).json(); target = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl); if (target) break; } catch {}
  await sleep(250);
}
if (!target) { console.error('no browser'); chrome.kill(); server.close(); process.exit(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 64 * 1024 * 1024 });
await new Promise((res, rej) => { ws.once('open', res); ws.once('error', rej); });
let id = 0; const waiting = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; waiting.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
ws.on('message', (raw) => { const m = JSON.parse(raw.toString()); if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.rej(new Error(JSON.stringify(m.error))) : w.res(m.result); } });
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
const logs = [];
ws.on('message', (raw) => { const m = JSON.parse(raw.toString()); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push(m.params.args.map((a) => a.value || a.description).join(' ')); if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); });
await send('Page.navigate', { url: `http://127.0.0.1:${PORT_SITE}${url}` });
await sleep(2500);
const scrollTo = process.env.SCROLL_TO;
if (scrollTo) { await send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(scrollTo)})?.scrollIntoView({block:'start'})`, awaitPromise: true, returnByValue: true }); await sleep(900); }
const shotPath = process.env.SHOT;
if (shotPath) {
  const { writeFile } = await import('node:fs/promises');
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(shotPath, Buffer.from(shot.data, 'base64'));
}
const out = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
console.log(typeof out.result.value === 'string' ? out.result.value : JSON.stringify(out.result.value, null, 2));
if (logs.length) console.log('\n--- console errors ---\n' + logs.slice(0, 12).join('\n'));
ws.close(); chrome.kill(); server.close();
process.exit(0);
