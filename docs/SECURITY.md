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

Open an issue with the `security` label, or write to the address on the GitHub
profile. Please do not open a public issue for anything that would let someone
else exploit it before it is fixed.

## What is deliberately not here

- No API key in the client. The model keys are Cloudflare secrets, server-side.
- No analytics and no session replay. `script-src` is `'self'` plus
  `cdn.jsdelivr.net` and `cdnjs.cloudflare.com` (transformers.js, loaded lazily
  by `assets/js/rank.js`) and `https://static.cloudflareinsights.com`.
  Everything the site itself runs is same-origin. If that library is ever
  dropped, remove the two hosts from `_headers` in the same change.
- No `innerHTML` with model output: markdown is escaped first, then our own tags
  are introduced, and links are limited to http(s).
