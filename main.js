/* Homepage: hero stickers (drag, chai), the "Read my story" panel, nav
   shadow and entrance animations. No analytics. */
(function () {
  'use strict';

  /* ── Nav scroll shadow ───────────────────────────────────*/

  var siteNav = document.querySelector('.site-nav');
  function updateNav() {
    if (!siteNav) return;
    if (window.scrollY > 20) siteNav.classList.add('scrolled');
    else siteNav.classList.remove('scrolled');
  }
  window.addEventListener('scroll', updateNav, { passive: true });
  updateNav();

  /* ── Bio overlay ─────────────────────────────────────────*/

  var bioOverlay    = document.getElementById('bioOverlay');
  var bioOlBackdrop = document.getElementById('bioOlBackdrop');
  var bioOlClose    = document.getElementById('bioOlClose');
  var bioReadMoreBtns = document.querySelectorAll('[data-open-bio]');

  function openBio() {
    if (!bioOverlay) return;
    bioOverlay.classList.add('open');
    bioOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    /* Two-frame delay so display:flex is painted before opacity transitions */
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        bioOverlay.classList.add('visible');
      });
    });
  }
  function closeBio() {
    if (!bioOverlay) return;
    bioOverlay.classList.remove('visible');
    bioOverlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    /* Wait for fade-out transition before hiding */
    setTimeout(function () {
      if (!bioOverlay.classList.contains('visible')) {
        bioOverlay.classList.remove('open');
      }
    }, 320);
  }

  bioReadMoreBtns.forEach(function (button) { button.addEventListener('click', openBio); });
  if (bioOlBackdrop)  bioOlBackdrop.addEventListener('click', closeBio);
  if (bioOlClose)     bioOlClose.addEventListener('click', closeBio);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && bioOverlay && bioOverlay.classList.contains('open')) closeBio();
  });

  /* ── Section entrance animations ─────────────────────────*/

  if ('IntersectionObserver' in window) {
    var animObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          animObs.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

    document.querySelectorAll('[data-anim]').forEach(function (el) {
      animObs.observe(el);
    });
  } else {
    document.querySelectorAll('[data-anim]').forEach(function (el) {
      el.classList.add('in-view');
    });
  }

  /* ── Custom cursor ───────────────────────────────────────*/

  var cursorEl = document.getElementById('custom-cursor');
  if (cursorEl) {
    cursorEl.style.opacity = '0'; /* hidden until first move */
    var cursorVisible = false;

    document.addEventListener('mousemove', function (e) {
      cursorEl.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
      if (!cursorVisible) {
        cursorEl.style.opacity = '1';
        cursorVisible = true;
      }
    }, { passive: true });

    document.addEventListener('mouseleave', function () {
      cursorEl.style.opacity = '0';
    });
    document.addEventListener('mouseenter', function () {
      if (cursorVisible) cursorEl.style.opacity = '1';
    });
  }

  /* ── Chai sticker swap ───────────────────────────────────*/

  var chaiWrap = document.querySelector('.sticker--chai');
  if (chaiWrap) {
    var chaiImg  = chaiWrap.querySelector('.chai-img');
    var FILLED   = 'hero section elements/web/chai_filled.webp';
    var EMPTY    = 'hero section elements/web/chai empty.webp';

    function chaiEmpty()  { chaiImg.src = EMPTY;  chaiWrap.classList.add('chai-active'); }
    function chaiFilled() { if (!chaiWrap.classList.contains('dragging')) { chaiImg.src = FILLED; chaiWrap.classList.remove('chai-active'); } }

    var chaiTip = chaiWrap.querySelector('.chai-tip');

    function fixTipPosition() {
      if (!chaiTip) return;
      chaiTip.style.transform = 'translateX(-50%) translateY(0)';
      var r = chaiTip.getBoundingClientRect();
      var overflow = r.right - window.innerWidth + 8;
      if (overflow > 0) {
        chaiTip.style.transform = 'translateX(calc(-50% - ' + overflow + 'px)) translateY(0)';
      } else if (r.left < 8) {
        chaiTip.style.transform = 'translateX(calc(-50% + ' + (8 - r.left) + 'px)) translateY(0)';
      }
    }

    chaiWrap.addEventListener('mouseenter', function () { chaiEmpty(); requestAnimationFrame(fixTipPosition); });
    chaiWrap.addEventListener('mouseleave', chaiFilled);
    chaiWrap.addEventListener('pointerdown', function () { chaiEmpty(); requestAnimationFrame(fixTipPosition); });
    chaiWrap.addEventListener('pointerup', function () {
      chaiWrap.classList.remove('dragging');
      chaiImg.src = FILLED;
      chaiWrap.classList.remove('chai-active');
    });
  }

  /* ── Sticker drag ────────────────────────────────────────*/

  document.querySelectorAll('.sticker').forEach(function (sticker) {
    var startX, startY, origLeft, origTop;
    var isLink = sticker.matches('a[href]');
    var hasDragged = false;

    sticker.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      hasDragged = false;
      e.preventDefault();
      if (isLink) sticker.focus({ preventScroll: true });
      sticker.setPointerCapture(e.pointerId);
      sticker.classList.add('dragging');
      var rect = sticker.getBoundingClientRect();
      var section = sticker.closest('.s-about');
      var sr = section.getBoundingClientRect();
      startX   = e.clientX;
      startY   = e.clientY;
      origLeft = rect.left - sr.left;
      origTop  = rect.top  - sr.top;
      if (!isLink) {
        sticker.style.left = origLeft + 'px';
        sticker.style.top  = origTop  + 'px';
      }
    });

    sticker.addEventListener('pointermove', function (e) {
      if (!sticker.classList.contains('dragging')) return;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 6) {
        hasDragged = true;
      }
      if (isLink && !hasDragged) return;
      var section = sticker.closest('.s-about');
      var sr = section ? section.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
      var sw = sticker.offsetWidth;
      var sh = sticker.offsetHeight;
      var newLeft = Math.max(0, Math.min(origLeft + dx, sr.width  - sw));
      var newTop  = Math.max(0, Math.min(origTop  + dy, sr.height - sh));
      sticker.style.left = newLeft + 'px';
      sticker.style.top  = newTop  + 'px';
    });

    sticker.addEventListener('pointerup', function () {
      sticker.classList.remove('dragging');
    });
    sticker.addEventListener('pointercancel', function () {
      hasDragged = true;
      sticker.classList.remove('dragging');
    });
    sticker.addEventListener('lostpointercapture', function () {
      sticker.classList.remove('dragging');
    });
    if (isLink) sticker.addEventListener('click', function (e) {
      // Keyboard clicks have detail 0 and must remain usable after a drag.
      if (hasDragged && e.detail !== 0) e.preventDefault();
    });
  });

  /* ── Project cards: one by one, with a small bounce ──────────
     Only when the cards come into view, never with reduced motion. */
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var grid = document.querySelector('.project-grid');
  if (grid && !reduce && 'IntersectionObserver' in window) {
    grid.classList.add('is-waiting');
    var seen = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      seen.disconnect();
      grid.classList.remove('is-waiting');
      grid.classList.add('is-in');
    }, { threshold: 0 });
    seen.observe(grid);
  }

  /* Focus management for the "Read my story" panel. */
  [bioOverlay].forEach(function (dialog) {
    if (!dialog) return;
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'About Harshita');
    dialog.inert = true;
    var returnFocus;
    new MutationObserver(function () {
      var open = dialog.getAttribute('aria-hidden') === 'false';
      dialog.inert = !open;
      document.querySelector('main').inert = open;
      document.querySelector('.site-nav').inert = open;
      if (open) {
        returnFocus = document.activeElement;
        dialog.querySelector('button').focus();
      } else if (returnFocus) { returnFocus.focus(); }
    }).observe(dialog, { attributes: true, attributeFilter: ['aria-hidden'] });
    dialog.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var items = Array.from(dialog.querySelectorAll('button, a[href]'));
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  });

})();
