# Security

## What this site holds

There is no account or sign-in, and the application does not keep a server-side chat-history database. Chat threads, saved answers and memory notes live in this browser profile. When Amigo answers a factual question, the query is sent to the selected public research providers; when it generates an answer, the submitted conversation context is sent to the configured AI provider. Those providers process requests under their own terms and privacy policies.

**No analytics script runs on any page.** Microsoft Clarity, which used to
record page views, clicks and a text-masked session replay, was removed in
6.12.0. Its loader file, its `<script>` tag on all 22 pages, its three CSP
allowances and the build step that re-injected it are all gone, and
`test/csp-connect-src.test.mjs` now fails the build if any of them returns.
The site therefore sets no analytics cookie and sends no page-view data to a
third party.

When Amigo is used, the message context (and any attached content needed for the request) is sent to this site's `/api/chat` Pages Function, which forwards it to the configured model runtime. The Function does not persist chat history; the browser stores the conversation locally. The model provider receives the submitted content and handles it under its own terms. Article-reader requests go directly to Wikimedia APIs. Amigo factual retrieval goes through `/api/research`; the question is sent to Wikimedia APIs and, when configured, Brave Search for general/current web results, Crossref for scholarly metadata, and Europe PMC for biomedical records. Brave requires the server-side `BRAVE_SEARCH_API_KEY` secret. Crossref and Europe PMC use public endpoints. The application does not write submitted research queries or chat history to a durable application database. Research API responses are edge-cached for up to four minutes to reduce repeat provider requests; the query is part of the provider request URL where that API requires it. Each selected provider receives the query needed to produce results and may process request metadata under its own privacy policy.

## Reporting a problem

Use the Feedback page in the app, which prepares an email draft for the
maintainer, or write to the address on the GitHub profile. Please report a flaw
privately to the maintainer rather than in a public issue, so it is not exposed
before it is fixed.

## What is deliberately not here

- No API key in the client. The model keys are Cloudflare secrets, server-side.
- No analytics and no session replay. `script-src` is `'self'` plus
  `cdn.jsdelivr.net` and `cdnjs.cloudflare.com` (transformers.js, loaded lazily
  by `assets/js/rank.js`) and `https://static.cloudflareinsights.com`.
  Everything the site itself runs is same-origin. If that library is ever
  dropped, remove the two hosts from `_headers` in the same change.
- No `innerHTML` with model output: markdown is escaped first, then our own tags
  are introduced, and links are limited to http(s).

## Server-side research provider boundary

The browser calls only the same-origin `/api/research` endpoint. Wikimedia,
Brave Search, Crossref and Europe PMC requests are made by the Pages Function,
not from the browser; their hosts therefore do not belong in browser
`connect-src`. Brave is enabled only by the server-side
`BRAVE_SEARCH_API_KEY` secret. The Function uses fixed provider API endpoints,
never fetches a result URL, and treats retrieved text as untrusted evidence.

The browser still needs the hosts it actually calls: Wikimedia families for
article/search/translation features; the libraries the site reads
(`cdn.jsdelivr.net`, `cdnjs.cloudflare.com` for pdf.js); translation
(`translate.googleapis.com`, `api.mymemory.translated.net`); and the
open-library/archive hosts the Research Desk uses. A server-side provider must
not be added to browser `connect-src` simply because it appears in the research
stack.

`test/security-headers.test.mjs` and `test/csp-connect-src.test.mjs` hold this
boundary: retired browser-side providers and public CORS proxies must not return,
`script-src` may not regain `'unsafe-inline'`, `'unsafe-eval'` or a wildcard,
and transport, framing and permissions headers must remain set. A future
feature that needs a new browser host must add it deliberately, with a test.
