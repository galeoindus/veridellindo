/* Veridellindo — the infobox reader.
 *
 * This file used to hold a second, complete answer composer (composeAnswer)
 * with its own ranking, its own sentence rules and its own idea of what an
 * answer is. Nothing called it: the live answer is built by answer-compose.js
 * and research-answer.js, with different thresholds and different copy. Two
 * architectures for one feature is how they drift, so the uncalled one is
 * gone. What remains is the piece article-translate.js actually imports:
 * label/value pairs out of a Wikipedia infobox.
 */

import { textOf } from './parse.js';

/** Pull label/value pairs out of a Wikipedia infobox. */
export function factsFromInfobox(infoboxHtml) {
  if (!infoboxHtml) return [];
  const doc = new DOMParser().parseFromString(infoboxHtml, 'text/html');
  const rows = [...doc.querySelectorAll('tr')];
  const facts = [];
  for (const tr of rows) {
    const th = tr.querySelector('th');
    const td = tr.querySelector('td');
    if (!th || !td) continue;
    const label = factCell(th);
    const value = factCell(td);
    if (!label || !value || label.length > 60 || value.length > 220) continue;
    if (/^(hide|show)$/i.test(label)) continue;
    facts.push({ label, value });
    if (facts.length >= 12) break;
  }
  return facts;
}

/**
 * The text of an infobox cell.
 *
 * Wikipedia puts a name, a date and a place in separate inline elements with
 * nothing between them, so textOf fuses them into "...1982Mogadishu...". Put a
 * space between the parts.
 */
function factCell(cell) {
  const clone = cell.cloneNode(true);
  clone.querySelectorAll('br').forEach((br) => br.replaceWith(' '));
  for (const child of [...clone.children]) {
    child.after(clone.ownerDocument.createTextNode(' '));
  }
  return textOf(clone);
}
