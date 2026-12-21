# Contributing to Veridellindo

Thanks for helping. A few things worth knowing before you start.

The repository is private, and access is limited to its maintainers. These notes
are for that group: there is no public clone, no public issue tracker and no
public pull-request queue.

## Ground rules

- **Source first.** The article breakdown quotes published sentences. Chat may
  use a model, but only over the selected source passages, with citation markers
  preserved and an honest "not in the sources" answer when the passages are
  thin. A change that lets the app invent uncited facts is out of scope.
- **Backend only for grounded AI.** The server-side components are the Pages
  Functions in `functions/api/` — `chat.js`, `research.js`, `answer.js`,
  `image.js` and `wiki.js` — behind the shared `_ai.js`, `_http.js` and
  `_limit.js`. They may read
  credentials from Cloudflare encrypted Secrets only — never from browser code,
  `.env.example`, commits or logs. No database, no accounts.
- **No tracking at all.** Microsoft Clarity was removed in 6.12.0 and the site
  now runs no analytics and no session replay. Do not add one, a cookie, or a
  third-party script beyond the font stylesheet and the optional model CDN
  without changing the Privacy page in the same commit.

## Working on the code

```bash
npx serve . -l 4173   # serve at http://localhost:4173
```

There is no build step. Edit a file, reload.

- `assets/css/reconstruction.css` is the design system for the app shell and
  should stay intact; the tokens live in `assets/css/design/tokens.css` and the
  brand palette in `assets/css/brand-refresh.css`. Put additions in the sheet
  that owns the component rather than starting a new one. (`styles.css` and
  `app.css` no longer exist; both were removed in 7.1.34.)
- Keep modules small and documented — every file opens with a short comment
  saying what it is for.
- Match the existing class names. The stylesheet already describes the
  components; prefer reusing one over inventing a new one.

## Checks before you open a pull request

1. `node --check` passes on every file in `assets/js/`.
2. Every view still renders with no console errors, in both light and dark.
3. Keyboard-only navigation still reaches every control.
4. Nothing personal leaves the device: bookmarks, history and preferences are
   in `localStorage`, and Amigo's conversation history is in IndexedDB.

## Branches, `main`, and the build stamp

`main` is protected by the `protect-main` ruleset: deletions and force-pushes
are refused, history must stay linear, and a change is expected to arrive
through a pull request.

Repository admins are a bypass actor on that ruleset, so a direct
`git push origin main` from an admin account is accepted even though the
remote prints the rule text back at you:

```
remote: error: GH013: Repository rule violations found for refs/heads/main
remote: - Changes must be made through a pull request.
```

Read the line after that block before assuming it failed — if it says
`<old>..<new>  main -> main`, the push landed. Check `git rev-parse HEAD` against
`git rev-parse origin/main` rather than trusting the warning.

The `version` workflow is a different identity (the `github-actions[bot]`
token), and it is **not** a bypass actor. It therefore commits the stamp to a
short-lived `build/stamp-*` branch and tries to land it through a pull
request; when the repository is not configured to let Actions open pull
requests, it deletes that branch again and exits green, because `deploy`
re-stamps every page before it uploads. Nothing about the live site depends on
the stamp reaching git.

## Reporting a problem

Use the Feedback page in the app, which prepares an email draft for the
maintainers. For an accessibility barrier, please say which assistive technology
and browser you used.
