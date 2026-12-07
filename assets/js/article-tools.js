/* Article page tools: the contents follows the reader, and the tools work.
 *
 * From the structure report: the TOC must highlight the section the reader is
 * in, anchors must land below the sticky header, and the page actions must be
 * real controls rather than decoration.
 */
(() => {
  const tocLinks = [...document.querySelectorAll('.toc a[href^="#"]')];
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

  document.querySelector('[data-cite]')?.addEventListener('click', async (e) => {
    const url = location.href;
    const citation = `${title}. Veridellindo, the free knowledge reader. ${url} (accessed ${new Date().toISOString().slice(0, 10)})`;
    try {
      await navigator.clipboard.writeText(citation);
      e.currentTarget.textContent = 'Citation copied';
    } catch {
      window.prompt('Copy this citation', citation);
    }
    setTimeout(() => { e.currentTarget.textContent = 'Cite this page'; }, 2000);
  });

  document.querySelector('[data-share]')?.addEventListener('click', async (e) => {
    const share = { title, url: location.href };
    if (navigator.share) {
      try { await navigator.share(share); return; } catch { /* the reader cancelled */ }
    }
    try {
      await navigator.clipboard.writeText(location.href);
      e.currentTarget.textContent = 'Link copied';
      setTimeout(() => { e.currentTarget.textContent = 'Share'; }, 2000);
    } catch { window.prompt('Copy this link', location.href); }
  });

  document.querySelector('[data-print]')?.addEventListener('click', () => window.print());
})();
