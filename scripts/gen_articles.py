#!/usr/bin/env python3
"""Generate static, indexable article pages for Veridellindo's curated topics.

Each page is real HTML: lead, quick facts, a numbered table of contents,
numbered sections with inline citations, a reference list, related topics and
a link into the interactive app. They use the site's own stylesheets, so they
look like the site, and they carry the attribution and modification notice the
licence requires.

Run:  python3 scripts/gen_articles.py   (needs beautifulsoup4 and lxml)
"""

import datetime
import html
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from bs4 import BeautifulSoup, NavigableString

# The source's own revision date, for the Article structured data. It used to
# fall back to today's date, so every page claimed it was published on the day
# it was last regenerated — false metadata, and a diff on all 22 pages on every
# run even when nothing had changed. A date that is not known is now left out.
TODAY_ISO = datetime.date.today().isoformat()

# The repository root, so the script can be run from anywhere.
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# The release number, read from package.json. It used to be referenced as a bare
# VERSION name that nothing defined, so every run of this script died with a
# NameError before it wrote a single page.
with open(os.path.join(ROOT, "package.json"), encoding="utf-8") as _pkg:
    VERSION = json.load(_pkg)["version"]

# The value that fills every `?v=` in the templates. scripts/stamp-build.mjs
# rewrites those to `<version>-<commit>` on a release; before it runs, the
# release number is a valid stamp. This name was missing entirely, so
# `HEAD.format(...)` died with KeyError: 'build' — after the output file had
# already been opened for writing, which truncated the article page it was
# about to fill in.
BUILD = VERSION

# The sentence-splitting used to be an inline <script>, which the site's
# Content-Security-Policy blocks (script-src 'self'). It now lives in
# assets/js/article-points.js and is loaded as a module like every other
# script on the site.
# The version comes from package.json (read above), never a hardcoded number:
# a stale ?v= here meant the generated pages requested an asset address that no
# release ever served, so the script was fetched from a cold cache every time.
POINTS_SCRIPT = (f'\n<script type="module" src="/assets/js/article-points.js?v={VERSION}" defer></script>'
                 f'\n<script type="module" src="/assets/js/article-tools.js?v={VERSION}" defer></script>')

ORIGIN = "https://veridellindo.pages.dev"
LANG = "en"
UA = "Veridellindo/3.0 (static article generator; contact bholasee8816@gmail.com)"

TOPICS = [
    "Chandrayaan-3", "Unified Payments Interface", "Indian independence movement",
    "Artificial intelligence", "Vedas", "Black hole", "Ayurveda", "Chess",
    "Ashoka", "Chandrayaan-2", "ISRO", "Photosynthesis", "World Wide Web",
    # Nine more, so the crawlable surface is thirty URLs: the home page, the
    # assistant, the article index, these twenty-two articles and the five
    # standalone pages (help, how it works, questions, research, topics).
    "Mahatma Gandhi", "Taj Mahal", "Yoga", "Cricket", "Himalayas",
    "Solar System", "DNA", "Periodic table", "Climate change",
]

# Articles are related by subject, not by their position in TOPICS. Taking the
# first three of the list gave an Ayurveda reader a lunar mission and a payments
# network; this keeps the links inside a domain.
GROUPS = {
    "space": ["Chandrayaan-3", "Chandrayaan-2", "ISRO", "Black hole", "Solar System"],
    "science": ["Photosynthesis", "Artificial intelligence", "World Wide Web",
                "Unified Payments Interface", "DNA", "Periodic table", "Climate change"],
    "india": ["Ashoka", "Vedas", "Ayurveda", "Indian independence movement", "Chess",
              "Mahatma Gandhi", "Taj Mahal", "Yoga", "Cricket", "Himalayas"],
}

# Stable editorial labels for search and subject filters on /articles/.
LIBRARY_CATEGORIES = {
    "Chandrayaan-3": ("science", "india", "space"),
    "Unified Payments Interface": ("technology", "india"),
    "Indian independence movement": ("history", "india"),
    "Artificial intelligence": ("science", "technology"),
    "Vedas": ("history", "culture"),
    "Black hole": ("science", "space"),
    "Ayurveda": ("history", "culture"),
    "Chess": ("culture",),
    "Ashoka": ("history", "india"),
    "Chandrayaan-2": ("science", "india", "space"),
    "ISRO": ("science", "technology", "india", "space"),
    "Photosynthesis": ("science", "nature"),
    "World Wide Web": ("technology",),
    "Mahatma Gandhi": ("history", "india"),
    "Taj Mahal": ("history", "culture", "india"),
    "Yoga": ("culture",),
    "Cricket": ("culture", "india"),
    "Himalayas": ("nature",),
    "Solar System": ("science", "space"),
    "DNA": ("science",),
    "Periodic table": ("science",),
    "Climate change": ("science", "nature"),
}
LIBRARY_CATEGORY_LABELS = {
    "science": "Science", "history": "History", "technology": "Technology",
    "culture": "Culture", "india": "India", "nature": "Nature", "space": "Space",
}


def library_categories(title):
    """Return stable filter keys and readable labels for a curated article."""
    keys = LIBRARY_CATEGORIES.get(title, ("culture",))
    return keys, " · ".join(LIBRARY_CATEGORY_LABELS[key] for key in keys)


def related_titles(title, titles):
    """Three siblings from the same subject group, else the old fallback."""
    group = next((members for members in GROUPS.values() if title in members), None)
    if not group:
        return [t for t in titles if t != title][:3]
    return [t for t in group if t != title][:3]


DROP = [
    "script", "style", "link", "meta", "noscript",
    ".mw-editsection", ".mw-empty-elt", ".navbox", ".vertical-navbox",
    ".metadata", ".ambox", ".mbox", ".sistersitebox", ".side-box", ".sidebar",
    ".hatnote", ".rellink", ".dablink", ".seealso", ".shortdescription",
    "#toc", ".toc", ".mw-jump-link", ".noprint", ".mw-indicators",
    ".mw-references-wrap", ".reflist", ".references", ".catlinks", "#catlinks",
    ".mw-authority-control", ".authority-control",
    ".mbox-image", ".ombox", ".tmbox", ".cmbox", ".fmbox",
    "math", "annotation", ".mwe-math-mathml-inline", ".mwe-math-mathml-display",
    ".navigation-not-searchable", ".mw-cite-backlink", ".mw-kartographer-maplink",
    ".quotebox", ".infobox", "table.infobox",
]

KEEP_ATTRS = {"href", "src", "srcset", "alt", "title", "class", "id", "colspan",
              "rowspan", "scope", "width", "height", "lang", "dir", "loading", "decoding"}
KEEP_TAGS = {"p", "div", "span", "b", "strong", "i", "em", "u", "s", "sub", "sup", "br", "hr",
             "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "dl", "dt", "dd",
             "table", "thead", "tbody", "tfoot", "tr", "td", "th", "caption",
             "figure", "figcaption", "img", "a", "blockquote", "q", "cite", "code", "pre",
             "abbr", "time", "mark", "small", "ruby", "rt", "rp", "bdi", "bdo", "dfn", "kbd", "samp", "var"}

# Every reference that a citation points at must be rendered, or the marker is a
# link to nothing. The cap used to be 100 while the citation numbering ran to
# the full reference count, so on twelve of the twenty-two pages the later
# citations (#ref-101 onwards) landed on an anchor that was never written. The
# list is now complete; MAX_REFS is only a safety valve far above any article.
MAX_REFS = 600
# A Wikipedia reference record is the full citation string, and a long article
# carries hundreds of them: unbounded, ISRO's reference list alone ran to
# 100,000 px of page height, three times the page it replaced. The rendered
# entry is clipped; the link to the source record stays, and the reader can open
# the original on Wikipedia from the toolbar.
REF_TEXT_LIMIT = 220
SKIP_SECTIONS = re.compile(r"^(references|notes|external links|see also|further reading|"
                           r"bibliography|sources|citations|footnotes|works cited)$", re.I)


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def api(params):
    params = dict(params, format="json", formatversion="2", origin="*")
    url = f"https://{LANG}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params)
    return fetch(url)


def slug(title):
    """A URL segment, not the title with its spaces swapped.

    A title containing "/" or ".." used to write outside articles/ and produce a
    path that no URL could address, because only spaces were replaced.

    Raises ValueError, not SystemExit: SystemExit is a BaseException, so it walked
    straight through the per-topic `except Exception` in main() and killed the
    whole run the first time a body link carried a title with no alphanumerics
    ("₹" in the Unified Payments Interface article)."""
    value = re.sub(r"[^A-Za-z0-9._-]+", "_", str(title).strip()).strip("._")
    if not value or value in {".", ".."}:
        raise ValueError("Title has no usable URL slug: %r" % (title,))
    return value


def pill_href(title, lang):
    """A link into the app for one language edition of this article.

    `slug()` raises for a title with no ASCII in it at all — "चंद्रयान ३" — and
    that exception killed the whole run the first time a language link was
    entirely non-Latin, before any page was written. Such a title is kept as it
    is and percent-encoded: the app decodes it and asks that edition for the
    same article."""
    try:
        return f"/#/article/{urllib.parse.quote(slug(title))}?lang={lang}"
    except ValueError:
        kept = str(title).strip().replace(" ", "_")
        return f"/#/article/{urllib.parse.quote(kept, safe='')}?lang={lang}"


# Words a sentence should not end on when it is cut short: a snippet closing
# with "…missions developed by" tells the reader nothing and looks unfinished.
DANGLING_WORDS = {
    "a", "an", "the", "and", "or", "but", "of", "in", "on", "at", "by", "for",
    "from", "to", "with", "as", "into", "onto", "over", "under", "about",
    "after", "before", "between", "during", "through", "that", "which", "who",
    "is", "are", "was", "were", "be", "been", "its", "their", "his", "her",
}


def strip_citation_marks(text):
    """Drop reference markers that were flattened into plain text."""
    text = re.sub(r"\[\s*\d{1,3}\s*\]", " ", text)
    text = re.sub(r"\[\s*(?:citation needed|note \d+|nb \d+|sic|clarify|update)\s*\]", " ", text, flags=re.I)
    text = re.sub(r"\s+([,;:.])", r"\1", text)
    return re.sub(r"\s{2,}", " ", text).strip()


def clip(text, limit, ellipsis="…"):
    """Trim to `limit` characters on a word boundary, never mid-word.

    The meta description used to be a hard slice, so pages ended in
    "…missions developed by I" and "…human intellig". A snippet that stops in the
    middle of a word reads as a bug, and it is what a search engine shows.
    """
    text = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(text) <= limit:
        return text
    cut = text[: limit - len(ellipsis) + 1]
    space = cut.rfind(" ")
    if space > limit * 0.6:
        cut = cut[:space]
    cut = cut.rstrip(" ,;:.–-")
    # A snippet that stops on "…developed by" or "…headquartered in" reads as
    # broken English. Drop trailing function words so it ends on a real word.
    words = cut.split(" ")
    while len(words) > 1 and words[-1].lower() in DANGLING_WORDS:
        words.pop()
    cut = " ".join(words).rstrip(" ,;:.–-")
    return cut + ellipsis


def lead_summary(text, limit):
    """A lead that ends on a sentence, not in the middle of one.

    The article sub-heading was a hard slice of the lead at 320 characters, so
    a reader met "Chandrayaan-3 was launched on" and nothing after it. Whole
    sentences are kept while they fit; a single overlong sentence is clipped on
    a word boundary instead.
    """
    clean = strip_noise(text or "")
    if len(clean) <= limit:
        return clean
    sentences = re.findall(r"[^.!?]+[.!?]+(?:\s|$)", clean)
    out = ""
    for sentence in sentences:
        if len(out) + len(sentence) > limit:
            break
        out += sentence
    if out.strip():
        return out.strip()
    return clip(clean, limit)


def strip_noise(text):
    """Drop pronunciation asides and collapse whitespace."""
    ipa = re.compile(r"[\u0250-\u02af\u02c8\u02cc\u02b0-\u02ff\u1d00-\u1d7f]")
    def repl(m):
        return " " if ipa.search(m.group(0)) else m.group(0)
    text = re.sub(r"\([^()]*\)", repl, text)
    text = re.sub(r"\[[^\[\]]*\]", repl, text)
    # Removing a pronunciation aside leaves its punctuation behind: the
    # Chandrayaan-2 lead became `Chandrayaan-2 (; from Sanskrit: …)`, which then
    # went straight into the page's search snippet. Empty or punctuation-only
    # brackets are dropped, and a stray `;`/`:` is tidied at the seam.
    # `Chandrayaan-2 (/ˌtʃʌndrəˈjɑːn/; from Sanskrit: …)` loses the IPA and
    # leaves `(;` at the seam, so an opening bracket followed by punctuation is
    # repaired before the empty-bracket sweep runs.
    text = re.sub(r"\(\s*;\s*", "(", text)
    text = re.sub(r"\(\s*[;:,.]*\s*\)", " ", text)
    text = re.sub(r"\[\s*[;:,.]*\s*\]", " ", text)
    text = re.sub(r"\(\s*\)", " ", text)
    text = re.sub(r"\s+([;:,])", r"\1", text)
    text = re.sub(r"([;:])\s*([;:])", r"\1", text)
    return re.sub(r"\s+", " ", text).strip()


def normalise_table_headers(table):
    """Make a Wikipedia table's header cells say what they head.

    Wikipedia's own markup is inconsistent here. Some tables carry
    `scope="col"` on every header, others carry nothing, so a screen reader
    reads the Photosynthesis stage table as a grid of anonymous cells. Header
    cells in the first row are column headers; say so.

    `scope` also turns up on `<td>` — Wikipedia uses `scope="row"` to mark a
    cell that labels the rows it spans, but the HTML spec only allows `scope`
    on `<th>`, so the attribute is ignored by every browser. The same meaning
    is carried by `role="rowheader"`, which is valid on `<td>` and leaves the
    shipped appearance alone.
    """
    rows = table.find_all("tr")
    for index, row in enumerate(rows):
        cells = row.find_all(["th", "td"], recursive=False) or row.find_all(["th", "td"])
        for position, cell in enumerate(cells):
            if cell.name != "th" or cell.get("scope"):
                continue
            # The first row heads columns. A header cell further down that
            # opens its row labels that row instead, and the rest of the header
            # cells in a later row still head their column.
            if index == 0:
                cell["scope"] = "col"
            elif position == 0:
                cell["scope"] = "row"
            else:
                cell["scope"] = "col"
    for cell in table.find_all("td"):
        if cell.get("scope") == "row":
            del cell["scope"]
            if not cell.get("role"):
                cell["role"] = "rowheader"
        elif cell.get("scope"):
            del cell["scope"]


def clean_document(html_text):
    soup = BeautifulSoup(html_text, "lxml")
    for wrapper in soup.select(".mw-parser-output"):
        wrapper.unwrap()
    # Modern MediaWiki wraps every heading in a <div class="mw-heading">; left
    # in place, the headings never look like top-level blocks.
    for wrapper in soup.select(".mw-heading"):
        wrapper.unwrap()

    # Maths: keep the rendered image, drop the LaTeX annotation.
    for node in soup.select(".mwe-math-element"):
        img = node.find("img")
        if img:
            node.replace_with(img)
        else:
            node.decompose()

    # Read reference records before dropping MediaWiki's reference wrappers.
    # The old generator flattened each record to plain text, silently throwing
    # away DOI, PubMed and publisher links. Keep only safe HTTP(S) destinations
    # and construct canonical resolver links only when the identifier itself
    # is explicitly present in the source record.
    texts = {}
    for li in soup.select("li[id^=cite_note], ol.references > li, .references > li"):
        if not li.get("id") or li["id"] in texts:
            continue
        text = strip_noise(li.get_text(" ", strip=True))
        if not text:
            continue
        links = []
        for anchor in li.find_all("a", href=True):
            href = anchor.get("href", "").strip()
            if href.startswith("//"):
                href = "https:" + href
            parsed = urllib.parse.urlsplit(href)
            if parsed.scheme not in ("http", "https") or not parsed.netloc:
                continue
            label = strip_noise(anchor.get_text(" ", strip=True)) or parsed.netloc
            item = {"url": href, "label": label}
            if item not in links:
                links.append(item)

        doi_match = re.search(r"\b(10\.\d{4,9}/[^\s<>\"']+)", text, re.I)
        if doi_match:
            doi = doi_match.group(1).rstrip(".,;:)]}")
            doi_url = "https://doi.org/" + urllib.parse.quote(doi, safe="/-._;()")
            if not any(link["url"] == doi_url for link in links):
                links.append({"url": doi_url, "label": "DOI"})

        pmcid = re.search(r"\b(PMC\d{4,})\b", text, re.I)
        if pmcid:
            url = f"https://pmc.ncbi.nlm.nih.gov/articles/{pmcid.group(1).upper()}/"
            if not any(link["url"] == url for link in links):
                links.append({"url": url, "label": "PubMed Central"})
        pmid = re.search(r"\bPMID\s*:?\s*(\d{5,9})\b", text, re.I)
        if pmid:
            url = f"https://pubmed.ncbi.nlm.nih.gov/{pmid.group(1)}/"
            if not any(link["url"] == url for link in links):
                links.append({"url": url, "label": "PubMed"})

        # Separate clear pronunciation/phonetic annotations from sources.
        # This deliberately uses explicit language/IPA signals; ordinary
        # reference records without URLs remain references, not guessed notes.
        has_ipa = bool(re.search(r"[\u0250-\u02af\u02c8\u02cc\u02b0-\u02ff\u1d00-\u1d7f]", text))
        starts_with_transcription = bool(re.match(r"^\s*\^?\s*/", text))
        explicit_pronunciation_note = bool(re.match(
            r"^\s*\^?\s*pronounced\s+(?:variously|as|in\s+(?:Sanskrit|Hindi|English))\b", text, re.I
        ))
        is_note = (starts_with_transcription and has_ipa) or (explicit_pronunciation_note and has_ipa)
        texts[li["id"]] = {"text": clip(text, REF_TEXT_LIMIT), "links": links, "kind": "note" if is_note else "reference"}

    for sel in DROP:
        for node in soup.select(sel):
            node.decompose()

    # Number the citations the way a reader meets them: 1, 2, 3 in the order
    # they appear in the text — after the junk is gone, so a marker inside a
    # navbox cannot take a number.
    def target_of(sup):
        link = sup.find("a", href=re.compile(r"^#cite_(note|ref)"))
        return urllib.parse.unquote(link["href"][1:]) if link and link.get("href") else ""

    sups = soup.select("sup.reference")
    sequence = []
    for sup in sups:
        t = target_of(sup)
        if t and t not in sequence:
            sequence.append(t)

    refs, notes, target_number = [], [], {}
    for target in sequence:
        record = texts.get(target)
        if not record:
            continue
        bucket = notes if record["kind"] == "note" else refs
        bucket.append(record)
        target_number[target] = (record["kind"], len(bucket))
    for lid, record in texts.items():
        if lid in target_number:
            continue
        bucket = notes if record["kind"] == "note" else refs
        bucket.append(record)
        target_number[lid] = (record["kind"], len(bucket))

    # A citation whose target had no readable reference text used to be handed a
    # number past the end of the list, so the reader could click [118] on a page
    # that only listed 117 references and land nowhere. There is nothing to show
    # for such a marker, so it is removed rather than made into a dead link.
    dropped = 0
    # The first marker that cites each entry gets an id (cite-ref-N /
    # cite-note-N) so the reference row can link back to the sentence.
    cited_ids = set()
    for sup in sups:
        target = target_of(sup)
        mapped = target_number.get(target)
        if not mapped:
            dropped += 1
            sup.decompose()
            continue
        kind, n = mapped
        prefix = "note" if kind == "note" else "ref"
        new = soup.new_tag("sup", **{"class": "note-ref" if kind == "note" else "cite"})
        a = soup.new_tag("a", href=f"#{prefix}-{n}")
        if (prefix, n) not in cited_ids:
            cited_ids.add((prefix, n))
            a["id"] = f"cite-{prefix}-{n}"
        a.string = f"[note {n}]" if kind == "note" else f"[{n}]"
        new.append(a)
        sup.replace_with(new)

    # Strip everything not on the allow-list.
    for node in soup.find_all(True):
        if node.name not in KEEP_TAGS:
            node.unwrap()
            continue
        for attr in list(node.attrs):
            if attr.lower() not in KEEP_ATTRS:
                del node.attrs[attr]
        if node.name == "img":
            src = node.get("src", "")
            if src.startswith("//"):
                node["src"] = "https:" + src
            node["loading"] = "lazy"
            node["decoding"] = "async"
        if node.name == "a":
            href = node.get("href", "")
            node.attrs.pop("class", None)
            if href.startswith("/wiki/"):
                # A section link (/wiki/Title#Section) names the article, not
                # a title that contains "#Section": the fragment is dropped
                # here, or the route asked for a page that does not exist.
                target = href[len("/wiki/"):].split("#", 1)[0]
                title = urllib.parse.unquote(target).replace("_", " ")
                if re.match(r"^(File|Special|Help|Category|Portal|Wikipedia|Template|Talk|Draft):", title):
                    node.unwrap()
                    continue
                try:
                    segment = urllib.parse.quote(slug(title))
                except ValueError:
                    # A link whose title has no alphanumerics (a stray currency
                    # symbol, a lone punctuation mark) has no address on this
                    # site. Keep the words, drop the link; never abort the run.
                    node.unwrap()
                    continue
                node["href"] = f"/#/article/{segment}"
            elif href.startswith("#cite"):
                continue
            elif href.startswith("/"):
                node.unwrap()
                continue
            elif href.startswith("http"):
                node["target"] = "_blank"
                node["rel"] = "noopener noreferrer"
            elif href.startswith("#"):
                pass
            else:
                node.unwrap()

    # Tables scroll on their own instead of breaking the column.
    for table in soup.find_all("table"):
        # tabindex="0": a wide table scrolls sideways, and a box that scrolls
        # with no keyboard focus cannot be reached without a mouse
        # (axe: scrollable-region-focusable).
        wrapper = soup.new_tag("div", **{"class": "table-scroll", "tabindex": "0"})
        table.wrap(wrapper)
        normalise_table_headers(table)

    # Wikipedia uses <dl> for a bare list of terms (mission names, synonyms).
    # A definition list with no <dd> is invalid and axe fails it
    # (definition-list), so those become a plain list of terms.
    for dl in soup.find_all("dl"):
        if dl.find("dd") is None:
            box = soup.new_tag("div", **{"class": "term-list"})
            for child in list(dl.contents):
                box.append(child.extract())
            dl.replace_with(box)

    return soup, refs, notes, cited_ids


def revision_dates(title):
    """The article's first and latest revision timestamps, as YYYY-MM-DD.

    The Article structured data needs a publication date. It used to fall back
    to today's date, so every page claimed it was published on the day it was
    last regenerated. These are the source's own dates, which is what the
    comment beside the JSON-LD always said they were.
    """
    dates = {}
    for key, extra in (("published", {"rvdir": "newer"}), ("modified", {})):
        try:
            data = api({"action": "query", "titles": title, "prop": "revisions",
                        "rvprop": "timestamp", "rvlimit": 1, "formatversion": 2, **extra})
            page = (data.get("query", {}).get("pages") or [{}])[0]
            stamp = ((page.get("revisions") or [{}])[0] or {}).get("timestamp")
            if stamp:
                dates[key] = stamp[:10]
        except Exception:
            pass
    return dates


def build(title):
    parsed = api({"action": "parse", "page": title, "redirects": 1,
                  "prop": "text|sections|displaytitle|revid|langlinks",
                  "disableeditsection": 1, "disabletoc": 1})
    if "parse" not in parsed:
        return None
    p = parsed["parse"]
    summary = api({"action": "query", "titles": p["title"], "prop": "extracts|pageimages|description|info",
                   "exintro": 1, "explaintext": 1, "exchars": 500, "piprop": "thumbnail",
                   "pithumbsize": 800, "inprop": "url"})
    page = (summary.get("query", {}).get("pages") or [{}])[0]

    soup, refs, notes, cited_ids = clean_document(p["text"])

    # Sections: level-2 and level-3 headings, with Wikipedia's own numbers.
    sections = [s for s in p.get("sections", []) if s.get("level") in ("2", "3") and not SKIP_SECTIONS.match(s.get("line", ""))]

    blocks = list(soup.children)

    def heading_of(node):
        if getattr(node, "name", None) in ("h2", "h3", "h4"):
            return node
        return None

    lead_html = []
    first = next((i for i, b in enumerate(blocks) if heading_of(b)), len(blocks))
    for b in blocks[:first]:
        lead_html.append(str(b))

    section_html = []
    i = 0
    while i < len(blocks):
        h = heading_of(blocks[i])
        if not h:
            i += 1
            continue
        level = int(h.name[1])
        heading = strip_noise(h.get_text(" ", strip=True))
        content = []
        j = i + 1
        while j < len(blocks):
            nxt = heading_of(blocks[j])
            if nxt and int(nxt.name[1]) <= level:
                break
            content.append(blocks[j])
            j += 1
        body = "".join(str(x) for x in content)
        # Wikipedia's own trailing sections (and its duplicate reference list)
        # are not ours to republish; empty sections are not worth a heading.
        text_only = re.sub(r"<[^>]+>", " ", body)
        if not SKIP_SECTIONS.match(heading) and len(re.sub(r"\s+", " ", text_only).strip()) > 60:
            section_html.append({
                "id": h.get("id", ""),
                "heading": heading,
                "level": level,
                "html": body,
            })
        i = j

    # Give each heading its number from the API where we can match it.
    numbers = {s["anchor"]: s.get("number", "") for s in p.get("sections", [])}
    for sec in section_html:
        sec["number"] = numbers.get(sec["id"], "")

    infobox = None
    infobox_image = None
    raw_infobox = BeautifulSoup(p["text"], "lxml").select_one("table.infobox")
    if raw_infobox:
        # Prefer the image actually embedded in Wikipedia's infobox. The
        # pageimages thumbnail is useful for search cards and social metadata,
        # but it can select a different representative image than the article
        # author placed in the infobox. Keep both roles separate.
        source_img = raw_infobox.select_one("img")
        if source_img:
            source = str(source_img.get("src") or "").strip()
            if source.startswith("//"):
                source = "https:" + source
            elif source.startswith("/"):
                source = "https://en.wikipedia.org" + source
            if source.startswith("https://upload.wikimedia.org/"):
                def image_dimension(value, fallback):
                    try:
                        dimension = int(str(value).strip())
                        return dimension if 1 <= dimension <= 12000 else fallback
                    except (TypeError, ValueError):
                        return fallback
                infobox_image = {
                    "src": source,
                    "srcset": str(source_img.get("srcset") or "").strip(),
                    "width": image_dimension(source_img.get("width"), 640),
                    "height": image_dimension(source_img.get("height"), 480),
                    "alt": strip_noise(source_img.get("alt") or p["title"]),
                }
        facts = []
        for tr in raw_infobox.select("tr"):
            th, td = tr.find("th"), tr.find("td")
            if not th or not td:
                continue
            label = strip_noise(th.get_text(" ", strip=True))
            value = strip_noise(td.get_text(" ", strip=True))
            # An infobox cell carries citation markers, and flattening the cell
            # to text spaced them out: "c. 1475 to present [ 1 ]". A facts panel
            # cannot link a reference, so the marker is removed rather than left
            # looking like a broken citation.
            label = strip_citation_marks(label)
            value = strip_citation_marks(value)
            if not label or not value or len(label) > 60 or len(value) > 300:
                continue
            facts.append((label, value))
            if len(facts) >= 12:
                break
        if facts:
            infobox = facts

    thumb = (page.get("thumbnail") or {}).get("source", "")
    # When the original page has no dedicated infobox image, the pageimages
    # thumbnail remains a safe fallback. Do not replace a source infobox photo
    # with a generic page thumbnail when one is available.
    if not infobox_image and thumb:
        thumb_data = page.get("thumbnail") or {}
        infobox_image = {
            "src": thumb,
            "srcset": "",
            "width": int(thumb_data.get("width") or 640),
            "height": int(thumb_data.get("height") or 480),
            "alt": p["title"],
        }
    lead_text = strip_noise(page.get("extract") or "")

    return {
        "title": p["title"],
        "display": BeautifulSoup(p.get("displaytitle", p["title"]), "lxml").get_text() or p["title"],
        "revid": p.get("revid"),
        **revision_dates(p["title"]),
        "description": page.get("description", ""),
        "leadText": lead_text,
        "thumb": thumb,
        "infoboxImage": infobox_image,
        "infobox": infobox,
        "sections": section_html,
        "leadHtml": "".join(lead_html),
        "refs": refs,
        "notes": notes,
        # (kind, n) of every entry a marker cites — decides the back link.
        "cited": cited_ids,
        "langlinks": [l for l in (p.get("langlinks") or []) if l.get("lang") in
                      ("hi", "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa", "ur")][:8],
        "wikiUrl": f"https://{LANG}.wikipedia.org/wiki/{urllib.parse.quote(slug(p['title']))}",
    }


NAV = """      <nav class="primary-nav" aria-label="Main navigation">
        <a href="/#/explore">Explore</a>
        <a href="/articles/" aria-current="page">Articles</a>
        <a href="/#/topics">Topics</a>
        <a href="/research/">Research</a>
        <a href="/amigo/">Amigo</a>
      </nav>"""

HEAD = """<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>{seoTitle}</title>
  <meta name="description" content="{description}">
  <link rel="canonical" href="{canonical}">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <meta name="theme-color" content="#f4f6fc">
  <meta name="color-scheme" content="light dark">
  <meta property="og:type" content="article">
  <meta property="og:title" content="{seoTitle}">
  <meta property="og:description" content="{description}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:site_name" content="Veridellindo">
  <meta property="og:image" content="{imageUrl}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{seoTitle}">
  <meta name="twitter:description" content="{description}">
  <meta name="twitter:image" content="{imageUrl}">
  <link rel="icon" type="image/png" sizes="48x48" href="/assets/img/brand/favicon-mark-48.png?v={build}">
  <link rel="icon" type="image/png" sizes="96x96" href="/assets/img/brand/favicon-mark-96.png?v={build}">
  <link rel="icon" type="image/png" sizes="192x192" href="/assets/img/brand/favicon-mark-192.png?v={build}">
  <link rel="apple-touch-icon" href="/assets/img/brand/logo-180.png?v={build}">
  <link rel="stylesheet" href="/assets/css/brand-refresh.css?v={build}">
  <link rel="stylesheet" href="/assets/css/reconstruction.css?v={build}">
  <script src="/assets/js/global-theme.js?v={build}" defer></script>
  <script src="/assets/js/image-fallback.js?v={build}"></script>
  <script type="application/ld+json">{jsonld}</script>
</head>
<body class="static-article-page">
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="/" aria-label="Veridellindo home">
        <span class="brand-mark"><img src="/assets/img/brand/logo-vector.svg?v={build}" alt="Veridellindo" width="48" height="48"></span>
        <span><strong>Veridellindo</strong><small>Every answer, with its source.</small></span>
      </a>
{nav}
      <div class="header-tools">
        <form class="header-search" data-wiki-search role="search" aria-label="Search the article library">
          <label class="sr-only" for="wiki-search">Search articles</label>
          <input id="wiki-search" name="q" type="search" placeholder="Search articles" autocomplete="off">
          <button type="submit">Search</button>
        </form>
      </div>
    </div>
  </header>
  <main id="main" class="page-frame static-article-layout" tabindex="-1">
    <nav class="crumbs" aria-label="Breadcrumb">
      <ol><li><a href="/">Home</a></li><li><a href="/articles/">Articles</a></li><li><span aria-current="page">{title}</span></li></ol>
    </nav>
    <div class="article-head">
      <span class="home-kicker">Wikipedia · {lang}.wikipedia.org</span>
      <h1 class="home-title">{title}</h1>
      <p class="home-intro">A complete, source-linked article with illustrations, quick facts and references.</p>
    </div>
    <div class="article-actions">
      <a class="btn btn-primary" href="/#/article/{slug_enc}">Open in Veridellindo</a>
      <a class="btn btn-ghost" href="{wikiUrl}" target="_blank" rel="noopener noreferrer">Read on Wikipedia</a>
    </div>
"""

FOOT = """  </main>
  <footer class="site-footer">
    <div class="footer-main">
      <div class="footer-brand"><img src="/assets/img/brand/logo-96.png?v={build}" alt="" aria-hidden="true" width="34" height="34"><strong>Veridellindo</strong><p>An independent knowledge reader built around public Wikimedia sources.</p></div>
      <div><strong>Discover</strong><a href="/articles/">Article library</a><a href="/topics/">Topics</a><a href="/research/">Research</a></div>
      <div><strong>Tools</strong><a href="/amigo/">Amigo assistant</a><a href="/help/">Help</a><a href="/how-it-works/">How it works</a></div>
      <div><strong>Project</strong><a href="/#/credits">Credits &amp; contributors</a><a href="/#/sources">Sources &amp; attribution</a><a href="/#/privacy">Privacy</a></div>
    </div>
    <div class="footer-legal">
      <p>Wikipedia article text is available under the Creative Commons Attribution-ShareAlike Licence (CC BY-SA 4.0). Wikidata data is released under CC0 1.0. Files on Wikimedia Commons carry their own licence. Veridellindo is independent and is not affiliated with or endorsed by the Wikimedia Foundation.</p>
      <p>The original article, with its edit history, is at <a href="{wikiUrl}" target="_blank" rel="noopener noreferrer">{lang}.wikipedia.org</a>.</p>
      <p>Veridellindo <span id="appVersion">v{version}</span> <span id="appBuild" class="foot-build"></span></p>
    </div>
  </footer>
  <nav class="mobile-nav" aria-label="Mobile navigation">
    <a href="/">Home</a><a href="/articles/" aria-current="page">Articles</a><a href="/topics/">Topics</a><a href="/amigo/">Amigo</a>
  </nav>
{points}</body>
</html>
"""

# Wikimedia serves the same thumbnail from two hosts: upload.wikimedia.org and,
# since 2026, thumb.wikimedia.org. This test used to accept only the first, so
# every page whose lead image came from the second fell back to the brand logo —
# no og:image, no sitemap image, and a card with the site mark instead of the
# picture.
WIKIMEDIA_IMAGE_HOST = re.compile(r"^https://(?:upload|thumb)\.wikimedia\.org/")

# Wikimedia's parser and PageImages APIs append their own analytics query to
# every thumbnail URL — `?utm_source=en.wikipedia.org&utm_campaign=parser&…`.
# That query is not part of the image's identity: it is the API telling
# Wikimedia where the request came from. A published page should not carry it
# (the sitemap already drops it), and it is stripped here wherever a Wikimedia
# media URL is read, so a regeneration writes the plain address.
_MEDIA_QUERY = re.compile(r"((?:https:)?//(?:upload|thumb)\.wikimedia\.org/[^\s\"'<>]*?)\?utm_source=[^\s\"'<>]*")


def strip_media_query(text):
    return _MEDIA_QUERY.sub(r"\1", text)


def article_card_image(meta):
    """Return a useful Wikimedia image for a card, even if PageImages is empty.

    Some pages (notably Artificial intelligence) do not expose a PageImages
    thumbnail although their article body contains photographs. Prefer the
    page's own thumbnail, then its infobox image, then the best photograph
    found in the lead/sections. The branded fallback guarantees a real image
    element rather than an empty rectangle when Wikimedia has no usable media.
    """
    meta = meta or {}
    thumb = str(meta.get("thumb") or "").strip()
    infobox = meta.get("infoboxImage") or {}
    candidates = []
    if thumb:
        candidates.append((10, thumb))
    if infobox.get("src"):
        candidates.append((9, str(infobox["src"])))
    fragments = [meta.get("leadHtml") or ""]
    fragments.extend(section.get("html", "") for section in meta.get("sections") or [])
    for fragment in fragments:
        soup = BeautifulSoup(fragment, "lxml")
        for img in soup.select("img[src]"):
            src = str(img.get("src") or "").strip()
            name = src.split("?", 1)[0].lower()
            if _ICONISH.search(name):
                continue
            if name.endswith((".jpg", ".jpeg", ".webp")):
                score = 7
            elif name.endswith(".png"):
                score = 5
            elif name.endswith(".svg"):
                score = 2
            else:
                score = 1
            candidates.append((score, src))
    ranked = sorted(candidates, key=lambda item: item[0], reverse=True)
    for _, source in ranked:
        source = html.unescape(source).replace("&amp;", "&")
        if source.startswith("//"):
            source = "https:" + source
        elif source.startswith("/"):
            source = "https://upload.wikimedia.org" + source
        if WIKIMEDIA_IMAGE_HOST.match(source):
            return strip_media_query(source)
    return f"{ORIGIN}/assets/img/brand/logo-192.png?v={BUILD}"


def related_card(title, article_map=None):
    """Render a related article as a visual, responsive image card."""
    meta = (article_map or {}).get(title) or {}
    thumb = article_card_image(meta)
    summary = (meta.get("description") or meta.get("leadText") or "").strip()
    summary = summary[:150]
    counts = []
    if meta.get("sections"):
        counts.append(f'{len(meta["sections"])} sections')
    if meta.get("refs"):
        counts.append(f'{len(meta["refs"])} references')
    details = " · ".join(counts)
    return (
        f'        <a class="article-card" href="/articles/{urllib.parse.quote(slug(title))}/">'
        f'<span class="article-card-media"><img src="{html.escape(thumb, quote=True)}" '
        f'alt="{html.escape(title, quote=True)}" width="640" height="360" loading="lazy" decoding="async"></span>'
        f'<span class="article-card-body"><strong>{html.escape(title)}</strong>'
        f'<span class="article-card-extract">{html.escape(summary)}</span>'
        f'<span class="article-card-meta">{html.escape(details or "Read the full article")}</span>'
        f'</span></a>\n'
    )


def date_fields(art):
    """The Article dates, and only the ones actually known.

    Google asks for a publication date; a wrong one is worse than a missing
    one, so an article whose source revision timestamp was never read simply
    carries no date fields.
    """
    published = art.get("published") or art.get("modified")
    modified = art.get("modified") or art.get("published")
    fields = {}
    if published:
        fields["datePublished"] = published
    if modified:
        fields["dateModified"] = modified
    return fields


# A page title is "<name> — <description> | Veridellindo" and scripts/health-check.mjs
# fails a page whose <title> is outside 10–70 characters. The Wikidata
# description is used as the descriptive half where it fits; these nine do not,
# so the shorter wording is kept here. The suffix is written into <title>,
# og:title and twitter:title together — the 7.1.49 release wrote the descriptive
# titles into the HTML by hand, and a regeneration from this script would have
# put the bare "Name — Veridellindo" back.
TITLE_SUFFIX = {
    "Ayurveda": "Pseudoscientific alternative medicine",
    "Climate change": "Human-caused warming of Earth",
    "Indian independence movement": "Anti-colonial movement",
    "Mahatma Gandhi": "Indian independence leader (1869–1948)",
    "Periodic table": "Tabular arrangement of the elements",
    "Photosynthesis": "Turning light into chemical energy",
    "Solar System": "The Sun and the objects that orbit it",
    "Unified Payments Interface": "Instant payment system",
    "World Wide Web": "Hypertext system on the Internet",
}
TITLE_MAX = 70


def seo_title(art):
    """The <title>, og:title and twitter:title value for an article page."""
    name = art["title"]
    suffix = TITLE_SUFFIX.get(name) or (art.get("description") or "").strip()
    title = f"{name} — {suffix} | Veridellindo" if suffix else f"{name} | Veridellindo"
    if len(title) > TITLE_MAX:
        title = f"{name} | Veridellindo"
    return title


def page_html(art, related, article_map=None):
    canonical = f"{ORIGIN}/articles/{slug(art['title'])}/"
    # A one-line Wikidata description is too thin to be a search snippet — a
    # 35-character "Mauryan emperor from 269 to 232 BCE" tells a search engine
    # almost nothing. Anything under ~70 characters gets the lead sentence
    # appended, so the snippet reads as a sentence and still says what the page
    # is. The description is written to the meta tag, og:description and the
    # Article JSON-LD, so all three always agree.
    description = (art["description"] or "").strip()
    if len(description) < 70:
        lead_text = re.sub(r"\s+", " ", strip_noise(art["leadText"] or "")).strip()
        description = (f"{description.rstrip('.')}. {lead_text}" if description else lead_text)
    description = clip(description, 155)
    image_url = article_card_image(art)
    jsonld = json.dumps({
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": art["title"],
        # The lead picture, which is what a rich result needs and what the page
        # already shows as its og:image.
        "image": image_url,
        "description": description,
        "url": canonical,
        "inLanguage": LANG,
        "isBasedOn": art["wikiUrl"],
        "license": "https://creativecommons.org/licenses/by-sa/4.0/",
        # Google will not show an Article rich result without an author and a
        # publication date. The source's own revision timestamp is the honest
        # date for "when this text was last updated at the source".
        "author": {"@type": "Organization", "name": "Veridellindo", "url": ORIGIN + "/"},
        "publisher": {"@type": "Organization", "name": "Veridellindo", "url": ORIGIN + "/"},
        **date_fields(art),
        "isAccessibleForFree": True,
    }, ensure_ascii=False)

    lead = html.escape(lead_summary(art["leadText"], 320))
    out = [HEAD.format(
        title=html.escape(art["title"]),
        seoTitle=html.escape(seo_title(art)),
        description=html.escape(description),
        canonical=canonical,
        nav=NAV,
        lang=LANG,
        lead=lead,
        slug_enc=urllib.parse.quote(slug(art["title"])),
        title_enc=urllib.parse.quote(art["title"]),
        wikiUrl=art["wikiUrl"],
        jsonld=jsonld,
        imageUrl=html.escape(image_url, quote=True),
        version=VERSION,
        build=BUILD,
    )]

    out.append('    <nav class="wiki-tabs" aria-label="Article sections">\n'
               '      <a class="on" href="#article-content" aria-current="page">Article</a>\n'
               '      <a href="#references">References</a>\n'
               '    </nav>\n')
    out.append('    <div class="article-grid rail-open">\n')
    out.append('      <div class="panel">\n')
    out.append(f'        <div class="prose" id="article-content">\n')

    infobox_image = art.get("infoboxImage") or ({} if not art.get("thumb") else {
        "src": art["thumb"], "srcset": "", "width": 640, "height": 480,
        "alt": art["title"],
    })
    if art["infobox"] or infobox_image:
        out.append('        <aside class="infobox" aria-label="Article facts">\n')
        if infobox_image.get("src"):
            srcset = f' srcset="{html.escape(infobox_image["srcset"], quote=True)}"' if infobox_image.get("srcset") else ""
            width = int(infobox_image.get("width") or 640)
            height = int(infobox_image.get("height") or 480)
            alt = infobox_image.get("alt") or art["title"]
            out.append(f'          <figure class="infobox-image">\n'
                       f'            <img src="{html.escape(infobox_image["src"], quote=True)}"{srcset} alt="{html.escape(alt, quote=True)}" width="{width}" height="{height}" loading="eager" fetchpriority="high" decoding="async">\n'
                       f'            <figcaption>{html.escape(art["title"])}</figcaption>\n'
                       f'          </figure>\n')
        if art["infobox"]:
            rows = "\n".join(
                f'            <div class="row"><dt>{html.escape(k)}</dt><dd>{html.escape(v)}</dd></div>'
                for k, v in art["infobox"])
            out.append(f'          <div class="factbox">\n'
                       f'            <h2>Quick facts</h2>\n'
                       f'            <dl>\n{rows}\n            </dl>\n          </div>\n')
        out.append('        </aside>\n')

    out.append(f'        {art["leadHtml"]}\n')

    for sec in art["sections"]:
        # The number belongs in the contents list, not in the heading: a
        # Wikipedia article's h2 reads "Historical background", and the "1" a
        # reader sees is the one beside it in the contents.
        out.append(f'<h2 id="{html.escape(sec["id"])}">{html.escape(sec["heading"])}</h2>\n')
        out.append(sec["html"] + "\n")

    out.append('        </div>\n')

    cited_ids = art.get("cited") or set()

    def reference_markup(record, element_id):
        # Only the resolver links this script builds from an identifier that is
        # explicitly present in the record: DOI, PubMed, PubMed Central. The
        # scraped anchors are the citation's own inline links, with the article
        # title as the label — printing all of them put 278 link runs into one
        # page and tripled its height, and the code's own note above says the
        # resolver links are the ones that belong here.
        resolver = {"DOI", "PubMed", "PubMed Central"}
        links = " ".join(
            f'<a href="{html.escape(link["url"], quote=True)}" target="_blank" rel="noopener noreferrer">{html.escape(link["label"])}</a>'
            for link in record.get("links", []) if link.get("label") in resolver
        )
        suffix = f' <span class="reference-links">{links}</span>' if links else ""
        # The number is real text, not a CSS counter: a counter scoped to the
        # wrong ancestor printed 0 on every entry and a screen reader never
        # hears generated content. The badge is span.ref-num in the list CSS.
        prefix, _, number = element_id.partition("-")
        back = ""
        if (prefix, int(number)) in cited_ids:
            back = (f' <a class="ref-back" href="#cite-{prefix}-{number}" '
                    f'aria-label="Back to citation {number}">\u21a9</a>')
        return (f'          <li id="{html.escape(element_id, quote=True)}" role="listitem">'
                f'<span class="ref-num">{number}</span>'
                f'<span class="ref-text">{html.escape(record["text"])}{suffix}{back}</span></li>')

    if art["refs"]:
        shown = art["refs"][:MAX_REFS]
        lis = "\n".join(reference_markup(record, f"ref-{i+1}") for i, record in enumerate(shown))
        more = ""
        if len(art["refs"]) > MAX_REFS:
            more = (f'          <p class="src-credit">Showing the first {MAX_REFS} of {len(art["refs"])} references. '
                    f'The complete list is at <a href="{art["wikiUrl"]}" target="_blank" rel="noopener noreferrer">{LANG}.wikipedia.org</a>.</p>\n')
        out.append(f'        <section class="sec" id="references" aria-labelledby="references-heading">\n'
                   f'          <div class="sec-head"><h2 id="references-heading">References</h2><span class="more">{len(art["refs"])}</span></div>\n'
                   f'          <ol class="reference-list" role="list">\n{lis}\n          </ol>\n{more}        </section>\n')
    else:
        out.append('        <section class="sec" id="references">\n'
                   '          <div class="sec-head"><h2>References</h2><span class="more">0</span></div>\n'
                   '          <p class="src-credit">No structured reference records were returned for this page. See the original article for its complete reference list.</p>\n'
                   f'          <p><a href="{html.escape(art["wikiUrl"], quote=True)}" target="_blank" rel="noopener noreferrer">Open the original reference list</a></p>\n'
                   '        </section>\n')

    if art.get("notes"):
        note_items = "\n".join(reference_markup(record, f"note-{i+1}") for i, record in enumerate(art["notes"]))
        out.append(f'        <section class="sec" id="notes" aria-labelledby="notes-heading">\n'
                   f'          <div class="sec-head"><h2 id="notes-heading">Notes</h2><span class="more">{len(art["notes"])}</span></div>\n'
                   f'          <ol class="reference-list note-list" role="list">\n{note_items}\n          </ol>\n'
                   f'        </section>\n')

    out.append('        <section class="sec" id="article-sources">\n'
               '          <div class="sec-head"><h2>Source and attribution</h2></div>\n'
               f'          <p>Article text is adapted from <a href="{html.escape(art["wikiUrl"], quote=True)}" target="_blank" rel="noopener noreferrer">{LANG}.wikipedia.org</a> under CC BY-SA 4.0.</p>\n'
               '        </section>\n')
    out.append('      </div>\n')

    toc = ['      <details class="toc-rail" open>\n'
           f'        <summary class="toc-summary"><span>Contents</span><small>{len(art["sections"])} sections</small></summary>\n'
           '        <nav class="toc" aria-label="Contents">\n          <h3>Contents</h3>\n'
           '          <a href="#article-content">Introduction</a>\n']
    for sec in art["sections"]:
        cls = ' class="lvl3"' if sec["level"] == 3 else ""
        num = f'{sec["number"]} ' if sec["number"] else ""
        toc.append(f'          <a href="#{html.escape(sec["id"])}"{cls}>{html.escape(num + sec["heading"])}</a>\n')
    toc.append('          <a href="#references">References</a>\n')
    if art.get("notes"):
        toc.append('          <a href="#notes">Notes</a>\n')
    toc.append('          <a href="#article-sources">Source and attribution</a>\n'
               '        </nav>\n      </details>\n')
    out.append("".join(toc))
    page_tool_links = '<li><a href="#references">References</a></li>'
    if art.get("notes"):
        page_tool_links += '<li><a href="#notes">Notes</a></li>'
    page_tool_links += '<li><a href="#article-sources">Source and attribution</a></li>'
    out.append('      <aside class="page-tools" aria-label="Page tools">\n'
               '        <h2>Page tools</h2>\n'
               f'        <ul>{page_tool_links}</ul>\n'
               f'        <p class="tools-note">Article text is from <a href="{html.escape(art["wikiUrl"], quote=True)}" target="_blank" rel="noopener noreferrer">{LANG}.wikipedia.org</a>. Veridellindo provides the reading frame.</p>\n'
               '      </aside>\n')
    out.append('    </div>\n')

    if related:
        cards = "".join(related_card(r, article_map) for r in related)
        out.append(f'    <section class="sec">\n'
                   f'      <div class="sec-head"><h2>Related topics</h2></div>\n'
                   f'      <div class="grid">\n{cards}      </div>\n    </section>\n')

    if art["langlinks"]:
        pills = "".join(
            f'<a class="pill" href="{pill_href(l.get("title", ""), l["lang"])}">{l["lang"].upper()}</a>'
            for l in art["langlinks"])
        out.append(f'    <div class="langbar"><div class="langbar-inner"><span>Also available in:</span>'
                   f'<div class="pill-row">{pills}</div></div></div>\n')

    out.append(FOOT.format(wikiUrl=art["wikiUrl"], lang=LANG, version=VERSION, points=POINTS_SCRIPT, build=BUILD))
    return strip_media_query(prune_broken_anchors(ensure_image_alt("".join(out), art["title"])))


# ── every picture says what it shows ──────────────────────────────────────
# Wikipedia's parsed HTML leaves alt off most figures; the caption beside the
# picture is what describes it. Each <img> without alt takes the caption of its
# own block, and a diagram that only redraws a table is marked decorative.

_CAPTION = re.compile(r'<div[^>]*class="[^"]*thumbcaption[^"]*"[^>]*>(.*?)</div>'
                      r'|<figcaption[^>]*>(.*?)</figcaption>', re.S | re.I)
_IMG_TAG = re.compile(r'<img\b[^>]*>', re.I)


def _plain(markup):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", markup))).strip()


def _shorten(text, limit=110):
    if len(text) <= limit:
        return text
    cut = text[:limit]
    return (cut[:cut.rfind(" ")] if " " in cut else cut).rstrip(" ,.;:—-") + "…"



def prune_broken_anchors(body_html):
    """Drop href="#x" links whose target id is not on the page.

    Wikipedia content carries intra-page anchors such as #Check. The section ids
    are regenerated here, so those anchors point at nothing and the health check
    rightly fails. The link text is kept; only the dead href is removed.
    """
    soup = BeautifulSoup(body_html, "lxml")
    ids = {el.get("id") for el in soup.find_all(id=True)}
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if href.startswith("#") and len(href) > 1 and href[1:] not in ids:
            a.unwrap()
    return str(soup)


_EMPTY_ALT = re.compile(r"(?<=\s)alt\s*=\s*([\x22\x27])\s*\1", re.I)
_HEADING = re.compile(r"<h[23][^>]*>(.*?)</h[23]>", re.S | re.I)


def _heading_before(markup, pos):
    """The section heading a picture sits under, without its numbering."""
    heads = _HEADING.findall(markup[:pos])
    if not heads:
        return ""
    text = _plain(heads[-1])
    m = re.match(r"^(\d+(\.\d+)*)\.?\s+(?=\S)", text)
    if m and ("." in m.group(1) or len(m.group(1)) <= 2):
        text = text[m.end():]
    return text


def ensure_image_alt(markup, title):
    """Give every picture a non-empty alt.

    Bing Webmaster Tools flags an <img> whose alt is missing *or empty*, so a
    bare alt="" counts as a defect even though it is valid HTML. Each picture
    takes its own caption when one is near, else the section heading it sits
    under, else the article title — never nothing.
    """
    captions = [(m.start(), m.end(), _plain(m.group(1) or m.group(2) or "")) for m in _CAPTION.finditer(markup)]
    captions = [c for c in captions if c[2]]

    def fix(m):
        tag = m.group(0)
        if re.search(r"\salt\s*=", tag, re.I) and not _EMPTY_ALT.search(tag):
            return tag
        after = [c for c in captions if c[0] >= m.end()]
        before = [c for c in captions if c[1] <= m.start()]
        caption = ""
        # A caption belongs to a picture only if no other picture, table or
        # heading sits between them: otherwise a picture deep in one section
        # borrowed the caption of a figure two blocks further down.
        if after and after[0][0] - m.end() < 600:
            gap = markup[m.end():after[0][0]]
            if not re.search(r"<h[23]|</table>|<img\b", gap, re.I):
                caption = after[0][2]
        if not caption and before and m.start() - before[-1][1] < 400:
            gap = markup[before[-1][1]:m.start()]
            if "</figure>" not in gap and not re.search(r"<h[23]|<img\b", gap, re.I):
                caption = before[-1][2]
        if not caption:
            heading = _heading_before(markup, m.start())
            caption = f"{title}: {heading}" if heading else title
        caption = caption or title
        closing = " />" if tag.endswith("/>") else ">"
        body = tag[:-2].rstrip() if tag.endswith("/>") else tag[:-1].rstrip()
        value = html.escape(_shorten(caption), quote=True)
        if _EMPTY_ALT.search(body):
            return _EMPTY_ALT.sub(lambda _: f'alt="{value}"', body, count=1) + closing
        return f'{body} alt="{value}"{closing}'

    return _IMG_TAG.sub(fix, markup)


# ── one picture, one place ────────────────────────────────────────────────
# Wikipedia's galleries and thumbs can repeat the same file, and a repeated
# picture is the thing a reader notices first. Every generated page is
# deduped by file name before it is written: the first occurrence stays
# where Wikipedia put it, the later copies (and their empty gallery cells)
# are dropped. Small repeated icons — chess pieces, map pins — are left
# alone, because there they are the diagram.

_IMG_FILE = re.compile(r"/thumb/[0-9a-f]/[0-9a-f]{2}/([^/]+)/", re.I)
_ICONISH = re.compile(r"(chess_|chessboard|red_pog|blue_pog|symbol|_icon|flag_|commons-logo|edit-ltr)", re.I)


def _file_key(src):
    src = (src or "").split("?")[0]
    m = _IMG_FILE.search(src)
    return (m.group(1) if m else src.split("/")[-1]).lower()


# BeautifulSoup's html.parser lowercases every attribute name it reads, and SVG
# is case-sensitive: `viewBox` and `linearGradient` are not `viewbox` and
# `lineargradient`. A page round-tripped through it lost the brand mark's
# gradient and its scaling. These names are put back after serialisation.
SVG_CASE = {
    "viewbox": "viewBox",
    "lineargradient": "linearGradient",
    "radialgradient": "radialGradient",
    "clippath": "clipPath",
    "preserveaspectratio": "preserveAspectRatio",
    "gradientunits": "gradientUnits",
    "gradienttransform": "gradientTransform",
    "patternunits": "patternUnits",
    "patterncontentunits": "patternContentUnits",
    "patterntransform": "patternTransform",
    "clippathunits": "clipPathUnits",
    "textlength": "textLength",
    "markerwidth": "markerWidth",
    "markerheight": "markerHeight",
    "markerunits": "markerUnits",
    "refx": "refX",
    "refy": "refY",
    "attributename": "attributeName",
    "attributetype": "attributeType",
    "basefrequency": "baseFrequency",
    "stddeviation": "stdDeviation",
    "spreadmethod": "spreadMethod",
    "startoffset": "startOffset",
    "pathlength": "pathLength",
}

# A tag or attribute name sits after `<`, `/` or a space and before `=`, a
# space, `/` or `>`. Only names in SVG_CASE are rewritten, so ordinary HTML
# attributes pass through untouched.
_SVG_NAME = re.compile(r"(?<=[</\s])([A-Za-z][A-Za-z0-9]*)(?==|[\s/>])")


def restore_svg_case(markup):
    """Put the camel case back into SVG tag and attribute names."""
    return _SVG_NAME.sub(lambda m: SVG_CASE.get(m.group(1).lower(), m.group(1)), markup)


def dedupe_images(html_text):
    soup = BeautifulSoup(html_text, "html.parser")
    seen = set()
    for img in list(soup.find_all("img")):
        if img.attrs is None or img.parent is None:
            continue
        key = _file_key(img.get("src"))
        if not key or _ICONISH.search(key):
            continue
        if key in seen:
            block = (img.find_parent("li", class_="gallerybox")
                     or img.find_parent("figure")
                     or img.find_parent("div", class_="thumb"))
            if block is not None:
                block.decompose()
            else:
                img.decompose()
        else:
            seen.add(key)
    # Wikipedia bodies reuse ids (a figure caption called "Caption" on more
    # than one figure, for example). A document may only carry one of each, so
    # the first keeps the id and later copies drop it: an in-page link then
    # lands on the first, which is what the source intends anyway.
    seen_ids = set()
    for node in soup.find_all(attrs={"id": True}):
        value = node.get("id")
        if value in seen_ids:
            del node["id"]
        else:
            seen_ids.add(value)
    return restore_svg_case(str(soup))


def balance_wrappers(text, path):
    """Close any <div> the source markup left open, before </main>.

    Two articles (Photosynthesis, Indian independence movement) came out of a
    run with one to three unclosed <div> wrappers, because Wikipedia's own HTML
    for them is unbalanced and the cleanup passes string-edit rather than
    re-serialise. A browser recovers from that; the article-frame script does
    not, so those two pages were left unframed and failed their structure
    tests. Closing the wrappers at the end of <main> is the same recovery a
    parser makes, and it is reported rather than done silently.
    """
    opens = len(re.findall(r"<div\b", text))
    closes = len(re.findall(r"</div>", text))
    missing = opens - closes
    if missing <= 0:
        return text
    close_at = text.rfind("</main>")
    if close_at < 0:
        return text
    print(f"  · {path}: closed {missing} unclosed <div> wrapper(s) before </main>")
    return text[:close_at] + ("</div>" * missing) + text[close_at:]


def write_page(path, text):
    """Render the page first, then write it in one move.

    The old code opened the destination for writing and formatted the template
    inside the `write` call. A template error therefore left a zero-byte page
    behind — which is how one run of this script emptied
    articles/Chandrayaan-3/index.html before it raised.
    """
    text = balance_wrappers(text, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = f"{path}.tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        fh.write(text)
    os.replace(tmp, path)


def main():
    built = {}
    for i, topic in enumerate(TOPICS):
        try:
            art = build(topic)
        except Exception as exc:  # noqa: BLE001
            print(f"  ! {topic}: {exc}")
            continue
        if not art:
            print(f"  ! {topic}: no article")
            continue
        built[art["title"]] = art
        print(f"  · {topic}: {len(art['sections'])} sections, {len(art['refs'])} refs, {len(art['notes'])} notes, infobox={bool(art['infobox'])}")
        time.sleep(0.4)

    titles = list(built)
    for title, art in built.items():
        related = related_titles(title, titles)
        out_dir = os.path.join(ROOT, "articles", slug(title))
        write_page(os.path.join(out_dir, "index.html"), dedupe_images(page_html(art, related, built)))
    print(f"wrote {len(built)} article pages")

    # A run that could not read some topics must not rewrite the index: it would
    # replace every card, and every link into the pages, with the ones it managed
    # to build — silently, with exit code 0. The pages it did build are written;
    # the index and the sitemap wait for a complete run.
    missing = [topic for topic in TOPICS if slug(topic) not in {slug(t) for t in built}]
    if missing:
        print(f"  ! incomplete run — {len(built)} of {len(TOPICS)} topics; "
              f"articles/index.html and sitemap.xml left as they are")
        print("    missing: " + ", ".join(missing))
        sys.exit(1)

    # sitemap.xml belongs to scripts/gen-sitemap.mjs: it discovers every page
    # that exists, dates each one from git and classifies it. This script used
    # to write its own copy — every URL weekly/0.7, no <lastmod> — which threw
    # all of that away the moment the articles were rebuilt. Delegate instead.
    sitemap_js = os.path.join(ROOT, "scripts", "gen-sitemap.mjs")
    if shutil.which("node") and os.path.exists(sitemap_js):
        proc = subprocess.run(["node", sitemap_js], cwd=ROOT, capture_output=True, text=True)
        if proc.returncode == 0:
            print("sitemap.xml refreshed by scripts/gen-sitemap.mjs")
        else:
            # A stale sitemap used to ship while the operator was told it had
            # been refreshed.
            print("  ! sitemap.xml was NOT refreshed:")
            print((proc.stderr or proc.stdout or "").strip())
            return 1
    else:
        print("  ! node not found — run `node scripts/gen-sitemap.mjs` to refresh sitemap.xml")

    # A crawlable, image-led library using the same visual system as the home page.
    def library_card(index, title):
        article = built[title]
        category_keys, category_label = library_categories(title)
        summary = article["description"] or article["leadText"]
        featured = ' data-featured="true"' if index == 0 else ""
        return (
            f'      <a class="article-card" href="/articles/{urllib.parse.quote(slug(title))}/" '
            f'data-category="{html.escape(" ".join(category_keys), quote=True)}" '
            f'data-search="{html.escape((title + " " + summary).lower(), quote=True)}"{featured}>'
            f'<span class="article-card-media"><img src="{html.escape(article_card_image(article), quote=True)}" '
            f'alt="{html.escape(title, quote=True)}" width="640" height="360" loading="lazy" decoding="async"></span>'
            f'<span class="article-card-body"><span class="article-card-category">{html.escape(category_label)}</span>'
            f'<strong>{html.escape(title)}</strong>'
            f'<span class="article-card-extract">{html.escape(summary[:170])}</span>'
            f'<span class="article-card-meta">{len(article["sections"])} sections · {len(article["refs"])} references</span>'
            f'</span></a>' + chr(10)
        )

    cards = "".join(library_card(index, title) for index, title in enumerate(titles))

    index = f"""<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>Articles — Veridellindo</title>
  <meta name="description" content="Explore Veridellindo's curated, illustrated, source-linked articles and open the complete reading experience.">
  <link rel="canonical" href="{ORIGIN}/articles/">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <meta name="theme-color" content="#f4f6fc">
  <meta name="color-scheme" content="light dark">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Articles — Veridellindo">
  <meta property="og:description" content="Illustrated, source-linked articles across science, history, technology and the world around us.">
  <meta property="og:url" content="{ORIGIN}/articles/">
  <meta property="og:site_name" content="Veridellindo">
  <meta property="og:image" content="{ORIGIN}/assets/img/brand/social-card.png?v={BUILD}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="{ORIGIN}/assets/img/brand/social-card.png?v={BUILD}">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="icon" type="image/png" sizes="48x48" href="/assets/img/brand/favicon-mark-48.png?v={BUILD}">
  <link rel="apple-touch-icon" href="/assets/img/brand/logo-180.png?v={BUILD}">
  <link rel="stylesheet" href="/assets/css/brand-refresh.css?v={BUILD}">
  <link rel="stylesheet" href="/assets/css/reconstruction.css?v={BUILD}">
  <script src="/assets/js/global-theme.js?v={BUILD}" defer></script>
  <script src="/assets/js/article-library.js?v={VERSION}" defer></script>
  <script type="application/ld+json">{{"@context":"https://schema.org","@type":"CollectionPage","name":"Articles — Veridellindo","url":"{ORIGIN}/articles/"}}</script>
</head>
<body class="article-library-page">
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="/" aria-label="Veridellindo home">
        <span class="brand-mark"><img src="/assets/img/brand/logo-vector.svg?v={BUILD}" alt="Veridellindo" width="48" height="48"></span>
        <span><strong>Veridellindo</strong><small>Every answer, with its source.</small></span>
      </a>
      <nav class="primary-nav" aria-label="Main navigation">
        <a href="/#/explore">Explore</a><a href="/articles/" aria-current="page">Articles</a>
        <a href="/#/topics">Topics</a><a href="/research/">Research</a><a href="/amigo/">Amigo</a>
      </nav>
      <div class="header-tools"><a class="header-tool-link" href="/amigo/">Ask Amigo</a></div>
    </div>
  </header>
  <main id="main" class="page-frame article-library-layout" tabindex="-1">
    <section class="article-library-intro">
      <div class="home-kicker">{len(titles)} curated articles · Illustrated and source-linked</div>
      <h1 class="home-title">The article library.<br><span>Knowledge, beautifully organised.</span></h1>
      <p class="home-intro">Browse a growing collection across science, history, technology and culture. Every article opens in Veridellindo's complete reading experience, with references and related topics.</p>
      <div class="article-library-actions">
        <a class="primary-button" href="/#/search">Search all Wikipedia articles</a>
        <a class="secondary-button" href="/#/explore">Back to explore</a>
      </div>
    </section>
    <div class="section-heading library-section-heading"><h2>Explore all articles</h2><small>{len(titles)} illustrated guides</small></div>
    <section class="library-controls" aria-label="Find an article">
      <label class="library-search" for="librarySearch">
        <span>Search this collection</span>
        <input id="librarySearch" type="search" placeholder="Try “space”, “India” or “DNA”" autocomplete="off">
      </label>
      <div class="library-filter-wrap">
        <span class="library-filter-label">Browse by subject</span>
        <div class="library-filters" role="group" aria-label="Filter articles by subject">
          <button type="button" class="library-filter is-active" data-library-filter="all" aria-pressed="true">All topics</button>
          <button type="button" class="library-filter" data-library-filter="science" aria-pressed="false">Science</button>
          <button type="button" class="library-filter" data-library-filter="history" aria-pressed="false">History</button>
          <button type="button" class="library-filter" data-library-filter="technology" aria-pressed="false">Technology</button>
          <button type="button" class="library-filter" data-library-filter="culture" aria-pressed="false">Culture</button>
          <button type="button" class="library-filter" data-library-filter="india" aria-pressed="false">India</button>
          <button type="button" class="library-filter" data-library-filter="nature" aria-pressed="false">Nature</button>
          <button type="button" class="library-filter" data-library-filter="space" aria-pressed="false">Space</button>
        </div>
      </div>
      <p class="library-count" id="libraryCount" role="status" aria-live="polite">Showing {len(titles)} of {len(titles)} articles</p>
    </section>
    <p class="library-empty" id="libraryEmpty" hidden>No articles match that search. Try another word or choose “All topics”.</p>
    <div class="article-grid-cards library-grid">
{cards}    </div>
  </main>
  <footer class="site-footer">
    <div class="footer-main">
      <div class="footer-brand"><img src="/assets/img/brand/logo-96.png?v={BUILD}" alt="" aria-hidden="true" width="34" height="34"><strong>Veridellindo</strong><p>An independent knowledge reader built around public Wikimedia sources.</p></div>
      <div><strong>Discover</strong><a href="/articles/">Article library</a><a href="/topics/">Topics</a><a href="/research/">Research</a></div>
      <div><strong>Tools</strong><a href="/amigo/">Amigo assistant</a><a href="/help/">Help</a><a href="/how-it-works/">How it works</a></div>
      <div><strong>Project</strong><a href="/#/credits">Credits &amp; contributors</a><a href="/#/sources">Sources &amp; attribution</a><a href="/#/privacy">Privacy</a></div>
    </div>
    <div class="footer-legal">
      <p>Wikipedia article text is available under the Creative Commons Attribution-ShareAlike Licence (CC BY-SA 4.0). Wikidata data is released under CC0 1.0. Veridellindo is independent and is not affiliated with the Wikimedia Foundation.</p>
      <p>Veridellindo <span id="appVersion">v{VERSION}</span> <span id="appBuild" class="foot-build"></span></p>
    </div>
  </footer>
  <nav class="mobile-nav" aria-label="Mobile navigation">
    <a href="/">Home</a><a href="/articles/" aria-current="page">Articles</a><a href="/topics/">Topics</a><a href="/amigo/">Amigo</a>
  </nav>
</body>
</html>
"""
    write_page(os.path.join(ROOT, "articles", "index.html"), index)
    print("articles/index.html written")


if __name__ == "__main__":
    main()
