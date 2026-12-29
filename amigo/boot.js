/* Theme ownership belongs to the shared controller in assets/js/global-theme.js.
 * This file used to keep a second settings store and a second click handler for
 * the theme button, so one tap ran two owners in sequence and they could
 * disagree. Appearance has one owner now; the button carries the shared
 * data-theme-toggle contract and nothing here writes theme state. */


/* The "Open settings" button used an inline onclick, which the site's
 * Content-Security-Policy blocks (script-src 'self'). One delegated listener
 * does the same job without weakening the policy. */
document.addEventListener('click', (event) => {
  const trigger = event.target && event.target.closest && event.target.closest('[data-open-settings]');
  if (!trigger) return;
  event.preventDefault();
  const btn = document.getElementById('btnSet');
  if (btn) btn.click();
});


/* Two pages link here with the question already in the URL — an article's
 * "Ask Amigo" button and the search page both build /amigo/?q=… — but nothing
 * read location.search, so the reader arrived at an empty composer and had to
 * retype it. Put the question in the box and leave the caret there; sending
 * stays the reader's decision. */
(() => {
  const asked = new URLSearchParams(location.search).get('q');
  if (!asked || !asked.trim()) return;
  const box = document.getElementById('input');
  if (!box) return;
  box.value = asked.trim().slice(0, 2000);
  /* app.js sizes the textarea from its own input listener; a value set in
   * script fires nothing, so replay the event it listens for. */
  box.dispatchEvent(new Event('input', { bubbles: true }));
  /* Keep the conversation in view on mobile. Focus is left to the reader so
   * opening a prefilled question does not summon the keyboard unexpectedly. */
})();
