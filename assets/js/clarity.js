/* Microsoft Clarity — session analytics for veridellindo.pages.dev.
 *
 * The snippet Clarity hands out is an inline <script>. This site's
 * Content-Security-Policy has no 'unsafe-inline' for scripts, so an inline copy
 * would be blocked and Clarity would record nothing at all — the quiet failure
 * the CSP exists to make visible. The same loader therefore lives here, as a
 * same-origin file the policy already allows, and the tag it injects is
 * covered by `script-src https://www.clarity.ms` in _headers.
 *
 * What it sends: page views, clicks, and a masked session replay, to Microsoft.
 * It is the only third-party script on the site, and the Privacy page says so
 * in those words. A reader who has switched on Do Not Track is left alone.
 *
 * The project id is a public site identifier, not a key: it is the same string
 * that sits in the snippet Clarity generates for the dashboard.
 */
(function () {
  'use strict';

  var PROJECT_ID = 'zm8lzjhyjj';

  // Do Not Track is a request, not a law, but this site chooses to honour it.
  var dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
  if (dnt === '1' || dnt === 'yes') return;

  if (!PROJECT_ID) return;

  // The loader Clarity publishes, unchanged apart from where it reads the id.
  (function (c, l, a, r, i, t, y) {
    c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
    t = l.createElement(r);
    t.async = 1;
    t.src = 'https://www.clarity.ms/tag/' + i;
    y = l.getElementsByTagName(r)[0];
    y.parentNode.insertBefore(t, y);
  })(window, document, 'clarity', 'script', PROJECT_ID);
})();
