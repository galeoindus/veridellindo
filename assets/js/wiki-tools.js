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
      /* These published pages load no router, so setting the hash alone only
         changed the address — the query was never read by anything. Navigating
         to the application root with the hash in place hands the search to the
         frontend that can actually run it. */
      const target = value ? `/#/search?q=${encodeURIComponent(value)}` : '/#/search';
      window.location.href = target;
    });
  }

  /* ── 2. appearance ───────────────────────────────────────────────────── */
  document.getElementById('wiki-display')?.addEventListener('click', () => {
    let opened = false;
    const openPreferences = () => {
      if (opened) return;
      const control = document.getElementById('im-preferences');
      if (!control) return;
      opened = true;
      control.click();
    };
    openPreferences();
    if (opened) return;
    /* global-theme.js injects the control on DOMContentLoaded. The old event
       handler closed over a null `control`, so the theme-ready path did
       nothing; only the timeout fallback could open the dialog. Query again
       at the time of the retry, and guard against opening it twice. */
    document.addEventListener('veridell:theme-ready', openPreferences, { once: true });
    window.setTimeout(openPreferences, 300);
  });

  /* ── 3. current page in the navigation column ────────────────────────── */
  const here = window.location.pathname.replace(/\/index\.html$/, '/');
  for (const link of document.querySelectorAll('.wiki-side a[href]')) {
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('http')) continue;
    const path = new URL(href, window.location.origin).pathname.replace(/\/index\.html$/, '/');
    if (path === '/') continue;
    if (here === path || here.startsWith(path)) {
      link.setAttribute('aria-current', 'page');
      break;
    }
  }

  /* ── 4. article contents: compact on touch-sized layouts, live on scroll ──
   * The static article pages are rendered with the contents open so that the
   * no-JavaScript version remains navigable. Once this enhancement runs, a
   * tablet or phone starts with the disclosure closed; the reader can open it
   * when needed. A reader's manual choice survives an orientation change. */
  const rail = document.querySelector('.page-article .toc-rail');
  if (rail) {
    const summary = rail.querySelector('.toc-summary');
    const compactLayout = window.matchMedia?.('(max-width: 1100px)');
    let disclosureTouched = false;
    summary?.addEventListener('click', () => { disclosureTouched = true; });

    const syncDisclosure = () => {
      if (disclosureTouched || !compactLayout) return;
      rail.open = !compactLayout.matches;
    };
    syncDisclosure();
    if (compactLayout?.addEventListener) compactLayout.addEventListener('change', syncDisclosure);
    else compactLayout?.addListener?.(syncDisclosure);

    const nav = rail.querySelector('.toc');
    const links = [...(nav?.querySelectorAll('a[href^="#"]') || [])];
    const linkById = new Map();
    for (const link of links) {
      const href = link.getAttribute('href') || '';
      const id = href.slice(1);
      if (id && !linkById.has(id)) linkById.set(id, link);
    }

    const setActive = (id) => {
      const active = linkById.get(id);
      if (!active) return;
      for (const link of linkById.values()) {
        link.classList.remove('is-active');
        link.removeAttribute('aria-current');
      }
      active.classList.add('is-active');
      active.setAttribute('aria-current', 'location');

      const navRect = nav?.getBoundingClientRect?.();
      const linkRect = active.getBoundingClientRect?.();
      if (navRect && linkRect
        && (linkRect.top < navRect.top || linkRect.bottom > navRect.bottom)) {
        active.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      }
    };

    const fragmentId = () => {
      const raw = window.location.hash.slice(1);
      if (!raw) return 'article-content';
      try { return decodeURIComponent(raw); } catch { return raw; }
    };
    setActive(fragmentId());

    if (typeof IntersectionObserver === 'function') {
      const observer = new IntersectionObserver((entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length) setActive(visible[0].target.id);
      }, { rootMargin: '-16% 0px -70% 0px', threshold: 0 });

      for (const id of linkById.keys()) {
        const target = document.getElementById(id);
        if (target) observer.observe(target);
      }
      rail._tocObserver = observer;
    }

    window.addEventListener('hashchange', () => {
      const id = fragmentId();
      if (id) setActive(id);
    });
  }

})();
