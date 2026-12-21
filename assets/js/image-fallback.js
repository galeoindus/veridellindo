/* Site-wide image error handling. Loaded in <head> so even static article
   pages have a listener before their first image request can fail. */
document.addEventListener('error', (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;

  // The legacy Article of the Day has its own retry strategy. Let it try its
  // alternate source before the global branded fallback takes over.
  if (image.closest('.aotd-media, .potd-media')) return;

  /* Tiles that carry a deliberate fallback of their own: a brand mark on the
   * credit pages, a person's avatar, a source's mark. Replacing those with the
   * site's own logo is an attribution error, not a graceful degradation — the
   * Sarvam card would show Veridellindo's mark. `.credit-tile` was in this list
   * but no live renderer emits it; `.credit-logo-frame` (21 cards) was missing
   * and is the one that matters. */
  if (image.closest('.credit-avatar, .credit-person-avatar, .credit-logo-frame, .credit-sarvam-logo, .source-attribution-brand, .src-brand-mark')) {
    image.remove();
    return;
  }

  if (image.dataset.fallbackApplied === 'true') return;
  image.dataset.failedSrc = image.currentSrc || image.src || '';
  image.dataset.fallbackApplied = 'true';
  image.dataset.fallbackUsed = 'true';
  image.classList.add('image-fallback');
  // The fallback is the site's own identity mark, not a generic broken-image
  // illustration. Remove srcset so it cannot override the selected logo.
  const build = (document.querySelector('meta[name="veridell-build"]') || {}).content || '';
  image.removeAttribute('srcset');
  image.removeAttribute('sizes');
  image.src = '/assets/img/brand/logo-192.png' + (build ? '?v=' + encodeURIComponent(build) : '');
}, true);
