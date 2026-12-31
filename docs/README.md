# Veridellindo — documentation

The root `README.md` is the front door: what the site is, how to run it, how to
deploy it. Everything below is the detail you need once you are working on it,
kept in one folder so the repository root stays readable.

## Working on the site

| Document | Read it when |
|---|---|
| [MAINTENANCE.md](MAINTENANCE.md) | You want the runbook: what to run, how often, and what each failure means. |
| [CONTRIBUTING.md](CONTRIBUTING.md) | You are about to open a pull request. |
| [QUALITY.md](QUALITY.md) | You need to know what was actually verified, on which commit, and what was not. |
| [RELEASES-BY-DAY.md](RELEASES-BY-DAY.md) | You want the release record rolled up by day — 181 versions on 30 days. |
| [SECURITY.md](SECURITY.md) | You found a vulnerability, or you are reviewing how secrets are handled. |
| [AUTOMATION.md](AUTOMATION.md) | You are changing the scheduled maintenance run, or wondering what it is allowed to touch. |
| [CONTENT-LICENSES.md](CONTENT-LICENSES.md) | You are reusing the code (MIT) or the Wikimedia content the site displays (CC BY-SA 4.0 / CC0). |

## Design and product

| Document | Read it when |
|---|---|
| [DESIGN.md](DESIGN.md) | You are changing anything visual — identity, tokens, surfaces, motion, reading width. |
| [AURORA-EDITORIAL-DESIGN-v7.1.0.md](AURORA-EDITORIAL-DESIGN-v7.1.0.md) | You are touching the 7.1 visual identity — the aurora hero, the palette, the card accents. |
| [AMIGO.md](AMIGO.md) | You are working on the chat surface: its route, its Function, its storage. |
| [VOICE.md](VOICE.md) | You are changing how Amigo speaks, or how a read-aloud voice is chosen. |
| [RUST-DECISION.md](RUST-DECISION.md) | Someone asks again why the site is not written in Rust. |

## Search, indexing and the domain

| Document | Read it when |
|---|---|
| [SEARCH-CONSOLE.md](SEARCH-CONSOLE.md) | A Search Console fetch fails, or you are re-verifying the property. |
| [SEO-BACKLINK-REVIEW-2026-12-12.md](SEO-BACKLINK-REVIEW-2026-12-12.md) | You need the backlink and indexing position as measured on 12 December 2026. |

## Release records

| Document | Read it when |
|---|---|
| [RELEASE-7.0.0.md](RELEASE-7.0.0.md) | You want the 7.0.0 release and audit record — the paper-and-ink rebuild. |
| [DEEP-AUDIT-6.11.0.md](DEEP-AUDIT-6.11.0.md) | Full file/folder audit, Veri mascot implementation, responsive article work and verification record for 6.11.0. |
| [AUDIT.md](AUDIT.md) | You want the history of what was found and fixed, release by release. |

## Audit and review records, oldest first

Each one is a dated snapshot of the tree at the version named in its header.
They are kept as written — a later release does not rewrite an earlier finding.

| Document | Snapshot |
|---|---|
| [AI_REDESIGN_IMPLEMENTATION_SPEC.md](AI_REDESIGN_IMPLEMENTATION_SPEC.md) | AI-ready product audit and redesign specification, 20 November 2026, v6.10.34 |
| [AUDIT-2026-11-21.md](AUDIT-2026-11-21.md) | Whole-site audit, 21 November 2026, v6.10.45 |
| [AUDIT-2026-11-22.md](AUDIT-2026-11-22.md) | Whole-repository audit, 22 November 2026, v6.10.51 |
| [REVIEW-2026-11-27.md](REVIEW-2026-11-27.md) | Source review and maintenance report, 27 November 2026 |
| [AUDIT-2026-11-30.md](AUDIT-2026-11-30.md) | Whole-repository audit in five passes, 30 November 2026, v6.11.28 |
| [AUDIT-2026-12-01.md](AUDIT-2026-12-01.md) | Technical audit and corrective pass, 1 December 2026, v6.11.33 |
| [AUDIT-2026-12-01-B.md](AUDIT-2026-12-01-B.md) | Second audit pass — HTML conformance, accessible names, table semantics, dead code |
| [AUDIT-2026-12-01-6.11.35.md](AUDIT-2026-12-01-6.11.35.md) | Full source review and corrective release, 1 December 2026, v6.11.35 |
| [AUDIT-2026-12-01-C.md](AUDIT-2026-12-01-C.md) | Four-agent audit pass, 1 December 2026, v6.11.36 |
| [TECHNICAL-CHANGE-REPORT-6.11.47.md](TECHNICAL-CHANGE-REPORT-6.11.47.md) | Technical audit and improvement report, 2 December 2026, v6.11.47 |
| [REDESIGN-AND-AUDIT-REPORT-EN.md](REDESIGN-AND-AUDIT-REPORT-EN.md) | Wikipedia-style redesign and code audit, v6.12.34 |
| [REVIEW-2026-12-06.md](REVIEW-2026-12-06.md) | Detailed review and improvement report (Hindi), 6 December 2026 |
| [AUDIT-2026-12-07.md](AUDIT-2026-12-07.md) | Audit and card-system pass, 7 December 2026, v6.12.39 |
| [REVIEW-2026-12-07.md](REVIEW-2026-12-07.md) | Multimorphism and the reference frame, 7 December 2026 |
| [EMIKO_WIKIMEDIA_CHAT_AUDIT_REPORT_EN.md](EMIKO_WIKIMEDIA_CHAT_AUDIT_REPORT_EN.md) | Historical Wikimedia-only Amigo research audit, 8 December 2026, v6.12.40 (archived policy; not current) |
| [IMPROVEMENT-REPORT-2026-12-10.md](IMPROVEMENT-REPORT-2026-12-10.md) | Source review and visual consistency report, 10 December 2026 |
| [AUDIT-2026-12-12.md](AUDIT-2026-12-12.md) | Repository audit, 12 December 2026 |
| [AUDIT-2026-12-14-DEEP.md](AUDIT-2026-12-14-DEEP.md) | Deep audit — code, stylesheets and the release record, 14 December 2026, v7.1.26 |
| [AUDIT-2026-12-25-DEEP.md](AUDIT-2026-12-25-DEEP.md) | Deep scan — the tree, the live deployment, Search Console and the release record, 25 December 2026, v7.1.48 |
| [AUDIT-2026-12-25-HISTORY.md](AUDIT-2026-12-25-HISTORY.md) | History verification — every commit, tag, release and build stamp against the commit it names, 25 December 2026, v7.1.48 |
| [AUDIT-2026-12-27.md](AUDIT-2026-12-27.md) | Deep audit — the red CI, the invalid release workflow and the blocked source logos, 27 December 2026, v7.1.50 |
| [AUDIT-2026-12-28.md](AUDIT-2026-12-28.md) | Deep audit and the home page rebuilt in the UIDAI design language, 28 December 2026, v7.1.50 |
| [AUDIT-2026-12-29-AMIGO-RESEARCH-REDESIGN.md](AUDIT-2026-12-29-AMIGO-RESEARCH-REDESIGN.md) | Amigo conversation design and intent-aware research, 29 December 2026, v7.2.4 |
| [AUDIT-2026-12-30-V7.2.7-INTEGRATED.md](AUDIT-2026-12-30-V7.2.7-INTEGRATED.md) | Integration of the full chat-history improvements into the uploaded v7.2.6 source, CSS priority cleanup, content consistency and validation, 30 December 2026, v7.2.7 |
| [AUDIT-2026-12-30-V7.2.7-INTEGRATED.md](AUDIT-2026-12-30-V7.2.7-INTEGRATED.md) | Integration of the complete chat history improvements into the uploaded v7.2.6 repository, CSS cleanup, content consistency, and validation, 30 December 2026, v7.2.7 |
| [DEEP-AUDIT-2026-12-31-V7.3.1.md](DEEP-AUDIT-2026-12-31-V7.3.1.md) | Source, Amigo Agent Studio, mascot, card-system, backend and deployment review for the delivered 7.3.1 snapshot, 31 December 2026 |

## How this folder is kept honest

- **QUALITY.md is a record, not a claim.** It names the command, the commit and
  the date for every check. If a check was not run, it says so. A number in that
  file without a command beside it is a bug.
- **AUDIT.md is append-only.** A new release prepends a section; old sections
  are never rewritten, so the history of what was believed at the time survives.
- **DESIGN.md describes the system as it is**, not as it was planned. When a
  token or a rule changes, the table changes in the same commit.
- **MAINTENANCE.md is the runbook** and the only place that says how often
  something should be run. If a check is added, it is added there too.
- **Every document in this folder is listed above.** A file that is not in one
  of the tables is a document nobody can find, and `test/docs-index.test.mjs`
  fails when one appears.

## Where everything lives

```
README.md              the front door
docs/                  this folder
.github/               CI, the weekly health run, issue and PR templates
articles/<slug>/       the twenty-two published articles, as real HTML
assets/js/             the ES modules the browser imports
assets/css/            the stylesheets, and the one built bundle
functions/api/         the Pages Functions (chat, research, image)
scripts/               build, audit, release and maintenance scripts
test/                  the suite, one file per concern
```

A file that is not in one of those places is either generated (the bundle, the
sitemap, `assets/version.json`) or should not be in the repository at all.
