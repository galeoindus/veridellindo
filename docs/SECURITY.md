# Security

## What this site holds

Nothing about you. There is no account, no sign-in and no server-side history.
Chat threads, saved answers and memory notes live in your browser's own storage.

**No analytics script runs on any page.** Microsoft Clarity, which used to
record page views, clicks and a text-masked session replay, was removed in
6.12.0. Its loader file, its `<script>` tag on all 22 pages, its three CSP
allowances and the build step that re-injected it are all gone, and
`test/csp-connect-src.test.mjs` now fails the build if any of them returns.
The site therefore sets no analytics cookie and sends no page-view data to a
third party.

When Amigo is used, the message context (and any attached content needed for the request) is sent to this site's `/api/chat` Pages Function, which forwards it to the configured model runtime. The Function does not persist chat history; the browser stores the conversation locally. The model provider receives the submitted content and handles it under its own terms. Search and article requests are separate and go directly to Wikimedia APIs.

## Reporting a problem

Use the Feedback page in the app, which prepares an email draft for the
maintainer, or write to the address on the GitHub profile. The repository is
private, so there is no public issue tracker to file against; please do not post
anything that would let someone else exploit a flaw before it is fixed.

## What is deliberately not here

- No API key in the client. The model keys are Cloudflare secrets, server-side.
- No analytics and no session replay. `script-src` is `'self'` plus
  `cdn.jsdelivr.net` and `cdnjs.cloudflare.com` (transformers.js, loaded lazily
  by `assets/js/rank.js`) and `https://static.cloudflareinsights.com`.
  Everything the site itself runs is same-origin. If that library is ever
  dropped, remove the two hosts from `_headers` in the same change.
- No `innerHTML` with model output: markdown is escaped first, then our own tags
  are introduced, and links are limited to http(s).

## connect-src after the Wikimedia-only change

The chat stopped using external search providers, but `connect-src` kept their
hosts. A policy that allows a host the code no longer calls is not harmless: it
is permission waiting for a reason. Two of the entries were public CORS
proxies — `api.allorigins.win` and `corsproxy.io` — and a proxy in `connect-src`
lets anything that ever runs on the page relay a request off-site with no
preflight and no origin check.

Removed: `api.duckduckgo.com`, `api.gdeltproject.org`, `api.stackexchange.com`,
`hn.algolia.com`, `api.open-meteo.com`, `geocoding-api.open-meteo.com`,
`api.allorigins.win`, `corsproxy.io`. None of them appears anywhere in
`assets/js/`, `amigo/` or `functions/`; the libraries the site still reads
(`cdn.jsdelivr.net`, `cdnjs.cloudflare.com` for pdf.js), translation
(`translate.googleapis.com`, `api.mymemory.translated.net`), the open-library
and archive hosts the Research Desk uses, and the Wikimedia families all stay.

`test/security-headers.test.mjs` now holds the line: the retired providers and
the public proxies must not return, `script-src` may not regain
`'unsafe-inline'`, `'unsafe-eval'` or a wildcard, and the transport, framing and
permissions headers must stay set. A future feature that needs a new host adds
it deliberately, with a test change, rather than by re-widening the policy.
