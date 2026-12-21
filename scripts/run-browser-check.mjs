#!/usr/bin/env node
/* Run one browser check against a temporary static server.
 *
 * The check scripts expect the site to already be served on :4173 and a
 * headless Chromium to be reachable on their debugging port. Nothing in this
 * sandbox can hold a server open between calls, so this starts one, waits for
 * it, runs the check, and shuts everything down — all in one foreground
 * process.
 *
 *   node scripts/run-browser-check.mjs site-smoke.mjs
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve as resolvePath, relative, isAbsolute, sep } from 'node:path';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const script = process.argv[2];
if (!script || script !== script.split(/[\\/]/).pop() || !/^[a-z0-9-]+\.mjs$/i.test(script)) {
  console.error('usage: node scripts/run-browser-check.mjs <check-name.mjs>');
  process.exit(2);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = resolvePath(ROOT, `.${path}`);
    const rel = relative(ROOT, file);
    if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
      res.writeHead(403).end();
      return;
    }
    /* No Pages Function runs under this static server, and /api/* must say so.
     *
     * The SPA fallback below answers every missing path with index.html and a
     * 200. When the Wikimedia proxy was first put in front of every read, that
     * turned into a page of HTML where the client expected JSON, and every
     * article in every browser check reported "the source could not be
     * reached". Cloudflare Pages returns 404 for /api/* with no Function, which
     * is the case the client's fallback exists for, so the preview does too. */
    if (path.startsWith('/api/')) {
      res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'no function in this preview' }));
      return;
    }
    let body;
    try {
      body = await readFile(file);
    } catch {
      // SPA-style fallback for a directory route without the file
      try {
        body = await readFile(join(ROOT, 'index.html'));
      } catch {
        res.writeHead(404).end('not found');
        return;
      }
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(500).end();
  }
});

await new Promise((r) => server.listen(4173, '127.0.0.1', r));
console.log('serving', ROOT, 'on http://127.0.0.1:4173');

/* A check that never finishes used to be bounded only by the CI job's own
 * timeout, which reports the job as cancelled and never says which check hung.
 * Ten minutes is far past the slowest check here; past it the child is killed
 * and the failure names the check and the limit that was hit. */
const timeoutMs = Number(process.env.CHECK_TIMEOUT_MS || 600000);
if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
  console.error(`CHECK_TIMEOUT_MS is not a positive number of milliseconds: ${process.env.CHECK_TIMEOUT_MS}`);
  process.exit(2);
}

const child = spawn(process.execPath, [join(ROOT, 'scripts', script)], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, BASE: 'http://127.0.0.1:4173' },
});

const code = await new Promise((resolveCode) => {
  let settled = false;
  const finish = (value) => {
    if (settled) return;
    settled = true;
    resolveCode(value);
  };
  const timer = setTimeout(() => {
    console.error(`browser check ${script} did not finish within ${timeoutMs / 1000}s — killed it. Raise CHECK_TIMEOUT_MS if the check is genuinely this slow.`);
    child.kill('SIGKILL');
    finish(1);
  }, timeoutMs);
  child.once('error', (error) => {
    clearTimeout(timer);
    console.error(`Could not start browser check ${script}: ${error.message}`);
    finish(1);
  });
  child.once('exit', (status) => {
    clearTimeout(timer);
    finish(status ?? 1);
  });
});
await new Promise((resolveClose) => server.close(() => resolveClose()));
process.exitCode = code;
