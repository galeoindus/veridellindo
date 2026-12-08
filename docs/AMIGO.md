# Amigo — chat interface

The assistant lives at `/amigo/` and answers from this site's own Pages Function.
No Worker URL, no key in the browser.

## How a request flows

1. `amigo/index.html` renders the shell. Messages go into `#chatMessages`
   (`role="log"`), and short status text goes into `#chatStatus`
   (`role="status"`, `aria-live="polite"`). The two are separate on purpose: a
   log would otherwise announce every streamed token.
2. `amigo/app.js` calls `/api/research` first. `functions/api/research.js`
   understands the question, plans up to three focused queries, and gathers
   numbered evidence only from Wikipedia (in the reader's language and in
   English), Wikidata, Wikimedia Commons and contextually relevant Wikimedia
   sister projects. No third-party search engine, news aggregator, arbitrary
   URL or non-Wikimedia website is queried. The reply is written from those
   numbered rows and cites them as `[1]`, `[2]`.
3. `amigo/app.js` then calls `/api/chat`. `functions/api/chat.js` answers on
   Cloudflare Workers AI — the only provider, and the only binding it reads.
   There is no second provider and no key.
4. `/api/image` draws pictures with FLUX.1 schnell.

## Appearance

`assets/js/global-theme.js` is the only theme owner. It stores auto/light/dark
under `veridell:theme`, resolves `auto`, and paints `html[data-theme]`. For this
page only it mirrors the resolved theme onto `body.dark`, because the page
stylesheet still reads that class. `amigo/boot.js` does not own theme state.

## The character

There is none. The mascot and its pose set were removed by the owner's
decision; the chat identifies the assistant with its name and a signature
line, and the waiting state is three dots. `test/mascot-integration.test.mjs`
fails if a mascot is reintroduced. See `docs/DESIGN.md`, **No character**.

## CSS

Everything is inside the layer contract declared at the top of `amigo/app.css`
and of every generated bundle: reset, tokens, base, components, layout, pages,
responsive, utilities, overrides. Page composition sits in `pages`, geometry in
`layout`, breakpoints in `responsive`. Stacking uses the `--z-*` tokens; there is
no second numeric scale.

## Checks

- `npm test` — unit and source-contract tests, including
  `amigo-document`, `amigo-theme`, `amigo-rendering`, `amigo-layout`,
  `amigo-accessibility` and `css-layers`.
- `npm run check:layout` — real browser geometry at six device sizes; fails on
  horizontal overflow, a hidden composer, a stream that cannot scroll, or an
  oversized drawer.
- `npm run doctor` — modules, pages, deep audit, health, drift.

## Storage

Conversation history lives in IndexedDB (`veridellindo-amigo`, store `history`),
keyed by skill. It is asynchronous and large enough to hold a real conversation,
and a failed write is shown to the reader instead of being swallowed — silence is
how someone loses a conversation without being told.

The migration from the old localStorage records is non-destructive: a record is
copied into the database the first time it is seen, and the local copy is removed
only after the write has succeeded.

Small preferences stay in localStorage. Legacy third-party search connector credentials are discarded during settings
migration. The chat no longer accepts or stores those provider keys.

## Streaming contract

The endpoint emits `meta`, `delta`, `done` and `error` frames. `done` carries
`streamed: true` only when deltas were actually emitted, so a provider that
returns the whole answer at once is described as a completed response rather than
a progressive stream. The client honours that flag instead of inventing a typing
animation.
