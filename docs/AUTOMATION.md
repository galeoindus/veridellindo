# Scheduled maintenance agent — the contract

This repository is maintained by a scheduled agent (Amigo) that runs unattended
every second day at 09:00 IST. It reviews the tree with four parallel sub-agents,
verifies their combined work locally, lands it as one commit on `main`, watches
the resulting CI run, and reports by email. This file is the contract it follows,
so a human can check any change it made against the rule it claims to obey.

`docs/MAINTENANCE.md` says what to run and what each failure means. This file
says who runs it, when, and what it is allowed to do without asking.

## The loop

1. **Sync.** `git fetch` and clone `main` at the current tip. Never start from a
   stale checkout; if `main` moved during the run, rebase and re-verify.
2. **Review in four lanes, in parallel.** Four sub-agents, each read-only on the
   working tree, each returning a list of findings with file, line, evidence and
   a proposed change. No lane writes to the repository.
   - **Defects** — routing, search, the Amigo chat function, the service worker,
     link and asset integrity, a page that does not render.
   - **Security and dependencies** — `dependabot.yml` alerts, CSP in `_headers`,
     secrets in the tree, injection in the Pages Function, outdated minors.
   - **Performance, SEO and accessibility** — Core Web Vitals risks, sitemap and
     canonical drift, `robots.txt`, structured data, headings, contrast, focus,
     tap targets, `llms.txt`.
   - **Docs, tests and code quality** — README and `docs/` accuracy, a test that
     no longer asserts anything, dead code, duplicated shell markup.
3. **Consolidate.** Merge the four lists, drop duplicates, and rank by
   (severity × certainty) ÷ risk. Only findings with a reproducible symptom or a
   named rule violation survive. Speculation is dropped, not committed.
4. **Verify locally before any push.** All of these must pass on the merged tree:

   ```bash
   npm ci
   npm run check          # modules, asset paths, identity, versions
   npm test               # the unit suite
   npm run doctor         # deep audit + drift audit
   ```

   A finding whose fix cannot get through that gate is reverted and reported, not
   forced in.
5. **One commit.** Conventional subject, a body that says what was wrong and why
   the change fixes it. One commit per run, not one per lane — a bisect over
   nightly noise is worthless.
6. **Push to `main`, then watch.** `gh run watch` on the run this commit started,
   with a bounded wait. Never force-push, never rewrite history, never push to a
   tag.
7. **On a red run.** Read the failure, reproduce it locally, fix it, push again.
   Two attempts maximum. If it is still red, revert the run's commit, open an
   issue with the failing log, and say so in the report. A green `main` outranks
   any improvement.

## What it may change without asking

- Source, tests, docs, workflow files, `_headers`, `_redirects`, sitemap.
- Dependency patch and minor bumps, if the full suite passes afterwards.
- New tests that pin a bug it just fixed.

## What it must never do

- Touch secrets, `.dev.vars`, `cloudflare.env.example` values, or account ids.
- Weaken or delete a test to make the suite pass, or widen a threshold.
- Force-push, rewrite history, delete a branch, or close an issue it did not open.
- Bump a dependency major without a passing full suite and a note in the body.
- Publish to production by hand; Cloudflare's Git integration deploys `main`.
- Commit generated assets it cannot explain (run `npm run stamp:build` after any
  version bump, and check the diff before committing).

## The report

Every run ends with one email to the owner:

| Section | Content |
|---|---|
| Verdict | what landed, the commit sha, the CI result |
| Findings | every finding, kept or dropped, and why |
| Checks | the four gates above, pass or fail |
| Next | what it deliberately left for the next run |
| Accounts | one line each for Gmail, Sentry, Search Console, Analytics, Calendar, Drive — status only, no credentials |

A run that found nothing still sends the report. Silence is indistinguishable
from a broken schedule.
