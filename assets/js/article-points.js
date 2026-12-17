/* The published article pages: keep the encyclopaedia reading model and add
 * the Translate control.
 *
 * These pages used to re-cut every paragraph into one line per sentence. That
 * is the shape of an *answer* on this site, not the shape of an article: an
 * encyclopaedia reads in paragraphs that wrap, with its pictures and its facts
 * box where Wikipedia put them. The owner's instruction was that the article
 * must spread the way Wikipedia's does and that the article's own material
 * stays where it is, so the text is left exactly as the generator wrote it.
 *
 * Two jobs remain here, and both are enhancements:
 *   1. a picture whose alt text repeats its caption is marked decorative, so a
 *      screen reader does not read the caption twice;
 *   2. the Translate control is loaded. That used to be a second <script> tag
 *      of its own, which turned out not to be reliable on these pages: the file
 *      was fetched and then never evaluated, so the button did not appear.
 */
import { dedupeFigureAlt } from './parse.js';

// Progressive enhancement: the page is complete and readable without it.
import('./article-translate-page.js').catch(() => {});

document.querySelectorAll('.wiki-prose').forEach((root) => dedupeFigureAlt(root));
