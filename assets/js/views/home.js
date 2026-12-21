/* The featured article picker.
 *
 * This module used to be the whole front page: hero, clock line, nudge, topic
 * grid, trending rail and the article of the day. The reconstructed entry
 * point renders the home screen itself, so only this one function was ever
 * called — the rest was ~350 lines nothing could reach. What remains is the
 * part that is live: pick an article that has a picture, and return it.
 */

export async function resolveAotdArticle(ctx, lang, skipTitles = []) {
  const feed = await ctx.api.featured(lang).catch(() => ({ article: null, mostread: [] }));
  const candidates = [];
  const seen = new Set(skipTitles.map((title) => String(title).toLocaleLowerCase()));
  const add = (item) => {
    const title = String(item?.title || '').trim();
    const key = title.toLocaleLowerCase();
    if (title && !seen.has(key)) { seen.add(key); candidates.push(item); }
  };
  add(feed.article);
  for (const item of feed.mostread || []) add(item);

  if (candidates.length < 2) {
    const popular = await ctx.api.mostRead(lang).catch(() => []);
    for (const row of popular || []) add(row);
  }

  for (const candidate of candidates.slice(0, 10)) {
    const title = candidate.title;
    let article = candidate;
    let thumb = candidate.thumb?.src ? candidate.thumb : null;
    if (!thumb && typeof ctx.api.pageImage === 'function') {
      const image = await ctx.api.pageImage(lang, title).catch(() => null);
      if (image?.src) thumb = image;
    }
    if (!article.extract || !article.url || !thumb) {
      const summary = await ctx.api.summary(lang, title).catch(() => null);
      if (summary) {
        article = { ...summary, ...candidate };
        thumb ||= summary.thumb?.src ? summary.thumb : null;
      }
    }
    if (!thumb?.src) continue;
    const url = article.url || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
    return { ...article, title: article.title || title, thumb, url };
  }
  return null;
}
