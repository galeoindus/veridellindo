# Maintenance runbook

The site is static, so "maintenance" is not a server to patch. It is a tree that
drifts: a page loses a link, an article falls out of the sitemap, a version
string stops matching, a dependency goes stale. This file says what to run, how
often, and what each failure means.

## One command

```bash
npm run doctor          # the fast pass: modules, pages, identity, deep audit
npm run doctor:full     # the fast pass plus the full Node test suite
```

`doctor` runs the checks a push runs, in the order that fails fastest, and
prints one verdict. Exit code 1 means something is genuinely wrong; warnings
that do not fail the build are printed separately and do not change the code.

## The cadence

| When | Run | What it catches |
|---|---|---|
| Before every commit | `npm run check` | a module that does not parse, an import that does not resolve, a page whose asset path is wrong, two different versions in the tree |
| Before every pull request | `npm run verify` | the above plus the full suite |
| Every push | CI runs `stamp:build` then `verify` | the same, on a clean checkout, with the commit's own build id |
| Every Monday, 03:30 IST | `scheduled-health.yml` runs the doctor and the weekly audit | drift: a page nothing links to, an article missing from the sitemap, a dead internal link, the live deployment being down |
| Every release | `npm run release` | bumps the version, updates the lockfile, stamps every page, and prints a suggested commit message |
| When a dependency alerts | `npm ci` then `npm run verify` | a lockfile that no longer installs, or an upgrade that breaks a test |

## The Node floor

The test DOM (`jsdom`) and current tooling require a maintained Node.js release.
The project accepts Node 22.22.2 or newer, or 24.15 and later, or 26 and later —
exactly `jsdom`'s supported range, since it is the narrowest dependency here —
and GitHub Actions uses the current Node 26 Active LTS line. Do not move CI back
to an end-of-life runtime.

```bash
node -v      # expect v22.22.2+, v24.15.0+ or v26.0.0+
npm ci       # must complete without an engine warning
```

## Which provider actually runs

One answer, in one place, so the docs stop disagreeing:

| Where | Value |
|---|---|
| `wrangler.toml` `[ai]` | Declares the `AI` binding used by the Pages Function; verify the binding is enabled for production and preview in Cloudflare Pages settings |
| Pages Function binding | `env.AI` must be available to `functions/api/chat.js` in production and preview |
| Dashboard secrets | `OPENROUTER_API_KEY` (optional). `functions/api/_ai.js` reads it, and when it is set `textProviderChain` puts `openrouter` **first** — see the file, not this table, for the order. Optional companions: `OPENROUTER_MODEL`, `OPENROUTER_ALLOWED_MODELS` |
| Default request path | Auto tries OpenRouter when `OPENROUTER_API_KEY` is a Pages Secret, then Workers AI. The client may ask for a model; the Function checks it against a server-owned allowlist |
| Fallback | Workers AI answers when OpenRouter fails or is not configured (`textProviderChain` in `functions/api/_ai.js`), and the response carries `fallbackReason`. With neither provider the turn reports that it could not answer |
| Research | Intent-aware `/api/research`: writing/code/translation tasks skip lookup; factual requests use Wikimedia, optional Brave Search, Crossref and Europe PMC as appropriate. All provider calls are server-side. |
| Google Gemini | Not integrated in this checkout; add a dedicated server-side adapter only after the API, budget, grounding and citation contracts are approved |

The active Pages Functions do not read `AI_PROVIDER`, `WORKERS_AI_MODEL`,
`OPENROUTER_FREE_ONLY`, `ENABLE_PAID_AI`, `ALLOW_PAID_FALLBACK` or
`OPENROUTER_MODEL_TIER`. They do read `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`,
`OPENROUTER_ALLOWED_MODELS` and, in `functions/api/image.js`,
`IMAGE_DAILY_LIMIT` and `IMAGE_MIN_INTERVAL_MS`. Do not treat those legacy template values as active
runtime controls. The model ids are hard-coded in `functions/api/chat.js` and
`functions/api/research.js` and should be changed through a reviewed code
change.

## What each failure means

**`check: N problem(s)`** — the tree is internally inconsistent. The message
names the file and the rule. A `version:` line means `package.json` and a page
disagree; run `npm run stamp:build`. An `import:` line means a module imports a
name that is not exported — the page would blank in the browser, so fix it
before anything else.

**`site audit:` a broken local asset path** — a `<link>` or `<script>` points at
a file that is not on disk. Usually a rename that missed a page.

**`identity:` a page has no skip link / canonical / structured data** — a page
was added without the shell the others have. Copy the head and the first line of
the body from a neighbouring page.

**`identity:` the old product name** — something reintroduced the previous
brand, most often a regenerated asset or a copied snippet. Replace it; do not
weaken the test.

**`deep audit:` a problem** — a file-level inconsistency: a duplicate `id`, an
`<img>` without `alt`, a `url()` that resolves to nothing, a `<loc>` in the
sitemap with no page behind it, `_headers` disagreeing with the tree.

**`weekly audit:` a note** — drift rather than breakage. Read it, decide whether
it matters, and either fix it or record why it is fine.

**A test failure** — a behaviour changed. Read the assertion before changing it:
almost every test in `test/` was written because the bug it describes actually
happened once.

## Adding an article

1. Add the slug to the article list the generator reads.
2. Run `python3 scripts/gen_articles.py` (needs `beautifulsoup4` and `lxml`, and
   network access to the Wikimedia API).
3. Run `npm run stamp:build` so the new page gets the current build id and
   enters the sitemap.
4. Run `npm run verify`. `test/articles.test.mjs` checks every published page
   has a lead, a citation and a link back to its source.

## Releasing

```bash
npm run release            # patch
npm run release -- minor   # or minor / major
```

The release script is the only supported way to change the version. It moves
`package.json`, `package-lock.json` (both the root version and the root package
entry) and every stamped page together, then prints the commit message to use.
It does not commit, tag, run the tests, or deploy; run `npm run verify` before
shipping and create the Git commit/tag separately. A downloaded source ZIP has
no `.git` metadata, so build stamping records a deterministic snapshot
fingerprint in `assets/version.json` instead of pretending the fingerprint is
a Git commit. Normal Git checkouts and CI continue to use the real commit SHA.

**Never edit the version in `package.json` by hand.** That is exactly what broke
CI twice: the package said one version, the lockfile another, and the `version`
workflow failed in nine seconds while the build was green locally. `npm run
check` now compares the two and fails before a push, so the mistake is caught
where it is made rather than on GitHub.

Nothing ships that has not passed `verify` first.

## Which requests reach a Function

`_routes.json` is committed and includes only `/api/*`, so a page, a stylesheet
and an image are served as static files and never invoke a Function. Before it
was committed the policy was whatever Pages generated on the deploy, which
differs between a git-integration deploy and a direct upload — the include set
was not reviewable, and it decided which mechanism supplied the document's CSP
and caching.

The static path is complete on its own: `_headers` carries the CSP, HSTS,
`X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` and the
document cache rules for every page. `functions/_middleware.js` applies the same
values to Function responses, because Pages does not apply `_headers` to those.
The two CSP strings are byte-identical and a test asserts it.

If you ever need the middleware to run in front of a static page, add that path
to `include` — and accept that the request then costs a Function invocation.

## Required deployment settings

Two settings live in the Cloudflare dashboard rather than in this tree, and no
test in the repository can see either of them.

- [ ] **A WAF rate-limiting rule in front of `/api/*`.** Expression
  `starts_with(http.request.uri.path, "/api/")`, counted per client IP. The
  threshold and the window are not recorded anywhere in this repository —
  **verify** them against live traffic before setting the rule. The in-code
  counters it sits above are 12 requests a minute per caller for `/api/chat` and
  `/api/chat`, 20 for `/api/research`, 120 for `/api/wiki` and 12 for
  `/api/image` (`functions/api/_limit.js`, `functions/api/image.js`), so the edge
  rule has to be looser than the strictest of those and tighter than anything a
  script would find useful.
- [ ] **The site served on a zone the account controls.** A WAF rule is a
  zone-level object, and `veridellindo.pages.dev` is not on a zone, so the rule
  can only be attached once a custom domain points at the Pages project; this
  was recorded in `docs/AUDIT-2026-12-12.md`.

Without the first item the site is protected only by per-isolate counters. The
counters in `functions/api/_limit.js` and `functions/api/image.js` live in one
isolate's memory: they are a fast local guard, they share no state across
isolates or Cloudflare locations, and a burst spread across locations is not
limited at all. The code says the same thing in its own comments — "A Cloudflare
WAF rate limit in front of `/api/*` is still the real cap" — and the same
requirement is stated in `README.md` and in `amigo-worker/README.md`.

## Setting the variables on Cloudflare

Cloudflare Pages does **not** read a `.env` file at runtime. There is no file to
upload: the values live in the project's settings and are injected into the
Functions as `env`. A `.env` file is useful for exactly one thing — pasting the
list into the dashboard once — and that is what `cloudflare.env.example` is for.

**The file.** `cloudflare.env.example` is empty of variables on purpose: the
assistant runs on the Workers AI `AI` binding, which is set in the Pages project
settings rather than as a text secret. There is nothing to bulk-import.

**Where it goes.**

1. Cloudflare dashboard → Workers & Pages → **veridellindo** → Settings →
   Variables and Secrets.
2. Use **Bulk edit** (or *Import .env*) and paste the filled file.
3. If you do add a secret for another reason, Cloudflare adds bulk lines as
   **Plaintext** by default — change them to **Secret**, or add them one at a
   time with *Add → Secret*. A plaintext key is readable by anyone who can open
   the project settings.
4. Save, then redeploy. Variables set after a deployment do not reach the build
   that is already running; the Functions pick them up on the next deployment.

**By CLI, if you prefer.** Nothing is needed for the assistant:

```bash
npx wrangler pages secret list --project-name veridellindo
```

The Pages Functions use the `AI` binding and no credential. Local development
uses `.dev.vars` (ignored by Git); the checked-in `.dev.vars.example` is empty
because no Function reads a key. The separate optional `amigo-worker/`
project has its own configuration and secret contract; do not mix its values
with the Pages Function without explicitly changing the client endpoint.

## What must never be committed

- `node_modules/`, `.wrangler/`, `.dev.vars` — ignored by `.gitignore`.
- A key of any kind. The AI endpoint reads credentials from Cloudflare encrypted
  Secrets; `.env.example` holds placeholders only. `test/` and the deep audit
  both fail on a hardcoded secret.
- A build id other than the one `stamp:build` wrote. If a diff shows `?v=` lines
  changing without a version change, someone hand-edited a page.

## When the live site misbehaves

```bash
npm run verify:live        # post-deploy check against the deployed origin
npm run smoke              # loads every view in Chromium and asserts it boots
```

If both pass and the browser still shows something wrong, the cause is almost
always cache: `_headers` revalidates HTML on every visit, but a service worker
or a proxy can still hold an old document. Check `assets/version.json` first —
it is never cached, and it names the build the edge is actually serving.
