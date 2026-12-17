/* Veridellindo — shared markup pieces.
 *
 * Every view is built from these: the same card, the same section heading, the
 * same skeleton and error box. Keeping them here is what makes the dashboard,
 * the search results and the explore grid feel like one product.
 */

import { el, esc, clamp, compactNumber, cleanUrl } from './ui.js';
import { icon, PLACEHOLDER_MARK } from './icons.js';
import { t } from './i18n.js';
import { articleHref, searchHref } from './router.js';

/**
 * Breadcrumbs: Home > Category > Article. Every crumb but the last is a real
 * link, so keyboard users and crawlers can walk back up.
 */
export function breadcrumbs(trail = []) {
  const nav = el('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' });
  const ol = el('ol');
  trail.forEach((crumb, i) => {
    const li = el('li');
    if (i < trail.length - 1 && crumb.href) {
      li.append(el('a', { href: crumb.href, text: crumb.label }));
    } else {
      li.append(el('span', { 'aria-current': 'page', text: crumb.label }));
    }
    ol.append(li);
  });
  nav.append(ol);
  return nav;
}

/** <section class="sec"> with a heading and an optional "view all" link. */
export function sectionHead({ title, iconName = '', more, moreLabel = t('viewAll'), className = 'sec-head' } = {}) {
  const left = el('div', {
    html: `<h2>${iconName ? `<span class="ic">${icon(iconName)}</span>` : ''}${esc(title)}</h2>`,
  });
  const wrap = el('div', { class: className });
  wrap.append(left);
  if (more) {
    wrap.append(el('a', { class: 'rail-more', href: more, html: `${esc(moreLabel)} →` }));
  }
  return wrap;
}

/** A band head used inside the dashboard bands. */
export function bandHead({ title, iconName = '', blurb = '', more, moreLabel = t('viewAll') } = {}) {
  const head = el('div', { class: 'dash-band-head' });
  const left = el('div');
  left.append(el('h2', {
    html: `${iconName ? `<span class="ic">${icon(iconName)}</span>` : ''}${esc(title)}`,
  }));
  if (blurb) left.append(el('p', { text: blurb }));
  head.append(left);
  if (more) head.append(el('a', { class: 'rail-more', href: more, html: `${esc(moreLabel)} →` }));
  return head;
}

/** Article card — used in most-read, explore and search. */
export function card(item, { tag = '', lang = '' } = {}) {
  const href = articleHref(item.title, lang);
  const node = el('a', { class: 'card', href });
  const thumb = el('div', { class: 'card-thumb' });
  if (item.thumb?.src) {
    thumb.append(el('img', {
      src: cleanUrl(item.thumb.src), alt: item.title || '', loading: 'lazy', decoding: 'async',
    }));
  } else {
    thumb.classList.add('placeholder');
    thumb.setAttribute('aria-hidden', 'true');
    thumb.innerHTML = PLACEHOLDER_MARK;
  }
  node.append(thumb);
  const body = el('div', { class: 'card-body' });
  body.append(el('h3', { text: item.title }));
  const blurb = item.extract || item.description || '';
  if (blurb) body.append(el('p', { text: clamp(blurb, 150) }));
  if (tag) body.append(el('div', { class: 'card-meta', html: `<span class="badge">${esc(tag)}</span>` }));
  node.append(body);
  return node;
}

/* The icon a card falls back to when the source has no picture, by topic.
 * A card whose picture never arrives used to show an empty well with the tag
 * label wrapped one letter to a line inside it, which read as a broken card
 * rather than a card without a photograph. */
const TOPIC_ICON = {
  'Science & Technology': 'flask',
  History: 'history',
  Geography: 'globe',
  'Nature & Environment': 'leaf',
  'Space & Astronomy': 'planet',
  'Culture & Society': 'culture',
  Mathematics: 'math',
  'Computer Science': 'chip',
};

/** Question card: a picture (or the topic's icon), the question, the extract,
 * a tag chip and a source chip. */
export function qCard({ question, extract, thumb, tag, sourceTitle }) {
  const node = el('a', { class: 'q-card', href: searchHref(question) });
  const thumbWrap = el('span', { class: 'q-thumb' });
  if (thumb) {
    thumbWrap.append(el('img', { src: cleanUrl(thumb), alt: question || '', loading: 'lazy', decoding: 'async' }));
  } else {
    thumbWrap.append(el('span', { class: 'ic', html: icon(TOPIC_ICON[tag] || 'search') }));
  }
  node.append(thumbWrap);
  const body = el('span', { class: 'q-body' });
  body.append(el('h3', { text: question }));
  if (extract) body.append(el('p', { text: clamp(extract, 120) }));
  const foot = el('span', { class: 'q-foot' });
  /* The tag is a chip in the footer, not a label pinned over the picture: a
   * tag inside the picture well is unreadable the moment the picture is
   * missing, slow or smaller than the label. */
  if (tag) foot.append(el('span', { class: 'q-tag', text: tag }));
  if (sourceTitle) {
    foot.append(el('span', { class: 'srcs', html: `${icon('sources')}${esc(sourceTitle)}` }));
  }
  body.append(foot);
  node.append(body);
  return node;
}

/** Category card: the icon, the name and the one line that says what is
 * behind it. The note is optional, so a category added without one still
 * renders a complete card instead of an empty row. */
export function catCard(cat) {
  const text = el('span', { class: 'cat-text' });
  text.append(el('strong', { text: cat.label }));
  if (cat.note) text.append(el('span', { class: 'cat-note', text: cat.note }));
  const node = el('a', { class: 'cat-card', href: searchHref(cat.query) });
  node.append(el('span', { class: 'ic', html: icon(cat.icon) }), text);
  return node;
}

/** Source row for the rail and the sources view. */
export function srcRow(source, { link = true } = {}) {
  const inner = `
    <span class="src-mark" aria-hidden="true">${esc(source.mark || 'W')}</span>
    <span class="src-body">
      <span class="src-name">${esc(source.name)}</span>
      <span class="src-kind">${esc(source.kind)}</span>
    </span>`;
  return link
    ? el('a', { class: 'src-row', href: source.home, target: '_blank', rel: 'noopener noreferrer', html: inner })
    : el('div', { class: 'src-row', html: inner });
}

/* Trend row: a rank, a name and a view count.
 *
 * There was a sparkline here, drawn from one of four fixed polylines picked by
 * rank — so every fifth row drew exactly the same line as the first, and the
 * shape said nothing about the data. A decoration that imitates a chart is
 * worse than no chart: it invites a reading that is not there. The number is
 * the evidence, so the number is what stays. */
export function trendRow(item, rank) {
  return el('a', {
    class: 'trend-row',
    href: articleHref(item.title),
    html: `
      <span class="trend-rank">${rank}</span>
      <span class="trend-body">
        <span class="trend-name">${esc(item.title)}</span>
        <span class="trend-meta">${item.views ? `${compactNumber(item.views)} views` : esc(item.meta || '')}</span>
      </span>`,
  });
}

/** Skeleton card grid, shown while a view loads. */
export function skeletonGrid(count = 6, variant = 'card') {
  const wrap = el('div', { class: variant === 'q' ? 'q-grid' : variant === 'cat' ? 'cat-grid' : 'grid' });
  for (let i = 0; i < count; i++) {
    wrap.append(el('div', {
      class: variant === 'card' ? 'card' : variant === 'q' ? 'q-card' : 'cat-card',
      html: variant === 'cat'
        ? '<span class="sk-line sk-90"></span>'
        : `<div class="card-thumb placeholder"></div><div class="card-body"><span class="sk-line sk-80"></span><span class="sk-line sk-90"></span><span class="sk-line sk-60"></span></div>`,
      'aria-hidden': 'true',
    }));
  }
  return wrap;
}

/**
 * Turn a failure into something a reader can act on.
 *
 * The audit's P0 on recovery: a failed lookup must never erase the question or
 * leave a blank panel, so every state says what happened, keeps the query
 * visible, and offers one clear next step.
 */
export function describeError(err) {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const message = String(err?.message || err || '');
  /* Branch on the status the caller already knows, before the message. A 404
   * used to be described by regex against the message — and callers pass an
   * already-translated sentence, which matches none of the patterns, so a
   * missing article was reported as "the source could not be reached" with a
   * Retry that re-requested the same 404. */
  const status = Number(err?.status || 0);
  if (status === 404) return { title: t('notFoundTitle'), body: t('notFoundBody'), retry: false };
  if (offline) return { title: t('offlineTitle'), body: t('offlineBody'), retry: true };
  if (/rate-limited|429/i.test(message)) return { title: t('rateLimitedTitle'), body: t('rateLimitedBody'), retry: true };
  if (/not-found|404/i.test(message)) return { title: t('notFoundTitle'), body: t('notFoundBody'), retry: false };
  if (/abort|timeout|Failed to fetch|NetworkError|network/i.test(message)) {
    return { title: t('offlineTitle'), body: t('offlineBody'), retry: true };
  }
  return { title: t('errorTitle'), body: t('errorBody'), retry: true, detail: message };
}

export function errorBox(err, { onRetry, query = '', searchHref: href = '' } = {}) {
  const info = typeof err === 'object' && err && err.__described ? err : describeError(err);
  const box = el('div', { class: 'error-box', role: 'alert' });
  const p = el('p');
  p.append(el('strong', { text: info.title }));
  p.append(document.createTextNode(` ${info.body}`));
  box.append(p);

  // The reader's own words stay on screen, whatever went wrong.
  if (query) box.append(el('p', { class: 'error-query', text: `“${query}”` }));

  const actions = el('div', { class: 'error-actions' });
  if (onRetry && info.retry !== false) {
    const btn = el('button', { type: 'button', class: 'btn btn-primary', text: t('retry') });
    btn.addEventListener('click', onRetry);
    actions.append(btn);
  }
  if (href && query) actions.append(el('a', { class: 'btn btn-ghost', href, text: t('findArticleLabel') }));
  if (actions.children.length) box.append(actions);

  if (info.detail && info.detail !== info.body) box.append(el('p', { class: 'src-credit', text: info.detail }));
  return box;
}

export function emptyState({ iconName = 'info', title, body, cta, ctaHref }) {
  const box = el('div', { class: 'state' });
  box.innerHTML = `<span class="ic">${icon(iconName)}</span><h3>${esc(title)}</h3><p>${esc(body)}</p>`;
  if (cta && ctaHref) box.append(el('a', { class: 'btn btn-primary', href: ctaHref, text: cta }));
  return box;
}

/** The little "read on Wikipedia" + "ask about it" row used under an answer. */
export function rowCta({ title, lang, wikiUrl }) {
  const row = el('div', { class: 'row-cta' });
  row.append(el('a', { class: 'btn btn-primary', href: articleHref(title, lang), text: t('readBreakdown') }));
  row.append(el('a', { class: 'btn btn-ghost', href: searchHref(title, { mode: 'ask', lang }), text: t('askAboutIt') }));
  if (wikiUrl) {
    row.append(el('a', {
      class: 'btn btn-ghost', href: wikiUrl, target: '_blank', rel: 'noopener noreferrer',
      html: `${esc(t('readOnWikipedia'))} ↗`,
    }));
  }
  return row;
}

/** A toast, bottom-centre. */
let toastTimer = null;
export function toast(message, { duration = 2600 } = {}) {
  let node = document.getElementById('veridell-toast');
  if (!node) {
    node = el('div', { id: 'veridell-toast', class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(node);
  }
  node.textContent = message;
  node.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('is-visible'), duration);
}

export { esc, clamp, cleanUrl };
