/* Veridellindo — the article view.
 *
 * Opening an article does not drop the reader into a Wikipedia page. It opens
 * the Veridellindo breakdown first — the same architecture the Ask view uses:
 *
 *   Breakdown     evidence, the definition, key points, numbered topic blocks
 *                 (short, extendable), facts, sources, method, feedback
 *   Full article  the complete text, re-set in the reading layout with a
 *                 sticky table of contents and the infobox as a factbox
 *   Markdown      the whole thing as Markdown you can copy or download
 *
 * A language bar offers the same topic in the other languages Wikipedia has it
 * in, so the answer is one tap away in the reader's own language.
 */

import { el, clamp, esc, cleanUrl, prefersReducedMotion } from '../ui.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { clean, wordCount, proseText, splitArticle, paragraphsToPoints, fileKeyOf } from '../parse.js';
import { composeAnswer, factsFromInfobox } from '../answer.js';
import { articleToMarkdown } from '../markdown.js';
import {
  factsBox, sourcesGroup, feedback, referencesBlock, markdownActions,
  methodNote,
} from '../answerui.js';
import { sectionHead, card, errorBox, emptyState, toast, breadcrumbs } from '../components.js';
import { mountOpenSources } from './library.js';
import { articleHref, searchHref } from '../router.js';
import { updateRouteMetadata, setArticleStructuredData, markContentLang, pathFor } from '../meta.js';
import { CONTENT_LANGS } from '../config.js';
import { offerFullerTranslation } from '../translate.js';
import { translatePanel } from '../article-translate.js';

const PROJECT_NAMES = {
  wikipedia: 'Wikipedia', wikiquote: 'Wikiquote', wikisource: 'Wikisource',
  wikinews: 'Wikinews', wikibooks: 'Wikibooks', wikiversity: 'Wikiversity',
  wikivoyage: 'Wikivoyage', wiktionary: 'Wiktionary',
};

export async function renderArticle(ctx, route) {
  const title = (route.params.title || '').replace(/_/g, ' ').trim();
  const wrap = el('div', { class: 'wrap' });

  if (!title) {
    wrap.append(emptyState({
      iconName: 'book', title: t('notFound'), body: t('notFoundBody'),
      cta: t('goHome'), ctaHref: '#/',
    }));
    return wrap;
  }

  const mount = el('div');
  mount.append(el('div', { class: 'state', html: `<span class="spinner" aria-hidden="true"></span><p>${esc(t('loading'))}</p>` }));
  wrap.append(mount);

  const state = {
    lang: route.query?.lang || ctx.state.contentLang,
    project: route.query?.project || 'wikipedia',
    data: null,
    root: null,
  };
  // Re-arm this page. Called once now, and again by the router if the reader
  // comes back to it from the cache — the node is the same, but the header
  // hooks it needs are per-visit.
  const arm = () => {
    ctx.optionsChanged = () => { if (state.root) repaintFull(ctx, state); };
    ctx.toggleToc = () => toggleToc(state);
  };
  arm();
  ctx.viewRestore = arm;
  ctx.onCleanup(() => { ctx.optionsChanged = () => {}; ctx.toggleToc = null; });

  build(ctx, mount, state, title);
  return wrap;
}

async function build(ctx, mount, state, title, retry = 0) {
  try {
    // The article body and its lead picture come from two different API
    // modules, so ask for both at once rather than one after the other.
    const [data, lead] = await Promise.all([
      ctx.api.article(state.lang, title, { project: state.project }),
      ctx.api.pageImage(state.lang, title, { project: state.project }).catch(() => null),
    ]);
    // The reader may have navigated away while this was in flight. Painting
    // into a detached node would throw away their new page and record a
    // history entry for a visit they never made.
    if (!mount.isConnected) return;
    state.data = data;
    state.leadImage = lead;
    ctx.api.revisionInfo(state.lang, state.data.revid, { project: state.project })
      .then((rev) => {
        state.revision = rev;
        if (mount.isConnected) renderRevisionLine(state);
      })
      .catch(() => {});
    state.root = clean(state.data.html);
    /* Split the article once, here, rather than again on every repaint. The
     * parts are also what says whether the API's page image is really this
     * article's lead picture, and that decision is needed for the page
     * metadata before the reading surface is painted. */
    try {
      state.parts = splitArticle(state.root, state.data.sections);
    } catch {
      state.parts = null; // the reader still renders without the breakdown
    }
    state.leadImage = trustedLeadImage(state, state.parts || {});
    state.wikiUrl = `https://${state.lang}.${state.project}.org/wiki/${encodeURIComponent(state.data.title.replace(/ /g, '_'))}`;
    render(ctx, mount, state);
    publishMetadata(ctx, state);
    ctx.pushHistory({
      id: `article:${state.lang}:${state.data.title}`, kind: 'article',
      title: state.data.title, lang: state.lang, url: articleHref(state.data.title, state.lang),
    });
  } catch (err) {
    if (!mount.isConnected) return;
    mount.innerHTML = '';
    /* Hand the error over whole: describeError reads `.status` itself, and a
     * translated string here defeated its 404 branch in every language. */
    mount.append(errorBox(err, { onRetry: () => build(ctx, mount, state, title, retry + 1), query: title }));
    if (err?.name === 'ApiError' && err.status !== 404 && retry === 0) {
      setTimeout(() => { if (mount.isConnected) build(ctx, mount, state, title, 1); }, 600);
    }
  }
}

/* ---------------------------------------------------------------- render */

function render(ctx, mount, state) {
  const { data, root, lang, wikiUrl } = state;
  mount.innerHTML = '';

  mount.append(breadcrumbs([
    { label: t('home'), href: '#/' },
    { label: PROJECT_NAMES[state.project] || 'Wikipedia', href: '#/library' },
    { label: data.title },
  ]));

  const head = el('div', { class: 'article-head' });
  const projectName = PROJECT_NAMES[state.project] || 'Wikipedia';
  head.append(el('span', { class: 'kicker', text: `${projectName} · ${lang}.${state.project}.org` }));
  head.append(el('h1', { class: 'article-title', text: data.title }));
  /* No summary under the title: it repeated the lead word for word a few
     hundred pixels above it. Wikipedia states what the page is and then gets
     out of the way; the lead follows. */
  /* Wikipedia's own order under the title: the page tabs, the actions, the
     "From …" line, then the italic note that says what the page is. Same
     skeleton as the static article pages, in this site's colours. */
  const sectionCount = (state.parts?.sections || data.sections || []).length;
  const citeCount = root.querySelectorAll('sup.cite').length;
  head.append(el('div', {
    class: 'wiki-tabs',
    role: 'tablist',
    'aria-label': 'Page',
    html: '<span class="on" role="tab" aria-selected="true">Article</span>'
      + '<button type="button" role="tab" data-jump="references">References</button>'
      + '<button type="button" role="tab" data-jump="related">Related topics</button>',
  }));
  head.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(`full-topic-${btn.dataset.jump}`)
        || [...mount.querySelectorAll('h2')].find((h) => /reference|related/i.test(h.textContent));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  const words = wordCount(data.html);
  const meta = el('p', { class: 'article-sub', style: 'color:var(--faint);font-size:13px' });
  meta.textContent = `${words.toLocaleString()} ${t('words')} · ~${Math.max(1, Math.round(words / 220))} ${t('minRead')}${data.revid ? ` · ${t('revision')} ${data.revid}` : ''}`;
  head.append(meta);
  // The container renderRevisionLine() writes into. Without it the "source
  // revision as of …" line was built and then thrown away, because the
  // element it looks up never existed.
  head.append(el('p', { class: 'article-sub', id: 'revLine', style: 'color:var(--faint);font-size:13px' }));
  head.append(el('p', {
    class: 'article-meta',
    html: `<span>${esc(t('fromReader'))}</span>`
      + (sectionCount ? `<span>${sectionCount} section${sectionCount === 1 ? '' : 's'}</span>` : '')
      + (citeCount ? `<span>${citeCount} reference${citeCount === 1 ? '' : 's'}</span>` : ''),
  }));
  head.append(el('p', {
    class: 'hatnote',
    html: `This page reads the Wikipedia article <a href="${esc(wikiUrl)}" target="_blank" rel="noopener noreferrer">${esc(data.title)}</a>. The text is quoted and cited; the reading layout is ours.`,
  }));
  mount.append(head);
  mount.append(actionsRow(ctx, state));

  mount.append(languageBar(state));

  /* One continuous reader. The page opened on a three-tab bar — breakdown,
     translated copy, raw Markdown — so the reader met a choice before meeting
     the article. The article is the page now; export and translation are
     actions, not competing tabs. */
  const panelFull = el('div', { class: 'tabpanel', role: 'region', id: 'tab-panel-full', 'aria-label': 'Article', tabindex: '0' });

  // The article — filled by repaintFull, in the site's own architecture.
  const fullMount = el('div');
  panelFull.append(fullMount);
  state.fullMount = fullMount;

  /* Reading tools belong before the reading surface. Translate and Markdown
     are peers: they sit side by side in one compact toolbar, not separated by
     the full article. The translation panel opens immediately below the row. */
  const translateRow = el('div', { class: 'article-actions art-actions article-tools', role: 'group', 'aria-label': 'Article tools' });
  const translateBtn = el('button', {
    type: 'button', class: 'btn btn-ghost', 'aria-expanded': 'false', 'aria-controls': 'article-translate',
  }, t('translateTab') || 'Translate');
  const translateSlot = el('div', { id: 'article-translate', hidden: true });
  translateBtn.addEventListener('click', () => {
    const open = translateSlot.hidden;
    translateSlot.hidden = !open;
    translateBtn.setAttribute('aria-expanded', String(open));
    if (open && !translateSlot.firstChild) {
      const translator = translatePanel(state, ctx);
      translateSlot.append(translator);
      ctx.onCleanup(() => translator.abortTranslation?.());
    }
    if (open) translateSlot.scrollIntoView({ block: 'nearest' });
  });
  translateRow.append(translateBtn);
  translateRow.append(markdownActions({
    getText: () => articleToMarkdown(root, { title: data.title, url: wikiUrl }),
    filename: data.title,
  }));

  mount.append(translateRow, translateSlot, panelFull);

  repaintFull(ctx, state);
  loadRelated(ctx, mount, { title: data.title, lang });
  openDeepLinkedSection(state, routeOf(ctx));
}

/**
 * The section jumper, as a reading-progress contents list.
 *
 * The current practice for long articles is a contents panel that shows how
 * far through the reader is, marks which sections are done, and stays out of
 * the way until it is asked for. So: collapsed by default, opened from the
 * header button or the button above the tabs, and closed again by choosing a
 * section or pressing Close.
 *
 * Every item is a real link with a stable id, `aria-current` marks the section
 * being read, and the progress is given as text as well as a bar, so it is not
 * colour alone.
 */
export function jumper(state, answer, idPrefix = 'topic') {
  const topics = answer.topics || [];
  const wrap = el('div', { class: 'toc-jump', id: 'sectionJump' });

  const minutes = Math.max(1, Math.round(wordCount(state.data.html) / 220));
  const head = el('div', { class: 'toc-jump-head' });
  const title = el('div');
  title.append(el('h2', { text: t('jumpToSection') }));
  const meta = el('p', { class: 'toc-jump-meta' });
  meta.append(el('span', { id: 'tocRead', text: `0 ${t('ofWord')} ${topics.length} ${t('sectionsWord')}` }));
  meta.append(el('span', { text: ` · ${t('aboutWord')} ${minutes} ${t('minLeft')}` }));
  title.append(meta);
  head.append(title);
  const close = el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: t('close') });
  head.append(close);
  wrap.append(head);

  const bar = el('div', { class: 'toc-jump-bar', 'aria-hidden': 'true', html: '<span></span>' });
  wrap.append(bar);

  const list = el('ol', { class: 'toc-jump-list' });
  const links = new Map();
  topics.forEach((topic) => {
    const li = el('li', { class: 'is-unread' });
    const a = el('a', { href: `#${topic.id}` });
    a.append(el('span', { class: 'toc-mark', 'aria-hidden': 'true' }));
    a.append(el('span', { class: 'topic-num', text: String(topic.number) }));
    a.append(el('span', { class: 'toc-label', text: topic.title }));
    a.addEventListener('click', (event) => {
      event.preventDefault();
      const target = document.getElementById(`${idPrefix}-${topic.id}`);
      if (!target) return;
      /* Keep the section in the address bar, so the link can be shared — and
       * keep every other parameter with it. Rebuilding the query from `?s=`
       * alone dropped `lang=hi`, so the link someone shared opened the English
       * article, and a reload forgot which edition the reader was in. */
      const base = location.hash.split('?')[0];
      const params = new URLSearchParams(location.hash.split('?')[1] || '');
      params.set('s', topic.id);
      history.replaceState(null, '', `${base}?${params.toString()}`);
      target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      if (!target.classList.contains('is-open')) target.querySelector('.topic-more')?.click();
      // Jumping is a navigation, not a request to close the contents: leave the
      // rail open so the reader can jump again.
    });
    li.append(a);
    links.set(topic.id, li);
    list.append(li);
  });
  wrap.append(list);

  // Closing hides the contents panel, the same thing the header button does.
  close.addEventListener('click', () => {
    wrap.closest('.toc-top')?.setAttribute('hidden', '');
    document.getElementById('tocBtn')?.setAttribute('aria-expanded', 'false');
  });

  // Track the reader's position and mark sections read / being read. The
  // contents panel is rebuilt on every re-composition, so the previous
  // observer is dropped first — otherwise each one keeps watching detached
  // nodes and painting into markup that is no longer on the page.
  state.tocObserver?.disconnect();
  const observer = observeSections(topics, links, bar, idPrefix);
  state.tocObserver = observer || null;

  return wrap;
}

/**
 * Mark a section read once its heading has passed, and the current one as it
 * arrives. The counts are text, so the state is not carried by colour alone.
 */
function observeSections(topics, links, bar, idPrefix = 'topic') {
  if (!('IntersectionObserver' in window) || !topics.length) return null;
  const seen = new Set();
  let current = '';
  const readNode = () => document.getElementById('tocRead');

  const paint = () => {
    const total = topics.length || 1;
    const pct = Math.round((seen.size / total) * 100);
    const fill = bar.querySelector('span');
    if (fill) fill.style.width = `${pct}%`;
    const node = readNode();
    if (node) node.textContent = `${seen.size} ${t('ofWord')} ${topics.length} ${t('sectionsWord')} · ${pct}% ${t('readWord')}`;
  };

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const id = entry.target.id.replace(new RegExp(`^${idPrefix}-`), '');
      const li = links.get(id);
      if (!li) continue;
      if (entry.isIntersecting && id !== current) {
        current = id;
        for (const [, other] of links) {
          other.classList.remove('is-current');
          other.querySelector('a')?.removeAttribute('aria-current');
        }
        li.classList.add('is-current');
        li.querySelector('a')?.setAttribute('aria-current', 'true');
      }
      // A section above the reading line counts as read.
      if (entry.boundingClientRect.top < 0) {
        seen.add(id);
        li.classList.remove('is-unread');
        li.classList.add('is-read');
      }
    }
    paint();
  }, { rootMargin: '-90px 0px -60% 0px', threshold: 0 });

  /* This runs while the contents panel is being built — one statement before
     the article body is appended — so every getElementById here returned null
     and the observer watched nothing: the meter sat at "0 of N · 0%" however
     far the reader scrolled. The next frame has the sections. */
  requestAnimationFrame(() => {
    if (!bar.isConnected) return;
    for (const topic of topics) {
      const target = document.getElementById(`${idPrefix}-${topic.id}`);
      if (target) observer.observe(target);
    }
    paint();
  });
  return observer;
}

/* ------------------------------------------------------------ full article */

/**
 * The Full article tab, in the site's own architecture.
 *
 * The reader asked for the whole article to read the way an answer reads —
 * not as a Wikipedia page. So every section is shown as a topic block, all
 * extended so nothing is hidden, under the same evidence strip, key points,
 * facts, sources and method note the breakdown uses. The numbered references
 * and the picture gallery are kept, because they belong to the article.
 */
/* A deep ranking runs while the reader may already have navigated elsewhere;
 * a slower, older paint must not overwrite a newer article. */
let articlePaintGeneration = 0;

async function repaintFull(ctx, state) {
  const mount = state.fullMount;
  if (!mount) return;
  mount.innerHTML = '';
  mount.append(el('div', { class: 'state', html: `<span class="spinner" aria-hidden="true"></span><p>${esc(t('loading'))}</p>` }));

  let parts;
  try {
    // Reuse the split made in build(): the article has not changed, and the
    // page image decision already depended on this exact result.
    parts = state.parts || splitArticle(state.root, state.data.sections);
  } catch (err) {
    mount.innerHTML = '';
    mount.append(errorBox(err, { query: state.data?.title || '' }));
    return;
  }

  const facts = factsFromInfobox(parts.infoboxHtml);
  const topics = parts.sections.map((s, i) => ({ id: s.id, title: s.line, number: s.number || String(i + 1) }));

  // The article is read through the same composer the Ask view uses, over the
  // same fetched document — so the definition, the key points and the section
  // order are produced by one code path, not two that can drift apart. Every
  // section is kept: an article is not a summary, and dropping the tail of a
  // long one was the difference between "the whole article" and "the first
  // twelve sections".
  const generation = ++articlePaintGeneration;
  let composed = null;
  try {
    composed = await composeAnswer({
      question: state.data.title,
      root: state.root,
      sections: state.data.sections,
      depth: 'deep',
      lang: state.lang,
      title: state.data.title,
      mode: 'article',
      maxSections: Math.max(parts.sections.length, 1),
      maxSentences: 40,
    });
  } catch {
    composed = null; // the full text below still renders without it
  }

  if (generation !== articlePaintGeneration) return;   // a newer article already started
  mount.innerHTML = '';
  mount.append(tocTop(state, { topics }, 'full-topic'));
  const content = el('div', { class: 'panel panel-wide' });
  mount.append(content);

  /* The article's own picture, at the top where a reader looks for it. It
   * used to live inside the infobox, which this view turns into a facts box,
   * so the picture disappeared with it.
   *
   * Two sources are offered and they are not equally trustworthy. `parts` was
   * read from the article's own HTML, so its picture is definitely the
   * article's. `state.leadImage` came from the `pageimages` API, which on
   * Wikipedia is restricted to the lead section but on the sister projects is
   * not: it scores every picture in the page and returns the best one, which
   * can be an illustration buried in a quotation. So the API's answer is only
   * accepted when it is also one of the pictures the article actually puts in
   * its infobox or its lead. Otherwise the article's own choice wins, and if
   * it has none, no hero image is shown — a missing picture is correct, a
   * picture of something else is not.
   */
  /* The picture and the facts, in ONE box — Wikipedia's infobox.
   *
   * They used to be two stacked blocks: a full-width hero picture, then a
   * full-width table of facts, which pushed the lead off the first screen on
   * a phone and left the text with nothing to wrap beside on a desktop. They
   * are one floated box now: the picture on top, the facts under it, the lead
   * text wrapping beside it on a wide screen and the box sitting as a card
   * above the text on a phone. */
  const leadPic = trustedLeadImage(state, parts);
  const factbox = factsBox(facts, state.data.title);
  if (leadPic || factbox) {
    const box = el('aside', { class: 'infobox', 'aria-label': 'Facts about this article' });
    if (leadPic) box.append(leadFigure(leadPic, state));
    if (factbox) box.append(factbox);
    content.append(box);
  }

  // The evidence strip that used to sit here — "Ranked by relevance · 42 of 310
  // sentences matched" — is gone from the reading view. It answers a question
  // nobody asks while reading an article (how was this ranked?) and it made the
  // page open with a claim about its own ranking instead of with the article.
  // How the answer was composed is still one click away in the method note at
  // the foot of the page, which is where a reader who wants it looks.

  // The lead, then every section, in Wikipedia's own order — but read as
  // points, with the pictures and tables left where Wikipedia puts them.
  if (parts.leadHtml.trim()) content.append(articleSection({ html: parts.leadHtml, id: 'full-topic-lead' }));
  for (const section of parts.sections) {
    content.append(articleSection({ html: section.html, title: section.line, id: `full-topic-${section.id}`, number: section.number }));
  }

  // A picture must never appear twice on one page. The splitter no longer
  // repeats a section's children, but this is the guarantee.
  dedupeImages(content);

  const references = (state.root.references || []).length
    ? referencesBlock(state.root.references)
    : emptyReferences();
  if (references) content.append(references);

  content.append(sourcesGroup({
    lang: state.lang, title: state.data.title, wikiUrl: state.wikiUrl,
    citations: parts.citations, project: state.project, revision: state.revision,
  }));
  if (composed) {
    content.append(methodNote(composed.method, {
      revid: state.revision, lang: state.lang, title: state.data.title, wikiUrl: state.wikiUrl,
    }));
  }
  content.append(feedback(ctx, `article:${state.lang}:${state.data.title}`));
}

/**
 * One part of the article: its heading, then its body read as points.
 *
 * Wikipedia's own order is kept — a picture or a table stays exactly where it
 * sits in the text — but every paragraph is re-read as one point per sentence,
 * the way the rest of the site reads. The pictures are centred.
 */
function articleSection({ html, title, id, number }) {
  const section = el('section', { class: 'art-section', id });
  if (title) {
    const head = el('h2', { class: 'art-section-head' });
    if (number) head.append(el('span', { class: 'topic-num', text: String(number) }));
    head.append(el('span', { text: title }));
    section.append(head);
  }
  const body = el('div', { class: 'prose art-body' });
  body.innerHTML = html;
  // The infobox becomes the facts box; it is not repeated in the text.
  body.querySelectorAll('table.infobox, .infobox').forEach((node) => node.remove());
  arrangeArticleMedia(body);
  paragraphsToPoints(body);
  // A wide table scrolls on its own rather than breaking the column.
  body.querySelectorAll('table').forEach((table) => {
    const scroll = el('div', { class: 'table-scroll', tabindex: '0' });
    table.replaceWith(scroll);
    scroll.append(table);
  });
  section.append(body);
  return section;
}

/**
 * Wikipedia can return a series of neighbouring image figures rather than a
 * formal gallery list. Keep their source order and captions, but present a
 * run of two or more media blocks as one responsive grid instead of a tall,
 * narrow vertical stack.
 */
function arrangeArticleMedia(root) {
  root.querySelectorAll('ul.gallery, .mw-gallery-traditional, .mw-gallery-packed')
    .forEach((gallery) => gallery.classList.add('article-gallery-grid'));

  for (const parent of [root, ...root.querySelectorAll('div, section')]) {
    const children = [...parent.children];
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const grid = el('div', { class: 'article-gallery-grid' });
        run[0].before(grid);
        run.forEach((item) => grid.append(item));
      }
      run = [];
    };
    for (const child of children) {
      const isMedia = child.matches('figure, .thumb, .gallerybox') && child.querySelector('img');
      if (isMedia) run.push(child);
      else flush();
    }
    flush();
  }
}

/* ---------------------------------------------------------- pictures */

/**
 * The picture allowed to stand at the top of the article.
 *
 * The article's own parse is authoritative: an infobox picture, or one in the
 * lead section, is by definition a picture the article puts up front. The
 * `pageimages` API answer is only accepted when it names one of those same
 * files, because on the sister projects that API is not restricted to the lead
 * — it returns the best-scoring picture from anywhere in the page, which is
 * how an unrelated photograph became the hero of a film article. When nothing
 * qualifies, nothing is shown.
 */
function trustedLeadImage(state, parts) {
  const own = parts.leadImage || null;
  const api = state.leadImage;
  if (!api?.src) return own;
  const key = fileKeyOf(api.src) || fileKeyOf(api.file);
  const allowed = parts.leadImageKeys || [];
  if (key && allowed.includes(key)) {
    // The API's copy is the same file at a known good size, so prefer it.
    return { ...api, caption: api.caption || own?.caption || '' };
  }
  // Not a lead picture of this article: drop the API answer entirely.
  return own;
}

/** One picture, at the top of the article, linked to its Commons page. */
function leadFigure(pic, state) {
  const file = String(pic.file || '').replace(/^File:/i, '').trim();
  const href = file
    ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`
    : cleanUrl(pic.src);
  const fig = el('figure', { class: 'topic-figure lead-figure' });
  const link = el('a', { href, target: '_blank', rel: 'noopener noreferrer' });
  link.append(el('img', {
    src: cleanUrl(pic.src),
    alt: pic.alt || state.data?.title || '',
    loading: 'eager', decoding: 'async', fetchpriority: 'high',
  }));
  fig.append(link);
  /* Only a caption the article actually wrote is shown. It used to fall back
   * to the file name, which is how the hero image of a film article ended up
   * captioned "Al-Naser Restaurant": that is the name of the upload, not a
   * description of the picture, and printing it under the image presents it as
   * one. The image still links to its Commons file page, where the real
   * description and the licence live. */
  const credit = String(pic.caption || '').trim();
  if (credit) fig.append(el('figcaption', { text: credit }));
  return fig;
}

/**
 * Remove any article illustration that has already appeared once.
 *
 * Only figures and thumbnails are considered. A chess board diagram, for
 * instance, is built from the same pawn and knight images many times over —
 * those are not duplicates, they are the board, and they must be left alone.
 */
function dedupeImages(root) {
  const seen = new Set();
  for (const img of [...root.querySelectorAll('figure img, .thumb img, .thumbinner img')]) {
    if (img.closest('table')) continue;
    const key = fileKeyOf(img.getAttribute('src'));
    if (!key) continue;
    if (!seen.has(key)) { seen.add(key); continue; }
    const holder = img.closest('figure, .thumb, .thumbinner');
    if (holder) holder.remove();
    else img.remove();
  }
}

function publishMetadata(ctx, state) {
  const lead = proseText(state.root.querySelector('p') || state.root).slice(0, 300);
  const title = `${state.data.title} — Veridellindo`;
  updateRouteMetadata(ctx.route, {
    title,
    description: lead || state.data.title,
    image: state.leadImage?.src || undefined,
    type: 'article',
  });
  setArticleStructuredData({
    headline: state.data.title,
    description: lead.slice(0, 200),
    url: pathFor(ctx.route),
    lang: state.lang,
    isBasedOn: state.wikiUrl,
    // Only when the source actually reported one.
    dateModified: state.revision?.timestamp || undefined,
  });
  // The chrome may be English while the article is Hindi or Urdu.
  markContentLang(document.getElementById('main'), state.lang);
  // If this edition is much shorter than English, offer the full text in the
  // reader's language rather than letting them settle for less.
  offerFullerTranslation(ctx, state).catch(() => {});
}

/** Honour a ?s=section deep link once the blocks exist. */
function openDeepLinkedSection(state, route) {
  const wanted = route?.query?.s;
  if (!wanted) return;
  requestAnimationFrame(() => {
    const target = document.getElementById(`full-topic-${wanted}`);
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
  });
}

function routeOf(ctx) { return ctx.route || {}; }

/**
 * Give every citation marker a name a screen reader can use.
 *
 * "[2]" alone tells a reader nothing. Each marker becomes "Open source 2,
 * section 'Causes'" using the heading it sits under.
 */
function emptyReferences() {
  const box = el('section', { class: 'sec' });
  box.append(el('div', { class: 'sec-head', html: `<h2>${esc(t('references'))}</h2><span class="more">0</span>` }));
  box.append(el('p', { class: 'src-credit', text: t('noReferences') }));
  return box;
}

/**
 * "Source revision as of 14 October 2026", linked to that exact revision, so a
 * reader can see what the article said when they read it (F-18). The ordinary
 * "Read on Wikipedia" link still goes to the current article.
 */
function renderRevisionLine(state) {
  const node = document.getElementById('revLine');
  if (!node || !state.revision) return;
  const when = new Date(state.revision.timestamp);
  const stamp = Number.isNaN(when.getTime())
    ? state.revision.timestamp
    : new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(when);
  node.textContent = '';
  node.append(document.createTextNode(`${t('sourceRevision')} `));
  node.append(el('a', {
    href: state.revision.url,
    target: '_blank',
    rel: 'noopener noreferrer',
    text: stamp,
  }));
  if (state.revision.user) node.append(document.createTextNode(` · ${state.revision.user}`));
  node.append(document.createTextNode(` · ${t('revisionId')} ${state.revision.revid}`));
}

/* --------------------------------------------------------- language bar */

// Languages a reader is most likely to want, in order. Anything not listed
// follows, alphabetically, so the bar shows हिन्दी rather than Aymara.
const LANG_ORDER = ['hi', 'bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'pa', 'ur', 'sa', 'as', 'or', 'ne', 'si',
  'ar', 'zh', 'ja', 'ru', 'fr', 'de', 'es', 'pt', 'it', 'id', 'fa', 'tr', 'ko', 'nl', 'pl', 'vi', 'th'];

function languageBar(state) {
  const rank = (code) => {
    const i = LANG_ORDER.indexOf(code);
    return i === -1 ? LANG_ORDER.length + code.charCodeAt(0) : i;
  };
  const links = (state.data.langlinks || [])
    .filter((l) => l.lang !== state.lang)
    .sort((a, b) => rank(a.lang) - rank(b.lang))
    .slice(0, 8);
  if (!links.length) return el('div');
  const bar = el('div', { class: 'langbar' });
  const inner = el('div', { class: 'langbar-inner' });
  inner.append(el('span', { text: `${t('alsoAvailableIn')}:` }));
  const row = el('div', { class: 'pill-row' });
  for (const link of links) {
    const label = CONTENT_LANGS.find((l) => l.code === link.lang)?.native || link.lang.toUpperCase();
    row.append(el('a', { class: 'pill', href: articleHref(link.title, link.lang), text: label }));
  }
  inner.append(row);
  bar.append(inner);
  return bar;
}

/* ----------------------------------------------------- contents & actions */

/** The contents panel, at the top of a tab, collapsed until asked for. */
function tocTop(state, answer, idPrefix) {
  const holder = el('div', { class: 'toc-top', id: `tocTop-${idPrefix}`, hidden: true });
  holder.append(jumper(state, answer, idPrefix));
  return holder;
}

/** Show or hide the contents panel inside `scope` (a view or a tab panel). */
export function toggleContents(scope) {
  const holder = scope?.querySelector?.('.toc-top');
  if (!holder) { toast(t('noSectionsHere')); return; }
  const open = holder.hasAttribute('hidden');
  if (open) holder.removeAttribute('hidden'); else holder.setAttribute('hidden', '');
  document.getElementById('tocBtn')?.setAttribute('aria-expanded', String(open));
  if (open) holder.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
}

/** Show or hide the contents panel of whichever article tab is open. */
function toggleToc(state) {
  toggleContents(document.querySelector('.tabpanel:not([hidden])'));
}

/* --------------------------------------------------------------- actions */

/**
 * The article's actions, returned as separate controls so the view can place
 * them in the rail rather than in a row across the top.
 */
function actionControls(ctx, state) {
  const { data, lang, wikiUrl, root } = state;
  const out = [];
  const id = `article:${lang}:${data.title}`;

  const save = el('button', { type: 'button', class: `btn btn-ghost${ctx.isBookmarked(id) ? ' is-on' : ''}`, html: `${icon('bookmark')}<span>${esc(ctx.isBookmarked(id) ? t('savedOnDevice') : t('bookmarks'))}</span>` });
  save.addEventListener('click', () => {
    const saved = ctx.toggleBookmark({
      id, title: data.title, lang, url: articleHref(data.title, lang),
      extract: clamp(root.querySelector('p')?.textContent || '', 160),
    });
    if (saved === null) { toast(t('saveFailed')); return; }
    save.innerHTML = `${icon('bookmark')}<span>${esc(saved ? t('savedOnDevice') : t('bookmarks'))}</span>`;
    save.classList.toggle('is-on', saved);
    toast(saved ? t('savedOnDevice') : t('removedFromSaved'));
  });
  out.push(save);

  out.push(markdownActions({
    getText: () => articleToMarkdown(root, { title: data.title, url: wikiUrl }),
    filename: data.title,
  }));

  const share = el('button', { type: 'button', class: 'btn btn-ghost', html: `${icon('share')}<span>${esc(t('share'))}</span>` });
  share.addEventListener('click', async () => {
    // Built from the hash, not the path: a cold load of a shared
    // /articles/<slug>/ page has not rewritten the path yet, so prefixing the
    // pathname produced /articles/Ashoka/#/article/Ashoka?lang=en.
    const url = `${location.origin}/${articleHref(data.title, lang)}`;
    if (navigator.share) { try { await navigator.share({ title: data.title, url }); } catch { /* cancelled */ } }
    else { try { await navigator.clipboard.writeText(url); toast(t('linkCopied')); } catch { /* ignore */ } }
  });
  out.push(share);

  out.push(el('a', { class: 'btn btn-ghost', href: wikiUrl, target: '_blank', rel: 'noopener noreferrer', html: `${icon('external')}<span>${esc(t('readOnWikipedia'))}</span>` }));
  return out;
}

/** The article's controls as one clean row above the reading column. */
function actionsRow(ctx, state) {
  const row = el('div', { class: 'art-actions' });
  for (const control of actionControls(ctx, state)) row.append(control);
  const jump = el('button', {
    type: 'button', class: 'btn btn-ghost',
    html: `${icon('list')}<span>${esc(t('jumpToSection'))}</span>`,
  });
  jump.addEventListener('click', () => toggleToc(state));
  row.append(jump);
  return row;
}

async function loadRelated(ctx, mount, { title, lang }) {
  try {
    const related = await ctx.api.related(lang, title);
    if (!related.length) return;
    const section = el('section', { class: 'sec' });
    section.append(sectionHead({ title: t('related'), more: searchHref(title, { lang }) }));
    const grid = el('div', { class: 'grid' });
    related.slice(0, 6).forEach((page) => grid.append(card(page, { lang })));
    section.append(grid);
    mount.append(section);
  } catch { /* bonus */ }
  mountOpenSources(ctx, mount, title);
}

