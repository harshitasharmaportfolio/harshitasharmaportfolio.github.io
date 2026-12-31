/* Projets personnels: one sliding row per section (arrows, swipe,
   scroll, ← → when the row has focus). Click an image to see it full
   screen, with previous / next within its row (buttons, ← →, swipe), its
   caption or credit, Esc or × to close. Inside the homepage window: Esc closes the window and "Projet
   suivant" swaps the project in place (same messages as case-study.js). */
(function () {
  'use strict';

  var root = document.documentElement;
  var embedded = window.self !== window.top;
  if (embedded) root.classList.add('cs-embedded');

  function ui(key) {
    var t = window.CS_UI_TEXT || {};
    var l = /^fr/i.test(root.lang) ? 'fr' : 'en';
    return ((t[l] || {})[key]) || key;
  }
  function pageText(key) {
    return window.I18N ? window.I18N.t(key) : key;
  }

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Rows: arrows scroll by most of a screen; off at the ends ── */
  document.querySelectorAll('.pp-row').forEach(function (row) {
    var track = row.querySelector('.pp-track');
    var prev = row.querySelector('.pp-prev'), next = row.querySelector('.pp-next');
    function step(dir) { track.scrollBy({ left: dir * track.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' }); }
    function ends() {
      var max = track.scrollWidth - track.clientWidth - 2;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max;
      row.classList.toggle('is-static', max <= 0);
    }
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    track.addEventListener('scroll', ends, { passive: true });
    window.addEventListener('resize', ends);
    track.addEventListener('keydown', function (e) {
      if (e.target !== track) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
    });
    track.querySelectorAll('img').forEach(function (im) { im.addEventListener('load', ends); });
    ends();
  });

  var zooms = Array.prototype.slice.call(document.querySelectorAll('.pp-zoom'));
  if (!zooms.length) return;
  var set = zooms;   // the row being viewed

  var box = document.createElement('dialog');
  box.className = 'pp-box';
  box.innerHTML =
    '<div class="pp-box-stage"><img alt="" /></div>' +
    '<p class="pp-box-foot"><span class="pp-box-cap"></span><span class="pp-box-count"></span></p>' +
    '<button class="pp-box-close" type="button">×</button>' +
    '<button class="pp-box-prev" type="button">←</button>' +
    '<button class="pp-box-next" type="button">→</button>';
  document.body.appendChild(box);
  var img = box.querySelector('img');
  var cap = box.querySelector('.pp-box-cap');
  var count = box.querySelector('.pp-box-count');
  var bClose = box.querySelector('.pp-box-close');
  var bPrev = box.querySelector('.pp-box-prev');
  var bNext = box.querySelector('.pp-box-next');
  var at = 0, opener = null;

  function labels() {
    bClose.setAttribute('aria-label', ui('close'));
    bPrev.setAttribute('aria-label', ui('prev'));
    bNext.setAttribute('aria-label', ui('next'));
    zooms.forEach(function (z) {
      var alt = z.querySelector('img').getAttribute('alt') || '';
      z.setAttribute('aria-label', ui('open') + (/^fr/i.test(root.lang) ? ' : ' : ': ') + alt);
    });
  }

  function show(i) {
    at = (i + set.length) % set.length;
    var z = set[at];
    var thumb = z.querySelector('img');
    img.src = z.dataset.full;
    img.alt = thumb.getAttribute('alt') || '';
    var c = z.dataset.capKey ? pageText(z.dataset.capKey) : '';
    cap.innerHTML = c;
    cap.hidden = !c;
    count.textContent = (at + 1) + ' ' + ui('of') + ' ' + set.length;
    // Load the neighbours so previous / next feel instant.
    [at + 1, at - 1].forEach(function (k) {
      var n = set[(k + set.length) % set.length];
      var pre = new Image(); pre.src = n.dataset.full;
    });
  }

  zooms.forEach(function (z) {
    z.addEventListener('click', function () {
      opener = z;
      set = Array.prototype.slice.call(z.closest('.pp-track').querySelectorAll('.pp-zoom'));
      labels();
      show(set.indexOf(z));
      box.showModal();
      bClose.focus();
    });
  });
  bClose.addEventListener('click', function () { box.close(); });
  bPrev.addEventListener('click', function () { show(at - 1); });
  bNext.addEventListener('click', function () { show(at + 1); });
  box.addEventListener('close', function () {
    img.removeAttribute('src');
    if (opener) opener.focus({ preventScroll: true });
  });
  // A click on the dark area (not the image or a button) closes.
  box.addEventListener('click', function (e) {
    if (e.target === box || e.target.classList.contains('pp-box-stage')) box.close();
  });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
  });
  var sx = 0, sy = 0;
  box.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) show(at + (dx < 0 ? 1 : -1));
  }, { passive: true });

  labels();
  document.addEventListener('cs:langchange', function () {
    labels();
    if (box.open) show(at);
  });

  /* ── Inside the homepage window ─────────────────────────── */
  if (embedded) {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !box.open) window.parent.postMessage({ type: 'cs-close' }, location.origin);
    });
    document.querySelectorAll('a[data-project]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        window.parent.postMessage({ type: 'cs-open', project: a.dataset.project }, location.origin);
      });
    });
  }
})();
