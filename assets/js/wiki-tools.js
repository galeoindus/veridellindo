/* The reference frame's three behaviours.
 *
 * 1. The header search box. The site is a hash router, so a plain GET form
 *    would reload the page with ?q=… and the app would ignore it. The form is
 *    submitted into the router instead, which is what the home page does.
 * 2. The Appearance group in the tools column. The display controls already
 *    exist as a dialog that global-theme.js builds; this button opens that
 *    dialog rather than shipping a second set of controls that could drift
 *    out of step with the first.
 * 3. The navigation column marks the page the reader is on.
 *
 * Loaded as a deferred classic script on the static article pages only. */
(() => {
  'use strict';

  /* ── 1. search ───────────────────────────────────────────────────────── */
  for (const form of document.querySelectorAll('[data-wiki-search]')) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const input = form.querySelector('input[name="q"]');
      const value = (input?.value || '').trim();
      if (!value) {
        window.location.hash = '#/search';
        return;
      }
      window.location.hash = `#/search?q=${encodeURIComponent(value)}`;
    });
  }

  /* ── 2. appearance ───────────────────────────────────────────────────── */
  document.getElementById('wiki-display')?.addEventListener('click', () => {
    const control = document.getElementById('im-preferences');
    if (control) {
      control.click();
      return;
    }
    /* global-theme.js injects the control on DOMContentLoaded; if this runs
       first, the click is retried once the control exists. */
    document.addEventListener('veridell:theme-ready', () => control?.click(), { once: true });
    window.setTimeout(() => document.getElementById('im-preferences')?.click(), 300);
  });

  /* ── 3. current page in the navigation column ────────────────────────── */
  const here = window.location.pathname.replace(/\/index\.html$/, '/');
  for (const link of document.querySelectorAll('.wiki-side a[href]')) {
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('http')) continue;
    const path = new URL(href, window.location.origin).pathname.replace(/\/index\.html$/, '/');
    if (path === '/' ) continue;
    if (here === path || here.startsWith(path)) {
      link.setAttribute('aria-current', 'page');
      break;
    }
  }
})();
