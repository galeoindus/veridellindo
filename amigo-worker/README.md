# Amigo Worker (optional)

> **You do not need this to use the chat.** The site answers from its own
> `/api/chat` and `/api/research` Pages Functions, on the `AI` binding the Pages
> project already declares. Nothing to deploy, no URL to paste.
>
> Keep this Worker only if you want the assistant reachable from a *different*
> origin, or if you would rather keep the AI calls on a Worker you control.

The backend for the Amigo interface at `/amigo/`. It is a separate Cloudflare
Worker because the site itself is static: the `AI` binding lives here, and the
browser never sees a credential because there is none to see.

```
worker.js          the whole backend — chat, vision, images, optional search
wrangler.jsonc     binding, allowed origins, site origin
package.json       wrangler, nothing else
```

## How this relates to the Pages Functions

The maintained path is `functions/api/chat.js` (answers) and
`functions/api/research.js` (the numbered sources the answer is written from).
This Worker is a **reduced** implementation of the chat contract only: it
answers chat, vision and image requests on Workers AI with the same model ids
(Gemma 4, Llama 3.3 70B, Llama 4 Scout, FLUX.1 schnell), but it does not carry
the Function's request-size guards, its model allowlist validation or its
structured error codes, and it has no research route. If you deploy this
Worker, expect those differences — or point the page at `/api/chat` instead,
which needs no deployment at all.

## What it serves

| Route | What it does |
|---|---|
| `GET /health` | Which bindings this Worker can see. |
| `POST /v1/chat/completions` | Workers AI. Vision when an image is attached. |
| `POST /v1/images/generations` | FLUX.1 schnell on Workers AI. |
| `GET /api/search?q=…` | Optional SerpApi proxy; returns `configured: false` when no key is set. |

## Deploy

```bash
cd amigo-worker
npm install
npm run deploy
```

The Worker answers on `https://amigo-ai.<your-subdomain>.workers.dev`.

## Then point the page at it

Open `/amigo/` → **Settings** → paste that URL → choose a model → **Save** →
**Test connection**. The URL is stored in the browser, not in the repository,
because it differs per Cloudflare account.

## Secrets

There is one provider and it needs no key: Cloudflare Workers AI is reached
through the `AI` binding in `wrangler.jsonc`. `SERPAPI_KEY` is the only optional
secret, and only for the search proxy route:

```bash
npx wrangler secret put SERPAPI_KEY   # optional
```

An earlier version of this Worker also carried a fallback to a second provider
across twelve numbered key slots. That structure is gone from the Worker, from
the Pages Functions and from the page: a deployment that answers from one
binding either works or says it cannot answer, instead of half-working.

Rate limiting on this Worker is Cloudflare's job — put a WAF rate-limit rule in
front of `/v1/*` before pointing a lot of traffic at it. CORS is not
authentication.
