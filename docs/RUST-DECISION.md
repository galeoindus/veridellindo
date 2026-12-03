# Why there is no Rust in this repository

Asked and answered on 2026-12-03. This note exists so the question is not
re-opened from scratch every few months.

**Decision: no Rust, and no WebAssembly of our own.** The site stays plain
JavaScript, CSS and HTML, with the Pages Functions and the assistant worker in
JavaScript.

## What the code actually does

- The browser parses Wikipedia HTML with `DOMParser`, walks it with
  `querySelectorAll`, and builds strings. That is DOM work, and DOM work cannot
  move into WebAssembly: a WASM module would have to reimplement an HTML parser
  and hand nodes straight back to JavaScript to do anything useful with them.
- The server side is 1,350 lines of Pages Functions plus the assistant worker.
  Every handler is *waiting* — on Wikimedia, on Workers AI, on OpenRouter, on an
  SSE socket. `api/wiki.js` validates a URL and streams bytes through the edge
  cache; `api/chat.js`, `api/answer.js` and `api/image.js` validate JSON in front
  of `env.AI.run`. None of that is CPU-bound, and Cloudflare bills CPU time, not
  wall-clock time.
- The one numeric loop is `rankByKeyword` in `assets/js/rank.js`. Measured on
  the three largest shipped articles it costs 54–66 ms for 1,029–1,786
  sentences. Two thirds of that is tokenisation, which is the case where
  JavaScript's `RegExp` already beats a Rust regex crate once the UTF-16 → UTF-8
  copy into WASM memory is paid for.
- Sentence embeddings, the genuinely expensive numeric job, are already
  WebAssembly — `transformers.js` on ONNX — and they are opt-in.

## What Rust would cost

- A toolchain (`rustup`, the `wasm32-unknown-unknown` target, `worker-build`,
  `wasm-opt`) in a repository whose only dev dependencies are jsdom, sharp and ws.
- A build step, in a repository that documents "There is no build step. Edit a
  file, reload." `npm run dev` and `npm start` cannot compile WebAssembly.
- New failure surface in `scripts/check.mjs`, which parses every module with
  `node --check` and resolves every named import; generated wasm-bindgen glue
  imports `./x_bg.wasm`, which that check cannot resolve.
- Broken tests: `test/parse.test.mjs`, `test/reader-feedback-improvements.test.mjs`
  and others assert on the *source text* of the modules they cover.
- A caching problem `_headers` cannot express: nothing in this tree is
  content-hashed, and a `.wasm` has no `?v=` mechanism.
- Larger bundles and slower cold starts on Workers — Cloudflare's own
  documentation says Workers that use WebAssembly are typically larger and take
  longer to start.

## What to do instead, when something is slow

1. Measure first. `rankByKeyword` is the only hot loop, and it tokenises the
   same text three times; tokenising once is a JavaScript change worth ~35 ms.
2. If parsing a 400 KB document blocks the main thread on a mid-range phone, the
   fix is a Web Worker around `composeAnswer`, not a new language — the DOM work
   has to stay on a thread that has a DOM either way.
3. For the 13 static pages under `articles/`, precompute at build time in
   `scripts/` and ship JSON.

Rust becomes defensible only if this project later needs a native library with
no JavaScript equivalent — a real BM25 index over a large corpus, or image
processing at volume — and then it belongs in a separate Worker, never in Pages
Functions and never shipped to the browser.
