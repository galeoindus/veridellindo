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

  /* A hand-edited or truncated fragment (#%E0%A4) makes decodeURIComponent
   * throw, which used to abort this whole block — the scrollspy and the Save
   * button both stopped wiring. router.js already keeps a safeDecode for the
   * same reason. */
  const safeDecode = (segment) => {
    try { return decodeURIComponent(segment); } catch { return segment; }
  };

  /* The sticky header's height, read from the stylesheet's own
   * `--header-height` token (76px desktop, 66px at <=820, 62px at <=560) so the
   * anchor offset and the scrollspy's top band follow the responsive header
   * instead of a hard-coded 76. */
  const headerH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-height')) || 76;

  const tocLinks = [...document.querySelectorAll('.toc a[href^="#"], .toc-list a[href^="#"]')];
  const targets = tocLinks
    .map((a) => ({ link: a, el: document.getElementById(safeDecode(a.hash.slice(1))) }))
    .filter((x) => x.el);

  /* Scrollspy: the section whose heading is the last one above the reading
   * line wins. A single IntersectionObserver with a top band is steadier than
   * comparing scroll offsets, which fires dozens of times a second. */
  if (targets.length && 'IntersectionObserver' in window) {
    let active = null;
    const setActive = (link) => {
      if (link === active) return;
      active = link;
      tocLinks.forEach((a) => {
        a.classList.toggle('is-current', a === link);
        if (a === link) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    };
    const visible = new Map();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) visible.set(e.target.id, e.isIntersecting);
      /* The last heading above the reading line wins, not the first one still
       * on screen: two sections overlap inside the band, and the earlier one
       * is the one being left behind. */
      let hit = null;
      for (let i = targets.length - 1; i >= 0; i -= 1) {
        if (visible.get(targets[i].el.id)) { hit = targets[i]; break; }
      }
      setActive(hit ? hit.link : null);
    }, { rootMargin: `-${headerH()}px 0px -70% 0px`, threshold: 0 });
    targets.forEach((t) => io.observe(t.el));
  }

  /* Anchors land below the sticky header instead of under it. */
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const a = event.target.closest('a[href^="#"]');
    if (!a) return;
    const id = safeDecode(a.hash.slice(1));
    const el = id && document.getElementById(id);
    if (!el) return;
    event.preventDefault();
    const top = el.getBoundingClientRect().top + window.scrollY - headerH();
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
    const paint = () => {
      const saved = isSaved();
      bookmarkButton.textContent = saved ? '\u2605 Saved' : '\u2606 Save';
      /* A toggle that only changes its label tells a screen reader nothing
       * about its state. */
      bookmarkButton.setAttribute('aria-pressed', saved ? 'true' : 'false');
      bookmarkButton.setAttribute('aria-label', saved ? 'Remove this article from your saved list' : 'Save this article to your saved list');
    };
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
  /* [data-cite], [data-share] and [data-print] used to be bound here. No page
     in the tree has ever contained those controls, so the handlers were dead
     code that read as features. Removed. */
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
