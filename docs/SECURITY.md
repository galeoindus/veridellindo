# Security

## What this site holds

Nothing about you. There is no account, no sign-in and no server-side history.
Chat threads, saved answers and memory notes live in your browser's own storage.

One third-party script does run on every page: **Microsoft Clarity**, which
records page views, clicks and a text-masked session replay so that broken
layouts can be found. It is the only analytics on the site, it is named on the
Privacy page, `script-src` allows `https://www.clarity.ms` for exactly that tag,
and `assets/js/clarity.js` refuses to load it when the browser sends Do Not
Track. Remove that one file and the `<script>` line the build stamps into each
page, and the site is analytics-free again.

When Amigo is used, the message context (and any attached content needed for the request) is sent to this site's `/api/chat` Pages Function, which forwards it to the configured model runtime. The Function does not persist chat history; the browser stores the conversation locally. The model provider receives the submitted content and handles it under its own terms. Search and article requests are separate and go directly to Wikimedia APIs.

## Reporting a problem

Open an issue with the `security` label, or write to the address on the GitHub
profile. Please do not open a public issue for anything that would let someone
else exploit it before it is fixed.

## What is deliberately not here

- No API key in the client. The model keys are Cloudflare secrets, server-side.
- No third-party script on any page, except Microsoft Clarity (analytics, above),
  the two hosts the optional local semantic-ranking library loads from, and
  Cloudflare's own insights beacon. `script-src` is `'self'` plus
  `cdn.jsdelivr.net` and `cdnjs.cloudflare.com` (transformers.js, loaded lazily
  by `assets/js/rank.js`), `https://www.clarity.ms`, `https://scripts.clarity.ms`
  and `https://static.cloudflareinsights.com`. Everything the site itself runs is
  same-origin. If that library is ever dropped, remove the
  two hosts from `_headers` in the same change.
- No `innerHTML` with model output: markdown is escaped first, then our own tags
  are introduced, and links are limited to http(s).
