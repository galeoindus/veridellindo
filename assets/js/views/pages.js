/* Veridellindo — the remaining views, in one place.
 *
 * Explore, On this day, Saved, Reading history, Sources, Topics and the static
 * pages (About, Privacy, Terms, Accessibility, Support, Feedback) all share the
 * same small vocabulary of components, so they live together here.
 */

import { el, clamp, cleanUrl } from '../ui.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { SITE, CATEGORIES } from '../config.js';
import { SOURCE_LIST } from '../sources.js';
import { sectionHead, bandHead, card, catCard, skeletonGrid, errorBox, emptyState, toast } from '../components.js';
import { articleHref, searchHref } from '../router.js';

/* Brand artwork keeps its filename when the drawing changes and /assets/img/brand/*
   is cached for a day, so every URL to it carries the build. The build id is on
   the document the app is running in — the same stamp the HTML pages use. */
const BRAND_BUILD = (typeof document !== 'undefined'
  && document.querySelector('meta[name="veridell-build"]')?.content) || '';
const brandAsset = (file) => `/assets/img/brand/${file}${BRAND_BUILD ? `?v=${BRAND_BUILD}` : ''}`;

/* ------------------------------------------------------------------ explore */

export async function renderExplore(ctx) {
  const wrap = el('div', { class: 'wrap' });
  wrap.append(head(t('explore'), t('exploreBlurb')));

  const section = el('section');
  section.append(bandHead({ title: t('exploreByCategory'), iconName: 'topics', more: 'topics/' }));
  const grid = el('div', { class: 'cat-grid' });
  for (const cat of CATEGORIES) grid.append(catCard(cat));
  section.append(grid);
  wrap.append(section);

  const mount = el('div');
  mount.append(skeletonGrid(6, 'card'));
  wrap.append(mount);
  loadCurated(ctx, mount);
  return wrap;
}

async function loadCurated(ctx, mount) {
  try {
    const lang = ctx.state.contentLang;
    const featured = await ctx.api.featured(lang);
    let pages = featured.mostread || [];
    if (!pages.length) {
      const rows = await ctx.api.mostRead(lang);
      const found = await ctx.api.summaries(lang, rows.map((r) => r.title));
      pages = rows.map((r) => ({ title: r.title, ...(found.get(r.title) || {}) }));
    }
    if (!pages.length) { mount.innerHTML = ''; return; }
    const section = el('section', { class: 'sec' });
    section.append(sectionHead({ title: t('mostRead'), more: '#/today' }));
    const grid = el('div', { class: 'grid' });
    pages.slice(0, 9).forEach((p) => grid.append(card(p, { lang })));
    section.append(grid);
    mount.innerHTML = '';
    mount.append(section);
  } catch {
    mount.innerHTML = '';
  }
}

/* -------------------------------------------------------------- on this day */

export async function renderToday(ctx, route) {
  const wrap = el('div', { class: 'wrap' });
  wrap.append(head(t('onThisDay'), t('todayBlurb')));

  const now = new Date();
  /* `Number('abc')` is NaN and `Number('13')` is a month that does not exist;
   * both used to reach Intl.DateTimeFormat, which throws a RangeError, so a
   * hand-edited or shared link like #/today?m=13 replaced the whole view with
   * "the source could not be reached" — a network error for a URL typo. */
  const wholeNumber = (value, min, max, fallback) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
  };
  const month = wholeNumber(route.query.m, 1, 12, now.getMonth() + 1);
  /* A day is only valid inside its own month: `#/today?m=2&d=31` rolled over to
   * 2 March and labelled the page with a date nobody asked for. */
  const daysInMonth = new Date(2000, month, 0).getDate();
  const day = wholeNumber(route.query.d, 1, daysInMonth, Math.min(now.getDate(), daysInMonth));

  const picker = el('div', { class: 'tabs' });
  const dateLabel = el('span', {
    style: 'padding:8px 12px;font-size:13.5px',
    text: new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long' }).format(new Date(2000, month - 1, day)),
  });
  picker.append(dateLabel);
  // A glyph is not a name: these two carry an aria-label so a screen reader
  // announces the day step instead of reading out the character.
  const prev = el('button', { type: 'button', class: 'tab', text: '‹', 'aria-label': t('previousDay'), title: t('previousDay') });
  const next = el('button', { type: 'button', class: 'tab', text: '›', 'aria-label': t('nextDay'), title: t('nextDay') });
  const go = (delta) => {
    let d = new Date(2000, month - 1, day + delta);
    ctx.navigate(`/today?m=${d.getMonth() + 1}&d=${d.getDate()}`);
  };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  picker.append(prev, next);
  wrap.append(picker);

  const mount = el('div');
  mount.append(el('div', { class: 'state', html: `<span class="spinner" aria-hidden="true"></span><p>${t('loading')}</p>` }));
  wrap.append(mount);
  loadToday(ctx, mount, month, day);
  return wrap;
}

async function loadToday(ctx, mount, month, day) {
  const lang = ctx.state.contentLang;
  try {
    const data = await ctx.api.onThisDay(lang, month, day);
    const events = [...(data.events || []), ...(data.selected || [])];
    mount.innerHTML = '';

    if (!events.length && !(data.births || []).length && !(data.deaths || []).length) {
      /* "Surprise me" pointed at #/today — the page it is on, where the router
       * returns early and nothing happens. It now opens another day of the year. */
      const day = new Date(2024, Math.floor(Math.random() * 12), 1 + Math.floor(Math.random() * 28));
      mount.append(emptyState({
        iconName: 'today', title: t('noEvents'), body: t('todayBlurb'), cta: t('surpriseMe'),
        ctaHref: `#/today?m=${day.getMonth() + 1}&d=${day.getDate()}`,
      }));
      return;
    }

    if (events.length) mount.append(timelineSection(t('eventsHeading'), events, lang));
    if ((data.births || []).length) mount.append(listSection(t('birthsHeading'), data.births, lang));
    if ((data.deaths || []).length) mount.append(listSection(t('deathsHeading'), data.deaths, lang));
    if ((data.holidays || []).length) mount.append(listSection(t('holidaysHeading'), data.holidays, lang));
  } catch (err) {
    mount.innerHTML = '';
    mount.append(errorBox(err, { onRetry: () => loadToday(ctx, mount, month, day) }));
  }
}

function timelineSection(title, items, lang) {
  const section = el('section', { class: 'sec' });
  section.append(sectionHead({ title }));
  const ul = el('ul', { class: 'timeline' });
  for (const item of items.slice(0, 20)) {
    const li = el('li');
    const year = item.year != null ? String(item.year) : '';
    const page = item.pages?.[0];
    li.append(el('span', { class: 'yr', text: year }));
    if (page) {
      li.append(el('a', { href: articleHref(page.title, lang), text: (page.title || '').replace(/_/g, ' ') }));
      li.append(document.createTextNode(` — ${clamp(item.text, 200)}`));
    } else {
      li.append(document.createTextNode(clamp(item.text, 220)));
    }
    ul.append(li);
  }
  section.append(ul);
  return section;
}

function listSection(title, items, lang) {
  const section = el('section', { class: 'sec' });
  section.append(sectionHead({ title }));
  const grid = el('div', { class: 'grid' });
  for (const item of items.slice(0, 9)) {
    const page = item.pages?.[0];
    const thumb = page?.thumbnail ? cleanUrl(page.thumbnail.source || page.thumbnail.url) : '';
    grid.append(card({
      title: (page?.title || clamp(item.text, 60)).replace(/_/g, ' '),
      extract: item.text || '',
      thumb: thumb ? { src: thumb } : null,
    }, { lang }));
  }
  section.append(grid);
  return section;
}

/* --------------------------------------------------------------- bookmarks */

export function renderBookmarks(ctx) {
  // The report's P2: local storage is easy to mistake for account sync.
  const wrap = el('div', { class: 'wrap-narrow' });
  wrap.append(head(t('bookmarks'), t('savedBlurb')));
  const mount = el('div');
  wrap.append(mount);

  const paint = () => {
    const list = ctx.getBookmarks();
    mount.innerHTML = '';
    if (!list.length) {
      mount.append(emptyState({ iconName: 'bookmark', title: t('noBookmarks'), body: t('localOnlyNote'), cta: t('explore'), ctaHref: '#/explore' }));
      return;
    }
    const head = el('div', { class: 'dash-band-head' });
    head.append(el('div', { html: `<h2>${esc(t('readingList'))} <span class="more">${list.length}</span></h2>` }));
    const clear = el('button', { type: 'button', class: 'rail-more', text: t('clearAll') });
    clear.addEventListener('click', () => {
      /* `null` is the browser refusing to write (private mode, full quota).
       * Without this the list repainted from storage unchanged and the
       * button looked dead. */
      if (ctx.clearBookmarks() === null) toast(t('saveFailed'));
      paint();
    });
    head.append(clear);
    mount.append(head);

    const ul = el('ul', { class: 'saved-list' });
    for (const item of list) {
      const li = el('li', { class: 'saved-item' });
      const a = el('a', { class: 'saved-main', href: item.url || articleHref(item.title, item.lang) });
      if (item.thumb) a.append(el('img', { src: cleanUrl(item.thumb), alt: item.question || item.title || '', loading: 'lazy' }));
      else a.append(el('span', { class: 'saved-ph', 'aria-hidden': 'true' }));
      const text = el('span', { class: 'saved-text' });
      text.append(el('strong', { text: item.question || item.title }));
      text.append(el('small', { text: item.extract || item.title }));
      a.append(text);
      li.append(a);
      const del = el('button', { type: 'button', class: 'btn btn-ghost btn-icon saved-del', 'aria-label': t('remove'), html: icon('trash') });
      del.addEventListener('click', () => {
        /* removeBookmark returns null when the write was refused (private mode,
         * full quota). Every other save control checks that; this one took the
         * row away and toasted "Removed" while it was still stored. */
        if (ctx.removeBookmark(item.id) === null) { toast(t('saveFailed')); return; }
        paint();
        toast(t('remove'));
      });
      li.append(del);
      ul.append(li);
    }
    mount.append(ul);
  };
  paint();
  return wrap;
}

/* --------------------------------------------------------------- history */

export function renderHistory(ctx) {
  const wrap = el('div', { class: 'wrap-narrow' });
  wrap.append(head(t('history'), t('historyBlurb')));
  const mount = el('div');
  wrap.append(mount);

  const paint = () => {
    const list = ctx.getHistory();
    mount.innerHTML = '';
    if (!list.length) {
      mount.append(emptyState({ iconName: 'history', title: t('noHistory'), body: t('exploreBlurb'), cta: t('explore'), ctaHref: '#/explore' }));
      return;
    }
    const head = el('div', { class: 'dash-band-head' });
    head.append(el('div', { html: `<h2>${esc(t('history'))} <span class="more">${list.length}</span></h2>` }));
    const clear = el('button', { type: 'button', class: 'rail-more', text: t('clearHistory') });
    clear.addEventListener('click', () => {
      if (ctx.clearHistory() === null) toast(t('saveFailed'));
      paint();
    });
    head.append(clear);
    mount.append(head);

    const ul = el('ul', { class: 'saved-list' });
    for (const item of list) {
      const li = el('li', { class: 'saved-item' });
      const a = el('a', { class: 'saved-main', href: item.url });
      a.append(el('span', { class: 'saved-ph', 'aria-hidden': 'true', html: icon(item.kind === 'ask' ? 'ask' : 'book') }));
      const text = el('span', { class: 'saved-text' });
      text.append(el('strong', { text: item.question || item.title }));
      /* A record written by an older build can have no `readAt`, and
       * `new Date(undefined).toLocaleString()` is the string "Invalid Date". */
      const readAt = new Date(item.readAt);
      const when = Number.isNaN(readAt.getTime()) ? '' : ` · ${readAt.toLocaleString()}`;
      text.append(el('small', { text: `${item.kind === 'ask' ? t('ask') : t('readArticle')}${when}` }));
      a.append(text);
      li.append(a);
      ul.append(li);
    }
    mount.append(ul);
  };
  paint();
  return wrap;
}

/* ------------------------------------------------------------------ sources */

/**
 * Who made this, and what it runs on.
 *
 * Every service the site depends on is named here with what it is used for,
 * because a reader checking a fact deserves to know which machine wrote the
 * sentence and which one is holding the page. The marks are drawn from each
 * provider's initials rather than copied artwork: a logo is a trademark, and
 * the honest thing is to name the service and link to it until the owner
 * supplies the official files.
 *
 * Brand images use local marks where available and official public profile
 * images where appropriate; initials remain visible if a remote mark fails.
 */
const PROVIDERS = '/assets/img/providers';
const CREDITS = [
  { name: 'Bhola Kumar', role: 'Owner and maintainer', initials: 'BK', owner: true, avatar: 'https://github.com/galeoindus.png?size=144' },
  { name: 'Wikipedia', role: 'Article text, pictures and references', href: 'https://www.wikipedia.org', initials: 'W', logo: `${PROVIDERS}/wikipedia.png` },
  { name: 'Wikidata', role: 'Facts and identifiers', href: 'https://www.wikidata.org', initials: 'WD', logo: `${PROVIDERS}/wikidata.svg` },
  { name: 'Wikimedia Commons', role: 'Images and their licences', href: 'https://commons.wikimedia.org', initials: 'WC', logo: `${PROVIDERS}/commons.png` },
  { name: 'Cloudflare Pages', role: 'Hosting and delivery', href: 'https://www.cloudflare.com', initials: 'CF', logo: `${PROVIDERS}/cloudflare.png` },
  { name: 'OpenRouter', role: 'Preferred server-side text-model gateway when its Cloudflare Pages Secret is configured; the key never reaches the browser', href: 'https://openrouter.ai/', initials: 'OR' },
  { name: 'Workers AI', role: 'Text provider when OpenRouter is not configured or is explicitly selected; image generation remains on Workers AI', href: 'https://developers.cloudflare.com/workers-ai/', initials: 'AI', logo: `${PROVIDERS}/cloudflare.png` },
  { name: 'Sarvam AI', role: 'AI-assisted development contribution for parts of the code, writing and audits; not the live chat backend', href: 'https://www.sarvam.ai', initials: 'SA' },
  { name: 'Google Translate', role: 'Machine translation of articles', href: 'https://translate.google.com', initials: 'GT', logo: `${PROVIDERS}/translate.png` },
  { name: 'MyMemory', role: 'Fallback translation service', href: 'https://mymemory.translated.net', initials: 'MM', logo: 'https://mymemory.translated.net/favicon.ico' },
];

/* Attach image state before setting src. Assigning src in `el()` used to
 * start a cached image request before the load/error handlers were attached.
 * A missed load left initials visible beneath transparent third-party marks.
 * Registering first means even a fast cached response is observed reliably.
 */
function watchCreditImage(image, src, onLoad, onError) {
  let settled = false;
  const loaded = () => {
    if (settled) return;
    settled = true;
    onLoad?.();
  };
  const failed = () => {
    if (settled) return;
    settled = true;
    onError?.();
  };
  image.addEventListener('load', loaded, { once: true });
  image.addEventListener('error', failed, { once: true });
  image.src = src;
  /* A cached image can already be complete by the time the element is
     attached to its logo well. Observe that state as well as future events. */
  if (image.complete && image.naturalWidth > 0) loaded();
  return image;
}

function creditsSection() {
  const section = el('section', { class: 'sec credits' });
  section.append(sectionHead({ title: t('creditsTitle') }));
  section.append(el('p', { class: 'credits-note', text: t('creditsBody') }));

  const owner = CREDITS.find((c) => c.owner);
  if (owner) {
    const card = el('div', { class: 'credit-owner' });
    const avatar = el('div', { class: 'credit-avatar', 'aria-hidden': 'true' });
    avatar.append(el('span', { class: 'credit-initials', text: owner.initials }));
    if (owner.avatar) {
      const img = el('img', { alt: '', loading: 'lazy', decoding: 'async' });
      watchCreditImage(
        img,
        owner.avatar,
        () => { avatar.dataset.hasPhoto = 'true'; },
        () => { img.remove(); delete avatar.dataset.hasPhoto; },
      );
      avatar.append(img);
    }
    card.append(avatar);
    const text = el('div');
    text.append(el('h3', { text: owner.name }));
    text.append(el('p', { text: `${owner.role} · ${t('creditsOwner')}` }));
    card.append(text);
    section.append(card);
  }

  const grid = el('div', { class: 'credit-grid' });
  for (const credit of CREDITS.filter((c) => !c.owner)) {
    const card = el('a', {
      class: 'credit-card',
      href: credit.href,
      target: '_blank',
      rel: 'noopener noreferrer',
    });
    // The real mark where one exists, the initials where it does not: both are
    // inside the same tile, so the row keeps one rhythm either way.
    const tile = el('span', { class: `credit-tile${credit.logo ? ' has-logo' : ''}`, 'aria-hidden': 'true' });
    tile.append(el('span', { class: 'credit-logo-initials', text: credit.initials }));
    if (credit.logo) {
      const img = el('img', { alt: '', loading: 'lazy', decoding: 'async' });
      watchCreditImage(
        img,
        credit.logo,
        () => tile.classList.add('has-loaded-logo'),
        () => { img.remove(); tile.classList.remove('has-loaded-logo'); },
      );
      tile.append(img);
    }
    card.append(tile);
    const text = el('span', { class: 'credit-text' });
    text.append(el('strong', { text: credit.name }));
    text.append(el('span', { text: credit.role }));
    card.append(text);
    grid.append(card);
  }
  section.append(grid);
  section.append(el('p', { class: 'src-credit', text: t('creditsMarks') }));
  return section;
}

export function renderSources() {
  const wrap = el('div', { class: 'wrap sources-page' });
  const head = el('div', { class: 'article-head' });
  head.append(el('span', { class: 'kicker', text: `${SOURCE_LIST.length} open sources · no API keys` }));
  head.append(el('h1', { class: 'article-title', text: t('sources') }));
  head.append(el('p', { class: 'article-sub', text: t('libraryBlurb') }));
  wrap.append(head);
  wrap.append(el('div', { class: 'article-actions', html: `<a class="btn btn-primary" href="#/library">${esc(t('library'))}</a>` }));

  const families = [
    ['Wikimedia', 'wikimedia'],
    ['Books', 'books'],
    ['Research', 'research'],
    ['Archive', 'archive'],
  ];
  for (const [title, family] of families) {
    const list = SOURCE_LIST.filter((s) => s.family === family);
    if (!list.length) continue;
    const section = el('section', { class: 'sec' });
    section.append(sectionHead({ title }));
    const grid = el('div', { class: 'src-grid' });
    for (const source of list) {
      const group = el('div', { class: 'src-group' });
      group.append(el('h3', { html: `<a href="${source.home}" target="_blank" rel="noopener noreferrer">${esc(source.name)}</a>` }));
      const ul = el('ul', { class: 'line-list' });
      ul.append(el('li', { html: `<strong>${esc(t('whatItIs'))}:</strong> ${esc(source.kind)}` }));
      ul.append(el('li', { html: `<strong>${esc(t('howToUse'))}:</strong> ${esc(new URL(source.home).host)}` }));
      ul.append(el('li', { html: `<strong>${esc(t('licence'))}:</strong> ${esc(source.licence || '—')}` }));
      group.append(ul);
      grid.append(group);
    }
    section.append(grid);
    wrap.append(section);
  }
  wrap.append(creditsSection());
  wrap.append(el('p', { class: 'ask-note', style: 'margin-top:20px', text: t('attribution') }));
  return wrap;
}

/* ------------------------------------------------------------------- topics */

export function renderTopics(ctx) {
  const wrap = el('div', { class: 'wrap' });
  wrap.append(head(t('topics'), t('topicsBlurb')));
  const grid = el('div', { class: 'topics-grid' });
  CATEGORIES.forEach((cat, i) => {
    const a = el('a', { class: 'topic-card', href: searchHref(cat.query) });
    const topicHead = el('div', { class: 'topic-head' });
    topicHead.append(el('span', { class: 'topic-num', text: String(i + 1) }));
    topicHead.append(el('span', { html: `<strong>${esc(cat.label)}</strong>` }));
    a.append(topicHead);
    a.append(el('p', { text: t('exploreBlurb') }));
    a.append(el('span', { class: 'topic-goto', text: `${t('viewAll')} →` }));
    grid.append(a);
  });
  wrap.append(grid);

  const articles = el('section', { class: 'sec' });
  articles.append(sectionHead({ title: t('fullArticles'), more: '/articles/', moreLabel: t('browseArticles') }));
  articles.append(el('p', { text: t('fullArticlesBlurb') }));
  const cta = el('div', { class: 'article-actions' });
  cta.append(el('a', { class: 'btn btn-primary', href: '/articles/', text: t('browseArticles') }));
  articles.append(cta);
  wrap.append(articles);
  return wrap;
}

/* ------------------------------------------------------------ static pages */

const STATIC = {
  about: {
    title: 'About Veridellindo',
    body: [
      'Veridellindo is an independent reader for the free knowledge published by the Wikimedia projects. Its reader views find relevant material, organise it into a shorter reading experience, and link back to the published source. Amigo at /amigo/ is a separate conversational assistant.',
      'The article-reader views present material from published sources and should be distinguished from Amigo responses, which may be AI-generated. A model-generated explanation is not itself a primary source: readers should open the linked evidence and check important claims against it.',
      'Search and article reading happen in your browser: requests go directly to the public Wikimedia APIs. Veridellindo also provides Amigo at /amigo/. When you send a message there, the conversation context is sent to this site’s same-origin /api/chat endpoint and forwarded to the AI provider selected or configured for the deployment. Cloudflare Workers AI is the only provider: it searches the web for sources and answers from them. Amigo conversation history is stored in your browser. Translate is a separate, user-initiated feature that sends the selected article text to its translation service. Do not send passwords, payment details, or other sensitive information to Amigo.'
    ],
  },
  privacy: {
    title: 'Privacy',
    body: [
      'No account is required for reading or for using Amigo. Search and article requests are sent directly from your browser to the public Wikimedia APIs, which may process request data under Wikimedia’s own privacy policy.',
      'Bookmarks, reading history and preferences are stored in your browser. Amigo conversation history is stored locally in IndexedDB on your device. Clearing this site’s browser data removes those local records.',
      'When you send a message to Amigo, the message and the conversation context needed to answer it are sent to this site’s /api/chat endpoint. The endpoint uses Cloudflare Workers AI, and searches the web for numbered sources before it answers. The configured AI provider receives the text needed to generate the response and handles it under its own terms and privacy policy. The site does not expose provider credentials to the browser. Do not submit passwords, payment details, or other sensitive information.',
      'Translation is a separate, user-initiated feature. When you press Translate, the selected article text is sent to the configured machine-translation service, which processes it under its own terms. The original article is not modified.',
      'The optional “Understand meaning” feature downloads a small model from a public CDN the first time you switch it on. It runs entirely on your device; your questions are not sent anywhere for it.',
      'No analytics and no session replay runs on this site. The one third-party analytics script it used, Microsoft Clarity, was removed in version 6.12.0: its loader file, its script tag on every page and its Content-Security-Policy allowances are all gone. Nothing records which pages you open or what you click, and no page-view data is sent to a third party.',
    ],
  },
  terms: {
    title: 'Terms of use',
    body: [
      'Veridellindo is provided as-is, for reading and research. It comes with no warranty of accuracy or availability.',
      'The content it shows belongs to the Wikimedia community and is reused under the licences described on the Sources & attribution page. You are responsible for respecting those licences when you reuse it.',
      'Do not use Veridellindo to misrepresent quoted material as original writing, or in any way that breaks the Wikimedia Foundation’s terms of use.',
    ],
  },
  accessibility: {
    title: 'Accessibility',
    body: [
      'Veridellindo aims to meet WCAG 2.2 level AA. Text is resizable, the interface works with a keyboard alone, and every interactive control has an accessible name.',
      'The interface can follow your system light/dark preference, and a Reading comfort switch makes translucent surfaces fully opaque for readers who find them hard to read.',
      'If something here is not usable for you, please tell us through the Feedback page. Accessibility reports go to the top of the queue.',
    ],
  },
};

export function renderStatic(name) {
  const data = STATIC[name] || { title: t('notFound'), body: [t('notFoundBody')] };
  const wrap = el('div', { class: 'wrap-narrow' });
  const head = el('div', { class: 'article-head' });
  head.append(el('h1', { class: 'article-title', text: data.title }));
  wrap.append(head);
  const page = el('div', { class: 'page' });
  for (const para of data.body) page.append(el('p', { text: para }));
  if (name === 'about') {
    page.append(el('p', { html: `Version <strong>${esc(SITE.version)}</strong> · <a href="${SITE.repo}" target="_blank" rel="noopener noreferrer">Source on GitHub</a>` }));
    page.append(el('p', { html: `Who made it, when, and what it stands on: <a href="#/credits">credits</a>.` }));
  }
  wrap.append(page);
  return wrap;
}

/* ----------------------------------------------------------------- credits */

/*
 * One page that answers the questions a reader reasonably asks of a site like
 * this: who made it, when, on whose shoulders, and what may I reuse.
 *
 * Two rules keep it honest. Every name here is either the maintainer or a
 * project that is genuinely used, and no one is listed who has not agreed to
 * be listed — a credit is not something you can hand someone without asking.
 * The numbers are a snapshot: they were read off the repository on the date in
 * CREDITS_ASOF and are not computed at runtime, because a static page has no
 * business calling the GitHub API to tell you its own history.
 */

const CREDITS_ASOF = '13 December 2026';

const CREDIT_TIMELINE = [
  {
    index: '01', version: 'FOUNDATION', date: '20 October 2026',
    title: 'Project founded',
    detail: 'The repository history records the first project files and the foundations of the plain HTML, CSS and JavaScript application.',
  },
  {
    index: '02', version: 'v3.0.0', date: '23 October 2026',
    title: 'First public release',
    detail: 'The first public version brought Ask, Search, article reading, On this day, Explore and source attribution to Cloudflare Pages.',
  },
  {
    index: '03', version: `v${SITE.version}`, date: '13 December 2026',
    title: 'Latest release · v7.1.6',
    detail: 'The current 7.1.6 release continues the Aurora Editorial design system, shared visual consistency, source attribution and contributor-page improvements.',
  },
];

const CREDIT_GROUPS = [
  {
    title: 'Knowledge and open data',
    intro: 'Public knowledge projects, structured data and media. Each project has its own reuse and attribution rules.',
    items: [
      { name: 'Wikipedia', what: 'Article text, summaries, article images and references are read from the public encyclopaedia. The original page remains linked.', detail: 'Knowledge source', licence: 'Text: CC BY-SA 4.0 · images: per-file licence', href: 'https://www.wikipedia.org/', logo: `${PROVIDERS}/wikipedia.png`, initials: 'W' },
      { name: 'Wikidata', what: 'Structured facts, identifiers, labels and cross-language links connect related knowledge.', detail: 'Structured data', licence: 'CC0 1.0', href: 'https://www.wikidata.org/', logo: `${PROVIDERS}/wikidata.svg`, initials: 'WD' },
      { name: 'Wikimedia Commons', what: 'Media repository used for article imagery. Each file retains its own creator credit and licence.', detail: 'Open media library', licence: 'Per-file licence', href: 'https://commons.wikimedia.org/', logo: `${PROVIDERS}/commons.png`, initials: 'WC' },
      { name: 'Wikimedia sister projects', logo: 'https://cdn.simpleicons.org/wikimediafoundation', what: 'Wikiquote, Wikisource, Wikinews, Wikibooks, Wikiversity, Wikivoyage and Wiktionary extend discovery beyond Wikipedia.', detail: 'Knowledge collections', licence: 'Project-specific CC BY-SA / CC BY terms', href: 'https://www.wikimedia.org/', initials: 'WM' },
    ],
  },
  {
    title: 'Infrastructure and AI providers',
    intro: 'The hosting platform, server-side API gateway and model providers. Hosted services are not described as open-source software.',
    items: [
      { name: 'Cloudflare Pages', what: 'Hosts the static site and serves the same-origin Pages Functions for chat, research, answers and Wikimedia reads.', detail: 'Hosting and API runtime', licence: 'Hosted platform service', href: 'https://pages.cloudflare.com/', logo: `${PROVIDERS}/cloudflare.png`, initials: 'CF' },
      { name: 'OpenRouter', logo: 'https://cdn.simpleicons.org/openrouter', what: 'Preferred server-side text-model gateway when OPENROUTER_API_KEY is configured as a Cloudflare Pages Secret. The browser never receives the key.', detail: 'Preferred text AI gateway', licence: 'Hosted API · model pricing and provider terms vary', href: 'https://openrouter.ai/', initials: 'OR' },
      { name: 'Cloudflare Workers AI', what: 'Provides text when OpenRouter is not configured or Workers AI is selected; Image generation remains on Workers AI.', detail: 'Text fallback / image generation', licence: 'Hosted inference service', href: 'https://developers.cloudflare.com/workers-ai/', logo: `${PROVIDERS}/cloudflare.png`, initials: 'AI' },
      { name: 'GitHub', what: 'Public source repository, issue history, review trail and automation workflows used to maintain the project.', detail: 'Source collaboration', licence: 'Veridellindo code: MIT', href: SITE.repo, logo: 'https://github.com/favicon.ico', initials: 'GH' },
    ],
  },
  {
    title: 'Language and on-device research',
    intro: 'Translation services and optional semantic tools. The meaning ranker runs in the reader’s browser after the reader enables it.',
    items: [
      { name: 'Google Translate', what: 'An optional translation route. Article text is sent to the service only when a reader starts a translation.', detail: 'Machine translation', licence: 'Hosted service · terms apply', href: 'https://translate.google.com/', logo: `${PROVIDERS}/translate.png`, initials: 'GT' },
      { name: 'MyMemory', what: 'An additional translation route used by the article translation feature.', detail: 'Translation service', licence: 'Hosted service · free limits may change', href: 'https://mymemory.translated.net/', logo: 'https://mymemory.translated.net/favicon.ico', initials: 'MM' },
      { name: 'Transformers.js', what: 'Runs the optional sentence-embedding pipeline in the browser for local semantic ranking.', detail: 'Browser-side ML library', licence: 'Apache-2.0', href: 'https://github.com/huggingface/transformers.js', logo: 'https://github.com/huggingface.png?size=96', initials: 'TJ' },
      { name: 'all-MiniLM-L6-v2', what: 'The compact sentence-embedding model used by “Understand meaning”. It re-orders sentences; it does not write facts.', detail: 'On-device semantic model', licence: 'Apache-2.0', href: 'https://huggingface.co/Xenova/all-MiniLM-L6-v2', logo: 'https://huggingface.co/favicon.ico', initials: 'ML' },
    ],
  },
  {
    title: 'Open-source build and test tools',
    intro: 'These dependencies support repository checks, accessibility audits, image processing and test automation; they are not all downloaded by a normal site visitor.',
    items: [
      { name: 'Python 3', logo: '/assets/img/credits/python.svg', what: 'Build-time runtime for generating static article pages and repository content.', detail: 'Article generator runtime', licence: 'PSF-2.0', href: 'https://www.python.org/', initials: 'PY' },
      { name: 'Beautiful Soup 4', logo: 'https://github.com/wention.png?size=96', what: 'HTML parsing library used by the Python article generator.', detail: 'Build dependency', licence: 'MIT', href: 'https://www.crummy.com/software/BeautifulSoup/', initials: 'BS' },
      { name: 'lxml', logo: 'https://github.com/lxml.png?size=96', what: 'HTML/XML parser used by the Python article generator.', detail: 'Build dependency', licence: 'BSD-3-Clause', href: 'https://lxml.de/', initials: 'LX' },
      { name: 'Git', logo: '/assets/img/credits/git.svg', what: 'Open-source version-control tool used to maintain and release the repository.', detail: 'Development tool', licence: 'GPL-2.0-only', href: 'https://git-scm.com/', initials: 'GT' },
      { name: 'Chromium', logo: 'https://github.com/chromium.png?size=96', what: 'Open-source browser used for automated responsive and interaction checks.', detail: 'Browser test target', licence: 'BSD-3-Clause', href: 'https://www.chromium.org/', initials: 'CH' },
      { name: 'Node.js', logo: '/assets/img/credits/nodedotjs.svg', what: 'JavaScript runtime used by the repository build, checks and test tooling.', detail: 'Build and test runtime', licence: 'MIT', href: 'https://nodejs.org/', initials: 'JS' },
      { name: 'jsdom', logo: 'https://github.com/jsdom.png?size=96', what: 'DOM implementation used in automated tests and development checks.', detail: 'Test dependency', licence: 'MIT', href: 'https://github.com/jsdom/jsdom', initials: 'JD' },
      { name: 'axe-core', logo: 'https://github.com/dequelabs.png?size=96', what: 'Accessibility rule engine used by the site’s automated accessibility audit.', detail: 'Accessibility testing', licence: 'MPL-2.0', href: 'https://github.com/dequelabs/axe-core', initials: 'AX' },
      { name: 'sharp', logo: '/assets/img/credits/sharp.svg', what: 'Image processing library used by build scripts to prepare image and brand assets.', detail: 'Build dependency', licence: 'Apache-2.0', href: 'https://github.com/lovell/sharp', initials: 'SH' },
      { name: 'ws', logo: 'https://github.com/websockets.png?size=96', what: 'WebSocket implementation used by browser and integration test tooling.', detail: 'Test dependency', licence: 'MIT', href: 'https://github.com/websockets/ws', initials: 'WS' },
    ],
  },
];

const CREDIT_PEOPLE = [
  { name: 'Bhola Kumar', role: 'Project creator and maintainer. Responsible for product direction, design, code, writing, review and releases.', kind: 'Human maintainer', href: 'https://github.com/galeoindus', avatar: 'https://github.com/galeoindus.png?size=128', initials: 'BK' },
  { name: 'Veridellindo project mark', role: 'The site’s own identity and visual system. This is the project mark, not a separate human contributor.', kind: 'Project identity', avatar: brandAsset('logo-96.png'), initials: 'IM' },
  { name: 'GitHub Actions', role: 'Automates build stamping and deployment workflows when changes are pushed to the repository.', kind: 'Repository automation', href: 'https://github.com/features/actions', avatar: 'https://github.com/github-actions.png?size=128', initials: 'GA' },
  { name: 'Dependabot', role: 'Keeps dependency update proposals visible so project dependencies can be reviewed and maintained.', kind: 'Dependency automation', href: 'https://github.com/dependabot', avatar: 'https://github.com/dependabot.png?size=128', initials: 'DB' },
];

function creditLogo(item, className = '') {
  const initials = item.initials || item.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const frame = el('span', { class: `credit-logo-frame ${className}`.trim(), 'aria-hidden': 'true' });
  frame.append(el('span', { class: 'credit-logo-fallback', text: initials }));
  if (item.logo) {
    const image = el('img', { class: 'credit-logo-image', alt: '', loading: 'lazy', decoding: 'async' });
    watchCreditImage(
      image,
      item.logo,
      () => frame.classList.add('has-image'),
      () => { image.remove(); frame.classList.remove('has-image'); },
    );
    frame.append(image);
  }
  return frame;
}

function creditGroupCard(item) {
  const card = el('a', {
    class: 'credit-stack-card', href: item.href, target: '_blank', rel: 'noopener noreferrer',
    'aria-label': `${item.name}: ${item.what}`,
  });
  /* The mark is a direct child of the card and the text sits in one column
     beside it. It used to share a flex row with the role chip, so a chip that
     wrapped pushed the mark to a different height on that card alone. */
  card.append(creditLogo(item));
  const body = el('div', { class: 'credit-stack-body' });
  body.append(el('span', { class: 'credit-role-chip', text: item.detail }));
  body.append(el('h3', { class: 'credit-stack-name', text: item.name }));
  body.append(el('p', { class: 'credit-stack-description', text: item.what }));
  body.append(el('span', { class: 'credit-stack-licence', text: item.licence }));
  body.append(el('span', { class: 'credit-stack-open', text: 'Visit official website ↗', 'aria-hidden': 'true' }));
  card.append(body);
  return card;
}

export function renderCredits() {
  const wrap = el('div', { class: 'wrap-narrow credits-page' });
  wrap.append(head(t('credits'), 'The people, tools and open-knowledge projects behind Veridellindo.'));

  /* --- project identity ------------------------------------------------ */
  const identity = el('section', { class: 'credit-identity' });
  const identityBrand = el('div', { class: 'credit-identity-brand' });
  // 88px on screen is 176 device pixels at 2x, so a single 96px file was being
  // upscaled and read as blurry. The srcset lets the browser take the 192 or
  // 384 file instead.
  const mark = el('img', {
    class: 'credit-identity-mark',
    src: brandAsset('logo-192.png'),
    srcset: `${brandAsset('logo-96.png')} 96w, ${brandAsset('logo-192.png')} 192w, ${brandAsset('logo-384.png')} 384w`,
    sizes: '88px',
    alt: 'Veridellindo project logo',
    width: '88', height: '88', decoding: 'async',
  });
  identityBrand.append(mark);
  const identityCopy = el('div', { class: 'credit-identity-copy' });
  identityCopy.append(el('span', { class: 'kicker', text: 'An independent knowledge project' }));
  identityCopy.append(el('h2', { text: 'Veridellindo' }));
  identityCopy.append(el('p', { text: 'A reader and research interface for open knowledge — bringing Wikipedia articles, references and optional AI explanations into one calm workspace.' }));
  identityBrand.append(identityCopy);
  identity.append(identityBrand);
  const identityTags = el('div', { class: 'credit-identity-tags' });
  identityTags.append(el('span', { class: 'credit-origin-chip', text: 'India-first knowledge project' }));
  identityTags.append(el('span', { class: 'credit-identity-chip', text: `Version ${SITE.version}` }));
  identityTags.append(el('span', { class: 'credit-identity-chip', text: 'Open source · MIT' }));
  identity.append(identityTags);
  wrap.append(identity);

  /* --- the maker ------------------------------------------------------- */
  const maker = el('section', { class: 'credit-maker credit-maker-v2' });
  const avatar = el('div', { class: 'credit-avatar', 'aria-hidden': 'true' });
  const photo = el('img', { alt: '', width: '96', height: '96', loading: 'lazy', decoding: 'async' });
  watchCreditImage(
    photo,
    'https://github.com/galeoindus.png?size=192',
    () => { avatar.dataset.hasPhoto = 'true'; },
    () => { photo.remove(); delete avatar.dataset.hasPhoto; },
  );
  avatar.append(photo, el('span', { class: 'credit-initials', text: 'BK' }));
  maker.append(avatar);
  const who = el('div', { class: 'credit-who' });
  who.append(el('span', { class: 'kicker', text: 'Created and maintained by' }));
  who.append(el('h2', { class: 'credit-name', text: 'Bhola Kumar' }));
  who.append(el('p', { text: 'The project is independently designed, written and maintained by its creator. The maintainer reviews and takes responsibility for the site’s code, content presentation and releases.' }));
  const links = el('p', { class: 'credit-links' });
  links.append(el('a', { href: SITE.repo, target: '_blank', rel: 'noopener noreferrer', text: 'Explore source code ↗' }));
  links.append(el('span', { text: ' · ' }));
  links.append(el('a', { href: '#/feedback', text: 'Send a correction' }));
  who.append(links);
  maker.append(who);
  wrap.append(maker);

  /* --- project facts --------------------------------------------------- */
  const facts = el('section', { class: 'credit-facts-section', 'aria-label': 'Project version and release details' });
  const factGrid = el('div', { class: 'credit-fact-grid' });
  const factCards = [
    { label: 'Project started', value: '20 October 2026', detail: 'The first project files and design system.' },
    { label: 'First public release', value: 'v3.0.0', detail: 'Released 23 October 2026 · first public version.' },
    { label: 'Latest release', value: `v${SITE.version}`, detail: 'Current repository release · 13 December 2026.' },
    { label: 'Code licence', value: 'MIT', detail: 'Open-source licence for Veridellindo code.' },
  ];
  for (const item of factCards) {
    const card = el('article', { class: 'credit-fact-card' });
    card.append(el('span', { class: 'credit-fact-label', text: item.label }));
    card.append(el('strong', { class: 'credit-fact-value', text: item.value }));
    card.append(el('p', { class: 'credit-fact-detail', text: item.detail }));
    factGrid.append(card);
  }
  const buildCard = el('article', { class: 'credit-fact-card credit-fact-card-build' });
  buildCard.append(el('span', { class: 'credit-fact-label', text: 'Live build' }));
  buildCard.append(el('strong', { id: 'creditBuild', class: 'credit-fact-value credit-build', text: `v${SITE.version} · checking…` }));
  buildCard.append(el('p', { class: 'credit-fact-detail', text: 'Exact deployed build and timestamp, checked against version.json.' }));
  factGrid.append(buildCard);
  facts.append(factGrid);
  wrap.append(facts);

  /* --- the timeline ---------------------------------------------------- */
  const history = el('section', { class: 'sec credit-section credit-history-section' });
  history.append(sectionHead({ title: 'Project history & releases' }));
  history.append(el('p', { class: 'credit-section-intro', text: 'A short history of the project, from its first files to the current release.' }));
  const ol = el('ol', { class: 'credit-timeline credit-timeline-grid', 'aria-label': 'Veridellindo project milestones' });
  for (const step of CREDIT_TIMELINE) {
    const li = el('li', { class: 'credit-release-card' });
    const topline = el('div', { class: 'credit-release-topline' });
    topline.append(el('span', { class: 'credit-release-index', 'aria-hidden': 'true', text: step.index }));
    topline.append(el('span', { class: 'credit-release-version', text: step.version }));
    li.append(topline);
    li.append(el('time', { class: 'credit-when', text: step.date, datetime: step.date === '20 October 2026' ? '2026-10-20' : step.date === '23 October 2026' ? '2026-10-23' : '2026-12-13' }));
    li.append(el('h3', { class: 'credit-release-title', text: step.title }));
    li.append(el('p', { class: 'credit-release-detail', text: step.detail }));
    ol.append(li);
  }
  history.append(ol);
  wrap.append(history);

  /* --- project structure ----------------------------------------------- */
  const structure = el('section', { class: 'sec credit-section credit-structure-section' });
  structure.append(sectionHead({ title: 'Project structure' }));
  structure.append(el('p', {
    class: 'credit-section-intro',
    text: 'A map of the repository: each area has one responsibility, from the browser interface and design system to server functions, generated content and quality checks.',
  }));
  const structureItems = [
    { path: 'assets/js/', title: 'Browser application', detail: 'ES modules for routing, state, search, article reading, translation, voice and shared UI. The views/ folder contains individual screens; reconstruction/ contains the active app shell.' },
    { path: 'assets/css/design/', title: 'Design system', detail: 'tokens.css defines colour, spacing, type and surfaces; base.css defines global foundations; components.css defines reusable cards, controls, grids and page components.' },
    { path: 'functions/api/', title: 'Server-side endpoints', detail: 'Cloudflare Pages Functions handle same-origin API work, including grounded chat and other protected server operations. Secrets stay on the server.' },
    { path: 'amigo/ · amigo-worker/', title: 'Amigo assistant', detail: 'amigo/ contains the standalone chat interface and its styles; amigo-worker/ contains the optional Worker deployment package.' },
    { path: 'articles/ · topics/ · questions/', title: 'Published knowledge', detail: 'Generated, indexable article pages and static discovery indexes. The browser app also reads public Wikimedia sources directly.' },
    { path: 'scripts/ · test/', title: 'Build, release and QA', detail: 'scripts/ contains build stamping, generation, audits and release utilities; test/ contains Node.js regression, integration, accessibility and runtime tests.' },
    { path: 'docs/ · .github/', title: 'Project operations', detail: 'Documentation, contribution guidance, audits, issue templates and GitHub Actions workflows live here.' },
  ];
  const structureGrid = el('div', { class: 'credit-structure-grid' });
  for (const item of structureItems) {
    const card = el('article', { class: 'credit-structure-card' });
    card.append(el('code', { class: 'credit-structure-path', text: item.path }));
    card.append(el('h3', { class: 'credit-structure-title', text: item.title }));
    card.append(el('p', { class: 'credit-structure-detail', text: item.detail }));
    structureGrid.append(card);
  }
  structure.append(structureGrid);
  wrap.append(structure);

  /* --- providers and source projects ---------------------------------- */
  const stack = el('section', { class: 'sec credit-section' });
  stack.append(sectionHead({ title: 'The technology and knowledge behind the site' }));
  stack.append(el('p', { class: 'credit-section-intro', text: 'Each logo links to its owner’s official website. The descriptions explain the actual role each project or service has in Veridellindo.' }));
  for (const groupData of CREDIT_GROUPS) {
    const group = el('section', { class: 'credit-stack-group' });
    const heading = el('div', { class: 'credit-stack-group-heading' });
    heading.append(el('h3', { text: groupData.title }));
    heading.append(el('p', { text: groupData.intro }));
    group.append(heading);
    const grid = el('div', { class: 'credit-stack-grid' });
    groupData.items.forEach((item) => grid.append(creditGroupCard(item)));
    group.append(grid);
    stack.append(group);
  }
  wrap.append(stack);

  /* --- Sarvam AI: development acknowledgement ------------------------ */
  const ai = el('section', { class: 'sec credit-section' });
  ai.append(sectionHead({ title: 'AI-assisted development' }));
  ai.append(el('p', { class: 'credit-section-intro', text: 'AI tools assisted parts of the project’s development. The maintainer reviewed, tested and accepted the changes and remains responsible for the final product.' }));
  const sarvam = el('article', { class: 'credit-sarvam-card' });
  /* The official wordmark, taken from Sarvam's own brand assets rather than
   * redrawn here — a credit is worth showing a mark only if the mark is the
   * owner's. Both files are the ones published for use on light and dark
   * backgrounds; the frame keeps a white plate under the black one so the
   * logo never sits on a dark card and disappear. */
  const sarvamLogo = el('a', {
    class: 'credit-sarvam-logo has-image',
    href: 'https://www.sarvam.ai/', target: '_blank', rel: 'noopener noreferrer',
    'aria-label': 'Sarvam AI — official website',
  });
  sarvamLogo.append(el('img', {
    src: '/assets/img/partners/sarvam-wordmark-black.svg',
    alt: 'Sarvam AI', width: '202', height: '32', loading: 'lazy', decoding: 'async',
  }));
  sarvam.append(sarvamLogo);
  const sarvamCopy = el('div', { class: 'credit-sarvam-copy' });
  sarvamCopy.append(el('span', { class: 'credit-role-chip credit-role-chip-featured', text: 'AI development contributor' }));
  sarvamCopy.append(el('h3', { text: 'Sarvam AI' }));
  sarvamCopy.append(el('p', { text: 'Acknowledged for AI-assisted work on parts of the code, writing and project audits. Sarvam AI is an Indic-language AI company building AI from India; this credit recognises development assistance, not authorship of the site.' }));
  sarvamCopy.append(el('a', { class: 'credit-official-link', href: 'https://www.sarvam.ai/brand-guidelines', target: '_blank', rel: 'noopener noreferrer', text: 'Official brand and logo guidelines ↗' }));
  sarvam.append(sarvamCopy);
  ai.append(sarvam);
  ai.append(el('p', { class: 'credit-disclosure-note', text: 'Attribution note: this acknowledgement does not mean the website is “powered by Sarvam AI”, sponsored by Sarvam, or endorsed by the company. Text chat uses OpenRouter when its Cloudflare Pages Secret is configured and otherwise can use Cloudflare Workers AI; image generation remains on Workers AI. Sarvam AI is credited for development assistance only, not as the live AI provider. The wordmark is shown unaltered to identify the contributor.' }));
  wrap.append(ai);

  /* --- contributors ---------------------------------------------------- */
  const people = el('section', { class: 'sec credit-section' });
  people.append(sectionHead({ title: 'People and project contributors' }));
  people.append(el('p', { class: 'credit-section-intro', text: `A transparent snapshot of the human, project and automation roles recorded in the repository as of ${CREDITS_ASOF}. Automation accounts are identified as tools, not as people.` }));
  const peopleGrid = el('div', { class: 'credit-people-grid' });
  for (const person of CREDIT_PEOPLE) {
    const tag = person.href ? 'a' : 'article';
    const attrs = person.href
      ? { class: 'credit-person-card', href: person.href, target: '_blank', rel: 'noopener noreferrer' }
      : { class: 'credit-person-card' };
    const card = el(tag, attrs);
    const avatarKind = person.avatar?.includes('github.com/galeoindus') ? ' is-photo' : '';
    const personAvatar = el('span', { class: `credit-person-avatar credit-person-avatar-v2${avatarKind}`, 'aria-hidden': 'true' });
    personAvatar.append(el('span', { class: 'credit-person-initials', text: person.initials }));
    if (person.avatar) {
      const image = el('img', { alt: '', loading: 'lazy', decoding: 'async' });
      /* Keep the initials until a real image has loaded. The state is explicit
         on the card, not inferred from :has(img), which older Android browsers
         do not support. */
      watchCreditImage(
        image,
        person.avatar,
        () => { card.dataset.hasAvatar = 'true'; },
        () => { image.remove(); delete card.dataset.hasAvatar; },
      );
      personAvatar.append(image);
    }
    /* Same shape as the project cards: one mark, one column of text. */
    card.append(personAvatar);
    const personBody = el('div', { class: 'credit-person-body' });
    personBody.append(el('span', { class: 'credit-person-kind', text: person.kind }));
    personBody.append(el('h3', { class: 'credit-person-name', text: person.name }));
    personBody.append(el('p', { class: 'credit-person-role', text: person.role }));
    if (person.href) personBody.append(el('span', { class: 'credit-person-open', text: 'Profile / project ↗', 'aria-hidden': 'true' }));
    card.append(personBody);
    peopleGrid.append(card);
  }
  people.append(peopleGrid);
  people.append(el('p', { class: 'ask-note', text: 'An accepted pull request or a confirmed contribution can be added here. People are not listed as contributors without a genuine contribution and appropriate attribution.' }));
  wrap.append(people);

  /* --- licences and independence -------------------------------------- */
  const legal = el('section', { class: 'sec credit-section' });
  legal.append(sectionHead({ title: 'Licences, attribution and independence' }));
  legal.append(el('ul', { class: 'line-list', html: [
    '<li><strong>Veridellindo code</strong> — MIT. Reuse and modify it while keeping the licence notice.</li>',
    '<li><strong>Wikipedia article text</strong> — CC BY-SA 4.0. Keep attribution and share-alike requirements when reusing it.</li>',
    '<li><strong>Wikidata</strong> — CC0 1.0.</li>',
    '<li><strong>Wikimedia Commons images</strong> — each file carries its own author credit and licence.</li>',
    '<li><strong>Brand marks</strong> — logos remain the property of their respective owners and are shown to identify the relevant project or service. Follow the owner’s current brand rules and get any required permission before publication.</li>',
    '<li><strong>Independent project</strong> — Veridellindo is not endorsed by or affiliated with the Wikimedia Foundation, Sarvam AI, Cloudflare, GitHub or the Government of India.</li>',
  ].join('') }));
  legal.append(el('p', { class: 'ask-note', text: 'Something missing, wrong, or listed without permission? Use the Feedback page and it will be corrected.' }));
  wrap.append(legal);

  return wrap;
}

/* ----------------------------------------------------------------- support */

const HELP_LINES = [
  { num: '112', name: 'All emergencies', detail: 'One number for police, fire and ambulance, anywhere in India. 24×7.' },
  { num: '14416', name: 'Tele-MANAS', detail: 'Free mental-health support from the Government of India. Toll-free, 24×7, in many languages.' },
  { num: '1098', name: 'Childline', detail: 'For children in distress or at risk. 24×7, free.' },
  { num: '181', name: 'Women’s helpline', detail: 'Support for women facing violence or distress. 24×7.' },
  { num: '14567', name: 'Elder Line', detail: 'For older people who need help or protection. Toll-free, 24×7.' },
];

export function renderSupport() {
  /* The floating Amigo launcher sits over the bottom-right of every page; on
   * this one it covered the last helpline card. The class adds room for it. */
  const wrap = el('div', { class: 'wrap-narrow support-page' });
  wrap.append(head(t('supportLink'), 'Veridellindo is a reading tool, not a source of advice.'));

  const help = el('div', { class: 'crisis-help shown' });
  help.append(el('p', { class: 'crisis-where', text: 'If you are in distress, these lines are free, confidential and answered by people.' }));

  for (const line of HELP_LINES) {
    const a = el('a', { class: 'crisis-line', href: `tel:${line.num}` });
    a.append(el('span', { class: 'num', text: line.num }));
    const meta = el('span', { class: 'meta' });
    meta.append(el('span', { class: 'name', text: line.name }));
    meta.append(el('span', { class: 'detail', text: line.detail }));
    a.append(meta);
    help.append(a);
  }

  help.append(el('p', { class: 'crisis-emergency', html: 'If you or someone else is in immediate danger, call <strong>112</strong> now.' }));

  const actions = el('div', { class: 'crisis-actions' });
  actions.append(el('a', { class: 'crisis-btn', href: '#/feedback', text: 'Report a problem with Veridellindo' }));
  actions.append(el('a', { class: 'crisis-btn', href: '#/', text: 'Back to Veridellindo' }));
  help.append(actions);

  wrap.append(help);
  wrap.append(el('p', { class: 'ask-note', style: 'margin-top:20px', text: 'Veridellindo cannot help with a medical, legal or personal emergency, and it cannot contact anyone for you. For problems with the site itself — a broken page, a wrong answer, an accessibility barrier — use the Feedback page.' }));
  return wrap;
}

/* ----------------------------------------------------------------- feedback */

export function renderFeedback(ctx) {
  const wrap = el('div', { class: 'wrap-narrow' });
  wrap.append(head(t('feedback'), 'Help improve Veridellindo. Reports are prepared on your device; nothing is sent automatically.'));

  const form = el('form', { class: 'panel feedback-form' });
  const kind = el('select', { class: 'select feedback-control', name: 'kind', 'aria-label': 'Feedback type' });
  for (const [value, label] of [
    ['bug', 'Something is broken'],
    ['wrong', 'An answer is wrong or misleading'],
    ['idea', 'A feature idea or improvement'],
    ['a11y', 'An accessibility problem'],
    ['performance', 'The site is slow or difficult to use'],
    ['translation', 'A translation problem'],
    ['other', 'Something else'],
  ]) kind.append(el('option', { value, text: label }));
  form.append(field('What is this feedback about?', kind));

  const summary = el('input', {
    class: 'feedback-control', type: 'text', name: 'summary', required: true,
    minlength: '4', maxlength: '140', autocomplete: 'off',
    placeholder: 'A short title, for example: Search box changes shape',
  });
  form.append(field('Short summary', summary));

  const message = el('textarea', {
    class: 'feedback-control', name: 'message', rows: '5', required: true,
    minlength: '12', maxlength: '5000',
    placeholder: 'Describe what happened, which page you were on, and what you expected to happen.',
  });
  form.append(field('Details', message));

  const steps = el('textarea', {
    class: 'feedback-control', name: 'steps', rows: '3', maxlength: '2500',
    placeholder: '1. Open the page…\n2. Select…\n3. The issue appears…',
  });
  form.append(field('Steps to reproduce (optional)', steps));

  const expected = el('textarea', {
    class: 'feedback-control', name: 'expected', rows: '2', maxlength: '1500',
    placeholder: 'What should have happened?',
  });
  form.append(field('Expected result (optional)', expected));

  const actual = el('textarea', {
    class: 'feedback-control', name: 'actual', rows: '2', maxlength: '1500',
    placeholder: 'What actually happened?',
  });
  form.append(field('Actual result (optional)', actual));

  const email = el('input', {
    class: 'feedback-control', type: 'email', name: 'email', autocomplete: 'email',
    maxlength: '254', placeholder: 'Email address (optional)',
  });
  form.append(field('Your email (optional)', email));

  const contextRow = el('label', { class: 'feedback-context' });
  const includeContext = el('input', { type: 'checkbox', name: 'includeContext' });
  const contextCopy = el('span', { text: 'Include page URL, browser name and screen size to help diagnose the issue. This is optional.' });
  contextRow.append(includeContext, contextCopy);
  form.append(contextRow);

  const actions = el('div', { class: 'feedback-actions' });
  const submit = el('button', { type: 'submit', class: 'btn btn-primary', text: 'Prepare email draft' });
  const copy = el('button', { type: 'button', class: 'btn btn-ghost', text: 'Copy feedback report' });
  actions.append(submit, copy);
  form.append(actions);

  const status = el('p', {
    class: 'feedback-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true',
    text: 'Choose “Copy feedback report” to copy it, or prepare an email draft to review before sending.',
  });
  form.append(status);

  const reportText = () => {
    const kindLabel = kind.options[kind.selectedIndex]?.textContent || kind.value;
    const lines = [
      'Veridellindo feedback report',
      `Type: ${kindLabel}`,
      `Summary: ${summary.value.trim()}`,
      '',
      'Details:',
      message.value.trim(),
    ];
    if (steps.value.trim()) lines.push('', 'Steps to reproduce:', steps.value.trim());
    if (expected.value.trim()) lines.push('', 'Expected result:', expected.value.trim());
    if (actual.value.trim()) lines.push('', 'Actual result:', actual.value.trim());
    if (email.value.trim()) lines.push('', `Reply to: ${email.value.trim()}`);
    lines.push('', `Page: ${window.location.href}`);
    if (includeContext.checked) {
      lines.push(
        `Browser: ${navigator.userAgent || 'Not available'}`,
        `Viewport: ${window.innerWidth || 0} × ${window.innerHeight || 0}`,
        `Reported at: ${new Date().toISOString()}`,
      );
    }
    lines.push('', 'Prepared by the Veridellindo feedback form.');
    return lines.join('\n');
  };

  const copyReport = async () => {
    if (!form.reportValidity()) return;
    const value = reportText();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      status.textContent = 'Feedback report copied. You can paste it into an email or message.';
      return;
    } catch {
      // Fallback for browsers that do not grant clipboard access to this page.
      const temp = el('textarea', { readonly: '', tabindex: '-1', 'aria-hidden': 'true' });
      temp.value = value;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.append(temp);
      temp.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { copied = false; }
      temp.remove();
      status.textContent = copied
        ? 'Feedback report copied. You can paste it into an email or message.'
        : 'Copy was blocked by your browser. Select and copy the report manually from the email draft.';
    }
  };

  copy.addEventListener('click', () => { void copyReport(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const subject = encodeURIComponent(`[Veridellindo] ${kind.value}: ${summary.value.trim()}`);
    const body = encodeURIComponent(reportText());
    status.textContent = 'Your email app should open with a draft. Review it and press Send there; the website has not sent anything.';
    window.location.href = `mailto:bholasee8816@gmail.com?subject=${subject}&body=${body}`;
  });

  wrap.append(form);
  wrap.append(el('p', {
    class: 'ask-note feedback-privacy-note',
    text: 'Privacy: the report is created in your browser. The page URL is included in the report; browser and screen details are included only when you tick the optional box. The site does not submit this form to a server.',
  }));
  return wrap;
}

function field(label, control) {
  const wrap = el('label', { style: 'display:grid;gap:6px;font-size:13.5px;color:var(--muted)' });
  wrap.append(el('span', { text: label }));
  wrap.append(control);
  return wrap;
}

/* ------------------------------------------------------------------ 404 */

export function renderNotFound() {
  const wrap = el('div', { class: 'wrap-narrow' });
  wrap.append(emptyState({
    iconName: 'search',
    title: t('notFound'),
    body: t('notFoundBody'),
    cta: t('goHome'),
    ctaHref: '#/',
  }));
  return wrap;
}

/* ------------------------------------------------------------------ helper */

function head(title, blurb) {
  const wrap = el('div', { class: 'article-head' });
  wrap.append(el('h1', { class: 'article-title', text: title }));
  if (blurb) wrap.append(el('p', { class: 'article-sub', text: blurb }));
  /* The same line every static page carries: what this page is, before the
     first section. */
  wrap.append(el('p', {
    class: 'article-meta',
    html: `<span>${esc(t('fromReader'))}</span>`,
  }));
  return wrap;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
