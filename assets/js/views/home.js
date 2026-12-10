/* Veridellindo — the home dashboard.
 *
 * The home page is the product's front door: one clear question composer, one
 * featured article, a small set of example questions and topic entry points.
 * Secondary destinations stay in navigation instead of being repeated as
 * oversized cards on the landing screen.
 */

import { el, clamp, cleanUrl } from '../ui.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { CATEGORIES, EXAMPLE_PROMPTS } from '../config.js';
import { bandHead, qCard, catCard, skeletonGrid, rowCta } from '../components.js';
import { composerForm, depthControl, attachSuggest } from '../composer.js';

const POPULAR = [
  { question: 'Who was Ashoka?', title: 'Ashoka', tag: 'History' },
  { question: 'When did Chandrayaan-3 land on the Moon?', title: 'Chandrayaan-3', tag: 'Space & Astronomy' },
  { question: 'What is photosynthesis?', title: 'Photosynthesis', tag: 'Science & Technology' },
  { question: 'Who invented the World Wide Web?', title: 'World Wide Web', tag: 'Science & Technology' },
];

export async function renderHome(ctx) {
  const dash = el('div', { class: 'dash' });
  dash.append(hero(ctx));
  dash.append(aotdMount(ctx));
  dash.append(questionsMount(ctx));
  dash.append(categories());
  return dash;
}

/* -------------------------------------------------------------------- hero */

function hero(ctx) {
  const section = el('section', { class: 'dash-hero', id: 'dashHero', 'aria-labelledby': 'homeHeading' });
  section.append(el('span', {
    class: 'dash-hero-badge',
    html: `${icon('check')}${esc(t('heroBadge'))}`,
  }));
  section.append(el('h1', {
    id: 'homeHeading',
    html: `<span>${esc(t('heroFrom'))}</span> <span class="dash-grad">${esc(t('heroTo'))}</span>`,
  }));
  section.append(el('p', { text: t('heroLead') }));

  const ask = el('div', { class: 'dash-hero-ask' });
  const composer = el('div', { class: 'composer' });
  const form = composerForm(ctx, { autofocus: false, labelled: true });
  composer.append(form);
  composer.append(el('p', { class: 'voice-status', role: 'status', 'aria-live': 'polite' }));
  // Keep the same evidence-aware suggestions used by the other composers.
  attachSuggest(form.querySelector('textarea'), ctx);
  ask.append(composer);

  // Examples populate the field; the reader chooses when to submit.
  const examples = el('ul', { class: 'example-prompts', 'aria-label': 'Example questions' });
  for (const prompt of EXAMPLE_PROMPTS) {
    const btn = el('button', { type: 'button', text: prompt });
    btn.addEventListener('click', () => {
      const field = document.getElementById('searchInput');
      if (!field) return;
      field.value = prompt;
      field.dispatchEvent(new Event('input'));
      field.focus();
    });
    examples.append(el('li', {}, [btn]));
  }
  ask.append(examples);
  ask.append(depthControl(ctx));
  ask.append(el('ul', {
    class: 'trust-strip',
    html: `<li>${esc(t('trust1'))}</li><li>${esc(t('trust2'))}</li><li>${esc(t('trust3'))}</li>`,
  }));
  section.append(ask);
  return section;
}

/* --------------------------------------------------------- article of day */

function aotdMount(ctx) {
  const mount = el('div', { id: 'aotdMount' });
  mount.append(skeletonGrid(1, 'card'));
  loadAotd(ctx, mount);
  return mount;
}

/** Pick an article only after finding a picture that belongs to that page.
 * Picture-of-the-day media is deliberately not used as a substitute: it can
 * describe an unrelated subject. A missing featured thumbnail is resolved
 * with PageImages, then the next candidate is tried. */
export async function resolveAotdArticle(ctx, lang, skipTitles = []) {
  const feed = await ctx.api.featured(lang).catch(() => ({ article: null, mostread: [] }));
  const candidates = [];
  const seen = new Set(skipTitles.map((title) => String(title).toLocaleLowerCase()));
  const add = (item) => {
    const title = String(item?.title || '').trim();
    const key = title.toLocaleLowerCase();
    if (title && !seen.has(key)) { seen.add(key); candidates.push(item); }
  };
  add(feed.article);
  for (const item of feed.mostread || []) add(item);

  if (candidates.length < 2) {
    const popular = await ctx.api.mostRead(lang).catch(() => []);
    for (const row of popular || []) add(row);
  }

  for (const candidate of candidates.slice(0, 10)) {
    const title = candidate.title;
    let article = candidate;
    let thumb = candidate.thumb?.src ? candidate.thumb : null;
    if (!thumb && typeof ctx.api.pageImage === 'function') {
      const image = await ctx.api.pageImage(lang, title).catch(() => null);
      if (image?.src) thumb = image;
    }
    if (!article.extract || !article.url || !thumb) {
      const summary = await ctx.api.summary(lang, title).catch(() => null);
      if (summary) {
        article = { ...summary, ...candidate };
        thumb ||= summary.thumb?.src ? summary.thumb : null;
      }
    }
    if (!thumb?.src) continue;
    const url = article.url || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
    return { ...article, title: article.title || title, thumb, url };
  }
  return null;
}

async function loadAotd(ctx, mount, skipTitles = []) {
  const lang = ctx.state.contentLang;
  try {
    const article = await resolveAotdArticle(ctx, lang, skipTitles);
    const section = el('section', { class: 'sec' });
    // The snapshot's own wording: "changes daily" rather than a "view all"
    // link. The heading used to be built here and never appended, so the
    // section kept the other label.
    const head = el('div', { class: 'sec-head' });
    head.append(el('h2', { text: t('aotd') }));
    head.append(el('span', { class: 'more', text: t('changesDaily') }));
    section.append(head);

    const wrap = el('div', { class: 'aotd' });
    const figure = el('figure', { class: 'aotd-media' });
    const body = el('div', { class: 'aotd-body' });
    /* The badge that used to sit here said "Article of the day" inside a
     * section already headed "Article of the day". The section head carries
     * that fact; the card starts with the article's own title. */

    if (!article) {
      figure.append(el('img', {
        src: '/assets/img/image-fallback.svg', alt: 'Placeholder for the article image that could not be loaded', loading: 'eager',
        decoding: 'async', width: 1200, height: 750,
      }));
      body.append(el('h2', { text: 'A picture-backed article could not be loaded today' }));
      body.append(el('p', { text: 'Wikipedia did not return an article with a usable image. Please try again; the section stays visible instead of disappearing.' }));
      const retry = el('button', { class: 'btn btn-primary', type: 'button', text: 'Try again' });
      retry.addEventListener('click', () => {
        mount.innerHTML = '';
        mount.append(skeletonGrid(1, 'card'));
        loadAotd(ctx, mount);
      });
      body.append(retry);
    } else {
      const photo = el('img', {
        src: cleanUrl(article.thumb.src), alt: article.title, loading: 'eager',
        fetchpriority: 'high', decoding: 'async', width: 1200, height: 750,
      });
      photo.addEventListener('error', () => {
        if (photo.dataset.retryStarted === 'true') return;
        photo.dataset.retryStarted = 'true';
        // An HTTP-successful API response can still point at a blocked or
        // missing file. Try another article rather than leaving a broken image.
        loadAotd(ctx, mount, [...skipTitles, article.title]);
      });
      figure.append(photo);
      body.append(el('h2', { text: article.title }));
      if (article.description) body.append(el('p', { html: `<em>${esc(article.description)}</em>` }));
      body.append(el('p', { text: clamp(article.extract, 220) }));
      body.append(rowCta({ title: article.title, lang, wikiUrl: article.url }));
      body.append(el('p', { class: 'src-credit', text: `${t('fromWikipedia')} ${lang}.wikipedia.org` }));
    }
    wrap.append(figure, body);
    section.append(wrap);

    mount.innerHTML = '';
    mount.append(section);
  } catch {
    // Keep the section visible and say what happened; do not silently erase it.
    mount.innerHTML = '';
    const section = el('section', { class: 'sec' });
    const head = el('div', { class: 'sec-head' });
    head.append(el('h2', { text: t('aotd') }));
    section.append(head);
    const wrap = el('div', { class: 'aotd' });
    wrap.append(el('figure', { class: 'aotd-media' }, [el('img', {
      src: '/assets/img/image-fallback.svg', alt: 'Placeholder for the article image that could not be loaded', width: 1200, height: 750, decoding: 'async',
    })]));
    const body = el('div', { class: 'aotd-body' });
    body.append(el('h2', { text: 'Today’s featured article is temporarily unavailable' }));
    body.append(el('p', { text: 'The article feed could not be reached. Please reload this section in a moment.' }));
    wrap.append(body);
    section.append(wrap);
    mount.append(section);
  }
}

/* ------------------------------------------------------ popular questions */

function questionsMount(ctx) {
  const mount = el('div', { id: 'dashQuestions' });
  mount.append(skeletonGrid(4, 'q'));
  loadQuestions(ctx, mount);
  return mount;
}

async function loadQuestions(ctx, mount) {
  try {
    const lang = ctx.state.contentLang;
    const found = await ctx.api.summaries(lang, POPULAR.map((p) => p.title));
    const section = el('section');
    section.append(bandHead({
      title: t('popularQuestions'), iconName: 'ask', blurb: t('popularBlurb'),
      more: 'questions/', moreLabel: t('viewAll'),
    }));
    const grid = el('div', { class: 'q-grid' });
    for (const item of POPULAR) {
      const page = found.get(item.title) || {};
      grid.append(qCard({
        question: item.question,
        extract: page.extract || '',
        thumb: page.thumb?.src || '',
        tag: item.tag,
        sourceTitle: item.title,
      }));
    }
    section.append(grid);
    mount.innerHTML = '';
    mount.append(section);
  } catch {
    mount.innerHTML = '';
  }
}

/* ------------------------------------------------------------- categories */

function categories() {
  const section = el('section');
  section.append(bandHead({ title: t('exploreByCategory'), iconName: 'topics', more: 'topics/' }));
  const grid = el('div', { class: 'cat-grid' });
  for (const cat of CATEGORIES) grid.append(catCard(cat));
  section.append(grid);
  return section;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
