/**
 * section-paging.js — ↑ / ↓ page through the site one section at a time.
 *
 * Arrow Down smooth-scrolls to the next section's top (landing just under
 * the fixed nav); Arrow Up goes back to the previous one. A section taller
 * than the screen is walked one screen at a time, so nothing is skipped.
 * The footer counts as a final stop.
 *
 * Stops = every visible <section> that isn't nested in another <section>,
 * plus <footer>. Measured fresh on each key press, so filters, the people
 * grid/honeycomb toggle and lazy content are always reflected.
 *
 * Left alone (browser default arrow behaviour):
 *   - typing / widgets: inputs, textareas, selects, contenteditable,
 *     sliders, listboxes, menus, radiogroups, comboboxes, trees, grids
 *   - with a modifier key held (⌘↑ = top, ⇧↑ = select, etc.)
 *   - while a modal / the nav drawer has locked page scroll
 *   - dashboards and editors: /my-ahl/, any /edit/ or /new/ page
 *
 * Loaded on every page by nav-include.js.
 */
(function () {
  'use strict';
  var path = location.pathname;
  if (/^\/my-ahl(\/|$)|\/(edit|new)(\/|$)/.test(path)) return;
  if (document.body && document.body.hasAttribute('data-edit-mode-page')) return;
  if (window.__ahlSectionPaging) return;
  window.__ahlSectionPaging = true;

  // A stop closer than this is treated as "already there" — otherwise a
  // section starting a few px below the top would eat a whole key press.
  var MIN_MOVE = 48;

  var IGNORE_IN = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], ' +
    '[role="slider"], [role="listbox"], [role="menu"], [role="radiogroup"], ' +
    '[role="combobox"], [role="tree"], [role="grid"], dialog[open]';
  // Toolbars / tab bars (e.g. the people grid⇄honeycomb toggle) are left
  // out on purpose: they use ←/→, and any widget that does use ↑/↓ calls
  // preventDefault, which the keydown handler below respects.

  function navHeight() {
    var nav = document.getElementById('siteNav');
    return nav ? nav.getBoundingClientRect().height : 0;
  }

  // Height covered by bars pinned to the bottom of the window (e.g. the
  // people page's docked filter bar): wide, short, fixed, touching the
  // bottom edge. Centred stops centre in the band above them.
  function bottomInset() {
    var vh = window.innerHeight, top = vh;
    var all = document.querySelectorAll('body *');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      var r = el.getBoundingClientRect();
      if (r.width > window.innerWidth / 3 && r.height > 0 && r.height < vh / 3 && r.bottom >= vh - 2) {
        top = Math.min(top, r.top);
      }
    }
    return vh - top;
  }

  function isVisible(el) {
    if (el.hidden) return false;
    // Pinned bars (e.g. the people page's docked filter hero) don't scroll,
    // so they can't be a scroll stop.
    var posn = getComputedStyle(el).position;
    if (posn === 'fixed' || posn === 'sticky') return false;
    var r = el.getBoundingClientRect();
    return r.height > 0 && r.width > 0;
  }

  // Each stop: the scroll position it lands at, plus its section's extent
  // (used to walk a section taller than the screen one screen at a time).
  // A section styled scroll-snap-align: center (e.g. the people honeycomb
  // hives) lands centred on screen, matching the page's own snapping;
  // everything else lands with its top just under the fixed nav.
  function stops() {
    var off = navHeight();
    var vh = window.innerHeight;
    var y = window.scrollY;
    var inset = -1;   // bottom bars, measured only if a centred stop needs it
    var els = Array.prototype.filter.call(
      document.querySelectorAll('section, footer'),
      function (el) {
        // [data-screen-cont]: shares a screen with the section before it
        // (screen-fit.js), so it isn't a stop of its own.
        return !(el.parentElement && el.parentElement.closest('section')) &&
          !el.hasAttribute('data-screen-cont') && isVisible(el);
      });
    var out = els.map(function (el) {
      var r = el.getBoundingClientRect();
      var centred = /center/.test(getComputedStyle(el).scrollSnapAlign || '');
      if (centred && inset < 0) inset = bottomInset();
      var pos = centred
        // centre in the visible band: below the nav, above any bottom bar
        ? r.top + y + r.height / 2 - (off + vh - inset) / 2
        : r.top + y - off;
      return {
        pos: Math.max(0, Math.round(pos)),
        top: r.top + y,            // absolute page coordinates
        bottom: r.bottom + y,
      };
    });
    out.sort(function (a, b) { return a.pos - b.pos; });
    return out;
  }

  // ── Block-aware stepping inside a section taller than the screen ──
  // A plain "one screen height" step slices through whatever sits on the
  // edge (half a diagram, half a card). Instead, step so the first block
  // the bottom edge would cut — or the first one starting below it — lands
  // at the top of the next screen, just under the nav. Nested blocks work
  // out naturally: a card already aligned at the top is skipped and its
  // inner paragraphs become the candidates.
  var BLOCKS = 'h1, h2, h3, h4, p, figure, img, picture, svg, video, iframe, li, ' +
    'blockquote, article, tr, [class*="-card"], [class*="-item"], [class*="-row"], .container > div';
  var GAP = 24;   // breathing room left above the block we land on

  function blockRects() {
    var y = window.scrollY, out = [];
    var all = document.querySelectorAll(BLOCKS);
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.closest('nav, footer, .site-nav, .nav-drawer, [hidden]')) continue;
      var r = el.getBoundingClientRect();
      if (r.height < 8 || r.width < 8) continue;
      var cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.position === 'sticky') continue;
      // Measure the content, not the padding: a row whose button is fully
      // visible isn't "cut" just because its bottom padding runs past the
      // edge, and we land on its first line rather than its padding.
      var top = r.top, bottom = r.bottom, kids = el.children;
      if (kids.length) {
        top = Infinity; bottom = -Infinity;
        for (var k = 0; k < kids.length; k++) {
          var kr = kids[k].getBoundingClientRect();
          if (kr.height === 0 && kr.width === 0) continue;
          if (kr.top < top) top = kr.top;
          if (kr.bottom > bottom) bottom = kr.bottom;
        }
        if (top === Infinity) { top = r.top; bottom = r.bottom; }
      }
      out.push({ top: top + y, bottom: bottom + y });
    }
    return out;
  }

  function blockStepDown(pos, viewTop, viewBottom, step) {
    var off = navHeight(), best = Infinity, rects = blockRects();
    rects.forEach(function (b) {
      if (b.top <= viewTop + MIN_MOVE) return;           // already at / above the top
      if (b.bottom - b.top > step) return;               // can't fit anyway
      if (b.bottom > viewBottom + 1 && b.top < best) best = b.top;  // cut, or below
    });
    if (best === Infinity) return pos + step;
    // Tuck the block above fully behind the solid upper part of the nav —
    // its lower edge fades, and a sliver of the previous button showing
    // through there looks like a cut.
    var prevBottom = -Infinity;
    rects.forEach(function (b) {
      if (b.bottom <= best && b.bottom > prevBottom) prevBottom = b.bottom;
    });
    var dest = best - off - GAP;
    if (prevBottom > -Infinity) dest = Math.max(dest, Math.min(prevBottom - off * 0.6, best - off - 4));
    return Math.min(dest, pos + step);
  }

  function blockStepUp(pos, step) {
    var off = navHeight(), dest = pos - step, newTop = dest + off;
    blockRects().forEach(function (b) {
      // A block the new top edge would slice: bring all of it into view.
      if (b.top < newTop && b.bottom > newTop + 1 && b.bottom - b.top <= step) {
        dest = Math.min(dest, b.top - off - GAP);
      }
    });
    return dest;
  }

  // Page scroll is locked (drawer / modal / lightbox open).
  function scrollLocked() {
    var b = getComputedStyle(document.body).overflowY;
    var h = getComputedStyle(document.documentElement).overflowY;
    return b === 'hidden' || h === 'hidden';
  }

  // Where an in-flight smooth scroll is heading, so repeated presses
  // chain from the destination rather than the half-way point.
  var target = null;
  var clearTimer = 0;
  function settle() { target = null; }
  window.addEventListener('scrollend', settle);

  function pageBy(dir) {
    var pos = target !== null ? target : window.scrollY;
    var step = window.innerHeight - navHeight();
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var s = stops();
    var viewTop = pos + navHeight();          // visible area, page coords
    var viewBottom = pos + window.innerHeight;
    var dest, i, next = null, prev = null, cutBelow = false, cutAbove = false;
    for (i = 0; i < s.length; i++) {
      if (!next && s[i].pos > pos + MIN_MOVE) next = s[i];
      if (s[i].pos < pos - MIN_MOVE) prev = s[i];
      // A section on screen that runs past the bottom / top edge still has
      // unseen content in that direction.
      if (s[i].top < viewBottom - MIN_MOVE && s[i].bottom > viewBottom + MIN_MOVE) cutBelow = true;
      if (s[i].bottom > viewTop + MIN_MOVE && s[i].top < viewTop - MIN_MOVE) cutAbove = true;
    }
    if (dir > 0) {
      var to = next ? next.pos : max;
      dest = cutBelow ? Math.min(to, blockStepDown(pos, viewTop, viewBottom, step)) : to;
    } else {
      var back = prev ? prev.pos : 0;
      dest = cutAbove ? Math.max(back, blockStepUp(pos, step)) : back;
    }
    dest = Math.round(Math.min(Math.max(dest, 0), max));
    if (Math.abs(dest - Math.round(pos)) < 2) return;
    target = dest;
    clearTimeout(clearTimer);
    clearTimer = setTimeout(settle, 900);   // no 'scrollend' in older Safari
    window.scrollTo({ top: dest, behavior: 'smooth' });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (e.defaultPrevented) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var t = e.target instanceof Element ? e.target : null;
    if (t && (t.isContentEditable || t.closest(IGNORE_IN))) return;
    if (scrollLocked()) return;
    e.preventDefault();
    pageBy(e.key === 'ArrowDown' ? 1 : -1);
  });
})();
