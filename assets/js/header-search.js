/* Veridellindo — the masthead search field.
 *
 * 31 December 2026: every page now carries the same masthead, and with it the
 * same search field. The handler used to live in article-tools.js, which only
 * the 22 article pages load, so the field on any other page would have
 * submitted and reloaded itself with the query lost. It is one delegated
 * listener, loaded everywhere, and it is the only place the form is bound.
 */
document.addEventListener('submit', (event) => {
  const form = event.target.closest?.('[data-wiki-search]');
  if (!form) return;
  event.preventDefault();
  const field = form.querySelector('input[type="search"], input[name="q"]');
  const q = (field?.value || '').trim();
  window.location.href = q ? `/#/search?q=${encodeURIComponent(q)}` : '/#/search';
});
