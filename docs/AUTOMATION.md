# Scheduled maintenance agent — the contract

This repository is maintained by a scheduled agent (Amigo) that runs unattended.
Each run triages the CI runs of the last day first, starts five read-only review
sub-agents in parallel, puts their combined work through the local gate, lands
it as one commit on `main`, watches the CI run that commit starts, tends the
GitHub side of the repository, reads Search Console, and reports in the chat.
It sends no email: the owner's inbox is read, never written to. This file is
the contract it follows, so a human can check any change it made against the
rule it claims to obey.

**The schedule is not in this repository (verify).** No workflow under
`.github/workflows/` starts this agent, and no file in the tree records when it
runs. An earlier version of this page claimed four runs a week — Monday 07:00,
Wednesday 13:00, Friday 19:00 and Sunday 09:00 IST — and nothing here supports
that: the only scheduled runs in the tree are `live-health.yml` (every six
hours), `scheduled-health.yml` (22:00 UTC on Sunday, which is 03:30 IST on
Monday) and `codeql.yml` (05:17 UTC on Monday). Where the agent itself is
scheduled is therefore **verify** — it lives outside this repository.

## Between runs: live health, every six hours

`live-health.yml` is the check that runs most often when nobody is working.
Every six hours it fetches the pages a reader opens — `/`, `/articles/`,
`/topics/`, `/questions/`, `/research/`, `/help/`, `/how-it-works/`, `/amigo/`,
the sitemap, `robots.txt` and `llms.txt` — and fails if any of them is not a
200. It also asserts that an unknown path is a real 404 rather than a soft 200,
that
`content-security-policy`, `x-content-type-options` and `referrer-policy` are
still on the response, that the sitemap carries at least ten URLs and names the
canonical host and not the dead `veridell.pages.dev`, that `robots.txt`
still points at the sitemap, and it records the build stamp the site is serving.

It is deliberately cheap — no checkout, no `npm ci`, only HTTP — so it can run
four times a day without cost, and it is deliberately loud: a red run notifies
the owner, which is the whole point when nobody is watching the site. `ci.yml`
only answers "does this commit work", and `scheduled-health.yml` asks the deeper
question once a week; between them a breakage could survive for days.

A green `main` outranks any improvement. CI failure triage comes before review,
and outranks it: a red run is diagnosed and fixed first, or the run explains why
it could not be.

## The loop

1. **Sync.** Clone `main` at the current tip. If `main` moves during the run,
   rebase and re-verify rather than pushing over someone else's work.
2. **Triage CI first.** `gh run list -L 15` from the checkout. For every
   red run — the newest on `main` above all — read `gh run view <id>
   --log-failed`, and name the exact workflow, job, step and error line. Say
   why it failed: a real defect in the tree, a broken or flaky workflow, a
   timeout, a missing secret (reported, never added and never printed), or a
   wrong test. Its fix is the first item of the run.
3. **Enumerate the whole tree.** `git ls-files`, counted and listed per
   top-level folder, written to a coverage file and split across the five
   lanes, so every tracked file is opened by at least one lane. Cross-check the
   count against `git ls-files | wc -l` after the run: a file in the list that
   no lane opened is a finding. (The per-file inventory CSV this used to
   cross-check was a 6.11.0 snapshot, 74 files behind the tree, and is gone.)
4. **Review in five lanes, in parallel.** Five read-only sub-agents, each
   returning findings with file, line, evidence and a proposed change, and each
   reporting how many files it actually opened.
   - **Defects** — routing, search, the Amigo chat Pages Function, link and
     asset integrity, a page that does not render.
   - **Security and dependencies** — `dependabot.yml` alerts, the CSP in
     `_headers`, secrets in the tree, injection in `functions/api/chat.js`,
     outdated minors.
   - **Performance, SEO and accessibility** — Core Web Vitals risks, sitemap
     and canonical drift, `robots.txt`, structured data, headings, contrast,
     focus, tap targets, `llms.txt`.
   - **Docs, tests and code quality** — README and `docs/` accuracy, a test
     that no longer asserts anything, dead code, duplicated shell markup, the
     Python scripts including `scripts/gen_articles.py`.
   - **CI and workflow correctness** — `.github/workflows`, cache keys, Node
     version drift against `engines`, and any step that can fail for reasons
     unrelated to the code.

   Every lane covers the whole tree in its own layer: HTML pages and templates,
   CSS, JavaScript modules, Pages Functions, Python scripts, build and QA
   scripts, YAML workflows, JSON data, Markdown docs, images, config files and
   the folder layout. A file nothing imports is a finding.
5. **Consolidate.** Merge, dedupe and rank by (severity × certainty) ÷ risk.
   Only a reproducible symptom or a named rule violation survives. Speculation
   is dropped, not committed.
6. **Study before you repair.** Where the correct fix depends on knowledge the
   run does not hold with certainty — a Cloudflare Pages Functions or Workers
   API, service-worker caching and update semantics, the exact effect of a CSP
   directive, an ARIA or WCAG rule, a Node or Python API, the behaviour of a
   dependency at the version pinned in `package-lock.json` — read the installed
   source under `node_modules`, the official documentation or the spec, and
   verify the version being written against. If the correct behaviour still
   cannot be established, leave the defect reported and unfixed rather than
   commit a guess. A fix that needed study names its source in the commit body.
7. **Verify locally before any push.** All of these must pass on the merged
   tree:

   ```bash
   npm ci
   npm run check          # modules, asset paths, identity, versions
   npm test               # the unit suite
   npm run doctor         # deep audit + drift audit
   ```

   A finding whose fix cannot get through that gate is reverted and reported,
   not forced in.
8. **One commit.** Conventional subject, a body that says what was wrong and
   why the change fixes it. One commit per run — a bisect over nightly noise is
   worthless. Never a branch, never a pull request, never a force-push, never a
   rewrite of history: the run pushes one commit straight to `main`, or nothing.
9. **Push to `main`, then watch.** Follow the CI run this commit started, with
   a bounded wait. Never force-push, never rewrite history, never push to a tag.
10. **On a red run.** Reproduce, fix, push again. Two attempts maximum. If it is
    still red, revert the run's commit, open an issue with the failing log, and
    say so in the report. A green `main` outranks any improvement.
11. **The gate on the gate.** Nothing is committed, pushed or edited until all
    five lanes have returned. A lane that fails or times out is retried once; if
    it still fails, no code is pushed this run, the triage is finished, and the
    report says which lane failed and that the push was withheld. A missing
    lane's findings are never invented.

## Everything in the tree is in scope

The review covers the whole repository, not only the place a fault was reported:
HTML pages and templates, JavaScript modules, CSS, Python scripts, Worker and
Pages Functions, YAML workflows, JSON data and language packs, Markdown docs,
images and the rest of the assets, `sitemap.xml`, `robots.txt`, `_headers`,
`_redirects`, and the folder layout. A file nothing imports is still reviewed: a
dead file is a finding, not a neutral fact.

Two classes an earlier version of this page listed do not exist in the tree.
There is no service worker: `assets/js/build-watch.js` unregisters any worker an
older build registered and deletes its caches, and there is no `sw.js` to
review. There are no font files either: the type is a system stack declared in
`assets/css/design/tokens.css`, with no `@font-face` rule and no web-font
request, so a lane that looked for fonts would find nothing to read.

## The GitHub account, not only the code

Each run also tends the account around the repository, using `gh`:

| Surface | What the run does |
|---|---|
| Open issues | Reads every one. Reproduces a bug report, then comments with the finding, the evidence and the fix it intends to make. Closes an issue only when it is answered, duplicated, already fixed, or not reproducible — and says which. |
| Pull requests | Reviews the diff on the merits: does it do what it claims, does it break a test, does it weaken a gate. Comments with the findings. Closes a pull request only when it is stale, wrong or superseded, with the reason stated. **Never merges.** |
| Branches | Lists every branch and reports one whose work already landed, one that diverges with nothing in it, and one whose CI has been red for more than two runs. Deletes nothing. |
| Mentions | Finds every issue, pull request or comment that names the owner, and answers the ones that ask a factual question about the repository. |

The notifications API is not reachable with this token (403), so mentions are
found by listing issues and pull requests per repository, not by reading a
notification feed. If a mention cannot be found that way, the report says so
instead of claiming the inbox is clear.

## What it may change without asking

- Pages, modules, `test/`, `scripts/` (Python included), `docs/`, workflows, `_headers`, `_redirects`, `sitemap.xml`.

- Dependency patch and minor bumps, if the full suite passes afterwards.
- New tests that pin a bug it just fixed.

## What it must never do

- Touch secrets, `.dev.vars`, or account ids.
- Weaken, delete or widen a test to go green.
- Force-push, rewrite history, or delete a branch or a tag.
- Merge a pull request, whatever its checks say.
- Bump a dependency major without a passing full suite and a note in the body.
- Publish to production by hand; Cloudflare's Git integration deploys `main`.
- Commit a generated asset it cannot explain — run `npm run stamp:build` after a version bump and check the diff.
## Google Search Console

The live site is `https://veridellindo.pages.dev/`, registered in Search Console
as a URL-prefix property with owner permission. Each run reads it:

| Read | Then |
|---|---|
| Indexing state of the pages that matter — home, topics, articles, questions, help, research, how-it-works — by URL inspection | A page Google cannot index, or indexes under the wrong canonical, becomes a fix in this repository: the canonical, the `robots` meta, `_headers`, a redirect, or a link |
| Sitemap status — submitted, indexed, errors, warnings | Fix the sitemap or the pages it names, then resubmit |
| Coverage and crawl problems, including anything Googlebot was refused | Reproduce it locally: a 404, a redirect chain, a path blocked in `robots.txt`, a soft 404, a page that only renders after JavaScript |
| Clicks, impressions, CTR and position for the top queries | Say what improved and what did not, and make one change aimed at the gap |

Search Console is a diagnostic, not a place to paper over a defect: a fix belongs
in the repository, so the next crawl finds a correct page rather than a
suppressed one. The GitHub `homepage` field must point at the live site and the
repository description must name the product `Veridellindo`. Both still say
`Veridell`: the homepage points at `veridell.pages.dev`, which does not resolve,
and the description opens with `Veridell`. This token has no permission to change
a repository setting (403), so the run names both in every report until the owner
corrects them by hand. It does not retry the setting on each run.

It also does not rename internal identifiers. The product name is `Veridellindo`
everywhere a reader sees it — page titles, meta, manifest, sitemap, `llms.txt`,
docs — and that is already true across the shipped tree. The package, the Pages
project, the canonical host, the storage keys (`veridell:`), the build meta tags
(`veridell-build`, `veridell-version`) and the `VERIDELL_*` globals stay as they
are: they are identifiers, not the product name, and renaming them would break
saved state and deployments for no gain.


## The report

The run reports in the chat where the owner asked for it, in Hindi. It sends no
email, and no report email: the owner's inbox is read, never written to.

| Section | Content |
|---|---|
| Verdict | what landed, the commit sha, the CI result |
| Coverage | total tracked files, how many each lane opened, every file no lane opened, every inventory mismatch |
| CI triage | the failure diagnosed, its workflow/job/step/error line, and whether it is fixed |
| Findings | every finding, kept or dropped, and why; any defect left unfixed because the correct fix could not be established |
| Checks | each gate above, pass or fail |
| GitHub | what was done on issues, pull requests, branches and mentions |
| Search Console | indexing and sitemap state, and what was fixed because of it |
| Inbox | what was read, and anything still waiting on his decision |
| Next | what it deliberately left for the next run |

A run that found nothing still reports. Silence is indistinguishable from a
broken schedule. A lane that failed, and a push withheld because of it, are
named in the report — never left out.

## The inbox: read, never write

The agent reads the owner's Gmail — unread and important mail, anything that
looks like a real problem — and sends no email at all. Not a reply, not a draft,
not a notification. A message that looks like it needs an answer is named in the
chat report with the facts that can be verified from the repository, the run log
or the message itself, so the owner can answer it in his own words.

The reason is simple: a reply from his own address is his voice, and the run
cannot know what he would have decided. Reading is useful; speaking for him is
not.

## Connected accounts

Every connected account is read once per run:

| Account | What is read |
|---|---|
| Gmail | unread and important mail, anything that looks like a real problem, and mail that needs an answer |
| Google Search Console | indexing state of the pages that matter, sitemap submitted/indexed/errors/warnings, and clicks, impressions, CTR and position for the top queries |
| Google Analytics | sessions, users and top pages for the last 7 days, and which way the line is going |
| Google BigQuery | whether the datasets are reachable, and any query needed for a number the other accounts only summarise |
| Sentry | new and unresolved issues, and anything that got worse |
| Linear | open issues assigned to the owner, and anything overdue |
| Google Calendar | the next 7 days, and a meeting with no agenda or a clash |
| Google Tasks | open items, and anything past its date |
| Google Drive, Docs, Sheets, Slides | what changed in the last two days, and anything shared with someone new |
| Google Meet | meetings in the next 7 days that were created or changed |
| Figma, Canva, Excalidraw | recent files, and anything untouched for a long time |
| GitHub | CI state of the repositories, open issues, pull requests, branches, mentions |
| Cloudflare | the `veridellindo` Pages project — the latest deployment, its stage and status, its build log, and the live URL it serves |

Read only, with one exception. The run creates and changes nothing in Calendar,
Tasks, Linear, Docs, Sheets, Slides or Drive: no event, no task, no issue, no
file, no edit. A finding that would need one of those is named in the report and
left for the owner.

The exception is Search Console, where a site's own health is administered:
after a crawl defect is fixed in this repository the run resubmits the sitemap,
and if a live site has no property at all it registers the property so the next
run has something to read. Both actions are named in the report.

An account with no data gets one line saying so, never a section of guesses, and
a number is only reported if a tool returned it.

## Reading the live site

The scheduled run's shell cannot reach `*.pages.dev`: the sandbox network policy
refuses the host. Read the live site with the web fetch tool, and read
deployments, stages and build logs through the Cloudflare API for the
`veridellindo` project. A deploy counts as confirmed only when the Cloudflare
deployment for the pushed commit is `success` **and** the live page shows the
change.

## Language

Commit messages, this document, code and workflow names are English. The chat
report is Hindi, because that is where the owner reads it. An email reply is in
the language of the email it answers.
