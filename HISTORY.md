# History — what this project was called, and when

The repository is 6.0.0 and later. The project is not. It was founded on
**20 October 2026**, first published on **23 October 2026** as **v3.0.0**, and
carried by a previous repository until **14 November 2026**, when this
repository began as a rewrite of the same site at **v6.0.0**.

This page exists because the alternative is worse: a Releases page whose oldest
entry is v6.2.0 reads as a project that started at 6.2.0, which is not true.

## The line, in one table

| When | Name | Version line | Where |
|---|---|---|---|
| 20 October 2026 | `indusmova` | before 3.0.0 | previous repository |
| October 2026 | **Galeo Indus** (owner's record) | before 3.0.0 | previous repository |
| 23 October 2026 | `indusmova` | 3.0.0 — first public release | previous repository |
| October–November 2026 | **Encyclopaedia Mundi** (site name) | 3.1 – 5.34 | previous repository |
| 14 November 2026 | **Veridell** | 6.0.0 – 6.2.0 | **this repository** |
| 14 November 2026 | **Veridellindo** | 6.3.0 onwards | this repository |

The name on the social card was still `indusmova` until 6.12 — a second product
name that outlived the first rename, found and removed in that release. A test
(`test/identity.test.mjs`) now fails if the old name comes back anywhere in the
shipped tree.

## What is verifiable from this repository

Everything from **v6.0.0 onwards** is in `git log`, and [`RELEASES.md`](RELEASES.md)
is generated from it — every version with its date and commit. Two of those
versions have no `release:` commit (6.0.0 and 6.1.0 arrived inside the commits
that rebuilt the site), so the index reads the commit that first set the version
in `package.json` instead of being told it.

The release line starts at **`v3.0.0`**. There is no commit from the previous
repository to point that tag at, so it is an annotated tag anchored on the first
commit here (`79093324`), dated 23 October 2026, and its message says exactly
that. From `v6.0.0` — the first release cut in this repository — every version
carries a tag on its own release commit, so a version in the index is also a tag
in the repository and a link on the Releases page. The 3.1–5.34 line has no
dated commits, so it has no tags.

The site has been published on **Cloudflare Pages** since **14 November 2026**:
the Pages project was created at 11:25 UTC that day and its first production
deployment followed at 11:25:56 UTC, the same day as this repository's first
commit.

The first commit here is `79093324`, *"Encyclopaedia Mundi — a rewrite of the
site"*, 14 November 2026. The commit after it, `18d3e4b8`, is *"Publish fresh: no
links to any previous host or repository"*, and it says why in its own body:
*"Built as a separate repository so it can be deployed to a new Cloudflare
account without inheriting the old Pages project's GitHub link."*

## What is the owner's record, and cannot be checked from here

The 3.0.0 → 5.34 line. Its commits are in the previous repository, and that
repository is gone: `galeoindus/indusmova` answers **404** rather than a
redirect, so its commit log cannot be read from this machine. What survives of
that era is what the project itself wrote down at the time:

- the changelog of the 6.x line: *"The site ran as Encyclopaedia Mundi through
  5.29–5.34 before this repository carried it"*;
- the Credits page: founded 20 October 2026, first public release v3.0.0 on
  23 October 2026;
- the commit `1bcd3169` (*"rebuild: the whole site as Veridell 6.0"*), which
  records that the social card still read `indusmova` and that "the wordmark
  inside it predated even that".

Those three are the whole of the evidence. No date, commit hash or version
number between 3.0.0 and 5.34 appears anywhere in this repository, and this page
does not invent any. If the old repository is ever restored, or an export of it
turns up, that era can be indexed the same way the 6.x line is — and the
`Before this repository` section of `RELEASES.md` is where it would go.

## Why this matters beyond tidiness

A reader who lands on the Releases page and sees v6.2.0 as the first release
draws a conclusion about the project that is wrong: that it is two weeks old,
that nothing was built before the rewrite, that the version number is a vanity
choice rather than a continuation. The numbers 3.0.0, 4.x and 5.x are not
decoration — they are the record of a year of work that a 6.2.0 start date
silently deletes.
