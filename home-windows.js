/* Homepage window: each project card (and the "Personal" menu link) opens
   as a near-full-screen window with the real page inside (so its pinned
   scroll works exactly like the standalone page). Each has its own link:
   index.html#asli, index.html#personal… Close button, Esc and the browser
   back button close it.
   Old addresses of removed homepage sections still lead somewhere:
   #gallery, #graphicfolio and #passion-gallery open the personal projects
   (at the matching section), #browse goes to the projects. */
(function () {
  'use strict';

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  var root = document.documentElement;

  /* ════════════════ 1 · Project overlay ════════════════ */

  var PROJECTS = {
    asli: { title: 'Asli', url: 'projects/asli/index.html' },
    symbiotika: { title: 'Symbiotika', url: 'projects/symbiotika/index.html' },
    'moody-mango': { title: 'Moody Mango', url: 'projects/moody-mango/index.html' },
    'logo-challenge': { title: 'Logo Challenge', url: 'projects/logo-challenge/index.html' },
    gulaal: { title: 'Gulaal', url: 'projects/gulaal/index.html' },
    personal: { title: 'Personal projects', url: 'projects/personal/index.html' }
  };
  // Removed homepage sections → where they live now.
  var LEGACY = {
    gallery: ['personal', 'portraits'],
    'passion-gallery': ['personal', ''],
    graphicfolio: ['personal', 'graphisme']
  };

  var pw = el('dialog', 'pw');
  pw.setAttribute('aria-labelledby', 'pwTitle');
  pw.innerHTML =
    '<div class="pw-bar">' +
      '<span class="pw-title" id="pwTitle"></span>' +
      '<a class="pw-open" href="" target="_blank" rel="noopener">Open as page ↗</a>' +
      '<button class="pw-close" type="button" aria-label="Close project">Close <span aria-hidden="true">×</span></button>' +
    '</div>';
  document.body.appendChild(pw);
  // A fresh iframe per opening: re-pointing one iframe would add entries to
  // the browser history, and Back would then move inside the frame instead
  // of closing the window.
  var pwFrame = null;
  var pwTitle = pw.querySelector('.pw-title');
  var pwOpen = pw.querySelector('.pw-open');
  var current = null;   // key of the open project
  var pushed = false;   // did we add a history entry when opening?
  var opener = null;

  function openProject(key, push, section) {
    var p = PROJECTS[key];
    if (!p) return;
    if (current === key && pw.open) return;
    current = key;
    pwTitle.textContent = p.title;
    pwOpen.href = p.url;
    if (pwFrame) pwFrame.remove();
    pwFrame = el('iframe', 'pw-frame');
    pwFrame.title = p.title + ' case study';
    pwFrame.src = p.url + (section ? '#' + section : '');   // set before inserting: no history entry
    // Focus the page inside so the keyboard and wheel drive its scroll at once.
    pwFrame.addEventListener('load', function () {
      try { this.contentWindow.focus(); } catch (_) {}
    });
    pw.appendChild(pwFrame);
    if (!pw.open) pw.showModal();
    root.style.overflow = 'hidden';
    if (push) {
      history.pushState({ project: key }, '', '#' + key);
      pushed = true;
    }
  }

  function closeProject(fromHistory) {
    if (!pw.open) return;
    try { if (pwFrame && pwFrame.contentWindow.csPause) pwFrame.contentWindow.csPause(); } catch (_) {}
    pw.close();
    if (pwFrame) { pwFrame.remove(); pwFrame = null; }
    root.style.overflow = '';
    current = null;
    if (!fromHistory) {
      if (pushed) history.back();                       // undo our own #project entry
      else history.replaceState(null, '', location.pathname + location.search);
    }
    pushed = false;
    if (opener) opener.focus({ preventScroll: true });
  }

  pw.querySelector('.pw-close').addEventListener('click', function () { closeProject(false); });
  pw.addEventListener('cancel', function (e) { e.preventDefault(); closeProject(false); });   // Esc
  // Esc pressed inside the case study (focus is in the iframe).
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'cs-close') closeProject(false);
    // "Next project" inside a case study: swap the project in place. The
    // history entry is replaced, not added, so Back still closes the window.
    if (e.data.type === 'cs-open' && PROJECTS[e.data.project] && pw.open) {
      openProject(e.data.project, false);
      history.replaceState({ project: e.data.project }, '', '#' + e.data.project);
    }
  });
  // Back / forward buttons.
  window.addEventListener('popstate', function () {
    var key = location.hash.slice(1);
    if (PROJECTS[key]) { pushed = false; openProject(key, false); }
    else if (pw.open) closeProject(true);
  });

  document.querySelectorAll('a[data-project]').forEach(function (card) {
    card.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;   // new tab still opens the page
      // A card this list doesn't know (yet) opens as a normal page instead of a dead click.
      if (!PROJECTS[card.dataset.project]) return;
      e.preventDefault();
      opener = card;
      openProject(card.dataset.project, true);
    });
  });

  // Arriving on index.html#gulaal or #personal opens that page.
  var hash = location.hash.slice(1);
  if (PROJECTS[hash]) openProject(hash, false);
  else if (LEGACY[hash]) {
    history.replaceState(null, '', '#' + LEGACY[hash][0]);
    openProject(LEGACY[hash][0], false, LEGACY[hash][1]);
  } else if (hash === 'browse') {
    var work = document.getElementById('work');
    if (work) work.scrollIntoView();
  }
})();
