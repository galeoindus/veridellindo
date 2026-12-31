# Amigo — chat interface

The assistant lives at `/amigo/` and answers from this site's own Pages Function.
No Worker URL, no key in the browser.

## How a request flows

1. `amigo/index.html` renders the shell. Messages go into `#chatMessages`
   (`role="log"`), and short status text goes into `#chatStatus`
   (`role="status"`, `aria-live="polite"`). The two are separate on purpose: a
   log would otherwise announce every streamed token.
2. `amigo/app.js` classifies the request before source retrieval. Writing, coding,
   translation and formatting tasks skip lookup; factual questions plan up to
   three focused queries and retrieve Wikipedia (in the reader's language and
   English), Wikidata, Wikimedia Commons and relevant sister projects. When
   `BRAVE_SEARCH_API_KEY` is configured, Brave Search adds general/current web
   results. Academic prompts use Crossref metadata; biomedical research prompts
   can also use Europe PMC. Calls run server-side against fixed API origins; the
   function never fetches a user-supplied URL or search-result destination.
   Numbered references are cited as `[1]`, `[2]`, with snippets identified as
   excerpts rather than full-page reading.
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

## Mascot and agent selection

Amigo uses one locally hosted robot mascot (`assets/img/brand/amigo-agent-mascot.webp`)
in the welcome screen, header agent control and Agent Studio dialog. It is a
static, decorative illustration with an empty alt text and `aria-hidden`; it is
not repeated beside assistant messages and it does not replace the typing dots.

The header's **Agents** control opens a searchable list generated from the
existing `SKILLS` catalogue in `amigo/app.js`. A reader can select a specialist
or choose **Smart routing**. Manual selections are stored in the existing
settings record and survive reloads. Smart routing remains the default for a
new installation and chooses a specialist on the first message of a new
conversation. The picker traps keyboard focus, makes the page behind it inert,
and returns focus to the triggering control when closed.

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
answer path from generation to selection. Factual turns use the same intent-aware
retrieval step and the non-model composer selects only from the returned
numbered evidence. Creative and transformation turns deliberately skip lookup.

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

## Welcome and composer behaviour

The welcome state presents a small set of example questions, not a duplicate
feature catalogue. Specialist selection lives in the separate Agent Studio,
not in the welcome cards. The same actions are not repeated in both the
welcome cards and the composer menu. Replies remain in the chat log; the application does not
force focus back to the textarea after a response or on initial page load. The
reader chooses when to focus the composer, avoiding mobile keyboard/viewport
jumps. The chat redesign is in `amigo/redesign.css`; existing IDs and event
contracts remain owned by `amigo/index.html` and `amigo/app.js`.
