/* Veridellindo — local state: bookmarks, reading history and preferences.
 *
 * Everything is kept in localStorage on the device. Veridellindo has no accounts
 * and no account server, so a reader's saved data never leaves their browser
 * except when they explicitly ask chat to answer. Writes are
 * wrapped so a full or disabled storage never breaks the page.
 */

import { STORAGE_KEYS } from './config.js';

/** Whether this browser is letting us keep anything at all. */
let storageWorks = true;
export function storageAvailable() { return storageWorks; }

function read(key, fallback) {
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch {
    // The store itself is blocked (private mode, a policy). That is the only
    // failure that means "this browser is not saving data".
    storageWorks = false;
    return fallback;
  }
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    // A hand-edited or half-written value is this key's problem, not the
    // browser's: parsing failed, storage did not.
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Private browsing or a full disk; the page still works, it just forgets.
    storageWorks = false;
    return false;
  }
}

/* A minimal event bus so views can react to a save without polling. */
const listeners = new Map();

export function on(event, fn) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(fn);
  return () => listeners.get(event)?.delete(fn);
}

function emit(event, payload) {
  for (const fn of listeners.get(event) || []) {
    try { fn(payload); } catch { /* a broken listener must not break the rest */ }
  }
}

/* --------------------------------------------------------------- bookmarks */

export function getBookmarks() {
  const list = read(STORAGE_KEYS.bookmarks, []);
  // A stored value is not guaranteed to be a list: an older build, a hand-edited
  // entry or a corrupted write leaves an object behind, and `.some` on it threw
  // inside isBookmarked, which took the whole view down.
  return Array.isArray(list) ? list : [];
}

export function isBookmarked(id) {
  return getBookmarks().some((b) => b.id === id);
}

/** Toggle a bookmark. `item` = { id, title, question, lang, url, extract }. */
export function toggleBookmark(item) {
  const list = getBookmarks();
  const at = list.findIndex((b) => b.id === item.id);
  if (at >= 0) {
    list.splice(at, 1);
    /* The removal branch had the same hole the add branch was fixed for: a
     * refused write returned `false` ("removed") while the bookmark was still
     * in storage, so it came back on the next load. */
    if (!write(STORAGE_KEYS.bookmarks, list)) return null;
    emit('bookmarks', list);
    return false;
  }
  // Keep what is written and what is announced the same list, or a view
  // renders a bookmark that was never saved.
  const next = [{ ...item, savedAt: Date.now() }, ...list].slice(0, 500);
  // A full quota or private mode makes `write` fail. Reporting success anyway
  // put "Saved on this device" on a bookmark that was gone after a reload.
  // `null` is not "removed": it is "this browser refused to store it", and the
  // views must say that instead of "Removed from Saved".
  if (!write(STORAGE_KEYS.bookmarks, next)) return null;
  emit('bookmarks', next);
  return true;
}

export function removeBookmark(id) {
  const list = getBookmarks().filter((b) => b.id !== id);
  /* Same rule as addBookmark: a refused write is not a removal, and the view
   * must not take the row away and toast "Removed" while it is still stored. */
  if (!write(STORAGE_KEYS.bookmarks, list)) return null;
  emit('bookmarks', list);
  return true;
}

/* A refused write is not a clear: the caller repaints from storage, so
 * reporting success left the button looking dead with no message. */
export function clearBookmarks() {
  if (!write(STORAGE_KEYS.bookmarks, [])) return null;
  emit('bookmarks', []);
  return true;
}

/* ----------------------------------------------------------------- history */

export function getHistory() {
  const list = read(STORAGE_KEYS.history, []);
  return Array.isArray(list) ? list : [];
}

export function pushHistory(item) {
  const list = getHistory().filter((h) => h.id !== item.id);
  const next = [{ ...item, readAt: Date.now() }, ...list].slice(0, 200);
  write(STORAGE_KEYS.history, next);
  emit('history', next);
}

export function clearHistory() {
  if (!write(STORAGE_KEYS.history, [])) return null;
  emit('history', []);
  return true;
}

/* ------------------------------------------------------------- preferences */

export function getPref(key, fallback = null) {
  return read(STORAGE_KEYS[key] ?? key, fallback);
}

export function setPref(key, value) {
  write(STORAGE_KEYS[key] ?? key, value);
  emit('pref', { key, value });
  return value;
}

export function getPrefs() {
  return {
    theme: getPref('theme', 'auto'),
    comfort: getPref('comfort', false),
    uiLang: getPref('uiLang', 'en'),
    contentLang: getPref('contentLang', 'en'),
    depth: getPref('depth', 'detailed'),
    deepRank: getPref('deepRank', false),
    mode: getPref('mode', 'search'),
  };
}
