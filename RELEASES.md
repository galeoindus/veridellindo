# Releases

Every version this project has published, newest first. Generated from `git log` by `scripts/release-index.mjs` — 191 versions between 2026-11-14 and 2026-12-31. Do not edit by hand; run the script.

## Before this repository — 20 October to 14 November 2026

The project is older than its git history. The releases below happened in a previous repository under an earlier name, and their commits are not in this one — the first commit here says why: *"Built as a separate repository so it can be deployed to a new Cloudflare account without inheriting the old Pages project's GitHub link."*

| Date | Version | What it was |
|---|---|---|
| 20 October 2026 | — | Project founded, as `indusmova` |
| 23 October 2026 | [v3.0.0](https://github.com/quietdune/veridellindo/tree/v3.0.0) | First public release |
| October–November 2026 | 3.1 – 5.28 | The site published as **Encyclopaedia Mundi** |
| through 14 November 2026 | 5.29 – 5.34 | Last releases of the previous repository |
| 14 November 2026 | v6.0.0 | This repository begins, as a rewrite of the same site — commit `1bcd3169` |

**Names it has carried.** `indusmova` (the first name, and the name on the social card until 6.12) → **Galeo Indus** (the owner's record of the line before the site name settled; the account was later renamed to `quietdune`) → **Encyclopaedia Mundi** (the site name through the 5.x line) → `Veridell` (the commit *rename: the site is now Veridell*, 14 November) → **Veridellindo** (the repository was renamed and every reference repointed). The old repository at `galeoindus/indusmova` answers 404 today rather than a redirect, so its commit log cannot be read from here, and no row above claims a commit.

**Where the tags start.** The line starts at `v3.0.0` (23 October 2026): that tag exists, anchored on the first commit here, and its message says so — there is no commit from the previous repository to point it at. From `v6.0.0` (14 November 2026, the day the repository began and the site was first published on Cloudflare Pages) every version carries a tag on its own release commit, and the tag list and the table below describe the same set. The 3.1–5.34 line has no dates or commits, so it has no tags.

The full lineage, with what is verifiable from this repository and what is the owner's record, is in [`HISTORY.md`](HISTORY.md).

## Every version in this repository — 14 November 2026 onwards

| Version | Date | Commit | Notes |
|---|---|---|---|
| [v7.3.2](https://github.com/quietdune/veridellindo/releases/tag/v7.3.2) | 2026-12-31 | `396add1c` | The palette had drifted: Amigo's token file, Amigo's chat skin, the Research Desk and a handful of leftover gradient colours still carried other indig |
| [v7.3.1](https://github.com/quietdune/veridellindo/releases/tag/v7.3.1) | 2026-12-31 | `74867b46` | Added an original, self-hosted robot mascot asset at `assets/img/brand/amigo-agent-mascot.webp`, optimized as a transparent 640px WebP. |
| [v7.3.0](https://github.com/quietdune/veridellindo/releases/tag/v7.3.0) | 2026-12-30 | `3190826f` | The 8.0.0 redesign (warm ivory "Paper Editorial", the Anthropic-style DESIGN.md direction) is reverted in full: the indigo/UIDAI design the owner buil |
| [v7.2.8](https://github.com/quietdune/veridellindo/releases/tag/v7.2.8) | 2026-12-30 | `ca2c1779` | **The reference numbers were CSS generated content whose counter never existed.** `.wiki-prose .reference-list { counter-reset: ref }` and its `counte |
| [v7.2.7](https://github.com/quietdune/veridellindo/releases/tag/v7.2.7) | 2026-12-30 | `aa86de21` | **The settings dialog icon was a 310px graphic.** The heading's inline SVG (`svg.modal-ic`) had no width or height rule anywhere, so a viewBox-only SV |
| [v7.2.6](https://github.com/quietdune/veridellindo/releases/tag/v7.2.6) | 2026-12-29 | `43486828` | The 3px read-progress bar is gone. |
| [v7.2.5](https://github.com/quietdune/veridellindo/releases/tag/v7.2.5) | 2026-12-29 | `130ec893` | **The lavender nav strip under the masthead is gone.** The five nav links and the two controls — the theme toggle and the Wikipedia language select —  |
| [v7.2.4](https://github.com/quietdune/veridellindo/releases/tag/v7.2.4) | 2026-12-29 | `ed27a901` | Rebuilt the Amigo workspace surface around one page-level design system, with a calmer hierarchy, consistent spacing, responsive message layout and a  |
| [v7.2.3](https://github.com/quietdune/veridellindo/releases/tag/v7.2.3) | 2026-12-28 | `5c6a7d28` | **The dark utility bar above the masthead is gone.** It printed "Veridellindo — an independent knowledge reader" over a masthead that already says Ver |
| [v7.2.2](https://github.com/quietdune/veridellindo/releases/tag/v7.2.2) | 2026-12-28 | `c7e7176e` | **`v3.0.0`, 23 October 2026, is a tag now.** The Credits page and `HISTORY.md` name v3.0.0 as the first public release, and the tag list began at v6.0 |
| [v7.2.1](https://github.com/quietdune/veridellindo/releases/tag/v7.2.1) | 2026-12-28 | `d97b51f3` | The 7.2.0 changelog and `docs/AUDIT-2026-12-28.md` listed seventeen fixes the commit did not actually contain — the code still had the old behaviour. |
| [v7.2.0](https://github.com/quietdune/veridellindo/releases/tag/v7.2.0) | 2026-12-28 | `ecbea3ee` | The front page was restyled from `uidai.gov.in`, read on 28 December 2026: its branding block (colours, fonts, radii, shadows) and a full-page screens |
| [v7.1.50](https://github.com/quietdune/veridellindo/releases/tag/v7.1.50) | 2026-12-27 | `d662c767` | The 7.1.49 merge left `main` red on three checks and published no GitHub Release. |
| [v7.1.49](https://github.com/quietdune/veridellindo/releases/tag/v7.1.49) | 2026-12-26 | `25b14d90` | The technical SEO and Google indexing audit of 26 December found the pages indexable but weakly linked and thinly distinct. |
| [v7.1.48](https://github.com/quietdune/veridellindo/releases/tag/v7.1.48) | 2026-12-18 | `976620d4` | A pip download once ran inside the repository root, and a 1.2 MB vtracer wheel was committed and published with the site. |
| [v7.1.47](https://github.com/quietdune/veridellindo/releases/tag/v7.1.47) | 2026-12-18 | `70af3b38` | Homepage: the editorial grid is one column at every width, so Article of the Day is always first and Picture of the Day follows. |
| [v7.1.46](https://github.com/quietdune/veridellindo/releases/tag/v7.1.46) | 2026-12-17 | `4cb017ac` | The daily featured card put a cropped thumbnail beside the copy on a wide screen and the whole photograph above it on a phone, so one story read as tw |
| [v7.1.45](https://github.com/quietdune/veridellindo/releases/tag/v7.1.45) | 2026-12-17 | `65e9f413` | release.mjs refuses to run without an explicit --confirm, and test/version-lock.test.mjs fails the build if any workflow step calls the release script |
| [v7.1.44](https://github.com/quietdune/veridellindo/releases/tag/v7.1.44) | 2026-12-17 | `621c2f77` | reconstruction.css grew by accretion: .result-row was written nine times, .browse-row and the credits cards eight, .panel and .q-card six. |
| [v7.1.43](https://github.com/quietdune/veridellindo/releases/tag/v7.1.43) | 2026-12-17 | `0b7b1edd` | Research: the composer dock held the query form on every view, so Reading list and Recent searches showed two search boxes side by side — the dock bel |
| [v7.1.42](https://github.com/quietdune/veridellindo/releases/tag/v7.1.42) | 2026-12-17 | `bbbca652` | Five read-only audits (help/info pages, the research desk, the 22 article pages, the global chrome, CSS/JS) found the same fault everywhere: one actio |
| [v7.1.41](https://github.com/quietdune/veridellindo/releases/tag/v7.1.41) | 2026-12-17 | `c5f05775` | Every article page offered Ask Amigo three times: the header, the article toolbar and the floating launcher. |
| [v7.1.40](https://github.com/quietdune/veridellindo/releases/tag/v7.1.40) | 2026-12-17 | `8573ace7` | The logo package ships logo.svg: two paths in #1E3BB0 and #F59E11, exactly two-fold symmetric. |
| [v7.1.39](https://github.com/quietdune/veridellindo/releases/tag/v7.1.39) | 2026-12-17 | `d58d4477` | The artwork arrived as a JPEG, so every edge carried a two-pixel blend and every PNG below it was a resample of that blur. |
| [v7.1.38](https://github.com/quietdune/veridellindo/releases/tag/v7.1.38) | 2026-12-17 | `faab9ed5` | The supplied artwork replaces the crossed knot on every surface that carries the identity: header lockup, assistant launchers, favicon set and .ico, t |
| [v7.1.37](https://github.com/quietdune/veridellindo/releases/tag/v7.1.37) | 2026-12-16 | `d705e7c9` | Search Console, read directly: the homepage is **submitted and indexed**, last crawled 7 December. |
| [v7.1.36](https://github.com/quietdune/veridellindo/releases/tag/v7.1.36) | 2026-12-16 | `efbaf24b` | The identity is now the interlocking knot: two crossed loops in blue and teal, drawn so the rings pass over and under each other. |
| [v7.1.35](https://github.com/quietdune/veridellindo/releases/tag/v7.1.35) | 2026-12-16 | `a57dbdab` | `#stop` carries `hidden` in the markup and is only revealed while a reply is streaming. |
| [v7.1.34](https://github.com/quietdune/veridellindo/releases/tag/v7.1.34) | 2026-12-15 | `e9bac9fd` | `assets/css/` carried twenty-one sheets. |
| [v7.1.33](https://github.com/quietdune/veridellindo/releases/tag/v7.1.33) | 2026-12-14 | `d155cbbe` | `.github/workflows/automatic-version-bump.yml` raised the patch number on its own after every green CI run. |
| [v7.1.32](https://github.com/quietdune/veridellindo/releases/tag/v7.1.32) | 2026-12-14 | `863440aa` | Cut by the auto-version workflow that ran after a green CI, so it carries no write-up of its own. |
| [v7.1.31](https://github.com/quietdune/veridellindo/releases/tag/v7.1.31) | 2026-12-14 | `0e0e3a36` | The v7.1.30 GitHub Release was created against `main` a moment before its own commit landed, so its tag points at `e3b6b75b` — the release-index refre |
| [v7.1.30](https://github.com/quietdune/veridellindo/commit/e9f8b3d00f67ec884dbc01e8220fc8ececcf6ae6) | 2026-12-14 | `e9f8b3d0` | 7.1.29 replaced `engines.node` with `^20.19.0 \|\| ^22.13.0 \|\| >=24.0.0` and said `npm ci --engine-strict` "failed on a machine that runs every check". |
| [v7.1.29](https://github.com/quietdune/veridellindo/releases/tag/v7.1.29) | 2026-12-14 | `5922b5fd` | `axe` reported `image-redundant-alt` on 21 nodes across `/articles/Ashoka/`, `/articles/Chess/` and `/articles/Cricket/`: Wikipedia writes `<img alt=" |
| [v7.1.28](https://github.com/quietdune/veridellindo/releases/tag/v7.1.28) | 2026-12-14 | `b0b6acc9` | The identity is now the lotus flame inside a ring, taken from the ten colourways supplied for it. |
| [v7.1.27](https://github.com/quietdune/veridellindo/releases/tag/v7.1.27) | 2026-12-14 | `1111c8eb` | Cut by the auto-version workflow that ran after a green CI, so it carries no write-up of its own. |
| [v7.1.26](https://github.com/quietdune/veridellindo/releases/tag/v7.1.26) | 2026-12-14 | `93f47c07` | `RELEASES.md` and `CHANGELOG.md` both skipped **6.0.0, 6.1.0, 6.10.54, 6.10.67, 6.11.0 and 6.12.0**. |
| [v7.1.25](https://github.com/quietdune/veridellindo/releases/tag/v7.1.25) | 2026-12-14 | `9c7c8b3a` | the release index took a heading as a version's note |
| [v7.1.24](https://github.com/quietdune/veridellindo/releases/tag/v7.1.24) | 2026-12-14 | `4f387aaf` | The `# Changelog` title sat at line 326, in the middle of the file, so the - `7.0.1` and `7.0.0` were below that title while `7.1.x` was above it, so  |
| [v7.1.23](https://github.com/quietdune/veridellindo/releases/tag/v7.1.23) | 2026-12-14 | `90ba5b49` | contain wide article tables - refresh the release index for v7.1.22 - clear the CodeQL code-scanning alerts in code, not by dismissal |
| [v7.1.22](https://github.com/quietdune/veridellindo/releases/tag/v7.1.22) | 2026-12-13 | `99460798` | The release index started at 6.2.0 on 14 November, which is where this repository starts — not where the project starts. |
| [v7.1.21](https://github.com/quietdune/veridellindo/releases/tag/v7.1.21) | 2026-12-13 | `0bf982c5` | The release section covered the last twelve versions. |
| [v7.1.20](https://github.com/quietdune/veridellindo/releases/tag/v7.1.20) | 2026-12-13 | `5e9a4c8b` | The repository had published twelve versions and not one GitHub Release. |
| [v7.1.19](https://github.com/quietdune/veridellindo/releases/tag/v7.1.19) | 2026-12-13 | `8e96df82` | Polyglotarium — the 145-language coding reference and its review skill — was installed and run against this repository. |
| [v7.1.18](https://github.com/quietdune/veridellindo/releases/tag/v7.1.18) | 2026-12-13 | `0b8986bb` | The three items the last audit left open, closed. |
| [v7.1.17](https://github.com/quietdune/veridellindo/releases/tag/v7.1.17) | 2026-12-13 | `5415ca55` | Version bump: the build stamp and nothing else. |
| [v7.1.16](https://github.com/quietdune/veridellindo/releases/tag/v7.1.16) | 2026-12-13 | `b4ce7b1a` | A four-part deep audit — JavaScript, HTML/metadata, CSS, and build/deploy — run file by file over all 490 source files. |
| [v7.1.15](https://github.com/quietdune/veridellindo/releases/tag/v7.1.15) | 2026-12-13 | `cfd98c53` | Version bump: the build stamp and nothing else. |
| [v7.1.14](https://github.com/quietdune/veridellindo/releases/tag/v7.1.14) | 2026-12-13 | `2d3cc389` | Version bump: the build stamp and nothing else. |
| [v7.1.13](https://github.com/quietdune/veridellindo/releases/tag/v7.1.13) | 2026-12-13 | `18ae9422` | **The Research Desk no longer freezes.** `research-chat-enhance.js` rewrote the loading panel's heading and paragraph from a `MutationObserver` that w |
| [v7.1.12](https://github.com/quietdune/veridellindo/releases/tag/v7.1.12) | 2026-12-13 | `b461f292` | **The 22 published articles now carry the same frame as a fetched article.** `/articles/<Title>/` and `/#/article/<Title>` were two different document |
| [v7.1.11](https://github.com/quietdune/veridellindo/releases/tag/v7.1.11) | 2026-12-13 | `47c9dbde` | Version bump: the build stamp and nothing else. |
| [v7.1.10](https://github.com/quietdune/veridellindo/releases/tag/v7.1.10) | 2026-12-13 | `cea1aba4` | **Terms of use, Privacy, About and Accessibility are one card each.** They were split into a card per paragraph, which chopped one document into five  |
| [v7.1.9](https://github.com/quietdune/veridellindo/releases/tag/v7.1.9) | 2026-12-13 | `06456225` | Version bump: the build stamp and nothing else. |
| [v7.1.8](https://github.com/quietdune/veridellindo/releases/tag/v7.1.8) | 2026-12-13 | `fd09f4e0` | **The colourful corner accent reaches every card.** The pastel corner tile was declared in `visual-consistency.css`, a sheet no page loads any more, s |
| [v7.1.7](https://github.com/quietdune/veridellindo/releases/tag/v7.1.7) | 2026-12-13 | `28037092` | remove unstyled legacy docks from public info pages - remove legacy docks from generated article pages - keep shared card accents behind content - cla |
| [v7.1.6](https://github.com/quietdune/veridellindo/releases/tag/v7.1.6) | 2026-12-13 | `acd80562` | Extended the shared colourful corner accents from the Credits page to the site's reusable card families, including category, topic, answer, result and |
| [v7.1.5](https://github.com/quietdune/veridellindo/releases/tag/v7.1.5) | 2026-12-12 | `32414749` | show open-source project logos in attribution catalogue |
| [v7.1.4](https://github.com/quietdune/veridellindo/releases/tag/v7.1.4) | 2026-12-12 | `95373e46` | correct citation regression assertion - assert reference id template used by generator - match actual article reference id generation - give Wikipedia |
| [v7.1.3](https://github.com/quietdune/veridellindo/releases/tag/v7.1.3) | 2026-12-12 | `b6b5ee96` | add verified Bing backlink and SEO review |
| [v7.1.2](https://github.com/quietdune/veridellindo/releases/tag/v7.1.2) | 2026-12-12 | `73ef298b` | record audit findings and correct provider setup |
| [v7.1.1](https://github.com/quietdune/veridellindo/releases/tag/v7.1.1) | 2026-12-12 | `a1687a15` | the old pages take the home page's design - Amigo's shell takes the home page's canvas, type and controls - unify page design and restore article hist |
| [v7.1.0](https://github.com/quietdune/veridellindo/releases/tag/v7.1.0) | 2026-12-12 | `d1eb79cc` | Introduced a Veridellindo-specific blue, violet and teal visual identity with an aurora-gradient discovery hero. |
| [v7.0.1](https://github.com/quietdune/veridellindo/releases/tag/v7.0.1) | 2026-12-11 | `92163201` | Rebuilt the homepage surface hierarchy around white editorial cards with consistent spacing. |
| [v7.0.0](https://github.com/quietdune/veridellindo/releases/tag/v7.0.0) | 2026-12-10 | `7ca2f1d5` | Introduced a paper-and-ink design system with a measured editorial layout, serif article typography and a restrained teal/blue accent. |
| [v6.12.57](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `b892fb2b` | apply the rebuilt site snapshot (v6.12.56) |
| [v6.12.55](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `d1093c7c` | one rhythm inside the credit and source cards |
| [v6.12.54](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `3826e4ef` | one card shape for credits and sources |
| [v6.12.53](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `b5aedcb4` | remove the rule under everything and rebuild the Amigo shell |
| [v6.12.52](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `798c9152` | drop the credit-card rewrite that stacked the cards |
| [v6.12.51](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `795c32e1` | centre the page frame and leave the article reader alone |
| [v6.12.50](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `ea8fd7c0` | a new design system, authored for this site |
| [v6.12.49](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `0f2e5174` | clipped provider logos and open credit sections |
| [v6.12.48](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `50388996` | one page frame and one card grid across the site |
| [v6.12.47](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-10 | `a4432ad2` | one final visual consistency layer across the site |
| [v6.12.46](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-09 | `e5fb218f` | cards where cards belong, icons on one line, and the defects axe found |
| [v6.12.45](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-09 | `921ce7d0` | a fetched article reads in lines, and the phone opens with the article - on a phone the picture and the facts follow the lead, not the title |
| [v6.12.44](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-09 | `e0c8b218` | stamp build id 6.12.43-40475c0 across every page - stamp build id 6.12.43-04cf946 - stamp build id 6.12.43-4525383 - a reading room, in place of the c |
| [v6.12.43](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-08 | `0bf2f7b6` | stop allowing hosts the site no longer calls |
| [v6.12.42](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-08 | `d7349729` | answers with no model, and a phone layout that stops overlapping - restamp to the commit that actually shipped |
| [v6.12.41](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-08 | `322c5773` | one provider, and a researched answer with numbered sources - Wikimedia-only research structure, 6.12.40 - audit pass — repair 20 defects, restore the |
| [v6.12.39](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `f6dac190` | give every rendered image a real alt attribute |
| [v6.12.38](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `1d3ccef8` | add Bing Webmaster Tools verification tag |
| [v6.12.37](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `91b3badf` | add fresh Google Search Console verification tag |
| [v6.12.36](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `ccca55f8` | remove Google Search Console verification tag |
| [v6.12.35](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `c75d47d5` | Replace the tree with the 6.12.34 redesign snapshot - Point the translation check at the article's new reading column |
| [v6.12.33](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `288ee25a` | Record the measurements behind the frame, and the research desk's palette |
| [v6.12.32](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `a7b376b7` | Give the article page Wikipedia's three regions, and fix the surface presets |
| [v6.12.31](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `4619abb5` | Remove the morphism system and the card chrome |
| [v6.12.30](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `6a379332` | Article pages: three regions on a desktop, one column on a phone - Restore article-tools.js (the two red runs), float the figures, widen the phone |
| [v6.12.29](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-07 | `0cd94997` | The text itself now fills the column, not just the frame |
| [v6.12.28](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-06 | `024b7134` | App article view: the same skeleton the picture shows |
| [v6.12.27](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-06 | `33fde5b3` | Apply the 2026-12-06 review: credits, avatars, mobile contents order |
| [v6.12.26](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-06 | `fb7dd677` | App article view: one infobox — picture and facts together, beside the lead |
| [v6.12.25](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-06 | `d41827f5` | Wikipedia's own skeleton — tabs, infobox, hatnote, ruled sections |
| [v6.12.24](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-06 | `f560310a` | The reference-page head and the section rule, on every route |
| [v6.12.23](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-06 | `41596e31` | read in the order a reference article is read |
| [v6.12.22](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-06 | `b9c7541d` | One frame for the whole site, not only the article |
| [v6.12.21](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-06 | `2fdeba0f` | pictures in a right-hand column, text wrapping beside them |
| [v6.12.20](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-05 | `cc475ac9` | give an article Wikipedia's spread, and take the widget out of it |
| [v6.12.19](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-05 | `a219c70e` | Fix the accessibility faults axe-core found on every page |
| [v6.12.18](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-05 | `401e29b2` | Fix a silently failing browser check and upgrade three reference links |
| [v6.12.17](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-05 | `8163f188` | Fix missing alt text on every image (Bing sitemap scan: 23 pages) |
| [v6.12.16](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-05 | `1cad01a7` | the picture of the day was on a path Googlebot is forbidden to read |
| [v6.12.15](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-05 | `93496488` | remove the radius declarations that can no longer win |
| [v6.12.14](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-04 | `431a014a` | thirty crawlable URLs, and the Search Console diagnosis |
| [v6.12.13](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-04 | `e1b35ad6` | one owner for the card face, and the research toast in its own colours |
| [v6.12.12](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-04 | `59ef2533` | the documentation contradicted the code, and three checks could not fail |
| [v6.12.11](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-04 | `5156eafe` | contrast and colour defects from the CSS/HTML audit |
| [v6.12.10](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-04 | `02cb61dd` | defects found auditing every file of 6.12.9 |
| [v6.12.9](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-03 | `46ed1718` | remove the code nothing can reach |
| [v6.12.8](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-03 | `b7205d47` | twelve defects found in a line-by-line audit, and why there is no Rust |
| [v6.12.7](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-03 | `4ad4327e` | the suggestion list ran off the bottom of the window |
| [v6.12.6](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-03 | `a8448f65` | the type-ahead list was never painted, and two rings were left |
| [v6.12.5](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-03 | `f4a23a30` | **Clicking the search card painted blue rings around it.** Focusing the field drew a 2px accent-blue outline around the textarea *and* a second accent |
| [v6.12.4](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-02 | `fbff6abf` | check the live site every six hours, not only when someone pushes - make the sitemap floor ten URLs, not twenty |
| [v6.12.3](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-02 | `52cca9c6` | fix the name rule and the two settings the App cannot change |
| [v6.12.2](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-02 | `5e6e0891` | restore the space the research heading lost at its line break - give the 404 page its twitter:title - correct the naming claim and the tree root in th |
| [v6.12.1](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-02 | `503f8484` | Automatic patch release. |
| [v6.12.0](https://github.com/quietdune/veridellindo/releases/tag/v6.12.57) | 2026-12-02 | `3653774d` | **The hero image belonged to a different subject than the article.** A film article on Wikiquote ("The Avengers (2012 film)") opened under a photograp |
| [v6.11.45](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-02 | `271f2996` | close the proxy, generator, a11y and dependency gaps the review found |
| [v6.11.44](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-02 | `8d3601d4` | close the crawler and cache holes the review found, and correct the contract - stop a CDP navigation race from reddening the browser job |
| [v6.11.43](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-02 | `ce1c2c4d` | every connected account read once a day, and say where the writes stop |
| [v6.11.42](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-02 | `5293e1b8` | answer the mail, do not park a draft |
| [v6.11.41](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-02 | `0324bce7` | report in the chat, and add Search Console and the inbox to the contract - say plainly that the dead homepage link is not ours to fix |
| [v6.11.40](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-02 | `4c14c69e` | write the maintenance contract in Hindi, and cover the whole tree and the account - back to English, and say plainly what the run now covers |
| [v6.11.39](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-01 | `10462af0` | write down the maintenance contract the scheduled agent follows |
| [v6.11.38](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-01 | `3fe8cff9` | Microsoft Clarity on every page, disclosed and CSP-allowed |
| [v6.11.37](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-01 | `5f2edca1` | four-agent audit — the reported card and 40 more |
| [v6.11.36](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-01 | `100c30b9` | Version bump: the build stamp and nothing else. |
| [v6.11.35](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-01 | `c0bb4529` | Amigo now preserves attached and generated image payloads in IndexedDB instead of silently dropping images above 250 KB. |
| [v6.11.34](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-12-01 | `7041a199` | apply the 1 December audit |
| [v6.11.33](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-30 | `41242bee` | send a real Retry-After on every rate-limited endpoint - sharp 0.35.6, ws 8.23.1 - cancel a superseded run instead of proving an older commit |
| [v6.11.32](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-30 | `58ae70e8` | a spoken Amigo — sentence streaming, prosody and a model slot |
| [v6.11.31](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-30 | `35c81074` | drop the non-standard LLMs-Txt directive from robots.txt |
| [v6.11.30](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-30 | `100cdf8d` | keep the section heading, give it its own text - five-pass whole-repository review, with the fixes it found |
| [v6.11.29](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-30 | `7ea59c04` | A/B test card threw on Calculate and never reached the model |
| [v6.11.28](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-30 | `63773da3` | make the browser checks deterministic, and finish the dialog work |
| [v6.11.27](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `4cb8c2ec` | a deleted chat stays deleted, and Wikimedia is read through /api/wiki everywhere - fall back to the source when the reader is not deployed - a preview |
| [v6.11.26](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `f420cc2b` | remove the fox everywhere, and read Wikimedia through /api/wiki first |
| [v6.11.25](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `6e22c1a9` | drop the temporary probe; the proxy answers Wikimedia again |
| [v6.11.24](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `d5dce421` | the proxy must name itself, or Wikimedia refuses it - a preview has no Functions, and the smoke test counted their absence as a fault - temporary prob |
| [v6.11.23](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `b2c0df82` | read Wikimedia through our own origin so Google can render the pages - white-on-white on the pressed control, and six more contrast faults - read the  |
| [v6.11.22](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `cbb38518` | seven findings from the client audit, and the safe-URL guard |
| [v6.11.21](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `af7e84e4` | Amigo, the origami fox, in the chat and in the launcher |
| [v6.11.20](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `52a72690` | the four things the audit left open |
| [v6.11.19](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `9fa930b7` | the skip link, the link colour, and four guards that could not see - the translate check depended on a picture that does not exist |
| [v6.11.18](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `620bc9bb` | picture of the day, and the defects a four-way audit found |
| [v6.11.17](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `849bf685` | the saved-chat row and the footer wordmark were off-centre |
| [v6.11.16](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `4380733c` | five defects the green checks could not see |
| [v6.11.15](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `84db3f01` | the site's own record, and two controls that did nothing |
| [v6.11.14](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-29 | `ff0ed875` | the old mark in the chat header, and the drawer's dead ends |
| [v6.11.13](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `00c31bc7` | retire the last old-palette assets, one icon family, smooth motion |
| [v6.11.12](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `1304344f` | make the logo actually render, and take the character out of the chat |
| [v6.11.11](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `16d2422d` | the supplied hexagonal mark, and a palette that follows it |
| [v6.11.10](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `7d78775d` | citation links, blocked research providers, chat limits and CSS token |
| [v6.11.9](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `4a76f3f5` | the project is Veridellindo, not the retired Veridell |
| [v6.11.8](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `1d85cb70` | the home link has a name, and one tap target was too small |
| [v6.11.7](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `7002d81d` | the supplied circular emblem replaces every icon |
| [v6.11.6](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `e795d899` | search card: plain, not boxed; brand: the supplied emblem everywhere |
| [v6.11.5](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `ac254bd1` | search card: the ring is gone and the card is locked |
| [v6.11.4](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `e49e2020` | the front page has no mascot |
| [v6.11.3](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `aeb717c8` | the character is Amigo, and the motion is a beat rather than a loop |
| [v6.11.2](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `0d64b4d3` | the article renders deterministically, and 28 more !important flags are gone |
| [v6.11.1](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `f2f22557` | correct the project name, the CSP claim and the secret-file guard [auto-version] - v6.11.0 — Veri, the companion character, and the experience layer |
| [v6.11.0](https://github.com/quietdune/veridellindo/releases/tag/v6.11.45) | 2026-11-28 | `0f6f2831` | Introduced **Veri**, a non-human, non-robot botanical companion based on the supplied leaf mascot. |
| [v6.10.77](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-28 | `6073aed9` | the mascot is out of the chat interface |
| [v6.10.76](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `ad18f785` | four more !important flags removed, verified against the rendered page |
| [v6.10.75](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `60a10238` | the mascot moves — pose loops, like a reel advancing a scene |
| [v6.10.74](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `fd5844c0` | the mascot is back, cut from the sheet supplied, transparent and unboxed |
| [v6.10.73](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `6a7b22db` | the supplied lotus everywhere; the chat has no mascot and no floating button - stamp v6.10.72 |
| [v6.10.71](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `69578740` | 36 of the 113 legacy !important flags removed, each proven by render |
| [v6.10.70](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `91793592` | back to the previous mark, and no cached copy can outlive it - stamp v6.10.70 |
| [v6.10.68](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `628aacc8` | v6.10.67 — retired model replaced, Function headers hardened, snapshot stamping - 19 legacy !important flags removed, proven by pixel comparison |
| [v6.10.67](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `4d5ba2ea` | Replaced the retired Workers AI `@cf/meta/llama-3.2-3b-instruct` selection with Cloudflare’s recommended `@cf/google/gemma-4-26b-a4b-it` model across  |
| [v6.10.66](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `43300904` | Version bump: the build stamp and nothing else. |
| [v6.10.65](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-27 | `3a4efea3` | **`ci` declares its token scope.** The workflow had no `permissions` block, so it ran with whatever the repository default grants. |
| [v6.10.64](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-26 | `9bd1f310` | the new lotus is the mark the browser actually draws - stamp v6.10.63 |
| [v6.10.62](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-26 | `a045859b` | the chat page gets the surface sheet, the master ships at half the weight - stamp v6.10.61 - stamp v6.10.61 |
| [v6.10.61](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-26 | `6f10a08e` | the new mark is the only mark; article pages get the surface system - stamp v6.10.60 |
| [v6.10.59](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-25 | `0fde3854` | add circular Veridellindo SVG identity - add circular Veridellindo SVG identity - apply circular gradient logo across site pages - apply circular grad |
| [v6.10.58](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-25 | `09113f0e` | automatically bump version after successful main checks |
| [v6.10.57](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-25 | `c94e2aad` | Bump the site version so this maintenance update is visible in the footer and build stamp. |
| [v6.10.54](https://github.com/quietdune/veridellindo/releases/tag/v6.10.77) | 2026-11-22 | `558eb09e` | The release where the reading model, the surfaces and the brand were settled. |
| [v6.6.0](https://github.com/quietdune/veridellindo/releases/tag/v6.6.0) | 2026-11-15 | `d4945a18` | deleting a chat from the rail deleted nothing |
| [v6.5.0](https://github.com/quietdune/veridellindo/releases/tag/v6.5.0) | 2026-11-14 | `ab5ac1b5` | 6.5.0 — Amigo answers every question, and never dead-ends |
| [v6.4.0](https://github.com/quietdune/veridellindo/releases/tag/v6.4.0) | 2026-11-14 | `402b709d` | point repository references at renamed repo veridellindo |
| [v6.3.0](https://github.com/quietdune/veridellindo/releases/tag/v6.3.0) | 2026-11-14 | `08038e43` | a paste-ready variable list for Cloudflare Pages |
| [v6.2.0](https://github.com/quietdune/veridellindo/releases/tag/v6.2.0) | 2026-11-14 | `79dc3a03` | make the site actually work, and stream the chat - the stylesheet always loads, and the page stops shifting - Encyclopaedia Mundi — a rewrite of the s |
| [v6.1.0](https://github.com/quietdune/veridellindo/releases/tag/v6.1.0) | 2026-11-14 | `50742173` | The release that makes the repository as orderly as the site. |
| [v6.0.0](https://github.com/quietdune/veridellindo/releases/tag/v6.0.0) | 2026-11-14 | `1bcd3169` | The rebuild. |

## How this is published

- A version commit is any commit whose subject starts `release: vX.Y.Z`. Versions up to 7.1.32 include automatic patch bumps from a workflow that no longer runs; a version is raised by `npm run release` in the same commit as the change now.
- A version can also be published without one. Seven were — 6.0.0, 6.1.0, 6.10.54, 6.10.67, 6.11.0, 6.12.0 and 7.1.0 — so the changelog is what says a version exists, and the commit is read from the oldest commit that sets `"version": "<v>"` in `package.json`. Nothing in the table above is typed by hand.
- Versions in the 6.10, 6.11 and 6.12 patch lines are published as one consolidated Release each, at the top of the line; their rows link to that Release.
- GitHub Releases are created by `.github/workflows/release.yml` for whatever version `main` carries, using `scripts/changelog-section.mjs` for the note.
- The full commit-by-commit record is `git log`; this file is the readable index over it.
