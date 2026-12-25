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
3. `amigo/app.js` then calls `/api/chat`. `functions/api/chat.js` uses the
   shared server-side text gateway in `functions/api/_ai.js`. In **Auto** mode,
   OpenRouter is tried first when the Pages Secret `OPENROUTER_API_KEY` is set;
   if that call fails, the Cloudflare Workers AI `AI` binding answers the turn
   and the response carries `fallbackReason`. Explicit Workers AI model
   selections stay on that binding. The browser never receives the OpenRouter
   key. The same gateway is also used by `/api/research` and `/api/image`;
   provider selection and model allowlisting are enforced server-side.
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

## Answers with no model in them

`Answer without AI · quotes the sources` in the composer menu switches the
answer path from generation to selection. The turn is unchanged up to the
research step: `/api/research` still plans the question and retrieves
Wikimedia evidence. What changes is what happens next.

`assets/js/answer-compose.js` reads the numbered evidence and composes the
reply from it:

1. The question's content words are kept and its interrogatives dropped, so a
   sentence is scored on what was asked, not on the word "what".
2. Every retrieved page is split into sentences — keeping abbreviations,
   initials and a reign written as `(r. 1628-1658)` joined — and scored with
   the same IDF-weighted ranker the reader uses (`rank.js`), with a bonus for a
   page whose title names the subject and for the page's opening sentence.
3. A claim is marked as corroborated when another page states it, tested twice:
   shared word trigrams, and shared content words for a restatement in a
   different order.
4. The answer is assembled as an opening sentence, key points, per-page detail,
   and a "How this was checked" note that names what was read and states that
   no language model was used. Every line is a quoted sentence with its `[n]`.

Two things follow from this and are worth stating plainly. The answer cannot
contain a fact that is not in a retrieved page, because nothing is generated.
And the answer is only as good as the retrieval: when nothing matches, the
composer says so and cites nothing rather than filling the gap.

The same composer is the fallback when the model call fails: a reader who asked
a question gets the evidence that was found, quoted, instead of a dead end.
