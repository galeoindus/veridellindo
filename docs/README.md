# Veridellindo — documentation

The root `README.md` is the front door: what the site is, how to run it, how to
deploy it. Everything below is the detail you need once you are working on it,
kept in one folder so the repository root stays readable.

| Document | Read it when |
|---|---|
| [MAINTENANCE.md](MAINTENANCE.md) | You want the runbook: what to run, how often, and what each failure means. |
| [EMIKO_WIKIMEDIA_CHAT_AUDIT_REPORT_EN.md](EMIKO_WIKIMEDIA_CHAT_AUDIT_REPORT_EN.md) | English source-code audit and Wikimedia-only Amigo research redesign report for v6.12.40. |
| [DESIGN.md](DESIGN.md) | You are changing anything visual — identity, tokens, surfaces, motion, reading width. |
| [QUALITY.md](QUALITY.md) | You need to know what was actually verified, on which commit, and what was not. |
| [AUDIT.md](AUDIT.md) | You want the history of what was found and fixed, release by release. |
| [AUDIT-2026-12-01-6.11.35.md](AUDIT-2026-12-01-6.11.35.md) | Full source review, image persistence/API fixes, Worker throttling correction and verification record for v6.11.35. |
| [AUDIT-2026-12-01-B.md](AUDIT-2026-12-01-B.md) | Second audit pass for 1 December 2026: HTML conformance, accessible names, table semantics, shared Function helpers, dead code. |
| [CONTRIBUTING.md](CONTRIBUTING.md) | You are about to open a pull request. |
| [SECURITY.md](SECURITY.md) | You found a vulnerability, or you are reviewing how secrets are handled. |
| [DEEP-AUDIT-6.11.0.md](DEEP-AUDIT-6.11.0.md) | Full file/folder audit, Veri mascot implementation, responsive article work and verification record for 6.11.0. |
| [FILE-INVENTORY-6.11.0.csv](FILE-INVENTORY-6.11.0.csv) | Per-file inventory with folder, file type, byte size and SHA-256 for the 6.11.0 package. |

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

## Where everything lives

```
README.md              the front door
docs/                  this folder
.github/               CI, the weekly health run, issue and PR templates
articles/<slug>/       the thirteen published articles, as real HTML
assets/js/             the ES modules the browser imports
assets/css/            the stylesheets, and the four built bundles
functions/api/         the Pages Functions (chat, image)
scripts/               build, audit, release and maintenance scripts
test/                  the suite, one file per concern
```

A file that is not in one of those places is either generated (the bundles, the
sitemap, `assets/version.json`) or should not be in the repository at all.
