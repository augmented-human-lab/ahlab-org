/**
 * screen-fit.js — showcase pages read as a slideshow on desktop.
 *
 * Pages opt in with <body data-screen-fit> (home, vision, join). Every
 * top-level <section> after the hero becomes a "screen": consecutive short
 * sections share one while their natural heights fit in the band under the
 * fixed nav, and the leftover height is shared out evenly so each screen
 * fills the view exactly — no section ends halfway down with the next one
 * cut off below it. The footer rides at the bottom of the last screen.
 * A section taller than the view keeps its height; section-paging.js walks
 * it block by block so ↑/↓ never slices a card or figure in half.
 *
 * Sections that continue a screen get [data-screen-cont]; section-paging.js
 * skips them as stops, so ↑/↓ moves one whole screen at a time.
 *
 * Desktop only (≥992px wide, ≥560px tall); phones keep the natural flow.
 * Re-runs on resize, after web fonts load, on `load`, and when images
 * inside a section finish loading. Loaded by nav-include.js.
 */
(function () {
  'use strict';
  var body = document.body;
  if (!body || !body.hasAttribute('data-screen-fit')) return;

  var MQ = window.matchMedia('(min-width: 992px) and (min-height: 560px)');
  var NAV_H = 84;   // fixed nav band (matches .site-nav height on desktop)

  function sections() {
    return Array.prototype.filter.call(body.children, function (el) {
      return el.tagName === 'SECTION' && !el.classList.contains('hero') && !el.hidden;
    });
  }

  function clear(list) {
    list.forEach(function (s) {
      s.style.minHeight = '';
      s.removeAttribute('data-fit');
      s.removeAttribute('data-screen-cont');
    });
    var f = document.querySelector('footer');
    if (f) f.removeAttribute('data-screen-cont');
  }

  function layout() {
    var list = sections();
    clear(list);
    if (!MQ.matches) return;

    var avail = window.innerHeight - NAV_H;
    var footer = document.querySelector('footer');
    var footH = footer ? footer.getBoundingClientRect().height : 0;
    var groups = list.filter(function (s) { return s.getBoundingClientRect().height > 1; });
    var heights = groups.map(function (s) { return s.getBoundingClientRect().height; });

    // Pack consecutive sections into screens.
    var screens = [], cur = null;
    groups.forEach(function (s, i) {
      if (cur && cur.sum + heights[i] <= avail + 1) {
        cur.items.push(i); cur.sum += heights[i];
      } else {
        cur = { items: [i], sum: heights[i] };
        screens.push(cur);
      }
    });

    // The footer belongs to the last screen when it fits there; otherwise
    // it's a short tail the last scroll stop reveals.
    var last = screens[screens.length - 1];
    if (last && last.sum + footH <= avail + 1) {
      last.sum += footH;
      if (footer) footer.setAttribute('data-screen-cont', '');
    }

    screens.forEach(function (sc) {
      var extra = Math.max(0, avail - sc.sum) / sc.items.length;
      sc.items.forEach(function (i, k) {
        var s = groups[i];
        s.setAttribute('data-fit', '');
        if (k > 0) s.setAttribute('data-screen-cont', '');
        s.style.minHeight = (heights[i] + extra) + 'px';
      });
    });
  }

  var raf = 0;
  function relayout() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(layout);
  }

  window.addEventListener('resize', relayout, { passive: true });
  if (MQ.addEventListener) MQ.addEventListener('change', relayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  window.addEventListener('load', relayout);
  // Late images / injected content (footer, live feeds) change heights.
  document.addEventListener('load', function (e) {
    if (e.target && e.target.tagName === 'IMG') relayout();
  }, true);
  new MutationObserver(relayout).observe(body, { childList: true });
  relayout();

  window.__ahlScreenFit = relayout;
})();
