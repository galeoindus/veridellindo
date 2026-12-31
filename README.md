# Veridellindo

**Every answer, with its source.**

Veridellindo is a source-first knowledge and discovery platform. Ask a question, or open a topic, and get a direct answer in question-by-question lines, a topic-wise breakdown, the facts from the infobox, and traceable references.

It is a **static single-page application** — plain HTML, CSS and ES modules with no frontend bundler — plus Cloudflare Pages Functions for Amigo chat and image generation. Amigo classifies the request before retrieval: writing, coding, translation and other transformation tasks are handled directly; factual questions use the same-origin research endpoint, which selects relevant Wikimedia references, optional Brave web search, Crossref scholarly metadata and Europe PMC biomedical records. Provider calls run server-side; the browser does not hold search credentials. Cloudflare Pages runs a small Node build step to stamp each deployment and bundle the stylesheets. The reader also fetches Wikipedia and Wikidata content from public Wikimedia APIs. Text generation can use an optional OpenRouter secret or the Cloudflare Workers AI binding declared by the Pages project.

### A note on the mascot history

The 6.11.0 release briefly shipped **Veri**, a pose-based character with
per-message avatars and nine expression assets. That pose system was removed.
The 7.3.0 line later introduced a single small Amigo welcome illustration, and
this 7.3.1 update adds the robot mascot to the welcome and Agent Studio
surfaces only. No per-message avatar, pose table or mood controller is used;
assistant replies remain the focus and the typing dots remain the progress
indicator. See [`docs/DEEP-AUDIT-6.11.0.md`](docs/DEEP-AUDIT-6.11.0.md) for the
historical Veri audit and [`docs/AMIGO.md`](docs/AMIGO.md) for the current
implementation.

---

## Project history — this repository is not where the project starts

| When | Version | What it was |
|---|---|---|
| 20 October 2026 | — | Project founded, as `indusmova` |
| 23 October 2026 | **v3.0.0** | First public release |
| October–November 2026 | 3.1 – 5.34 | The site ran as **Encyclopaedia Mundi** |
| 14 November 2026 | **v6.0.0** | This repository begins, as a rewrite of the same site |

The 3.0.0 → 5.34 line lives in a previous repository that answers 404 today, so
its commits are not in this one and no row here claims a hash. What is written
down is what the project recorded at the time. The full account — what is
verifiable from this repository and what is the owner's record — is in
[`HISTORY.md`](HISTORY.md), and every version since v6.0.0 is indexed in
[`RELEASES.md`](RELEASES.md).

## What this release changes

The 7.1.50 release line continues the site's source-first reading model on one
identity, a shared design system and a checked set of pages. The application is
plain HTML, CSS and JavaScript modules, with Cloudflare Pages Functions for
server-side features. This document describes the repository as it exists on
27 December 2026.

**One name, everywhere.** The product, the package, the Pages project, the
manifest, the storage keys, the meta tags and the canonical host are all
`veridellindo`: the package is
`veridellindo`, the Pages project is `veridellindo`, the canonical host is
`https://veridellindo.pages.dev` and the storage keys are prefixed `veridell:`.
The older `veridell.pages.dev` host resolves to nothing and is named nowhere in
the shipped tree — `998a7ff` moved every canonical, sitemap and robots entry off
it.

**A unified mark.** The Veridellindo mark is the two figures clasping one
another — one blue, one amber, each reaching round the other, so the clasp
between them is the point: two sources meeting in one answer. It is the
original symbol, restored on 31 December 2026. It appears throughout the site
and Amigo, including browser/app icons and the social card.

It is drawn in code and it follows the theme. `scripts/build-brand-vector.py`
defines one outline and one head and turns the same geometry 180° for the
second figure, so the two halves cannot drift apart; `scripts/brand-assets.mjs`
is the only producer of the rasters — the 48/96/180/192/384/512 ladder, the
maskable app icon, the multi-size `favicon.ico`, both self-contained SVG
wrappers and the social card. On the pages the mark is an inline `<symbol>`
filled with the theme tokens `--vd-mark-1` / `--vd-mark-2` (blue `#1e3bb0` and
amber `#c97a06` on the light page; `#8fa8ff` and `#ffb84d` on the dark one), so
it is legible in both themes instead of relying on a filter over a bitmap.
`scripts/unify-chrome.mjs` lifts the geometry out of the vector master into
that symbol on every page.

**Every page checked, not just the home page.** All 31 HTML entry points now
carry a skip link that lands on a real landmark, a canonical address, and
structured data. The 404 is the one exception to both, because a missing page
has no address to claim and nothing to describe.

**Fewer round trips before the first pixel.** The two Wikimedia hosts a page
actually calls are preconnected from the document head, so the first search does
not pay for a DNS lookup and a TLS handshake it could have started earlier.

**Tests that hold the identity still.** `test/identity.test.mjs` reads the files
that ship and fails if a page loses its skip link or its canonical, if a
stylesheet ships that no page asks for, if the old product name comes back, if a
brand asset goes missing, or if the package, the manifest and `wrangler.toml`
disagree about who this site is.

---

## What it does

| Feature | Where |
|---|---|
| **Ask** — a question in your own words, answered from the best-matching article | `#/ask?q=…` |
| **Search** — matching articles as cards | `#/search?q=…` |
| **Article** — opens as an encyclopaedia-style reader: original paragraph flow, section hierarchy, an infobox, inline citations, a persistent contents rail, references and source attribution. Translation is available as a secondary tool. | `#/article/<Title>` |
| **On this day** — events, births, deaths and holidays for any date, as a timeline | `#/today` |
| **Explore** — categories and the most-read articles right now | `#/explore` |
| **Saved / Bookmarks** — kept on the device | `#/bookmarks` |
| **Reading history** | `#/history` |
| **Articles** — curated, indexable article pages with a lead, infobox, hierarchical table of contents, sections with inline citations, references, notes, source attribution and related topics | `/articles/<slug>/` |
| **Library** — one search across every free, keyless source Veridellindo knows, grouped by source and named | `#/library?q=…` |
| **Work** — a book, paper or archive item, rendered in the same architecture as an article | `#/work?src=…&id=…` |
| **Sources** — every source, what it is, and under which licence | `#/sources` |
| **Two languages of chrome** — English and हिन्दी, plus 12 content languages | header buttons |
| **Light / dark / system theme**, one preference shared by every page; reading comfort and a reading-progress bar | header button on every route |
| **Credits** — a logo-led attribution page: project identity, maker, the knowledge and infrastructure it runs on, AI-development acknowledgement, contributors and the licences | `#/credits` |
| **Voice search**, where the browser supports it | composer |
| **Amigo chat** — a separate conversational interface with saved local history, streaming responses, attachments, theme controls and a same-origin Pages Function | `/amigo/` |
| **Site guide** — product help can use the repository's curated site facts; keep this separate from model-generated answers | `/amigo/`, `assets/js/site-knowledge.js` |
| **PWA** — installable; cache headers help repeat loads, but there is no service worker and offline shell availability is not guaranteed | `manifest.webmanifest`, `_headers` |

### Optional OpenRouter text provider

Amigo, the Ask answer organiser and the Wikimedia query planner can use
OpenRouter through the same-origin Pages Functions gateway. The browser never
receives the provider key. When enabled, chat messages, prompts and attached
content are sent to OpenRouter for processing; review its privacy terms before
turning it on. In Cloudflare Pages → your Pages project → Settings → Variables and Secrets,
add **`OPENROUTER_API_KEY`** under the production environment's Secrets. Optionally set **`OPENROUTER_MODEL`** as a
server-side environment variable (default: `openai/gpt-4o-mini`) and
**`OPENROUTER_ALLOWED_MODELS`** as a comma-separated model allowlist. Leave
Amigo's engine on **Auto** to try OpenRouter first when the secret exists; if
that call fails the turn is answered by the Workers AI binding instead, and the
response says so (`fallbackReason`). Without the secret, Auto uses Workers AI
directly. Explicit Workers AI selections continue to use Cloudflare. Image
generation remains on Workers AI because OpenRouter's chat-completions endpoint
is not an image-generation API.

The Pages Function sends requests to OpenRouter's OpenAI-compatible
`/api/v1/chat/completions` endpoint and proxies streaming responses to the
site's existing SSE format. A stream that has already sent text cannot be
restarted on the other provider, so a failure after the first delta is still
returned as an error. Add a Cloudflare WAF rate limit for `/api/*` as the
per-isolate in-code limiter is only a local guard.

### The answer architecture

Every answer — asked or opened — is laid out the same way, from components the
design system already defines:

```
.evidence      how the answer was ranked, and from how much
.qa-answer     the sentences that answer it (.line-list)
.qa-line       one sentence per line (.qa-lines)
.topic-block   numbered topics, short by default, each extendable
.factbox       the infobox, as label/value rows
.src-group     sources as cards, with licences
.method-note   exactly how the answer was produced
.fb-row        emoji feedback
```

**Answer depth acts immediately.** Quick answer, Detailed and Deep dive
re-compose the open answer the moment they are clicked — no second submit, no
reload. Deep dive also opens every topic block extended. A thin `.depth-bar`
shows which level is active.

### How an answer is built

1. **Ask** — the question goes to the Wikipedia search API.
2. **Research** — the best-matching article is fetched in full, with its sections.
3. **Filter** — the article is cleaned (navigation boxes, edit links, footnote markers and MathML annotations dropped), split into a lead and topic sections, and its sentences are scored against the question.
4. **Understand** — a direct answer in lines, topic blocks, facts and sources are laid out.

The default ranker is keyword overlap with a rough IDF weighting. The optional **Understand meaning** switch loads a small open sentence-embedding model (`Xenova/all-MiniLM-L6-v2`, about 23 MB, once) via transformers.js and re-orders the same sentences by cosine similarity. In this extractive mode nothing is generated — every sentence is quoted from the article, and the ranking only chooses the order.

The Pages Function at `/api/chat` answers through a server-side provider gateway: OpenRouter is preferred when its Cloudflare Pages Secret is configured; otherwise the Cloudflare Workers AI binding is used. The provider credential never reaches the browser. Before answering, `/api/research` classifies the request: routine writing, coding, translation and formatting tasks skip retrieval; factual requests plan up to three focused sub-queries and select sources by intent. Wikimedia projects provide reference material; optional Brave Search supports general/current web queries when `BRAVE_SEARCH_API_KEY` is configured; Crossref provides scholarly metadata; and Europe PMC adds biomedical records when relevant. Provider calls run server-side and only approved numbered evidence is passed to answer generation. Replies cite available sources, identify snippet limitations, show Commons media with author/licence details where available, and offer concise follow-up prompts. Amigo keeps conversation history in IndexedDB on the reader's device.

### Reading progress in the contents

The contents panel follows the current practice for long articles: it stays
collapsed until asked for (the header button, or the button above the tabs),
shows how much is left — *"12 of 34 sections · about 25 min left"* — marks each
section unread, being read or read, and marks the current item with
`aria-current`. Choosing a section scrolls to it, opens it, records it in the
address bar as `?s=…`, and closes the panel.

### Knowing which build you are on

The footer shows the package version and the exact build commit. The
Cloudflare Pages production build runs `npm run stamp:build` before publishing:
it stamps every HTML entry point, updates versioned asset URLs and writes
`assets/version.json` from the commit being deployed. That is where the stamp
comes from: a commit cannot contain its own hash, so the committed pages carry
the previous build's stamp and the deploy rewrites it. The GitHub Actions
`version` workflow then checks the shape of what was published — package,
lockfile and `config.js` agree on the version, `version.json` parses, and every
HTML page carries a build marker and a version marker at all — but it runs
`stamp:build` first, so it confirms the stamp it just wrote rather than a
commit-time value. Treat the published stamp as a build output, not as proof
that a commit was stamped before it was pushed. The page reads the stamp on
load; if the deployed build differs from the one already running, it clears
the relevant caches and reloads once.

### Tests and checks

```bash
npm run check     # parse every module, verify every import, catch debug leftovers
npm test          # unit tests: routing, query keys, parsing, slugs, links,
                  # chat streaming, API limits and the interface dictionary (duplicate keys, missing
                  # translations, English copy left in the Hindi block)
npm run verify    # both
```

`npm run check` exists because the audit found the previous check script ran
`node --check` on the entry module alone. It now covers every file, and — more
usefully — verifies that each named import is really exported by the module it
comes from, which is the mistake that reaches a browser as "does not provide an
export named…" and leaves a blank page.

### Open sources

Everything Veridellindo reads is free, public and needs **no API key**. They are
called straight from the browser, so each one has to send CORS headers — arXiv
and Google Books do not, and are deliberately absent.

| Family | Sources |
|---|---|
| Wikimedia | Wikipedia, Wikiquote, Wikisource, Wikinews, Wikibooks, Wikiversity, Wikivoyage, Wiktionary, Wikidata, Wikimedia Commons |
| Books | Project Gutenberg (Gutendex), Open Library, Internet Archive |
| Research | Crossref, OpenAlex, Europe PMC, PubMed, DOAJ |
| Metrics | Wikimedia pageviews (the "most read right now" list) |

The Library searches all of them at once and names the source on every result.
A source that is unreachable or rate-limited is reported as such and the rest
still render. Wikipedia's sister projects use the same API shape, so they get
the same full article-reading view as a Wikipedia-style article; the others render as a *work* — title,
summary, metadata as facts, and a link to the source.

### The Evidence Desk redesign

The interface follows the redesign proposal's "Evidence Desk" direction — a
calm, source-forward research surface.

**One clear starting point.** The home page leads with one labelled field and a
two-option mode control, *Ask a question* / *Find an article*, each with a
one-line explanation of what it will do. The submit button and the helper line
change with the mode; the text you have typed is kept when you switch. An
example prompt fills the field rather than firing a navigation you did not ask
for, and submitting an empty field says so instead of doing nothing.

**Evidence before decoration.** An answer reads: the query, the article it came
from, *Passages selected from this Wikipedia article — not newly written*, the
the topic blocks (one sentence per line), facts, sources, then the method.
Citation markers carry a name a screen reader can use ("Open source 2, section
'Causes'"), the facts panel says the facts come from the infobox and may be
incomplete, and the method note keeps its headline counts visible while the
detail stays disclosed. Ranking is described as relevance, never as truth.

**Navigation around the task, not the feature list.** The sidebar is grouped
Discover / My library / About; the header keeps four destinations; the phone bar
carries four. Saved content is labelled *On this device*, and the sidebar says
plainly that it does not sync. Language controls name their setting — "Wikipedia
edition" and "Interface language" — because they are two different things.

**Recovery designed as part of the product.** Offline, rate-limited, not found,
no results and storage-blocked states each say what happened in plain language,
keep the query on screen, and offer one next step. A failed lookup never erases
the question.

### The article template

Every article — the static pages and the in-app view — follows one structure:

```
breadcrumbs        Home > Topics > <Title>, every crumb a real link
lead               one H1, a short sourced lead, source and revision metadata
quick facts        the infobox, as label/value rows
contents           a numbered, nested table of contents with stable anchors
sections           Wikipedia's own numbering (2, 2.1), never a heading-only stub
inline citations   [1] [2] [3] in reading order, each linking to its reference
references         the numbered list the markers point at
related topics     internal links, plus the other language editions
footer             attribution, licence and the modification notice
```

**Attribution is explicit.** Reused text carries the source, the licence, a link
to the original and a statement that Veridellindo reformats and condenses it —
which the licence requires and which the audit asked for. Pictures are checked
**one at a time**: each gallery image asks Wikimedia Commons for its own licence
and author, because a text licence does not cover the media.

### Stable article URLs

`/articles/<slug>/` is a real path. Cloudflare Pages serves the twenty-two
generated pages from disk and rewrites everything else under `/articles/*` to
the app shell, which reads the slug out of the address bar. So a link can be
shared, pasted, refreshed and crawled, and the canonical URL always matches
what the reader sees.

### The section jumper

An article's whole structure is available from a **Jump to a section** panel
that stays collapsed until it is asked for — the jump button in the header
(next to the language buttons), or the button above the tabs. Choosing a
section scrolls to it and opens it; the panel closes itself.

---

## Project layout

```
veridellindo/
├── index.html                 browser app shell and hash-routed entry point
├── 404.html                   Cloudflare Pages not-found page
├── articles/                  generated, indexable article pages
├── topics/ · questions/       static discovery indexes
├── help/ · how-it-works/      public help and product explanations
├── amigo/                     standalone Amigo chat interface
├── amigo-worker/              optional standalone Worker package
├── functions/
│   ├── _middleware.js          shared Pages Function middleware and policy
│   └── api/                    same-origin server-side API endpoints
├── assets/
│   ├── css/
│   │   ├── design/tokens.css   design tokens (colour, type, spacing)
│   │   ├── reconstruction.css  the shared stylesheet every page loads
│   │   ├── brand-refresh.css   the brand palette layer
│   │   ├── home-uidai.css      the home page only: the UIDAI design language
│   │   ├── research-*.css      the research desk and chat surfaces
│   │   └── bundle-*.css        generated: the stylesheets, bundled by the build
│   ├── js/
│   │   ├── reconstruction/     active browser app shell
│   │   ├── views/              home, search, article and project pages
│   │   └── *.js                shared modules, APIs, routing and state
│   ├── data/                   generated source and library data
│   ├── img/                    brand, provider, credit and partner imagery
│   └── version.json            version and build stamp
├── scripts/                    build, generation, audit and release tools
├── test/                       Node.js regression, integration and QA tests
├── docs/                       design, quality, audit and contribution guides
├── .github/                    issue templates and automation workflows
├── CHANGELOG.md                release history
├── package.json                scripts, runtime and development dependencies
└── wrangler.toml               Cloudflare Pages configuration
```

---

## Keeping it organised

The repository is meant to stay readable a year from now, so the rules are
short and they are enforced rather than remembered.

**One command tells you whether the tree is still well:**

```bash
npm run doctor        # modules, pages, deep audit, drift — about 35 seconds
npm run doctor:full   # the same, then the full Node test suite
```

It runs the checks in the order that fails fastest and prints one verdict. CI
runs it on every push and the weekly health workflow runs the full version on
Mondays, so drift is caught by a machine before a reader finds it.

**The variables that run the deployed site** are pasted into Cloudflare, not
uploaded as a file: Cloudflare Pages has no `.env` at runtime. `cloudflare.env.example`
is the paste-ready list — `NAME=value` lines, no comments, because the bulk
editor imports every line it is given. The steps and what each name does are in
[docs/MAINTENANCE.md](docs/MAINTENANCE.md#setting-the-variables-on-cloudflare).

**Where things are written down.** [docs/](docs/README.md) is the index.
[docs/MAINTENANCE.md](docs/MAINTENANCE.md) is the runbook — what to run, how
often, what each failure means, how to add an article, how to release, and what
must never be committed. [docs/QUALITY.md](docs/QUALITY.md) names the command
and the commit behind every check it claims, and says plainly which checks were
not run. [docs/AUDIT.md](docs/AUDIT.md) is append-only: a new release prepends a
section and old ones are never rewritten.

**The rules the tree holds itself to.**

- One version, written by `npm run stamp:build`, in `package.json`, every page,
  `config.js` and `assets/version.json`. `npm run check` fails if they disagree.
- One name, in the package, the manifest, `wrangler.toml`, the canonical host
  and the meta tags. `test/identity.test.mjs` fails if a second one appears.
- All 31 pages carry a skip link that lands on an id that exists; the 30
  indexable pages also carry a canonical address and structured data. The 404 is
  the exception, because a missing page has no address to claim. The same test
  checks all three and exempts the 404 by name.
- Generated files — the CSS bundle, `sitemap.xml`, `assets/version.json` —
  are written by scripts. A diff in one of them means a script ran, not that
  someone typed.
- A key never enters the tree. `weekly-audit.mjs` scans every text file for the
  shapes of one.

---

## Running it locally

There is nothing to build — the pages are committed HTML, CSS and ES modules.
Two ways to run it, and they differ in what works.

### Quick preview (static server)

The repository is public at <https://github.com/quietdune/veridellindo>. From a
checkout:

```bash
cd veridellindo
python3 -m http.server 4173      # or: npx serve . -l 4173
```

Open <http://localhost:4173/>.

This is enough to read the site: the home page, the 22 articles, topics,
questions, help, how-it-works and the research desk all render, and the
Wikipedia data arrives through the direct API call the app falls back to.

Two things do not work on a plain static server, because they are Cloudflare
Pages Functions rather than files:

| Path | What it is | On a static server |
|---|---|---|
| `/api/wiki` | the same-origin Wikipedia proxy | 404 — the app calls Wikipedia directly instead |
| `/api/chat`, `/api/research`, `/api/image` | Amigo's server-side AI | 404 — the chat cannot answer |

### Full stack, including the Functions (Wrangler)

```bash
npm ci                            # 75 packages; needed for the checks and for Wrangler
npm run dev                       # wrangler pages dev . --port 4173
```

`npm run dev` serves the site *and* the Functions, so `/api/wiki` and the Amigo
chat work the way they do in production. It needs **Node.js 22.19 or newer**
(Wrangler refuses older runtimes) and an internet connection the first time,
because `npx` downloads Wrangler.

### Requirements

- **Node.js 22.22 or newer** for `npm ci`, `npm test` and the scripts — or 24.15
  and later, or 26 and later. That is `jsdom`'s supported range exactly, because
  `jsdom` is the narrowest dependency here and Node 20 reached end-of-life and
  CI does not run on it either. (`package.json` declares this in `engines`);
  **22.19 or newer** for Wrangler.
- **Python 3** for `python3 -m http.server` and for the article tooling
  (`pip install -r requirements.txt` installs Beautiful Soup and lxml, which
  `scripts/gen_articles.py` needs).
- Nothing else. No database, no build step, no API key for reading the site.

> Open it over `http://localhost`, not `file://` — ES modules, the Wikimedia
> APIs and the service worker all need a real origin.

### Checking the install

```bash
npm test          # 470 tests over the behaviour that ships
npm run check     # module graph, asset paths, one build id, the article frame
npm run doctor    # the six repository scans (add :full for the test suite too)
```

## Releases

- **Changelog:** `CHANGELOG.md` — the written record, newest first, one section
  per released version.
- **Every version, with its date and commit:** `RELEASES.md` — generated from
  `git log` by `scripts/release-index.mjs`, so it cannot drift.

Both files live in the repository, and anyone can read them.

The project is older than this repository: it was founded on 20 October 2026,
first published as v3.0.0 on 23 October, and ran as **Encyclopaedia Mundi**
through 5.29–5.34 in a previous repository (`galeoindus/indusmova`, renamed
through **Veridell** to **Veridellindo**). Those commits are not here — the first
commit in this repository is a deliberate fresh start — so `RELEASES.md` records
that era from the project's own changelog, and says so.

- **Releases:** the `release` workflow publishes one GitHub Release per version
  in this repository — a Release per version on the 7.x line, and one
  grouped Release per 6.x minor line (6.2, 6.3, 6.4, 6.5, 6.6, 6.10, 6.11,
  6.12), each listing its patches.

```bash
npm run release          # bump, stamp every page and asset URL, write the note
git commit -am "release: v$(node -p "require('./package.json').version")"
git push
```

The `release` workflow then publishes the GitHub Release for that version, using
`scripts/changelog-section.mjs` to read the note out of the changelog rather than
retyping it. It is idempotent — a version that already has a Release is skipped.

**The version is bumped by the person making the change, never by a bot.** An
automatic patch bump used to run after every green CI, so a push that already
carried a release commit got a second, empty one a minute later: the number
moved twice for one change, and the second move had no note and no content. That
workflow is gone. `npm run release` in the same commit as the change is the only
thing that raises the version.

## Deploying to Cloudflare Pages

**Option A — Git integration.** Push this repository to GitHub, then in the Cloudflare dashboard create a Pages project and connect the repo. Use:

- **Framework preset:** None
- **Build command:** *(leave empty)*
- **Build output directory:** `/` (the repository root)

**Option B — direct upload / Wrangler.**

```bash
npm run deploy          # creates the project if it is missing, then uploads
```

`npm run deploy` reads the project name from `wrangler.toml`, creates the Pages
project when the account has none, stamps the build and uploads. By hand it is
two commands, and the first one is the one people forget:

```bash
npx wrangler pages project create veridellindo --production-branch=main
npx wrangler pages deploy . --project-name=veridellindo
```

**A fresh Cloudflare account has no Pages projects.** A project belongs to the
account that made it, so a new account starts empty and `pages deploy` answers
`Project not found` until the project exists — that message is not a broken
repository. `npm run deploy`, the deploy workflow and the two commands above
all create it first.

The project name, `SITE.origin` in `assets/js/config.js`, the canonical and
Open Graph URLs in `index.html`, `robots.txt`, `sitemap.xml`, `llms.txt` and
the crawlable pages are one identity: `https://veridellindo.pages.dev`.
If you deploy under a different name, change them together in one commit,
otherwise the canonical URLs point at a host that is not serving the site.

`_headers` and `_redirects` are read automatically.

---

## Accessibility

Targets WCAG 2.2 AA. Keyboard-navigable throughout, a skip link, visible focus rings, `aria-current` on the active navigation item, live regions for voice and toasts, and a reading-comfort switch that makes translucent surfaces opaque. Motion is reduced under `prefers-reduced-motion`.

## Privacy

No accounts, no cookies, no tracking of readers. No analytics or session-replay script runs on any page — Microsoft Clarity was removed in 6.12.0, along with its CSP allowances and its build-time injection. Bookmarks, reading preferences and saved answers live in `localStorage`; Amigo conversation history lives in IndexedDB, on the device. Reader and Research Desk requests go from your browser directly to Wikimedia. When you use Amigo, the message and bounded conversation context are sent to this site's `/api/chat` function and forwarded to the configured AI provider. Factual research questions are sent only to the source providers selected for that question (Wikimedia, optional Brave Search, Crossref or Europe PMC). The app does not write chat history or research queries to a durable server-side database; research responses may be edge-cached for up to four minutes. Each selected provider processes requests under its own privacy policy, and provider credentials are never exposed to the browser.

## Licences

- **This project's code** — MIT (see `LICENSE`).
- **Wikipedia article text** — CC BY-SA 4.0.
- **Wikidata data** — CC0 1.0.
- **Wikimedia Commons files** — their own licences, shown with each image.
- **The full content terms** — [`docs/CONTENT-LICENSES.md`](docs/CONTENT-LICENSES.md),
  kept out of `LICENSE` so that file stays the MIT template and GitHub can
  identify the licence.

Veridellindo is an independent reader and is **not affiliated with or endorsed by the Wikimedia Foundation**.


### Conversation continuity and reader preferences

Amigo now stores multi-turn conversations as local sessions with resumable checkpoints. Follow-up context is scoped to the selected chat and sent in a bounded window; research answers still require support from the fresh numbered source evidence returned for that turn. Sessions are stored in the current browser profile only and do not sync across devices. Avoid entering sensitive personal data or credentials.

The shared preferences panel offers system/light/dark appearance, Balanced/Glass/Soft/Clay surface styles, compact/comfortable/wide reading width and standard/large/extra-large article text. Glass and clay effects are intentionally limited to interface chrome and focal cards; reading content stays opaque for legibility.

### Optional research providers

General web and current-event search uses Brave Search only when the Pages Secret
`BRAVE_SEARCH_API_KEY` is configured. Add it under Cloudflare Pages → Settings
→ Variables and Secrets; never put it in client-side code or a tracked `.env`
file. Brave Search is a commercial API and account/plan limits apply.
Scholarly metadata is queried from Crossref, and biomedical records from Europe
PMC, without an API key. Optionally set `CROSSREF_MAILTO` to a monitored contact
address for polite API identification. These providers receive the search query
that is needed for the lookup; `/api/research` does not persist the question or
chat history. Without the Brave secret, the app must disclose that live general
web verification is unavailable rather than presenting Wikimedia as live news.
