/* Site-wide image error handling. Loaded in <head> so even static article
   pages have a listener before their first image request can fail. */
document.addEventListener('error', (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;

  // The legacy Article of the Day has its own retry strategy. Let it try its
  // alternate source before the global branded fallback takes over.
  if (image.closest('.aotd-media')) return;

  // Brand and people tiles have a deliberate initials fallback underneath.
  if (image.closest('.credit-avatar, .credit-person-avatar, .credit-tile, .src-brand-mark')) {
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
