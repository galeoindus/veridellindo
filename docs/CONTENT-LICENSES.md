# Content licences

`LICENSE` at the repository root covers **the Veridellindo source code only**
(MIT). The text, data and images the site shows come from the Wikimedia
projects and are reused under their own terms, which are listed here.

| Content | Source | Licence |
|---|---|---|
| Article text | Wikipedia | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Structured facts (infoboxes, relations, coordinates) | Wikidata | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Images, audio and video | Wikimedia Commons | Per-file, shown with each file |
| Dictionary entries | Wiktionary | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Quotations | Wikiquote | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Source texts | Wikisource | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Textbooks and course material | Wikibooks, Wikiversity | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| News | Wikinews | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/) |
| Travel guides | Wikivoyage | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

## What that means in practice

- **Attribution travels with the text.** Every answer, article and gallery item
  names its source article and links back to it. The site-wide attribution and
  the modification notice are on the footer of every page and on `#/credits`.
- **Share-alike is respected.** Where Wikipedia text is reused verbatim it is
  shown under CC BY-SA 4.0, and any adaptation of it carries the same licence.
- **Wikinews is the one project on a different text licence.** It publishes
  under CC BY 2.5, not CC BY-SA 4.0, so a news item reused here is attributed and
  not share-alike. The per-project licences in this table are the same ones the
  site declares in `assets/js/sources.js`; the Sources & attribution page renders
  that list, and the Credits page states the same terms. If a document and the
  code ever disagree, the code is what a reader is shown.
- **Media is checked one file at a time.** Each gallery image asks Wikimedia
  Commons for its own licence and author, because a text licence does not cover
  the media beside it.
- **CC0 needs no attribution** and Wikidata is reused on those terms, but the
  source is still named so a reader can check it.

## Why this file exists

The content terms used to be appended to `LICENSE` after the MIT text. GitHub
reads the whole file to identify the licence, so an appendix that is not part
of the MIT template made the repository report **"Other" / NOASSERTION**
instead of MIT. Keeping `LICENSE` to the exact MIT text and putting the
content terms here gives the repository the correct licence badge and loses
nothing: the same terms are stated, in more detail.

Veridellindo is an independent reader and is not affiliated with or endorsed by
the Wikimedia Foundation. Provider marks shown on the Credits page are used for
identification only and remain the property of their owners.
