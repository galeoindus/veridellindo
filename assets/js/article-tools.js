/* Article page tools: the contents follows the reader, and the tools work.
 *
 * From the structure report: the TOC must highlight the section the reader is
 * in, anchors must land below the sticky header, and the page actions must be
 * real controls rather than decoration.
 */
(() => {
  /* The contents panel is folded on a phone and open on a desktop, the same
     rule the fetched article applies when it builds its contents. */
  const tocPanel = document.querySelector('details.toc-panel');
  if (tocPanel && !tocPanel.dataset.userToggled) {
    tocPanel.open = window.matchMedia('(min-width: 761px)').matches;
    tocPanel.addEventListener('toggle', () => { tocPanel.dataset.userToggled = 'true'; }, { once: true });
  }

  const tocLinks = [...document.querySelectorAll('.toc a[href^="#"], .toc-list a[href^="#"]')];
  const targets = tocLinks
    .map((a) => ({ link: a, el: document.getElementById(decodeURIComponent(a.hash.slice(1))) }))
    .filter((x) => x.el);

  /* Scrollspy: the section whose heading is the last one above the reading
   * line wins. A single IntersectionObserver with a top band is steadier than
   * comparing scroll offsets, which fires dozens of times a second. */
  if (targets.length && 'IntersectionObserver' in window) {
    let active = null;
    const setActive = (link) => {
      if (link === active) return;
      active = link;
      tocLinks.forEach((a) => a.classList.toggle('is-active', a === link));
      if (link) {
        link.setAttribute('aria-current', 'true');
        tocLinks.forEach((a) => { if (a !== link) a.removeAttribute('aria-current'); });
      }
    };
    const visible = new Map();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) visible.set(e.target.id, e.isIntersecting);
      const hit = targets.find((t) => visible.get(t.el.id));
      setActive(hit ? hit.link : null);
    }, { rootMargin: '-72px 0px -70% 0px', threshold: 0 });
    targets.forEach((t) => io.observe(t.el));
  }

  /* Anchors land below the sticky header instead of under it. */
  document.addEventListener('click', (event) => {
    const a = event.target.closest('a[href^="#"]');
    if (!a) return;
    const id = decodeURIComponent(a.hash.slice(1));
    const el = id && document.getElementById(id);
    if (!el) return;
    event.preventDefault();
    const top = el.getBoundingClientRect().top + window.scrollY - 76;
    window.scrollTo({ top, behavior: 'smooth' });
    history.replaceState(null, '', `#${id}`);
    el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  });

  const title = document.querySelector('.article-title')?.textContent?.trim() || document.title;

  /* The published pages carry the same Save control as a fetched article. The
     store is the one the reader already uses (veridell:bookmarks), so an
     article saved here shows up in the app's saved list. */
  const BOOKMARK_KEY = 'veridell:bookmarks';
  const readBookmarks = () => {
    try { return JSON.parse(localStorage.getItem(BOOKMARK_KEY) || '[]'); } catch { return []; }
  };
  const bookmarkButton = document.querySelector('[data-bookmark]');
  if (bookmarkButton) {
    const bookmarkTitle = bookmarkButton.dataset.bookmark || title;
    const bookmarkLang = bookmarkButton.dataset.lang || 'en';
    const isSaved = () => readBookmarks().some((row) => row.title === bookmarkTitle && row.lang === bookmarkLang);
    const paint = () => { bookmarkButton.textContent = isSaved() ? '\u2605 Saved' : '\u2606 Save'; };
    paint();
    bookmarkButton.addEventListener('click', () => {
      const list = readBookmarks();
      const index = list.findIndex((row) => row.title === bookmarkTitle && row.lang === bookmarkLang);
      if (index >= 0) list.splice(index, 1);
      else list.unshift({ title: bookmarkTitle, lang: bookmarkLang, savedAt: new Date().toISOString() });
      try { localStorage.setItem(BOOKMARK_KEY, JSON.stringify(list.slice(0, 200))); } catch { /* storage can be blocked */ }
      paint();
    });
  }

  /* `event.currentTarget` is null once dispatch finishes, and these handlers
     read it after an await — so the label never changed and the deferred reset
     threw. The button is captured before the first await instead. */
  document.querySelector('[data-cite]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const url = location.href;
    const citation = `${title}. Veridellindo, the free knowledge reader. ${url} (accessed ${new Date().toISOString().slice(0, 10)})`;
    try {
      await navigator.clipboard.writeText(citation);
      button.textContent = 'Citation copied';
    } catch {
      window.prompt('Copy this citation', citation);
    }
    setTimeout(() => { button.textContent = 'Cite this page'; }, 2000);
  });

  document.querySelector('[data-share]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const share = { title, url: location.href };
    if (navigator.share) {
      try { await navigator.share(share); return; } catch { /* the reader cancelled */ }
    }
    try {
      await navigator.clipboard.writeText(location.href);
      button.textContent = 'Link copied';
      setTimeout(() => { button.textContent = 'Share'; }, 2000);
    } catch { window.prompt('Copy this link', location.href); }
  });

  document.querySelector('[data-print]')?.addEventListener('click', () => window.print());
})();

/* The article header carries a search field with no action, so submitting it
   reloaded the same article and the query went nowhere. It routes to the site's
   own search now — one field, one destination. */
document.addEventListener('submit', (event) => {
  const form = event.target.closest?.('[data-wiki-search]');
  if (!form) return;
  event.preventDefault();
  const field = form.querySelector('input[type="search"], input[name="q"]');
  const q = (field?.value || '').trim();
  window.location.href = q ? `/#/search?q=${encodeURIComponent(q)}` : '/#/search';
});
