// rail-cues.js — scroll cues for the docked year bar on phones.
//
// On narrow screens the index pages dock their year list (.year-nav) to the
// bottom as a sideways-scrolling bar, and nothing told visitors there were
// more years off-screen. This adds:
//   • edge fades — .can-left / .can-right drive a mask in theme.css so the
//     side with hidden years fades out;
//   • chevron buttons over each fading edge — tap to page the bar;
//   • the active year scrolled into view;
//   • a one-time "peek" (a small nudge right and back) the first time a
//     visitor sees a scrollable bar this session.
// Loaded by nav-include.js on touch devices and narrow windows.
(function () {
  'use strict';

  var MQ = window.matchMedia('(max-width: 991px)');
  var rail = document.querySelector('.year-nav');
  if (!rail) return;

  rail.classList.add('has-rail-cues');

  function chevron(dir) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'rail-cue';
    b.setAttribute('aria-label', dir < 0 ? 'Earlier in the list' : 'Later in the list');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" ' +
      'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (dir < 0 ? '<path d="M15 6l-6 6 6 6"/>' : '<path d="M9 6l6 6-6 6"/>') + '</svg>';
    b.addEventListener('click', function () {
      rail.scrollBy({ left: dir * rail.clientWidth * 0.7, behavior: 'smooth' });
    });
    document.body.appendChild(b);
    return b;
  }
  var cueL = chevron(-1);
  var cueR = chevron(1);

  var raf = 0;
  function update() {
    raf = 0;
    if (!MQ.matches) {
      cueL.classList.remove('is-on');
      cueR.classList.remove('is-on');
      return;
    }
    var max = rail.scrollWidth - rail.clientWidth;
    var x = rail.scrollLeft;
    var canL = max > 2 && x > 2;
    var canR = max > 2 && x < max - 2;
    rail.classList.toggle('can-left', canL);
    rail.classList.toggle('can-right', canR);
    cueL.classList.toggle('is-on', canL);
    cueR.classList.toggle('is-on', canR);

    // Sit the chevrons on the bar's edges, vertically centred on its links.
    var r = rail.getBoundingClientRect();
    var link = rail.querySelector('a');
    var lr = link ? link.getBoundingClientRect() : r;
    var top = lr.top + lr.height / 2 - 15;
    cueL.style.top = cueR.style.top = top + 'px';
    cueL.style.left = (r.left + 10) + 'px';
    cueR.style.left = (r.right - 40) + 'px';
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(update); }

  rail.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('scroll', schedule, { passive: true });  // bar may ride up over the footer
  if (window.ResizeObserver) new ResizeObserver(schedule).observe(rail);
  // Pages hide/show year links as filters change — re-measure then.
  new MutationObserver(schedule).observe(rail, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  window.addEventListener('load', schedule);
  update();

  // Bring the active year into view (without a smooth scroll on load).
  function centreActive() {
    if (!MQ.matches) return;
    var a = rail.querySelector('a.active');
    if (!a || a.dataset.year === 'all') return;
    rail.style.scrollBehavior = 'auto';
    rail.scrollLeft = a.offsetLeft - rail.clientWidth / 2 + a.offsetWidth / 2;
    rail.style.scrollBehavior = '';
  }
  centreActive();

  // One-time peek: once per session, nudge the bar so the motion itself
  // says "this scrolls". Skipped for reduced-motion users.
  var PEEK_KEY = 'ahl.railPeek';
  var seen = false;
  try { seen = sessionStorage.getItem(PEEK_KEY) === '1'; } catch (_) {}
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!seen && !reduce) {
    setTimeout(function () {
      if (!MQ.matches) return;
      var max = rail.scrollWidth - rail.clientWidth;
      if (max < 20 || rail.scrollLeft > 2) return;
      try { sessionStorage.setItem(PEEK_KEY, '1'); } catch (_) {}
      rail.scrollTo({ left: Math.min(90, max), behavior: 'smooth' });
      setTimeout(function () { rail.scrollTo({ left: 0, behavior: 'smooth' }); }, 650);
    }, 900);
  }
})();
