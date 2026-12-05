/* Veridellindo — the picture of the day.
 *
 * Wikimedia Commons features one photograph every day, and it is the one piece
 * of the site's source material that has a photographer and a licence attached
 * to it. So the section shows the picture properly and credits it properly:
 * who took it, under which licence, and a link to the file page where the full
 * record lives.
 *
 * Two rules it keeps:
 *   · It never guesses an image size it cannot have. The feed's thumbnail is
 *     re-pointed at a larger render on upload.wikimedia.org, and only as far as
 *     the original file goes.
 *     renders the width we ask for; the feed's own thumbnail is the fallback if
 *     that render fails, and a picture that will not load removes the section
 *     rather than leaving a broken frame on the page.
 *   · It never shows an empty band. No feed, no section.
 */

import { el, esc, clamp, safeHttpUrl } from './ui.js';
import { t } from './i18n.js';

const WIDTH = 1280;
const MAX_CREDIT = 90;   // one row of the caption, at the smallest breakpoint

/** "29 November 2026", in the reader's own locale. */
function dateLabel(date) {
  try {
    return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  } catch {
    return date.toDateString();
  }
}

/**
 * The description is a caption: a first sentence that names what is in the
 * frame, then the detail. The first sentence is set as the lead, the rest
 * follows in the same paragraph — so the picture gets no invented title and
 * nothing is repeated twice under it.
 */
function splitDescription(description, fallbackTitle) {
  const text = String(description || '').replace(/\s+/g, ' ').trim();
  if (!text) return { lead: fallbackTitle || t('potdFallbackTitle'), rest: '' };
  const match = text.match(/^([\s\S]{8,170}?[.!?])(?:\s+)([\s\S]*)$/);
  if (match) return { lead: match[1], rest: match[2] };
  return { lead: text, rest: '' };
}

/**
 * The photographer line, short enough for one row.
 *
 * Commons credits are written by hand and often open with a sentence about the
 * photo ("This Photo was taken by …"), and a name like "Timothy A. Gonsalves"
 * has a full stop in the middle of it — so a naive "first sentence" cut leaves
 * "Timothy A.". The preamble goes, and the cut only happens at a full stop that
 * follows a word, never an initial.
 */
function shortCredit(artist) {
  let text = String(artist || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  text = text.replace(/^(?:this (?:photo|image|picture|file) (?:was )?(?:taken|made|created|shot) by|(?:photo|image|picture|file) (?:by|credit)|taken by|photo credit|author|by)[:\s]+/i, '');
  const sentence = text.match(/^([\s\S]*?[a-z]{2}[.!?])(?:\s|$)/);
  let out = (sentence ? sentence[1] : text).replace(/[.,;:]+$/, '').trim();
  if (out.length > MAX_CREDIT) out = `${out.slice(0, MAX_CREDIT).trimEnd()}…`;
  return out;
}

export function potdSection(ctx) {
  const section = el('section', { class: 'sec potd', id: 'potd', 'aria-labelledby': 'potdTitle' });
  const head = el('div', { class: 'sec-head' });
  head.append(el('div', { html: `<h2 id="potdTitle">${esc(t('potd'))}</h2>` }));
  head.append(el('span', { class: 'more', text: t('potdSource') }));
  section.append(head);

  const mount = el('div', { class: 'potd-mount' });
  mount.append(el('div', { class: 'potd-card potd-loading', 'aria-hidden': 'true' }));
  section.append(mount);
  load(ctx, mount);
  return section;
}

async function load(ctx, mount) {
  const lang = ctx.state.contentLang || 'en';
  const today = new Date();
  let picture = null;
  try {
    if (typeof ctx.api?.pictureOfDay === 'function') picture = await ctx.api.pictureOfDay(lang, today);
  } catch {
    picture = null;
  }
  // No picture today (feed down, no featured image, language without one): the
  // section leaves rather than sitting there empty.
  if (!picture?.src) {
    mount.closest('section')?.remove();
    return;
  }

  const { lead, rest } = splitDescription(picture.description, picture.title);
  const credit = shortCredit(picture.artist) || picture.credit || '';

  const figure = el('figure', { class: 'potd-card' });
  const media = el('a', {
    class: 'potd-media',
    href: safeHttpUrl(picture.page) || safeHttpUrl(picture.src) || '#',
    target: '_blank',
    rel: 'noopener noreferrer',
    'aria-label': `${clamp(lead, 90)} — ${t('potdOpen')}`,
  });
  const img = el('img', {
    src: picture.src,
    alt: clamp(picture.description || lead, 160),
    width: picture.width || WIDTH,
    height: picture.height || Math.round(WIDTH * 0.667),
    loading: 'lazy',
    decoding: 'async',
    referrerpolicy: 'no-referrer',
  });
  // The on-demand render can fail — an SVG served as-is, a TIFF, a file the
  // thumbnailer refuses. Fall back once to the feed's own thumbnail, and if
  // that fails too the picture is removed instead of showing a broken frame.
  img.addEventListener('error', () => {
    if (picture.fallback && img.src !== picture.fallback) {
      img.src = picture.fallback;
      img.removeAttribute('srcset');
      return;
    }
    mount.closest('section')?.remove();
  });
  media.append(img);
  figure.append(media);

  const caption = el('figcaption', { class: 'potd-body' });
  caption.append(el('p', { class: 'potd-kicker', text: dateLabel(today) }));

  const desc = el('p', { class: 'potd-desc' });
  desc.append(el('span', { class: 'potd-lead', text: lead }));
  if (rest) desc.append(document.createTextNode(` ${rest}`));
  caption.append(desc);

  if (credit || picture.license?.type) {
    const creditLine = el('p', { class: 'potd-credit' });
    if (credit) creditLine.append(el('span', { text: `${t('potdCredit')} ${credit}` }));
    if (picture.license?.type) {
      creditLine.append(document.createTextNode(credit ? ' · ' : ''));
      const licenceUrl = safeHttpUrl(picture.license.url);
      creditLine.append(licenceUrl
        ? el('a', { href: licenceUrl, target: '_blank', rel: 'license noopener noreferrer', text: picture.license.type })
        : el('span', { text: picture.license.type }));
    }
    caption.append(creditLine);
  }

  // The other two links in this function already go through safeHttpUrl; this
  // one put raw API data straight into href.
  const pageHref = safeHttpUrl(picture.page);
  if (pageHref) {
    caption.append(el('p', { class: 'potd-actions' }, [
      el('a', {
        class: 'btn btn-ghost btn-sm',
        href: pageHref,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: t('potdOpen'),
      }),
    ]));
  }
  figure.append(caption);

  mount.replaceChildren(figure);
}
