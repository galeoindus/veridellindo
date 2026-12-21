/* Veridellindo — the two address builders every renderer shares.
 *
 * This file used to be a 300-line hash router: a route table, parse/parsePath,
 * navigate, start, link interception, prefetching and the /articles/<slug>
 * adoption. The reconstructed entry point routes itself and none of it was
 * called, so all of it was removed rather than left to drift away from the
 * behaviour that actually ships. What is left is what is used: the address for
 * an article, and the address for a search or an ask.
 */

/**
 * The in-app address for an article.
 *
 * A space becomes an underscore because that is the form the /articles/<slug>
 * pages use, and a title with a space in the fragment would still work but
 * would not match the static page it can be served as.
 */
export function articleHref(title, lang, project) {
  const base = `#/article/${encodeURIComponent(String(title).replace(/ /g, '_'))}`;
  const params = new URLSearchParams();
  if (lang) params.set('lang', lang);
  if (project && project !== 'wikipedia') params.set('project', project);
  const q = params.toString();
  return q ? `${base}?${q}` : base;
}

/** The address for a search, or for the ask view when mode is 'ask'. */
export function searchHref(q, { mode = 'search', lang } = {}) {
  const params = new URLSearchParams({ q: String(q || '') });
  if (mode === 'ask') params.set('mode', 'ask');
  if (lang) params.set('lang', lang);
  return `#/${mode === 'ask' ? 'ask' : 'search'}?${params.toString()}`;
}
