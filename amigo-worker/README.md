# Amigo Worker (optional)

> **You do not need this to use the chat.** The site answers from its own
> `/api/chat` and `/api/research` Pages Functions, on the `AI` binding the Pages
> project already declares. Nothing to deploy, no URL to paste.
>
> Keep this Worker only if you want the assistant reachable from a *different*
> origin, or if you would rather keep the AI calls on a Worker you control.

An optional, separately deployed backend for the Amigo interface at
`/amigo/`. The primary production path is the same-origin Pages Functions
described in `docs/AMIGO.md`; this Worker is only needed when the owner wants
a separately addressable Workers endpoint. Its `AI` binding stays server-side.

```
worker.js          the whole backend — chat, vision and images
wrangler.jsonc     binding, allowed origins, site origin
package.json       wrangler, nothing else
```

## How this relates to the Pages Functions

The maintained path is `functions/api/chat.js` (answers) and
`functions/api/research.js` (the numbered sources the answer is written from).
This Worker is a **reduced, separate implementation**: it supports chat,
vision and image generation on Workers AI only, and it has no research route
or OpenRouter gateway. It does have its own request guard (16 MiB body ceiling,
up to 40 messages, 60,000 characters per text part and 10 MiB per embedded
image), message validation, a model allowlist and an isolate-local rate limit.
Its chat model choices are narrower than Pages: Gemma 4 is the default and
Llama 4 Scout is forced for vision; Llama 3.3 70B is not in this Worker's
allowlist. Unsupported model IDs fall back to the default rather than
returning the Pages Function's model-selection error. Its JSON errors are
simple `{ error: string }` responses, not the Pages Function's structured
error identifiers or streaming contract. The Pages Function remains the
recommended path and needs no separate deployment.

## What it serves

| Route | What it does |
|---|---|
| `GET /health` | Which bindings this Worker can see. |
| `POST /v1/chat/completions` | Workers AI. Vision when an image is attached. |
| `POST /v1/images/generations` | FLUX.1 schnell on Workers AI. |
| `GET /api/search` | Retired; returns HTTP 410. Use the main Pages site `/api/research` endpoint for intent-aware server-side source retrieval. |

## Deploy

```bash
cd amigo-worker
npm install
npm run deploy
```

The Worker answers on `https://amigo-ai.<your-subdomain>.workers.dev`.

## This Worker is not reachable from the site's chat page

`/amigo/` used to offer a **Settings → Cloudflare Worker URL** field so a reader
could point the page at their own deployment. That field is gone, because it
could not work: the site's Content-Security-Policy allows `connect-src` only to
the hosts it names, and `*.workers.dev` is deliberately not one of them —
allowing it would let any Worker on the internet talk to the page. A saved URL
was refused by the browser before the request left the page.

The chat page therefore always posts to this site's own `/api/chat` and
`/api/image` Functions, which hold the `AI` binding. Deploy this Worker only if
you are calling it from somewhere else — a script, a different origin you
control, or a test harness — and add its host to the `connect-src` of whatever
page calls it.

## Secrets

The Worker uses Cloudflare Workers AI through the `AI` binding in `wrangler.jsonc`. It does not accept or store any search-provider API keys. The main Pages deployment performs intent-aware evidence retrieval through `/api/research`: Wikimedia, optional Brave Search, Crossref and Europe PMC are queried server-side as appropriate. The Worker itself does not hold search-provider keys.

An earlier version of this Worker also carried a fallback to a second provider
across twelve numbered key slots. That structure is gone from the Worker, from
the Pages Functions and from the page: a deployment that answers from one
binding either works or says it cannot answer, instead of half-working.

Rate limiting on this Worker is Cloudflare's job — put a WAF rate-limit rule in
front of `/v1/*` before pointing a lot of traffic at it. CORS is not
authentication.
