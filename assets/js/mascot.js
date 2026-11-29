/* Veridellindo — Amigo, the origami fox.
 *
 * One owner for the mascot, so a state can never be illustrated by a different
 * picture in two places. The nine poses are the delivered artwork, cut from the
 * sheet and cleaned (see assets/mascot/README.md); nothing here redraws or
 * recolours the character.
 *
 * Loaded as a classic script before amigo/app.js, because that file is a classic
 * script too and cannot import. Everything it needs is on `window`.
 *
 *   VERIDELL_MASCOT.url('thinking')        -> '/assets/mascot/thinking.png'
 *   VERIDELL_MASCOT.html('thinking', { size: 44, variant: 'chip' })
 *   VERIDELL_MASCOT.img('happy', { size: 128, variant: 'figure' })
 *   VERIDELL_MASCOT.setState(element, 'error')
 *   VERIDELL_MASCOT.decorate(rootElement)  // fills every [data-mascot] slot
 *
 * The state names are the chat's own words; the files are the artwork's names.
 */
(function () {
  'use strict';

  /* Chat state -> artwork. Anything unknown falls back to the neutral pose
     rather than to a broken image. */
  var FILE = {
    idle: 'neutral',
    neutral: 'neutral',
    processing: 'thinking',
    thinking: 'thinking',
    understanding: 'attentive',
    attentive: 'attentive',
    answering: 'explaining',
    explaining: 'explaining',
    success: 'happy',
    happy: 'happy',
    exploring: 'curious',
    curious: 'curious',
    empty: 'confused',
    confused: 'confused',
    error: 'apologetic',
    apologetic: 'apologetic',
    achievement: 'celebrating',
    celebrating: 'celebrating'
  };

  /* Only the poses that carry meaning on their own get alt text. A mascot
     beside "Amigo is thinking" repeats what the text already says, and a screen
     reader should not hear it twice. */
  var ALT = {
    neutral: 'Amigo, a blue origami fox',
    thinking: '',
    attentive: '',
    explaining: '',
    happy: 'Amigo, a blue origami fox, looking pleased',
    curious: '',
    confused: '',
    apologetic: '',
    celebrating: 'Amigo, a blue origami fox, celebrating'
  };

  /* Display sizes from the design brief, in CSS pixels. */
  var SIZE = {
    header: 42,
    launcher: 44,
    welcome: 132,
    status: 46,
    signature: 24,
    empty: 116,
    error: 46
  };

  function file(state) {
    return FILE[state] || 'neutral';
  }

  /* The file name never changes, so the URL carries the build: without it a
     browser (or the CDN edge) keeps the previous artwork after a release. */
  var BUILD = (document.querySelector('meta[name="veridell-build"]') || {}).content || '';

  function url(state) {
    return '/assets/mascot/' + file(state) + '.png' + (BUILD ? '?v=' + BUILD : '');
  }

  function attrs(state, opts) {
    opts = opts || {};
    var name = file(state);
    var size = Number(opts.size) || SIZE.status;
    var variant = opts.variant || 'chip';
    var alt = opts.alt != null ? String(opts.alt) : (ALT[name] || '');
    var classes = ['mascot', 'mascot--' + variant, 'mascot--' + name];
    if (opts.className) classes.push(opts.className);
    return {
      name: name,
      size: size,
      variant: variant,
      alt: alt,
      className: classes.join(' '),
      loading: opts.eager ? 'eager' : 'lazy'
    };
  }

  function img(state, opts) {
    var a = attrs(state, opts);
    var node = document.createElement('img');
    node.className = a.className;
    node.src = url(state);
    node.width = a.size;
    node.height = a.size;
    node.alt = a.alt;
    node.loading = a.loading;
    node.decoding = 'async';
    node.draggable = false;
    node.dataset.state = a.name;
    return node;
  }

  /** The same picture as a string, for the chat's innerHTML templates. */
  function html(state, opts) {
    var a = attrs(state, opts);
    return '<img class="' + a.className + '" src="' + url(state) + '" width="' + a.size + '" height="' + a.size +
      '" alt="' + a.alt.replace(/"/g, '&quot;') + '" loading="' + a.loading + '" decoding="async" draggable="false"' +
      ' data-state="' + a.name + '">';
  }

  /** Swap the pose of an element already on the page. */
  function setState(node, state) {
    if (!node) return node;
    node.src = url(state);
    node.dataset.state = file(state);
    var alt = ALT[file(state)];
    if (alt != null) node.alt = alt;
    return node;
  }

  /** Fill every `<span data-mascot="thinking" data-size="46">` under `root`. */
  function decorate(root) {
    var scope = root || document;
    var slots = scope.querySelectorAll('[data-mascot]');
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      if (slot.firstElementChild && slot.firstElementChild.classList.contains('mascot')) continue;
      var node = img(slot.getAttribute('data-mascot'), {
        size: Number(slot.getAttribute('data-size')) || SIZE.status,
        variant: slot.getAttribute('data-variant') || 'chip',
        alt: slot.hasAttribute('data-alt') ? slot.getAttribute('data-alt') : undefined,
        eager: slot.hasAttribute('data-eager')
      });
      slot.appendChild(node);
    }
  }

  window.VERIDELL_MASCOT = {
    states: FILE,
    sizes: SIZE,
    file: file,
    url: url,
    img: img,
    html: html,
    setState: setState,
    decorate: decorate
  };
})();
