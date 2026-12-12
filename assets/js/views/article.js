/* Veridellindo — an encyclopaedia-style article reader.
 *
 * The article is the primary experience: original paragraph flow, section
 * hierarchy, inline citations, an infobox, persistent contents navigation,
 * references and source attribution. Translation and Markdown are secondary
 * tools rather than competing article tabs.
 */

import { el, clamp, esc, cleanUrl, prefersReducedMotion } from '../ui.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { clean, wordCount, proseText, splitArticle, fileKeyOf } from '../parse.js';
import { composeAnswer, factsFromInfobox } from '../answer.js';
import { articleToMarkdown } from '../markdown.js';
import {
  factsBox, sourcesGroup, feedback, referencesBlock, notesBlock, markdownActions,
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
  const wrap = el('div', { class: 'wrap article-view' });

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
  ctx.onCleanup(() => {
    ctx.optionsChanged = () => {};
    ctx.toggleToc = null;
    /* The contents observer was only disconnected on the next repaint, so
     * leaving an article kept an observer watching detached sections and kept
     * the whole article DOM reachable. */
    state.tocObserver?.disconnect();
  });

  build(ctx, mount, state, title);
  // All three References links (the title tabs, Contents rail and tools rail)
  // resolve to the same live section, including after the article is repainted.
  // Delegate on the persistent wrapper so links added asynchronously work too.
  wrap.addEventListener('click', (event) => {
    const link = event.target?.closest?.('a[href="#references"]');
    if (!link) return;
    const target = wrap.querySelector('#references');
    if (!target) return; // retain the browser's native fragment behaviour
    event.preventDefault();
    target.setAttribute('tabindex', '-1');
    target.scrollIntoView({
      block: 'start',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
    target.focus({ preventScroll: true });
  });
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
  /* Article navigation uses real in-page links, not simulated ARIA tabs. */
  const sectionCount = (state.parts?.sections || data.sections || []).length;
  const citeCount = root.querySelectorAll('sup.cite').length;
  const tabs = el('nav', { class: 'wiki-tabs', 'aria-label': 'Article sections' });
  tabs.append(el('a', { class: 'on', href: '#article-top', 'aria-current': 'page', text: 'Article' }));
  tabs.append(el('a', { href: '#references', text: 'References' }));
  head.append(tabs);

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

  /* Eight language buttons are 400px of a phone's first screen — the whole
   * fold, before one sentence of the article. They fold away on a narrow
   * screen and stay in the open on a wide one. */
  const langBar = languageBar(state);
  if (langBar) {
    const folded = el('details', { class: 'lang-fold' });
    if (!window.matchMedia('(max-width: 760px)').matches) folded.setAttribute('open', '');
    folded.append(el('summary', { text: t('otherLanguages') || 'Other languages' }));
    folded.append(langBar);
    mount.append(folded);
  }

  /* The article is the primary reading surface. Translation and Markdown
     export are secondary tools, not competing article tabs. */
  const panelFull = el('div', { class: 'article-reader', role: 'region', id: 'article-reader', 'aria-label': 'Article', tabindex: '0' });

  // The article reader — filled by repaintFull with the encyclopaedia layout.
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
 * Render the article as an encyclopaedia page: a persistent contents rail,
 * a controlled reading column, an optional tools rail, one infobox, the
 * original prose/section hierarchy, and references plus attribution at the end.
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
  const topics = parts.sections.map((s, i) => ({ id: s.id, title: s.line, level: s.level, number: s.number || String(i + 1) }));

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
  state.tocObserver?.disconnect();
  mount.innerHTML = '';
  const grid = el('div', { class: 'article-grid rail-open wiki-reader-grid' });
  const toc = articleToc(topics, {
    lead: Boolean(parts.leadHtml.trim()),
    references: true,
    notes: Boolean(state.root.notes?.length),
    method: Boolean(composed),
  });
  state.tocObserver = toc._tocObserver || null;
  grid.append(toc);
  const content = el('div', { class: 'panel panel-wide wiki-reading-column', id: 'article-top' });
  grid.append(content);
  const pageTools = articlePageTools(state, {
    references: true,
    notes: Boolean(state.root.notes?.length),
    method: Boolean(composed),
  });
  grid.append(pageTools);
  mount.append(grid);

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
  const infobox = (leadPic || factbox)
    ? el('aside', { class: 'infobox', 'aria-label': 'Facts about this article' })
    : null;
  if (infobox) {
    if (leadPic) infobox.append(leadFigure(leadPic, state));
    /* On a phone the facts box is 870px tall — a wall of table before the
     * first sentence, which is where a reader gives up. Wikipedia folds its
     * infobox on a phone for the same reason. The picture stays; the facts
     * open on a tap, and are open already on a wide screen. */
    if (factbox) {
      const folded = el('details', { class: 'facts-fold' });
      if (!window.matchMedia('(max-width: 760px)').matches) folded.setAttribute('open', '');
      folded.append(el('summary', { text: t('facts') }));
      folded.append(factbox);
      infobox.append(folded);
    }
  }

  // The evidence strip that used to sit here — "Ranked by relevance · 42 of 310
  // sentences matched" — is gone from the reading view. It answers a question
  // nobody asks while reading an article (how was this ranked?) and it made the
  // page open with a claim about its own ranking instead of with the article.
  // How the answer was composed is still one click away in the method note at
  // the foot of the page, which is where a reader who wants it looks.

  // Preserve Wikipedia's prose and heading hierarchy instead of converting
  // paragraphs into sentence-sized bullets. The infobox is placed INSIDE the
  // lead prose flow so it can float beside the opening paragraphs on desktop.
  const articleSections = [];
  if (parts.leadHtml.trim()) {
    articleSections.push(articleSection({ html: parts.leadHtml, id: 'full-topic-lead' }));
  }
  for (const section of parts.sections) {
    articleSections.push(articleSection({
      html: section.html, title: section.line, id: `full-topic-${section.id}`,
      number: section.number,
    }));
  }
  /* On a wide screen the picture and the facts float beside the opening
   * paragraphs, which is where Wikipedia puts them. On a phone they go AFTER
   * the lead instead: a 330px picture plus a fact box in front of the first
   * sentence is the whole fold spent before the article starts. */
  const narrow = window.matchMedia('(max-width: 760px)').matches;
  const firstProse = articleSections[0]?.querySelector('.art-body');
  if (infobox && !narrow && firstProse) firstProse.prepend(infobox);
  else if (infobox && !narrow) content.append(infobox);

  /* How this page was put together, in one quiet line: the ranking is not a
   * decoration, it is the reason the order can be trusted. */
  const rankLine = composed?.meta?.sentences
    ? el('p', {
      class: 'rank-line',
      text: `Ranked by relevance · ${composed.meta.matched} of ${composed.meta.sentences} sentences matched across ${topics.length} sections of “${state.data.title}”. Sentences are quoted from the article; Veridellindo only orders them.`,
    })
    : null;

  if (rankLine && articleSections.length) {
    content.append(articleSections[0]);
    content.append(rankLine);
    articleSections.slice(1).forEach((section) => content.append(section));
  } else {
    if (rankLine) content.append(rankLine);
    articleSections.forEach((section) => content.append(section));
  }

  if (infobox && narrow) {
    const anchor = rankLine || articleSections[0];
    if (anchor) anchor.after(infobox);
  }

  /* The article keeps Wikipedia's paragraph flow. It used to be re-cut into one
   * sentence per line — the shape of an answer, not of an encyclopaedia — and
   * that is what made the page read as a list of fragments instead of an
   * article. The owner's instruction is that the text spreads the way it does
   * on Wikipedia and that the article's own material stays where it is, so the
   * sections are appended exactly as `splitArticle` returned them: paragraphs
   * in order, pictures and the facts box where the source put them. */

  // A picture must never appear twice on one page.
  dedupeImages(content);

  const references = (state.root.references || []).length
    ? referencesBlock(state.root.references)
    : emptyReferences();
  references.id = 'references';
  content.append(references);
  const notes = notesBlock(state.root.notes || []);
  if (notes) content.append(notes);

  const sourceSection = sourcesGroup({
    lang: state.lang, title: state.data.title, wikiUrl: state.wikiUrl,
    citations: parts.citations, project: state.project, revision: state.revision,
  });
  sourceSection.id = 'article-sources';
  content.append(sourceSection);
  if (composed) {
    const method = methodNote(composed.method, {
      revid: state.revision, lang: state.lang, title: state.data.title, wikiUrl: state.wikiUrl,
    });
    method.id = 'article-method';
    content.append(method);
  }
  content.append(feedback(ctx, `article:${state.lang}:${state.data.title}`));
}

/** Build a persistent contents rail in the same order as the article. */
function articleToc(topics, { lead = false, references = false, notes = false, method = false } = {}) {
  /* Open on a wide screen, where it is a rail beside the text. Closed on a
   * phone, where 47 section links sat between the title and the first sentence
   * and the reader had to scroll a contents page to reach the article. */
  const rail = el('details', { class: 'toc-rail', 'data-article-toc': '' });
  if (!window.matchMedia('(max-width: 1100px)').matches) rail.setAttribute('open', '');
  const summary = el('summary', { class: 'toc-summary' });
  summary.append(el('span', { text: 'Contents' }));
  summary.append(el('small', { text: `${topics.length} sections` }));
  rail.append(summary);

  const nav = el('nav', { class: 'toc', 'aria-label': 'Contents' });
  nav.append(el('h3', { text: 'Contents' }));
  if (lead) nav.append(el('a', { href: '#full-topic-lead', text: 'Introduction' }));
  topics.forEach((topic, index) => {
    const number = topic.number || String(index + 1);
    const link = el('a', { href: `#full-topic-${topic.id}`, text: `${number} ${topic.title}` });
    if (topic.level === 3) link.classList.add('lvl3');
    nav.append(link);
  });
  if (references) nav.append(el('a', { href: '#references', text: 'References' }));
  if (notes) nav.append(el('a', { href: '#notes', text: 'Notes' }));
  nav.append(el('a', { href: '#article-sources', text: 'Source and attribution' }));
  if (method) nav.append(el('a', { href: '#article-method', text: 'How this page is made' }));
  rail.append(nav);

  // Keep the current section marked, and keep its link visible inside a
  // long, independently scrollable contents list.
  if (typeof IntersectionObserver === 'function') {
    const links = new Map([...nav.querySelectorAll('a[href^="#full-topic-"]')]
      .map((link) => [link.getAttribute('href').slice(1), link]));
    const setActive = (id) => {
      for (const link of links.values()) {
        link.classList.remove('is-active');
        link.removeAttribute('aria-current');
      }
      const active = links.get(id);
      if (!active) return;
      active.classList.add('is-active');
      active.setAttribute('aria-current', 'location');

      const navRect = nav.getBoundingClientRect?.();
      const linkRect = active.getBoundingClientRect?.();
      if (navRect && linkRect
        && (linkRect.top < navRect.top || linkRect.bottom > navRect.bottom)) {
        active.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      }
    };
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) setActive(visible[0].target.id);
    }, { rootMargin: '-100px 0px -65% 0px', threshold: 0 });
    requestAnimationFrame(() => {
      for (const id of links.keys()) {
        const target = document.getElementById(id);
        if (target) observer.observe(target);
      }
    });
    rail._tocObserver = observer;
  }
  return rail;
}

/** The optional right rail contains real destinations, not decorative controls. */
function articlePageTools(state, { references = false, notes = false, method = false } = {}) {
  const aside = el('aside', { class: 'page-tools', 'aria-label': 'Article tools' });
  aside.append(el('h2', { text: 'On this page' }));
  const list = el('ul');
  if (references) list.append(el('li', {}, el('a', { href: '#references', text: 'References' })));
  if (notes) list.append(el('li', {}, el('a', { href: '#notes', text: 'Notes' })));
  list.append(el('li', {}, el('a', { href: '#article-sources', text: 'Source and attribution' })));
  if (method) list.append(el('li', {}, el('a', { href: '#article-method', text: 'How this page is made' })));
  aside.append(list);
  const note = el('p', { class: 'tools-note' });
  note.append(document.createTextNode('Article text is from '));
  note.append(el('a', { href: state.wikiUrl, target: '_blank', rel: 'noopener noreferrer', text: `${state.lang}.${state.project}.org` }));
  note.append(document.createTextNode('. The reading layout and navigation are provided by Veridellindo.'));
  aside.append(note);
  return aside;
}

/**
 * One part of the article: its heading and its original prose flow.
 * Wikipedia's paragraph order, lists, tables and media are preserved. The
 * pictures are centred and oversized tables remain independently scrollable.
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
  // Preserve complete editorial paragraphs. Turning every paragraph into a
  // sentence-by-sentence point list changed the source article's reading
  // rhythm and no longer resembled an encyclopaedia page.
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
    alt: pic.alt || state.data?.title || 'Lead image for this article',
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
  const box = el('section', { class: 'sec', id: 'references' });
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

/** Show or hide the contents panel inside `scope` (a view or a tab panel). */
export function toggleContents(scope) {
  const holder = scope?.querySelector?.('.toc-top');
  if (!holder) { toast(t('noSectionsHere')); return; }
  const open = holder.hasAttribute('hidden');
  if (open) holder.removeAttribute('hidden'); else holder.setAttribute('hidden', '');
  document.getElementById('tocBtn')?.setAttribute('aria-expanded', String(open));
  if (open) holder.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
}

/** Toggle the persistent Wikipedia-style contents rail on compact screens. */
function toggleToc(state) {
  const rail = state.fullMount?.querySelector('[data-article-toc]');
  if (!rail) { toast(t('noSectionsHere')); return; }
  rail.open = !rail.open;
  document.getElementById('tocBtn')?.setAttribute('aria-expanded', String(rail.open));
  if (rail.open) {
    rail.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
  }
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

