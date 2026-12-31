/* Veridellindo — the motion layer (indigo design system, 31 December 2026).
 *
 * GSAP + ScrollTrigger, self-hosted in /assets/vendor/gsap (no third-party
 * request at runtime). Four small things, nothing more:
 *
 *   1. a short entrance stagger for the home hero,
 *   2. a rise-and-fade for the blocks that scroll into view,
 *   3. a count-up for the numbers band,
 *   4. a scrolled state on the sticky masthead.
 *
 * It is progressive. If GSAP did not load, or the reader asked for less motion
 * in their operating system, this module returns before touching the page, so
 * the markup is exactly as it was rendered. Every element stays visible until
 * its own trigger fires (the tweens are started by the trigger, not hidden up
 * front), so a failure part-way through can never leave a section blank.
 *
 * The home page and the article reader render their content after boot, so the
 * hero and the counters are armed through the same MutationObserver as the
 * reveal blocks — not once at load.
 */

const gsap = globalThis.gsap;
const ScrollTrigger = globalThis.ScrollTrigger;

if (gsap && ScrollTrigger && typeof document !== 'undefined') {
  const prefersReducedMotion = globalThis.matchMedia
    && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* The chat workspace owns its own scroll model; nothing here touches it. */
  const isChat = document.body && document.body.classList.contains('amigo-chat');

  if (!prefersReducedMotion && !isChat) {
    gsap.registerPlugin(ScrollTrigger);

    /* Blocks that reveal as they enter the viewport. Paragraphs are left alone:
       text that fades in while you are already reading it is noise. */
    const REVEAL = [
      '.u-panel', '.home-editorial-panel', '.u-stats', '.amigo-promo-card',
      '.page-heading', '.article-library-intro', '.article-header', '.article-head',
      '.panel', '.howstep', '.legal-card', '.legal-doc', '.source-attribution-card',
      '.credit-section', '.credit-stack-card', '.credit-person-card',
      '.source-catalog-grid', '.article-card', '.topic-card', '.u-service',
      '.home-featured-article', '.home-picture-card', '.result-row', '.q-card',
      '.wiki-prose figure', '.toc-panel', '.reference-list',
    ].join(',');

    const armed = new WeakSet();
    const heroDone = new WeakSet();
    const counted = new WeakSet();
    const OUT_OF_PLAY = '.site-header, .site-footer, .mobile-nav, .amigo-nav, .amigo-chat';

    const candidates = (root) => [...root.querySelectorAll(REVEAL)]
      .filter((el) => !armed.has(el) && !el.closest(OUT_OF_PLAY));

    const arm = (elements) => {
      elements.forEach((el) => armed.add(el));
      ScrollTrigger.batch(elements, {
        start: 'top 92%',
        once: true,
        onEnter: (batch) => gsap.fromTo(batch,
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, ease: 'power2.out', stagger: 0.05, overwrite: true }),
      });
    };

    /* The hero is on screen when it appears: a small stagger, not a scroll
       trigger. It runs the first time a .u-hero is seen, whether that is in
       the static markup or rendered by the home app after boot. */
    const armHero = () => {
      const hero = document.querySelector('.u-hero');
      if (!hero || heroDone.has(hero)) return;
      heroDone.add(hero);
      const lines = ['.u-eyebrow', '.u-hero-title', '.u-hero-lead', '.search-box', '.search-hints']
        .map((selector) => hero.querySelector(selector))
        .filter(Boolean);
      if (!lines.length) return;
      gsap.fromTo(lines, { y: 22, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.7, ease: 'power2.out', stagger: 0.08, clearProps: 'transform',
      });
    };

    /* The numbers band counts up once, when it scrolls into view. A zero stays
       a zero, and the final text is the page's own string, untouched. */
    const armCounters = (root) => {
      root.querySelectorAll('.u-stat b').forEach((node) => {
        if (counted.has(node)) return;
        counted.add(node);
        const shown = node.textContent.trim();
        const value = Number(shown.replace(/[^\d.]/g, ''));
        if (!Number.isFinite(value) || value <= 0) return;
        const counter = { value: 0 };
        gsap.to(counter, {
          value,
          duration: 1.1,
          ease: 'power1.out',
          scrollTrigger: { trigger: node, start: 'top 90%', once: true },
          onUpdate() { node.textContent = String(Math.round(counter.value)); },
          onComplete() { node.textContent = shown; },
        });
      });
    };

    /* A hairline of shadow under the masthead once the page has scrolled: the
       header is sticky on every route, and this is the only feedback it needs. */
    const wireHeader = () => {
      const header = document.querySelector('.site-header');
      if (!header) return;
      let last = null;
      const set = () => {
        const scrolled = (globalThis.scrollY || 0) > 8;
        if (scrolled === last) return;
        last = scrolled;
        header.classList.toggle('is-scrolled', scrolled);
      };
      set();
      globalThis.addEventListener('scroll', set, { passive: true });
    };

    const start = () => {
      arm(candidates(document));
      armHero();
      armCounters(document);
      wireHeader();
      ScrollTrigger.refresh();

      /* The homepage and the reader render their content after boot. New
         blocks are armed as they arrive; the observer disconnects itself when
         the page goes away. */
      let queued = false;
      const observer = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          const next = candidates(document);
          armHero();
          armCounters(document);
          if (next.length) {
            arm(next);
            ScrollTrigger.refresh();
          }
        });
      });
      observer.observe(document.body, { childList: true, subtree: true });
      globalThis.addEventListener('pagehide', () => observer.disconnect(), { once: true });
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  }
}
