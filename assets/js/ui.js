/* Veridellindo — small DOM and formatting helpers used everywhere.
 *
 * Deliberately tiny: build a node from a tag/attrs/children, escape text, and
 * format the few numbers and dates the interface shows. No framework.
 */

/** Escape text for safe insertion into HTML. */
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Create an element. attrs may include `class`, `html`, `text`, `on`. */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key === 'on') for (const [ev, fn] of Object.entries(value)) node.addEventListener(ev, fn);
    else node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) {
    if (child == null) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** Named entities the interface meets. `nbsp` becomes a space, not a marker. */
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/**
 * Decode HTML entities in one pass.
 *
 * Decoding `&amp;` and then `&lt;` decodes twice: a source that writes
 * `&amp;lt;` — the text `&lt;`, on purpose — comes out as a real `<`. One pass
 * over the original string decodes only what the source actually wrote.
 */
export function decodeEntities(value) {
  return String(value ?? '').replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (match, dec, hex, name) => {
    if (dec) {
      const code = Number(dec);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    if (hex) {
      const code = Number.parseInt(hex, 16);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    const named = ENTITIES[String(name).toLowerCase()];
    return named === undefined ? match : named;
  });
}

/** Strip any HTML tags from a string and collapse whitespace. */
export function stripTags(value) {
  return decodeEntities(String(value ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/** Truncate on a word boundary and add an ellipsis. */
export function clamp(value, max = 160) {
  const text = String(value ?? '').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const at = cut.lastIndexOf(' ');
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[.,;:\s]+$/, '') + '…';
}

const COMPACT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
/** 278800 -> "278.8k". Used for view counts in the trend rail. */
export function compactNumber(n) {
  const value = Number(n);
  if (!Number.isFinite(value)) return '—';
  return COMPACT.format(value).toLowerCase();
}

/** "Fri 23 Oct · New Delhi" — the hero clock line. */
export function clockParts(date = new Date()) {
  const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
  let zone = '';
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    zone = zone.split('/').pop().replace(/_/g, ' ');
  } catch {
    zone = '';
  }
  return { time, day, zone };
}

/** Debounce, trailing edge. */
export function debounce(fn, wait = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/** Strip tracking parameters Wikimedia's thumbnail host sometimes carries. */
export function cleanUrl(url) {
  if (!url) return '';
  try {
    const u = new URL(url);
    for (const key of [...u.searchParams.keys()]) {
      if (key.startsWith('utm_')) u.searchParams.delete(key);
    }
    return u.toString();
  } catch {
    return url;
  }
}

/**
 * A URL that is safe to put in an `href`, or '' if it is not one.
 *
 * `cleanUrl` tidies a URL; it does not vet it, and it returns its input when
 * parsing fails. Records from Crossref, OpenAlex, DOAJ and Gutenberg carry a
 * URL written by someone else, and one of those can be `javascript:` — which in
 * an `href` runs in this origin with this site's storage in reach.
 */
export function safeHttpUrl(value) {
  if (!value) return '';
  try {
    const parsed = new URL(String(value), typeof location !== 'undefined' ? location.href : undefined);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function prefersReducedMotion() {
  // `matchMedia` is absent in a few embed and test environments; there, the
  // animation is simply allowed, which is the default behaviour.
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
