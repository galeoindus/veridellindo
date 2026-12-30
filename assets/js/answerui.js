/* Veridellindo — the credit blocks an article reader renders.
 *
 * factsBox, sourcesGroup, referencesBlock and notesBlock are the four pieces
 * article-translate.js builds an article's credit section from. This file also
 * carried a second answer UI — evidence strip, numbered topic blocks, method
 * note, Markdown actions, scope note and an emoji feedback row — for the
 * composer in answer.js. That composer was never called, so none of it could
 * be reached, and it is gone with it.
 */

import { el, clamp } from './ui.js';
import { t } from './i18n.js';

/** The infobox, as a factbox. */
export function factsBox(facts, title = '') {
  if (!facts || !facts.length) return null;
  const box = el('div', { class: 'factbox' });
  // The facts box used to print the article's own title beside the heading as a
  // "source" label. It read as a caption that belonged to nothing: the box is
  // already inside the article that the title names. The heading is enough.
  box.append(el('h3', { text: t('facts') }));
  const dl = el('dl');
  for (const fact of facts) {
    const row = el('div', { class: 'row' });
    row.append(el('dt', { text: fact.label }));
    row.append(el('dd', { text: fact.value }));
    dl.append(row);
  }
  box.append(dl);
  box.append(el('p', { class: 'src-credit', text: t('factsNote') }));
  return box;
}

/** Sources, as cards with the licence and a link. */
const PROJECT_LICENCE = {
  wikipedia: 'CC BY-SA 4.0',
  wikiquote: 'CC BY-SA 4.0',
  wikibooks: 'CC BY-SA 4.0',
  wikiversity: 'CC BY-SA 4.0',
  wikivoyage: 'CC BY-SA 4.0',
  wiktionary: 'CC BY-SA 4.0',
  wikinews: 'CC BY 2.5',
  wikisource: 'Varies by work',
};

export function sourcesGroup({ lang = 'en', title = '', wikiUrl = '', citations = [], project = 'wikipedia', revision = null } = {}) {
  const group = el('div', { class: 'src-group' });

  // The audit's point (F-14): a source we actually read is not the same thing
  // as a source we merely link to. They are listed separately, and the second
  // list says plainly that it was not used to choose the sentences.
  group.append(el('h3', { text: t('evidenceUsed') }));
  const used = el('div', { class: 'source-answer' });
  const box = el('div', { class: 'source-card' });
  const head = el('div', { class: 'sc-title' });
  head.append(el('a', { href: wikiUrl, target: '_blank', rel: 'noopener noreferrer', text: title || `${lang}.${project}.org` }));
  head.append(el('span', { class: 'sc-kind', text: t('encyclopaedia') }));
  box.append(head);
  const meta = el('dl', { class: 'sc-meta' });
  const row = (label, value) => {
    const r = el('div', { class: 'row' });
    r.append(el('dt', { text: label }));
    r.append(el('dd', { text: value }));
    meta.append(r);
  };
  /* Each Wikimedia project has its own terms: Wikinews text is CC BY 2.5, and a
   * Wikisource page carries the licence of the work it reproduces. */
  row(t('licence'), PROJECT_LICENCE[project] || 'CC BY-SA 4.0');
  row(t('fromSource'), `${lang}.${project}.org`);
  if (revision?.revid) row(t('revisionId'), String(revision.revid));
  box.append(meta);
  if (revision?.url) {
    const link = el('p', { class: 'src-credit' });
    link.append(el('a', { href: revision.url, target: '_blank', rel: 'noopener noreferrer', text: t('viewSourceRevision') }));
    box.append(link);
  }
  used.append(box);
  group.append(used);

  if (citations.length) {
    const details = el('details', { class: 'src-records' });
    details.append(el('summary', { text: `${t('citations')} (${citations.length})` }));
    const ol = el('ol', { class: 'line-list' });
    citations.slice(0, 12).forEach((c) => ol.append(el('li', { text: clamp(c, 220) })));
    details.append(ol);
    group.append(details);
  }

  group.append(el('h3', { text: t('furtherReading') }));
  const further = el('ul', { class: 'line-list' });
  further.append(el('li', { html: `<a href="https://www.wikidata.org/" target="_blank" rel="noopener noreferrer">Wikidata</a> — ${esc(t('structuredData'))}, CC0 1.0` }));
  further.append(el('li', { html: `<a href="https://commons.wikimedia.org/" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a> — ${esc(t('media'))}, ${esc(t('perFile'))}` }));
  group.append(further);
  group.append(el('p', { class: 'src-credit', text: t('notConsulted') }));

  group.append(el('p', { class: 'src-credit', text: t('attribution') }));
  // Say plainly that the text was changed, and where the untouched original lives.
  const notice = el('p', { class: 'src-credit modification-notice' });
  notice.append(document.createTextNode(`${t('modificationNotice')} `));
  notice.append(el('a', { href: wikiUrl, target: '_blank', rel: 'noopener noreferrer', text: `${lang}.${project}.org` }));
  notice.append(document.createTextNode('.'));
  group.append(notice);
  return group;
}

/**
 * The reference list, numbered, with ids the inline markers point at.
 * Wikipedia's own list is reused — nothing is invented.
 */
function numberedList(items, prefix, extraClass) {
  const ol = el('ol', { class: `reference-list${extraClass ? ' ' + extraClass : ''}`, role: 'list' });
  items.forEach((text, i) => {
    const li = el('li', { id: `${prefix}-${i + 1}`, role: 'listitem' });
    /* The number is real text. A CSS counter is not announced by a screen
       reader and silently reads 0 when its reset selector misses. */
    li.append(el('span', { class: 'ref-num', text: String(i + 1) }));
    li.append(el('span', { class: 'ref-text', text: clamp(text, 400) }));
    ol.append(li);
  });
  return ol;
}

export function referencesBlock(references = []) {
  if (!references.length) return null;
  const section = el('section', { class: 'sec', id: 'references', 'aria-labelledby': 'references-heading' });
  section.append(el('div', { class: 'sec-head', html: `<h2 id="references-heading">${esc(t('references'))}</h2><span class="more">${references.length}</span>` }));
  section.append(numberedList(references, 'ref'));
  return section;
}

/** Explicit pronunciation annotations are notes, not bibliographic sources. */
export function notesBlock(notes = []) {
  if (!notes.length) return null;
  const section = el('section', { class: 'sec', id: 'notes', 'aria-labelledby': 'notes-heading' });
  section.append(el('div', { class: 'sec-head', html: `<h2 id="notes-heading">${esc(t('notes'))}</h2><span class="more">${notes.length}</span>` }));
  section.append(numberedList(notes, 'note', 'note-list'));
  return section;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

