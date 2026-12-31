/* Case study template behaviour (scrollytelling).

   The left pane is pinned. Each .cs-step gets one invisible screen-tall
   trigger; the trigger crossing the middle of the screen picks the step.

   - Scroll moves between steps (About, Brief, Shoots, each reel, Looking back).
   - A step with .cs-slide children (Shoots) is ONE scroll step; its slides
     change only by click (arrows, dots, tabs), swipe or arrow keys.
   - Reels are one step each, so scroll moves reel to reel.
   - Every click acts at once: it sets the step/slide and moves the scroll
     position instantly to match, so the next scroll carries on from there.

   ── Each section is written ONCE in the HTML ──────────────────────────
     <section class="cs-section" id="shoots">          id = link (#shoots)
       <h2 class="cs-section-title">Shoots</h2>       name in the index
       <div class="cs-step">…</div>                   one or more scroll steps
     </section>

     Tabs: put data-tab="shoots-flatlays" on every slide (or step) of the
     tab, and data-tab-label="Flatlays" on the FIRST one.
     Captions: <p class="cs-caption">…</p> inside the first slide/step of a
     tab applies to the whole tab; inside a slide/step without a tab it
     applies to that item only.

     From that, this script builds the section index, the tab bars and the
     caption area under the work. Captions are MOVED (not copied), so a
     language switch that changes their text keeps working. Without JS the
     page is a plain scroll with section titles and captions in place.
     After changing any titles or tab labels, call window.csRefresh(). */
(function () {
  'use strict';

  var stage = document.querySelector('.cs-stage');
  var triggerWrap = document.querySelector('.cs-triggers');
  if (!stage || !triggerWrap) return;

  // Opened inside the homepage overlay window?
  var embedded = window.self !== window.top;
  if (embedded) document.documentElement.classList.add('cs-embedded');

  function el(tag, cls) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }

  /* ── Interface text written by this script ─────────────────
     The words come from the shared "ui" table in i18n.js (load it first).
     Text the AUTHOR writes lives in the page with its own data-i18n keys. */
  var UI = window.CS_UI_TEXT || { fr: {}, en: {} };
  function lang() { return /^fr/i.test(document.documentElement.lang) ? 'fr' : 'en'; }
  function t(key) {
    var v = (UI[lang()] || {})[key];
    if (v == null) v = (UI.en || {})[key];
    if (v == null) return key;
    return lang() === 'fr' && window.csFrTypo ? window.csFrTypo(v) : v;
  }
  // Text node that i18n.js can also re-translate later.
  function uiText(node, key) { node.dataset.i18n = 'ui.' + key; node.textContent = t(key); return node; }
  // French: no-break space before ":" and a space before %.
  function colon() { return lang() === 'fr' ? '\u00a0: ' : ': '; }
  function pct(n) { return lang() === 'fr' ? n + '\u202f%' : n + '%'; }
  function num(n, d) { var s = n.toFixed(d); return lang() === 'fr' ? s.replace('.', ',') : s; }
  // Find a container in the page, or create it where it belongs.
  function ensure(sel, cls, tag, parent, before) {
    var e = document.querySelector(sel);
    if (!e && parent) {
      e = el(tag, cls);
      parent.insertBefore(e, before || null);
    }
    return e;
  }

  /* ── TODOs never reach visitors ─────────────────────────────
     Normal visit: TODO boxes are hidden (CSS), and anything that would be
     left with only TODOs is taken out BEFORE the page is built, so its
     index name, tab and step number disappear too:
       · [data-visible="drafts"]        (e.g. a section waiting for approval)
       · a slide or step with no media and no text besides TODOs/captions
       · a video slot whose link is still missing (data-src="")
       · a section with no step left; a credits row or team line with only a TODO
     Review mode (?drafts in the URL, or data-show-todos on <body>, as on
     the template) keeps everything and outlines the TODOs. */
  var draftsMode = /[?&]drafts\b/.test(location.search) || document.body.hasAttribute('data-show-todos');
  if (draftsMode) document.documentElement.classList.add('cs-show-drafts');
  function onlyTodo(node) {
    if (node.querySelector('img, video, iframe, [role="img"], .cs-vimeo:not([data-src=""]), .cs-swatch, .cs-stat-value:not(:has(.cs-todo-inline))')) return false;
    var c = node.cloneNode(true);
    c.querySelectorAll('.cs-todo, .cs-todo-inline, .cs-section-title, .cs-caption, .cs-label, .cs-vimeo[data-src=""]').forEach(function (n) { n.remove(); });
    return !c.textContent.trim();
  }
  if (!draftsMode) {
    stage.querySelectorAll('[data-visible="drafts"]').forEach(function (n) { n.remove(); });
    stage.querySelectorAll('.cs-slide').forEach(function (sl) {
      if (sl.querySelector('.cs-vimeo[data-src=""]') || onlyTodo(sl)) sl.remove();
    });
    stage.querySelectorAll('.cs-step').forEach(function (st) {
      var had = st.hasAttribute('data-had-slides') || st.querySelector('.cs-slides');
      if (had ? !st.querySelector('.cs-slide') : onlyTodo(st)) st.remove();
    });
    stage.querySelectorAll('.cs-section').forEach(function (sec) {
      if (!sec.querySelector('.cs-step')) sec.remove();
    });
    stage.querySelectorAll('.cs-team li, .cs-credits > div').forEach(function (n) {
      if (onlyTodo(n.matches('li') ? n : (n.querySelector('dd') || n))) n.remove();
    });
    // A header line with only a TODO (e.g. dates still missing) goes, with its line break.
    document.querySelectorAll('.cs-meta > span').forEach(function (sp) {
      if (!onlyTodo(sp)) return;
      var nx = sp.nextElementSibling, pv = sp.previousElementSibling;
      var br = nx && nx.tagName === 'BR' ? nx : (pv && pv.tagName === 'BR' ? pv : null);
      if (br) br.remove();
      sp.remove();
    });
  }

  /* ── Where an image comes from ──────────────────────────────
     An image whose file name ends in -ai, -mix or -ref (also _ai, _mix,
     _ref) gets a small caption under it, in French and English:
       -ai  made with AI · -mix  my work and AI together · -ref  a reference
     (words: ui.originAi / originMix / originRef in i18n.js). In a grid the
     caption joins the tile's name, so the lightbox shows it too. */
  var ORIGIN = /[-_](ai|mix|ref)$/i;
  stage.querySelectorAll('img').forEach(function (img) {
    var name = (img.getAttribute('src') || '').split(/[?#]/)[0].split('/').pop().replace(/\.[^.]+$/, '');
    var m = name.match(ORIGIN);
    if (!m) return;
    // A step that already credits the AI in its own words (a caption with
    // data-ai-credit) gets no second tag: the credit is said once.
    var host = img.closest('.cs-slide, .cs-step');
    if (host && host.querySelector('[data-ai-credit]')) return;
    var k = m[1].toLowerCase();
    var tag = uiText(el('span', 'cs-origin'), 'origin' + k.charAt(0).toUpperCase() + k.slice(1));
    var fig = img.closest('.cs-grid-item, .cs-logo-row figure, .cs-compare figure');
    if (fig) {
      var fc = fig.querySelector('figcaption');
      if (!fc) { fc = el('figcaption'); fig.appendChild(fc); }
      fc.appendChild(tag);
      return;
    }
    var wrap = el('span', 'cs-has-origin');
    img.parentNode.insertBefore(wrap, img);
    wrap.appendChild(img);
    wrap.appendChild(tag);
  });

  /* ── Sections and steps ─────────────────────────────────── */

  var sections = Array.from(stage.querySelectorAll('.cs-section'));
  var steps = [];
  sections.forEach(function (sec, n) {
    sec.key = sec.id || ('section-' + (n + 1));
    sec.removeAttribute('id');                 // the id moves to the scroll trigger
    sec.titleEl = sec.querySelector('.cs-section-title');
    // Old link names that should still open this section (data-aliases).
    sec.aliases = (sec.getAttribute('data-aliases') || '').split(/\s+/).filter(Boolean);
    sec.steps = Array.from(sec.querySelectorAll('.cs-step'));
    sec.steps.forEach(function (s) {
      s.dataset.section = sec.key;
      s.sec = sec;
      steps.push(s);
    });
  });
  if (!steps.length) return;

  steps.forEach(function (s) {
    s.slides = Array.from(s.querySelectorAll('.cs-slide'));
    // data-start picks the slide a step opens on (default: the first).
    s.slide = Math.min(Math.max(0, parseInt(s.dataset.start, 10) || 0), Math.max(0, s.slides.length - 1));
  });

  // A section with several plain steps (no slides), like the reels: the
  // arrows, dots and swipe also move between them.
  sections.forEach(function (sec) {
    var plain = sec.steps.filter(function (s) { return !s.slides.length && !s.classList.contains('cs-interlude'); });
    if (plain.length > 1) plain.forEach(function (s) { s.group = sec.key; });
  });

  /* Scroll positions. Every step gets one screen of scroll; a step whose
     slides are split into 2 or more tabs gets one screen PER TAB (like the
     reels, which are one step each): scrolling goes Flat lays → Site web →
     next section, and back up in reverse.
     A short set of photos (2 or 3 in a tab, or in a step without tabs) gets
     one screen PER PHOTO, so nothing is reached only by the small arrows.
     Longer sets (4 or more) stay one screen, and their photos change with
     the arrows and swipe. data-arrows on a step keeps a short set on arrows. */
  var SHORT_SET = 3;
  var positions = [];
  steps.forEach(function (step, j) {
    step.posStart = positions.length;
    var groups = [];
    step.slides.forEach(function (sl, k) {
      var id = sl.dataset.tab || null;
      var g = groups.filter(function (x) { return x.tab === id; })[0];
      if (!g) { g = { tab: id, idx: [] }; groups.push(g); }
      g.idx.push(k);
    });
    groups.forEach(function (g) {
      var each = g.idx.length > 1 && g.idx.length <= SHORT_SET && !step.hasAttribute('data-arrows');
      if (each) g.idx.forEach(function (k) { positions.push({ step: j, tab: g.tab, slide: k, one: true }); });
      else if (groups.length > 1) positions.push({ step: j, tab: g.tab, slide: g.idx[0] });
    });
    if (positions.length === step.posStart) positions.push({ step: j, tab: null, slide: null });
  });
  // The scroll position that shows photo k of step j.
  function positionOf(j, k) {
    var step = steps[j], tab = (step.slides[k] && step.slides[k].dataset.tab) || null, fallback = -1;
    for (var n = step.posStart; n < positions.length && positions[n].step === j; n++) {
      var P = positions[n];
      if (P.one) { if (P.slide === k) return n; }
      else if ((P.tab === tab || !P.tab) && fallback < 0) fallback = n;
    }
    return fallback;
  }
  // The photo a position needs, or -1 when the one on show already fits it.
  function slideFor(P) {
    var step = steps[P.step];
    if (P.one) return step.slide === P.slide ? -1 : P.slide;
    if (P.tab) return step.slides[step.slide].dataset.tab === P.tab ? -1 : P.slide;
    return -1;
  }

  /* One trigger per scroll position. The first one of a section carries the
     section id; the first one of each tab gets the tab id on a span at its
     top edge (so #reels, #reels-friday and #shoots-website all scroll to
     the right place). */
  var seenTab = {};
  var triggers = positions.map(function (P, n) {
    var step = steps[P.step];
    var t = el('div', 'cs-trigger');
    if (step.sec.steps[0] === step && n === step.posStart) t.id = step.sec.key;
    var tab = P.tab || step.dataset.tab;
    if (tab && !seenTab[tab]) {
      seenTab[tab] = true;
      if (tab !== t.id) {
        var s = el('span');
        s.id = tab;
        t.appendChild(s);
      }
    }
    triggerWrap.appendChild(t);
    return t;
  });
  triggerWrap.setAttribute('aria-hidden', 'true');

  /* ── Visual pages: text on the visual, or beside it ─────────
     <body data-visual> (Gulaal, Asli, Symbiotika): the work gets the room.
       <div class="cs-media" data-text="over" style="--scrim: .55">
         the caption of this photo, the text written beside it (.cs-body
         of its .cs-split) and the section note go ON the image, bottom
         left, white on a soft dark fade. --scrim sets how dark the fade
         gets (measured per image: just enough to read the text easily).
         Only for photos with a safe place (no face, jewellery or text
         in the image under the text).
       <div class="cs-media" data-text="beside">
         the same text sits next to the visual (reels, posts with text).
     On desktop the tabs, small arrows and the round arrow move to the
     column of section names, so they never shrink the work. Everything
     else keeps its caption under the work. */
  var root = document.documentElement;
  var visual = document.body.hasAttribute('data-visual');
  if (visual) root.classList.add('cs-visual');
  if (visual) stage.querySelectorAll('.cs-media[data-text]').forEach(function (media) {
    var mode = media.dataset.text === 'over' ? 'over' : 'beside';
    var host = media.closest('.cs-slide, .cs-step');
    if (!host || host.dataset.local) return;
    var mine = function (n) { return n.parentElement.closest('.cs-slide, .cs-step') === host; };
    var cap = Array.from(host.querySelectorAll('.cs-caption')).filter(mine)[0];
    var split = media.parentElement.classList.contains('cs-split') ? media.parentElement : null;
    var body = split ? split.querySelector(':scope > .cs-body') : null;
    var box = el('div', 'cs-local cs-local--' + mode);
    if (mode === 'over') {
      var frame = el('div', 'cs-frame');
      while (media.firstChild) frame.appendChild(media.firstChild);
      media.appendChild(frame);
      frame.appendChild(box);
      if (body) { box.appendChild(body); split.classList.add('cs-split--solo'); }
    } else if (body) {
      box = body;                       // a split already puts its text beside
    } else {
      var wrap = el('div', 'cs-beside');
      media.parentNode.insertBefore(wrap, media);
      wrap.appendChild(media);
      wrap.appendChild(box);
    }
    // A handwritten note written in this step goes first, then the caption.
    Array.from(host.querySelectorAll('.cs-hand')).filter(mine).forEach(function (h) { box.insertBefore(h, box.firstChild); });
    if (cap) box.appendChild(cap);
    var sec = host.closest('.cs-section');
    var note = sec && sec.querySelector('.cs-section-note');
    if (note) {
      var copy = note.cloneNode(true);   // keeps data-i18n: follows the language
      copy.className = 'cs-local-note';
      box.appendChild(copy);
    }
    host.dataset.local = mode;
  });

  /* ── Chrome under the work: caption area and tab bars ─────── */

  var pane = document.querySelector('.cs-pane');
  var chrome = ensure('.cs-chrome', 'cs-chrome', 'div', pane);
  var capWrap = ensure('.cs-captions', 'cs-captions cs-swap', 'div', chrome);
  var barWrap = ensure('.cs-tabbars', 'cs-tabbars cs-swap', 'div', chrome);

  // Move every caption out of its slide/step into the caption area.
  var capCount = 0;
  var captions = Array.from(stage.querySelectorAll('.cs-caption')).filter(function (c) {
    return !c.closest('.cs-local');      // text placed on / beside its visual stays there
  }).map(function (c) {
    var host = c.parentElement.closest('.cs-slide, .cs-step');
    var step = host.classList.contains('cs-step') ? host : host.closest('.cs-step');
    c.dataset.section = step.dataset.section;
    if (host.dataset.tab) c.dataset.tab = host.dataset.tab;
    else c.dataset.cap = host.dataset.cap = 'cap-' + (++capCount);
    capWrap.appendChild(c);
    return c;
  });

  // Section notes: written once per section (<p class="cs-section-note">),
  // shown under the caption on every step of that section.
  var notes = Array.from(stage.querySelectorAll('.cs-section-note'));
  if (notes.length) {
    var noteWrap = ensure('.cs-notes', 'cs-notes', 'div', chrome, barWrap);
    notes.forEach(function (n) {
      var sec = n.closest('.cs-section');
      n.dataset.section = sec ? sec.key : '';
      noteWrap.appendChild(n);
    });
  }

  // One tab bar per section that has labelled tabs.
  var tabBars = [];
  var tabLabelEl = {};   // tab id → the item carrying its label (for the "next" button)
  sections.forEach(function (sec) {
    var order = [], label = {};
    sec.steps.forEach(function (s) {
      (s.slides.length ? s.slides : [s]).forEach(function (item) {
        var id = item.dataset.tab;
        if (!id) return;
        if (order.indexOf(id) < 0) order.push(id);
        if (item.dataset.tabLabel && !label[id]) label[id] = item;
      });
    });
    var ids = order.filter(function (id) { return label[id]; });
    if (ids.length < 2) return;   // a single tab is not shown as a button
    var bar = el('nav', 'cs-tabs');
    bar.dataset.section = sec.key;
    ids.forEach(function (id) {
      tabLabelEl[id] = label[id];
      var a = el('a');
      a.href = '#' + id;
      a.labelFrom = label[id];
      bar.appendChild(a);
    });
    bar.sec = sec;
    barWrap.appendChild(bar);
    tabBars.push(bar);
  });

  /* ── Slow pan (.cs-pan) ─────────────────────────────────────
     A tall image in a frame that moves slowly from top to bottom and back
     (CSS). Hover pauses it; a click or tap (or Enter) pauses / resumes it:
     aria-pressed="true" means paused. Nothing moves with reduced motion. */
  stage.querySelectorAll('.cs-pan').forEach(function (b) {
    b.addEventListener('click', function () {
      var paused = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', paused ? 'true' : 'false');
    });
  });

  /* ── Section index ──────────────────────────────────────── */

  var indexNav = ensure('.cs-index', 'cs-index', 'nav', document.querySelector('.cs-story'));
  if (!indexNav.hasAttribute('aria-label')) indexNav.setAttribute('aria-label', 'Sections');
  indexNav.innerHTML = '';
  var indexLinks = sections.map(function (sec) {
    var a = el('a');
    a.href = '#' + sec.key;
    a.sec = sec;
    indexNav.appendChild(a);
    return a;
  });

  // Names come from the section titles and tab labels: call again after
  // they change (e.g. a language switch).
  function title(sec) { return sec.titleEl ? sec.titleEl.textContent.trim() : sec.key; }

  /* Visible step label ("01 — Contexte") on sections marked data-label.
     The number is the section's place on the page (data-label="07" forces
     one); the name is the section title, so it follows the language. */
  var labels = [];
  sections.forEach(function (sec, n) {
    if (!sec.hasAttribute('data-label')) return;
    var num = sec.getAttribute('data-label') || String(n + 1).padStart(2, '0');
    sec.steps.forEach(function (s) {
      if (s.classList.contains('cs-interlude')) return;   // a decor screen between sections: no label
      var p = el('p', 'cs-label');
      p.setAttribute('aria-hidden', 'true');   // the section title already says it
      p.innerHTML = '<b></b><span>—</span><span></span>';
      p.firstChild.textContent = num;
      p.sec = sec;
      s.insertBefore(p, s.firstChild);
      s.classList.add('has-label');
      labels.push(p);
    });
  });

  var refreshers = [];
  function refreshLabels() {
    indexLinks.forEach(function (a) { a.textContent = title(a.sec); });
    tabBars.forEach(function (bar) {
      bar.setAttribute('aria-label', title(bar.sec));
      Array.from(bar.children).forEach(function (a) { a.textContent = a.labelFrom.dataset.tabLabel; });
    });
    labels.forEach(function (p) { p.lastChild.textContent = title(p.sec); });
    document.querySelectorAll('[data-i18n^="ui."]').forEach(function (n) { n.textContent = t(n.dataset.i18n.slice(3)); });
    refreshers.forEach(function (fn) { fn(); });
  }
  window.csRefresh = refreshLabels;
  // Where the story is (read-only, for checks): scroll position, step, tab, photo.
  window.csState = function () {
    var s = steps[cur];
    return { pos: curPos, total: positions.length, step: cur, section: s ? s.dataset.section : '',
             tab: currentTab() || '', slide: s && s.slides.length ? s.slide : -1 };
  };
  // i18n.js fires this after switching language.
  document.addEventListener('cs:langchange', refreshLabels);

  var controls = document.querySelector('.cs-controls');
  var prevBtn = controls && controls.querySelector('[data-dir="prev"]');
  var nextBtn = controls && controls.querySelector('[data-dir="next"]');
  var dotsWrap = controls && controls.querySelector('.cs-dots');
  var countEl = controls && controls.querySelector('.cs-count');

  function hash(a) { return (a.getAttribute('href') || '').slice(1); }
  function markCurrent(list, test) {
    list.forEach(function (el) {
      if (test(el)) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    });
  }

  /* ── Fade one item in a stack in, the rest out ──────────────
     Going forward the old item leaves upwards and the new one rises from
     below; going back it's reversed. Only the item and its neighbours are
     rendered, so images load just ahead of time. */
  function fade(list, i, old) {
    var forward = i > old;
    list.forEach(function (el, j) {
      var near = Math.abs(j - i) <= 1 || j === old;
      // Video covers load only when their step comes near (browsers fetch
      // a poster even while its video is hidden).
      if (near) el.querySelectorAll('video[data-poster]:not([poster])').forEach(function (v) { v.poster = v.dataset.poster; });
      if (near && !el.classList.contains('is-near')) {
        // Coming back from display:none: set its start position first.
        el.classList.remove('is-active', 'is-before', 'is-after');
        el.classList.add('is-near', j === i ? (forward ? 'is-after' : 'is-before') : (j < i ? 'is-before' : 'is-after'));
        void el.offsetWidth;
      }
    });
    list.forEach(function (el, j) {
      el.classList.toggle('is-near', Math.abs(j - i) <= 1 || j === old);
      el.classList.toggle('is-active', j === i);
      el.classList.toggle('is-before', j < i);
      el.classList.toggle('is-after', j > i);
    });
  }
  steps.forEach(function (s) { if (s.slides.length) fade(s.slides, s.slide, -1); });

  /* ── State ──────────────────────────────────────────────── */

  var cur = -1;      // current step
  var curPos = -1;   // current scroll position (step, or tab inside a step)

  function currentTab() {
    var step = steps[cur];
    if (!step) return '';
    return step.slides.length ? step.slides[step.slide].dataset.tab : (step.dataset.tab || '');
  }

  // What the arrows / dots / swipe move through right now.
  function items() {
    var step = steps[cur];
    if (!step) return null;
    if (step.slides.length) {
      return { list: step.slides, pos: step.slide, go: setSlide };
    }
    var group = step.group;
    if (!group) return null;
    var members = steps.filter(function (s) { return s.group === group; });
    return {
      list: members,
      pos: members.indexOf(step),
      go: function (k) { jumpTo(steps.indexOf(members[k])); }
    };
  }
  function stepBy(d) {
    var m = items();
    if (m && m.list[m.pos + d]) m.go(m.pos + d);
  }

  /* Show step i (from scroll or a click). */
  function show(i) {
    if (i === cur || i < 0 || i >= steps.length) return;
    var old = cur;
    cur = i;
    fade(steps, i, old);
    render();
  }

  /* Show scroll position p: its step, and for a tab position, that tab's
     first photo (unless a photo of that tab is already on show). */
  function showPos(p) {
    if (p === curPos || p < 0 || p >= positions.length) return;
    curPos = p;
    var P = positions[p], step = steps[P.step];
    var k = slideFor(P);
    if (P.step !== cur) {
      if (k >= 0) {                   // set the photo before the step fades in
        var o = step.slide;
        step.slide = k;
        fade(step.slides, k, o);
      }
      show(P.step);
    } else if (k >= 0) {
      setSlide(k, true);
    }
    updateGo();
  }

  /* Change the photo inside the current step. Unless the scroll asked for
     it, move the scroll position to the photo's tab, so the next scroll
     carries on from there. */
  function setSlide(k, fromScroll) {
    var step = steps[cur];
    if (!step || !step.slides[k] || k === step.slide) return;
    var old = step.slide;
    step.slide = k;
    fade(step.slides, k, old);
    render();
    if (!fromScroll) {
      var p = positionOf(cur, k);
      if (p >= 0 && p !== curPos) {
        curPos = p;
        window.scrollTo({ top: triggers[p].getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
        updateGo();
      }
    }
  }

  /* Click → go to a step (or one of its tab positions) right now, and move
     the scroll position to it instantly so the next scroll continues from
     here (no flashing past other steps, no jumping back). */
  function jumpTo(j, p) {
    if (j < 0 || j >= steps.length) return;
    if (p == null) p = steps[j].posStart;
    showPos(p);
    window.scrollTo({ top: triggers[p].getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
  }

  /* ── Everything that follows the current step / slide ──── */

  var dotsKey = '';
  var reelTimer;

  function render() {
    var step = steps[cur];
    var section = step.dataset.section;
    var tab = currentTab();
    var item = step.slides.length ? step.slides[step.slide] : step;
    var cap = item.dataset.cap || '';

    // Full-colour screens: data-tone="…" on a step or slide sets the page
    // colours while it is on show (the tones are defined in theme.css).
    var tone = item.dataset.tone || step.dataset.tone || '';
    if (tone) document.documentElement.dataset.tone = tone;
    else delete document.documentElement.dataset.tone;
    // Decor beside a section: data-decor="…" on a step (the page's theme.css
    // draws it); the same way as the tones, on <html>.
    var decor = step.dataset.decor || '';
    if (decor) document.documentElement.dataset.decor = decor;
    else delete document.documentElement.dataset.decor;

    // Section index; keep the current name in view on the mobile bar.
    markCurrent(indexLinks, function (a) { return hash(a) === section; });
    var active = indexLinks.filter(function (a) { return hash(a) === section; })[0];
    // Dock: the current name is big, its two neighbours a little bigger
    // than the rest (data-near="1"); the sizes ease in CSS.
    var at = indexLinks.indexOf(active);
    indexLinks.forEach(function (a, i) {
      if (at >= 0 && Math.abs(i - at) === 1) a.dataset.near = '1';
      else delete a.dataset.near;
    });
    // (Scroll only the bar itself: scrollIntoView could also move the page.)
    var bar = active && active.parentElement;
    if (bar && bar.scrollWidth > bar.clientWidth) {
      var left = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
      bar.scrollTo({ left: Math.max(0, left), behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
    keepHashTrue(section);

    // Tab bar + caption for this section / tab.
    tabBars.forEach(function (bar) {
      bar.classList.toggle('is-on', bar.dataset.section === section);
      markCurrent(Array.from(bar.querySelectorAll('a')), function (a) { return hash(a) === tab; });
      // A row of tabs that scrolls sideways (phones, short laptops): the
      // current tab is brought to the middle. Only the row scrolls.
      var tabRow = bar.querySelector('.cs-tabs') || bar;
      var cur = tabRow.querySelector('a[aria-current]');
      if (bar.dataset.section === section && cur && tabRow.scrollWidth > tabRow.clientWidth) {
        var tl = tabRow.scrollLeft + cur.getBoundingClientRect().left - tabRow.getBoundingClientRect().left - (tabRow.clientWidth - cur.offsetWidth) / 2;
        tabRow.scrollTo({ left: Math.max(0, tl), behavior: reduceMotion() ? 'auto' : 'smooth' });
      }
    });
    notes.forEach(function (n) { n.classList.toggle('is-on', n.dataset.section === section); });
    // Shown with one tab only (data-show-tab="tab-id"), e.g. a note.
    stage.querySelectorAll('[data-show-tab]').forEach(function (n) { n.hidden = n.dataset.showTab !== tab; });
    // Text shown on / beside the visual: the strip under the work stays empty.
    root.classList.toggle('cs-local-on', !!item.dataset.local);
    captions.forEach(function (c) {
      c.classList.toggle('is-sec', c.dataset.section === section);
      c.classList.toggle('is-on', c.dataset.tab ? c.dataset.tab === tab : (!!cap && c.dataset.cap === cap));
    });

    // Arrows, dots and count (within the current tab).
    var m = items();
    if (controls) {
      var inTab = m ? m.list.filter(function (el) { return el.dataset.tab === tab; }) : [];
      // A tab with a single item needs no counter, dot or arrows: the tabs
      // themselves switch the content. (Keys and swipe still work.)
      controls.classList.toggle('is-off', !m || inTab.length < 2);
      if (m) {
        var here = inTab.indexOf(m.list[m.pos]);
        prevBtn.disabled = m.pos <= 0;
        nextBtn.disabled = m.pos >= m.list.length - 1;
        countEl.textContent = (here + 1) + ' / ' + inTab.length;
        // Rebuilt for each screen and tab (screens without tabs share an
        // empty tab name, so the screen counts too).
        // (A group of steps shares one set of dots.)
        var key = (step.slides.length || !step.group ? 's:' + cur : 'g:' + step.group) + '|' + tab;
        if (dotsKey !== key) {
          dotsKey = key;
          dotsWrap.innerHTML = '';
          inTab.forEach(function (el, k) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'cs-dot';
            b.setAttribute('aria-label', 'Show ' + (k + 1) + ' of ' + inTab.length);
            b.addEventListener('click', function () {
              var mm = items();
              if (mm) mm.go(mm.list.indexOf(el));
            });
            dotsWrap.appendChild(b);
          });
        }
        var dots = Array.from(dotsWrap.children);
        markCurrent(dots, function (b) { return b === dots[here]; });
      }
    }

    // Reels and silent loops: pause the rest; the one on show (in the
    // current photo, when the step has several) loads only if you stay on
    // it, so moving past several doesn't download them all. With reduced
    // motion nothing plays by itself: the still (poster) stays.
    var shown = step.slides.length ? step.slides[step.slide] : step;
    stage.querySelectorAll('video').forEach(function (v) {
      if (!shown.contains(v) && !v.paused) v.pause();
    });
    clearTimeout(reelTimer);
    var v = shown.querySelector('video');
    if (v && reduceMotion()) v = null;
    if (v) {
      reelTimer = setTimeout(function () {
        if (steps[cur] !== step || box.open) return;
        if (!v.getAttribute('src')) v.src = v.dataset.src;
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      }, 300);
    }

    updateVimeo();
  }

  /* ── Vimeo ──────────────────────────────────────────────
     The iframe is only created once its step is near.
     · Default (website recording): plays muted and looping while its step
       and slide are on show, pauses otherwise.
     · data-play="click": no autoplay; the visitor presses play (with
       sound); it pauses when its step or slide goes away.
     · data-src empty: nothing is loaded and the TODO box inside shows.
     · data-ratio="9/16" etc. sets the frame shape (.cs-video). */

  var vimeos = Array.from(document.querySelectorAll('.cs-vimeo[data-src]'));
  vimeos.forEach(function (el) { if (el.dataset.ratio) el.style.setProperty('--ratio', el.dataset.ratio.replace('/', ' / ')); });
  var vimeoApi = null;
  function loadVimeoApi() {
    if (!vimeoApi) {
      vimeoApi = new Promise(function (resolve, reject) {
        var sc = document.createElement('script');
        sc.src = 'https://player.vimeo.com/api/player.js';
        sc.onload = function () { resolve(window.Vimeo); };
        sc.onerror = reject;
        document.head.appendChild(sc);
      });
    }
    return vimeoApi;
  }
  function vimeoState(el, play) {
    el.want = play;
    if (!el.iframe) return;
    loadVimeoApi().then(function (Vimeo) {
      if (!el.player) el.player = new Vimeo.Player(el.iframe);
      var r = el.want ? el.player.play() : el.player.pause();
      if (r && r.catch) r.catch(function () {});
    }).catch(function () {});
  }
  function updateVimeo() {
    vimeos.forEach(function (el) {
      var host = el.closest('.cs-step');
      var click = el.dataset.play === 'click';
      if (!el.dataset.src) return;   // link still missing: the TODO box stays
      if (!el.iframe && host.classList.contains('is-near')) {
        var f = document.createElement('iframe');
        var src = el.dataset.src;
        if (click) {
          // Never autoplay, never muted, no loop: the visitor starts it.
          try {
            var u = new URL(src, location.href);
            ['autoplay', 'muted', 'loop', 'background'].forEach(function (k) { u.searchParams.delete(k); });
            u.searchParams.set('autoplay', '0');
            u.searchParams.set('muted', '0');
            src = u.href;
          } catch (_) {}
          Array.from(el.querySelectorAll('.cs-todo')).forEach(function (t) { t.remove(); });
        }
        f.src = src;
        f.title = el.dataset.title || 'Video';
        f.setAttribute('frameborder', '0');
        f.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share');
        f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        el.appendChild(f);
        el.iframe = f;
      }
      var slide = el.closest('.cs-slide');
      var showing = steps[cur] === host && (!slide || slide.classList.contains('is-active')) && !document.hidden;
      if (!el.iframe) return;
      if (click) { if (!showing && el.want !== false) vimeoState(el, false); }
      else if (showing !== el.want) vimeoState(el, showing);
    });
  }
  document.addEventListener('visibilitychange', updateVimeo);

  /* Pause everything (used by the homepage when its overlay closes). */
  window.csPause = function () {
    clearTimeout(reelTimer);
    stage.querySelectorAll('video').forEach(function (v) { v.pause(); });
    vimeos.forEach(function (el) { vimeoState(el, false); });
  };

  /* ── "Next" button: one click = one scroll step ─────────────
     Always on screen: one big round arrow centred under the work, its name
     in small letters below it. On desktop it has its own row at the foot of
     the work column (under the captions and tabs); on phones it sits in the
     middle of the arrow row, between ← and → (a row that keeps its height
     even when those arrows are hidden). It is part of the layout, so it
     never covers the work, a caption or a tab. The name says what comes next:
       another section  → « Suite : Logo »
       another tab      → « Suite : Site web »
       more of the same → « Suite : Parti pris · 3/5 »
       the last screen  → « Projet suivant : Moody Mango » (the arrow turns
                          to point right; it follows the page-end link)
     The arrow moves gently on the first screen until the visitor first
     scrolls, clicks or presses a key (never with reduced motion). */
  var nextLink = document.querySelector('.cs-foot .cs-next');
  var goBtn = el('button', 'cs-go');
  goBtn.type = 'button';
  goBtn.innerHTML = '<span class="cs-go-circle" aria-hidden="true"><svg class="cs-go-arrow" viewBox="0 0 24 24" focusable="false">' +
    '<path d="M12 4.5v14.5M5.75 12.75 12 19l6.25-6.25" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
    '<span class="cs-go-text"></span>';
  var goText = goBtn.lastChild;
  var chrome = document.querySelector('.cs-chrome');
  var goRow = el('div', 'cs-gorow');
  if (chrome) chrome.appendChild(goRow);
  // Phones: in the arrow row. Short desktop screens (a laptop window
  // 680px tall or less): at the foot of the column of section names, so the
  // work keeps all the height it needs and the button never covers it.
  // Otherwise: its own row, centred under the work.
  // Visual pages on desktop: tabs, small arrows and the round arrow sit
  // together under the section names (.cs-side).
  var narrowMq = window.matchMedia ? matchMedia('(max-width: 820px)') : null;
  var shortMq = window.matchMedia ? matchMedia('(min-width: 821px) and (max-height: 680px)') : null;
  var side = el('div', 'cs-side');
  function placeGo() {
    var inControls = !!(narrowMq && narrowMq.matches && controls);
    var inSide = !inControls && visual && !!indexNav;
    var inIndex = !inControls && !inSide && !!(shortMq && shortMq.matches && indexNav);
    if (inSide) {
      if (side.parentNode !== indexNav) indexNav.appendChild(side);
      side.appendChild(barWrap);
      if (controls) side.appendChild(controls);
    } else {
      if (side.parentNode) side.remove();
      if (controls && controls.parentNode !== chrome) chrome.insertBefore(controls, chrome.firstChild);
      if (barWrap.parentNode !== chrome) chrome.insertBefore(barWrap, goRow);
    }
    var home = inControls ? controls : inSide ? side : inIndex ? indexNav : goRow;
    if (goBtn.parentNode !== home) home.insertBefore(goBtn, inControls ? (nextBtn || null) : null);
    root.classList.toggle('cs-go-in-controls', inControls);
    root.classList.toggle('cs-go-in-index', inIndex);
    root.classList.toggle('cs-go-in-side', inSide);
  }
  placeGo();
  [narrowMq, shortMq].forEach(function (mq) {
    if (!mq) return;
    if (mq.addEventListener) mq.addEventListener('change', placeGo);
    else if (mq.addListener) mq.addListener(placeGo);
  });
  function tabOf(P) { return P.tab || steps[P.step].dataset.tab || null; }
  function goName(p) {
    var P = positions[p], sec = steps[P.step].sec, tab = tabOf(P);
    var C = positions[curPos];
    var tabName = tab && tabLabelEl[tab] ? tabLabelEl[tab].dataset.tabLabel : '';
    if (!C || steps[C.step].sec !== sec) return title(sec);
    if (tab && tab !== tabOf(C) && tabName) return tabName;
    var same = [];
    positions.forEach(function (Q, n) { if (steps[Q.step].sec === sec && tabOf(Q) === tab) same.push(n); });
    return (tabName || title(sec)) + ' · ' + (same.indexOf(p) + 1) + '/' + same.length;
  }
  function updateGo() {
    if (curPos < 0) return;
    var last = curPos >= positions.length - 1;
    goBtn.hidden = last && !nextLink;
    goBtn.classList.toggle('is-project', last);
    if (last) {
      var nm = nextLink && nextLink.querySelector('.cs-next-name');
      var name = nm ? (nm.firstChild && nm.firstChild.nodeType === 3 ? nm.firstChild.nodeValue : nm.textContent).replace(/→/g, '').trim() : '';
      goText.textContent = t('nextProject') + colon() + name;
    } else {
      goText.textContent = t('goNext') + colon() + goName(curPos + 1);
    }
    if (curPos !== 0) stopHint();
  }
  refreshers.push(updateGo);
  goBtn.addEventListener('click', function () {
    stopHint();
    if (curPos < positions.length - 1) {
      var p = curPos + 1;
      jumpTo(positions[p].step, p);
    } else if (nextLink) nextLink.click();
  });
  function stopHint() { goBtn.classList.remove('is-hint'); }
  ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (ev) {
    window.addEventListener(ev, stopHint, { passive: true, once: true });
  });

  /* ── Clicks ─────────────────────────────────────────────── */

  if (prevBtn) prevBtn.addEventListener('click', function () { stepBy(-1); });
  if (nextBtn) nextBtn.addEventListener('click', function () { stepBy(1); });

  // Section names: go to the first step of that section.
  indexLinks.forEach(function (a) {
    a.addEventListener('click', function (e) {
      var j = steps.findIndex(function (s) { return s.dataset.section === hash(a); });
      if (j < 0) return;
      e.preventDefault();
      jumpTo(j);
      history.replaceState(null, '', '#' + hash(a));
    });
  });

  // Tabs: a photo tab changes the slide in place; a reel tab goes to its first reel.
  function openTab(id) {
    var p = positions.findIndex(function (P) { return P.tab === id; });
    if (p >= 0) { jumpTo(positions[p].step, p); return true; }
    for (var j = 0; j < steps.length; j++) {
      var s = steps[j];
      var k = s.slides.findIndex(function (sl) { return sl.dataset.tab === id; });
      if (k >= 0) {
        if (cur !== j) jumpTo(j);
        setSlide(k);
        return true;
      }
      if (s.dataset.tab === id) { jumpTo(j); return true; }
    }
    return false;
  }
  tabBars.forEach(function (bar) {
    bar.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (openTab(hash(a))) e.preventDefault();
      });
    });
  });

  /* ── Swipe and arrow keys ───────────────────────────────── */

  // A swipe that starts on something that scrolls or drags sideways itself
  // (a phone swipe strip, the before/after slider, mini tabs) belongs to it.
  function ownsSwipe(n) {
    for (; n && n !== stage; n = n.parentElement) {
      if (n.matches('input, .cs-compare, .cs-parts-tabs')) return true;
      var o = getComputedStyle(n).overflowX;
      if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth + 1) return true;
    }
    return false;
  }
  var sx = 0, sy = 0, swipeMine = false;
  stage.addEventListener('touchstart', function (e) {
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    swipeMine = !ownsSwipe(e.target);
  }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (!swipeMine) return;
    var dx = e.changedTouches[0].clientX - sx;
    var dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) stepBy(dx < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('keydown', function (e) {
    if (box.open || e.altKey || e.metaKey || e.ctrlKey) return;
    // Arrow keys inside the before/after slider (or any field) belong to it.
    if (e.target.closest && e.target.closest('input, textarea, select, .cs-compare')) return;
    if (e.key === 'ArrowRight') stepBy(1);
    if (e.key === 'ArrowLeft') stepBy(-1);
    // In the homepage overlay, Esc closes the window.
    if (e.key === 'Escape' && embedded) window.parent.postMessage({ type: 'cs-close' }, location.origin);
  });

  /* ── Scroll → step ──────────────────────────────────────── */

  function stepFromScroll() {
    var line = window.innerHeight * 0.5;
    var idx = 0;
    for (var j = 0; j < triggers.length; j++) {
      if (triggers[j].getBoundingClientRect().top <= line) idx = j;
      else break;
    }
    return idx;
  }
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; showPos(stepFromScroll()); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ── Lightbox: reel full size with sound ────────────────── */

  /* Two modes: a reel (video with sound) or a set of images from one grid
     (previous / next with buttons, ← → keys and swipe). */
  var box = el('dialog', 'cs-lightbox');
  box.innerHTML =
    '<video controls playsinline hidden></video>' +
    '<img class="cs-lightbox-img" alt="" hidden />' +
    '<div class="cs-lightbox-foot" hidden><span class="cs-lightbox-cap"></span><span class="cs-lightbox-count"></span></div>' +
    '<button class="cs-lightbox-close" type="button">×</button>' +
    '<button class="cs-lightbox-nav" type="button" data-dir="prev">←</button>' +
    '<button class="cs-lightbox-nav" type="button" data-dir="next">→</button>';
  document.body.appendChild(box);
  var boxVideo = box.querySelector('video');
  var boxImg = box.querySelector('img');
  var boxFoot = box.querySelector('.cs-lightbox-foot');
  var boxCap = box.querySelector('.cs-lightbox-cap');
  var boxCount = box.querySelector('.cs-lightbox-count');
  var boxClose = box.querySelector('.cs-lightbox-close');
  var boxNav = Array.from(box.querySelectorAll('.cs-lightbox-nav'));
  var opener = null;
  var gallery = null, gIndex = 0;

  function boxLabels() {
    boxClose.setAttribute('aria-label', t('close'));
    boxNav[0].setAttribute('aria-label', t('prev'));
    boxNav[1].setAttribute('aria-label', t('next'));
    box.setAttribute('aria-label', gallery ? t('image') : t('reel'));
    if (gallery) showImage(gIndex);
  }
  refreshers.push(boxLabels);

  function closeBox() { if (box.open) box.close(); }
  boxClose.addEventListener('click', closeBox);
  box.addEventListener('click', function (e) { if (e.target === box) closeBox(); });
  box.addEventListener('close', function () {
    if (!gallery) {
      boxVideo.pause();
      boxVideo.removeAttribute('src');
      boxVideo.load();
      var v = opener && opener.querySelector('video');
      if (v && steps[cur] && steps[cur].contains(v)) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    } else {
      boxImg.removeAttribute('src');
    }
    if (opener) opener.focus({ preventScroll: true });
  });

  function boxMode(images) {
    gallery = images;
    boxVideo.hidden = !!images;
    boxImg.hidden = boxFoot.hidden = !images;
    boxNav.forEach(function (b) { b.hidden = !images || images.length < 2; });
    boxLabels();
  }

  document.querySelectorAll('.cs-reel').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var v = btn.querySelector('video');
      opener = btn;
      clearTimeout(reelTimer);
      stage.querySelectorAll('video').forEach(function (other) { other.pause(); });
      boxMode(null);
      boxVideo.poster = v.poster || v.dataset.poster || '';
      boxVideo.src = v.dataset.src;
      boxVideo.muted = false;
      box.showModal();
      var p = boxVideo.play();
      if (p && p.catch) p.catch(function () {});
    });
  });

  function showImage(i) {
    gIndex = Math.max(0, Math.min(gallery.length - 1, i));
    var it = gallery[gIndex];
    if (boxImg.getAttribute('src') !== it.src) boxImg.src = it.src;
    boxImg.alt = it.alt;
    boxCap.textContent = it.cap();
    boxCount.textContent = (gIndex + 1) + ' / ' + gallery.length;
    boxNav[0].disabled = gIndex === 0;
    boxNav[1].disabled = gIndex === gallery.length - 1;
    // Warm up the neighbours so the arrows feel instant.
    [gIndex - 1, gIndex + 1].forEach(function (k) { if (gallery[k]) (new Image()).src = gallery[k].src; });
  }
  boxNav[0].addEventListener('click', function () { showImage(gIndex - 1); });
  boxNav[1].addEventListener('click', function () { showImage(gIndex + 1); });
  box.addEventListener('keydown', function (e) {
    if (!gallery) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); showImage(gIndex - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); showImage(gIndex + 1); }
  });
  var bx = 0, by = 0;
  box.addEventListener('touchstart', function (e) { bx = e.touches[0].clientX; by = e.touches[0].clientY; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (!gallery) return;
    var dx = e.changedTouches[0].clientX - bx, dy = e.changedTouches[0].clientY - by;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) showImage(gIndex + (dx < 0 ? 1 : -1));
  }, { passive: true });

  // Caption text for the lightbox: a figcaption with several parts (a logo
  // name and its constraint) reads "Name · constraint".
  function capText(fc) {
    // The caption's own words (bold names included) read as one line; a
    // tag added by the engine (.cs-origin, e.g. "made with AI") or a logo's
    // constraint (.cs-constraint) is a part of its own, after a "·".
    // Placeholders (.cs-todo) are never shown.
    function words(n) {
      if (n.nodeType !== 1) return n.textContent || '';
      if (n.matches('.cs-todo, .cs-todo-inline')) return '';
      var s = '';
      n.childNodes.forEach(function (c) { s += words(c); });
      return s;
    }
    var parts = [], run = '';
    fc.childNodes.forEach(function (n) {
      if (n.nodeType === 1 && n.matches('.cs-origin, .cs-constraint')) {
        if (run.trim()) parts.push(run.trim());
        run = '';
        var s = words(n).trim();
        if (s) parts.push(s);
        return;
      }
      run += words(n);
    });
    if (run.trim()) parts.push(run.trim());
    return parts.join(' · ').replace(/\s+/g, ' ');
  }

  // Grid and moodboard images: each .cs-zoom opens its grid in the lightbox.
  document.querySelectorAll('.cs-grid').forEach(function (grid) {
    var btns = Array.from(grid.querySelectorAll('.cs-zoom'));
    var items = btns.map(function (b) {
      var img = b.querySelector('img');
      var fig = b.closest('figure');
      var cap = fig && fig.querySelector('figcaption');
      return {
        src: b.dataset.full || img.getAttribute('src'),
        alt: img.alt,
        cap: function () { return cap ? capText(cap) : ''; },
        btn: b, img: img
      };
    });
    btns.forEach(function (b, k) {
      b.addEventListener('click', function () {
        opener = b;
        boxMode(items);
        showImage(k);
        box.showModal();
      });
    });
    refreshers.push(function () {
      items.forEach(function (it) { it.btn.setAttribute('aria-label', t('open') + colon() + (it.img.alt || t('image'))); });
    });
  });

  /* ── Before / after slider ───────────────────────────────
     Drag anywhere on it (mouse or touch), or focus it and use ← →. */
  document.querySelectorAll('.cs-compare[data-mode="slider"]').forEach(function (c) {
    var line = el('div', 'cs-compare-line');
    line.setAttribute('aria-hidden', 'true');
    // Everything goes in a box shaped like the image, centred in the step.
    var boxC = el('div', 'cs-compare-box');
    Array.from(c.children).forEach(function (n) { boxC.appendChild(n); });
    c.appendChild(boxC);
    var first = boxC.querySelector('img');
    function ratio() { if (first && first.naturalWidth) c.style.setProperty('--ratio', first.naturalWidth / first.naturalHeight); }
    if (first) { if (first.complete) ratio(); else first.addEventListener('load', ratio); }
    var range = el('input', 'cs-compare-range');
    range.type = 'range';
    range.min = 0; range.max = 100; range.step = 1; range.value = 50;
    boxC.appendChild(line);
    boxC.appendChild(range);
    function set(v) {
      v = Math.max(0, Math.min(100, v));
      range.value = v;
      c.style.setProperty('--pos', v + '%');
      range.setAttribute('aria-valuetext', pct(Math.round(v)));
    }
    range.addEventListener('input', function () { set(+range.value); });
    var dragging = false;
    function fromPointer(e) {
      var r = boxC.getBoundingClientRect();
      set((e.clientX - r.left) / r.width * 100);
    }
    c.addEventListener('pointerdown', function (e) {
      dragging = true;
      c.setPointerCapture(e.pointerId);
      fromPointer(e);
      e.preventDefault();
      range.focus({ preventScroll: true });
    });
    c.addEventListener('pointermove', function (e) { if (dragging) fromPointer(e); });
    c.addEventListener('pointerup', function () { dragging = false; });
    c.addEventListener('pointercancel', function () { dragging = false; });
    refreshers.push(function () { range.setAttribute('aria-label', t('compare')); });
    set(50);
  });

  /* ── Colour swatches ─────────────────────────────────────
     <div class="cs-palette" data-proportion="60 30 10" data-pairs="2/1 1/3">
       <div class="cs-swatches">
         <div class="cs-swatch" data-hex="#E8A0A8" data-cmyk="0 31 28 9" data-pantone="…">
           <span class="cs-swatch-name" data-i18n="…">Name</span>
     RGB is worked out from HEX; CMYK and Pantone show only when given.
     data-proportion: shares in swatch order. data-pairs: "text/background"
     by swatch number (1 = first), each gets a WCAG contrast rating. */
  function rgbOf(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(rgb) {
    var a = rgb.map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function contrast(a, b) {
    var l1 = luminance(rgbOf(a)), l2 = luminance(rgbOf(b));
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  // Readable text colour on a swatch: the page ink or white.
  function textOn(hex) {
    var ink = getComputedStyle(document.documentElement).getPropertyValue('--cs-ink').trim() || '#141210';
    if (!/^#[0-9a-f]{3,6}$/i.test(ink)) ink = '#141210';
    return contrast(hex, ink) >= contrast(hex, '#ffffff') ? ink : '#ffffff';
  }

  document.querySelectorAll('.cs-palette').forEach(function (pal) {
    var sw = Array.from(pal.querySelectorAll('.cs-swatch[data-hex]'));
    var live = el('p', 'cs-sr');
    live.setAttribute('aria-live', 'polite');
    pal.appendChild(live);

    sw.forEach(function (s) {
      var hex = s.dataset.hex.toUpperCase();
      s.hex = hex;
      s.style.setProperty('--c', hex);
      s.style.setProperty('--c-text', textOn(hex));
      var chip = el('div', 'cs-swatch-chip');
      s.nameEl = s.querySelector('.cs-swatch-name');
      if (s.nameEl) chip.appendChild(s.nameEl);
      s.insertBefore(chip, s.firstChild);

      var dl = el('dl', 'cs-swatch-data');
      function row(key, value) {
        var dt = uiText(el('dt'), key);
        var dd = el('dd');
        if (value instanceof Node) dd.appendChild(value); else dd.textContent = value;
        dl.appendChild(dt);
        dl.appendChild(dd);
      }
      var copy = el('button', 'cs-copy');
      copy.type = 'button';
      copy.textContent = hex;
      var done = uiText(el('span', 'cs-copied'), 'copied');
      done.setAttribute('aria-hidden', 'true');
      copy.appendChild(done);
      copy.addEventListener('click', function () {
        function ok() {
          copy.classList.add('is-copied');
          live.textContent = t('copied') + colon() + hex;
          clearTimeout(copy.timer);
          copy.timer = setTimeout(function () { copy.classList.remove('is-copied'); }, 1600);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(hex).then(ok, fallback);
        } else fallback();
        function fallback() {
          var ta = el('textarea');
          ta.value = hex;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;opacity:0';
          document.body.appendChild(ta);
          ta.select();
          try { if (document.execCommand('copy')) ok(); } catch (_) {}
          ta.remove();
        }
      });
      s.copy = copy;
      row('hex', copy);
      row('rgb', s.dataset.rgb || rgbOf(hex).join(' '));
      if (s.dataset.cmyk) row('cmyk', s.dataset.cmyk);
      if (s.dataset.pantone) row('pantone', s.dataset.pantone);
      s.appendChild(dl);
    });

    // Proportion bar.
    var shares = (pal.dataset.proportion || '').split(/\s+/).filter(Boolean).map(Number);
    var bar = null;
    if (shares.length) {
      bar = el('div', 'cs-proportion');
      bar.setAttribute('role', 'img');
      shares.forEach(function (p, k) {
        if (!sw[k]) return;
        var seg = el('span');
        seg.style.setProperty('--p', p);
        seg.style.setProperty('--c', sw[k].hex);
        seg.style.setProperty('--c-text', textOn(sw[k].hex));
        seg.share = p;
        bar.appendChild(seg);
      });
      pal.appendChild(bar);
    }

    // Contrast of text on the main colour pairs (WCAG 2).
    var pairs = (pal.dataset.pairs || '').split(/\s+/).filter(Boolean).map(function (pr) {
      var ab = pr.split('/').map(function (x) { return sw[parseInt(x, 10) - 1]; });
      return ab[0] && ab[1] ? ab : null;
    }).filter(Boolean);
    var list = null, head = null;
    if (pairs.length) {
      head = uiText(el('p', 'cs-contrast-title'), 'contrastTitle');
      list = el('ul', 'cs-contrast');
      pal.appendChild(head);
      pairs.forEach(function (pr) {
        var li = el('li');
        var r = contrast(pr[0].hex, pr[1].hex);
        var level = r >= 7 ? 'aaa' : r >= 4.5 ? 'aa' : r >= 3 ? 'aaLarge' : 'fail';
        li.innerHTML = '<span class="cs-contrast-sample" aria-hidden="true">Aa</span><span class="cs-contrast-text"></span><span class="cs-contrast-ratio"></span><b class="cs-contrast-rating"></b>';
        li.children[0].style.cssText = 'color:' + pr[0].hex + ';background:' + pr[1].hex;
        li.children[3].dataset.level = level === 'fail' ? 'fail' : 'pass';
        li.pair = pr; li.ratio = r; li.level = level;
        list.appendChild(li);
      });
      pal.appendChild(list);
    }

    function names(s) { return s.nameEl ? s.nameEl.textContent.trim() : s.hex; }
    refreshers.push(function () {
      sw.forEach(function (s) { s.copy.setAttribute('aria-label', t('copyHex') + ' ' + s.hex); });
      if (bar) {
        var parts = [];
        Array.from(bar.children).forEach(function (seg, k) {
          seg.textContent = pct(seg.share);
          parts.push(names(sw[k]) + ' ' + pct(seg.share));
        });
        bar.setAttribute('aria-label', t('proportion') + colon() + parts.join(', '));
      }
      if (list) {
        Array.from(list.querySelectorAll('li')).forEach(function (li) {
          li.children[1].textContent = names(li.pair[0]) + ' ' + t('on') + ' ' + names(li.pair[1]);
          li.children[2].textContent = num(li.ratio, 1) + ':1';
          li.children[3].textContent = t(li.level);
        });
      }
    });
  });

  /* ── Parts: all visible on desktop, mini tabs on phones ───
     <div class="cs-specimen cs-parts"> <div class="cs-part" data-part-label="…"> */
  document.querySelectorAll('.cs-parts').forEach(function (wrap) {
    var parts = Array.from(wrap.children).filter(function (c) { return c.classList.contains('cs-part'); });
    if (parts.length < 2) return;
    var tabs = el('div', 'cs-parts-tabs');
    tabs.setAttribute('role', 'group');
    function pick(k) {
      parts.forEach(function (p, j) {
        p.classList.toggle('is-on', j === k);
        p.btn.setAttribute('aria-pressed', j === k ? 'true' : 'false');
      });
    }
    parts.forEach(function (p, k) {
      var b = el('button');
      b.type = 'button';
      b.addEventListener('click', function () { pick(k); });
      p.btn = b;
      tabs.appendChild(b);
    });
    wrap.insertBefore(tabs, wrap.firstChild);
    pick(0);
    refreshers.push(function () {
      tabs.setAttribute('aria-label', t('parts'));
      parts.forEach(function (p) { p.btn.textContent = p.dataset.partLabel || ''; });
    });
  });

  /* ── Type specimen: the big word always fits ─────────────
     Start from the CSS size, measure the longest word, and scale down until
     it fits the column. Several words wrap between words. Refits when the
     column changes size (window, tabs, a step coming into view) or the
     word changes (language switch). */
  function fitWord(w) {
    w.style.fontSize = '';
    var avail = w.clientWidth;
    if (!avail) return;
    var list = w.textContent.trim().split(/\s+/);
    var probe = el('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
    w.appendChild(probe);
    var longest = 0;
    list.forEach(function (word) {
      probe.textContent = word;
      longest = Math.max(longest, probe.getBoundingClientRect().width);
    });
    probe.remove();
    if (longest > avail) {
      var size = parseFloat(getComputedStyle(w).fontSize);
      w.style.fontSize = Math.floor(size * avail / longest * 0.98) + 'px';
    }
  }
  var words = Array.from(document.querySelectorAll('.cs-specimen-word'));
  if (words.length) {
    var fitAll = function () { words.forEach(fitWord); };
    if ('ResizeObserver' in window) {
      var lastW = new WeakMap();
      var ro = new ResizeObserver(function (entries) {
        entries.forEach(function (en) {
          var wdt = Math.round(en.contentRect.width);
          if (lastW.get(en.target) === wdt) return;   // height changes from our own resize: ignore
          lastW.set(en.target, wdt);
          fitWord(en.target);
        });
      });
      words.forEach(function (w) { ro.observe(w); });
    } else window.addEventListener('resize', fitAll);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
    refreshers.push(fitAll);
  }

  /* ── Logo: show / hide the construction grid ───────────── */
  document.querySelectorAll('.cs-logo-stage').forEach(function (st) {
    if (!st.querySelector('.cs-logo-construction')) return;
    var b = uiText(el('button', 'cs-toggle'), 'construction');
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () {
      var on = st.classList.toggle('show-construction');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    st.parentNode.insertBefore(b, st.nextSibling);
  });

  /* ── Links to another project (next project, "Born from the Logo
     Challenge", a tile that grew into its own project): inside the homepage
     overlay, ask the homepage to switch projects (so its title, link and
     Back button stay right). */
  document.querySelectorAll('a[data-project]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (!embedded || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      window.parent.postMessage({ type: 'cs-open', project: a.dataset.project }, location.origin);
    });
  });

  /* Links waiting for a real URL stay hidden instead of going nowhere
     (again after a language switch, which rewrites the caption). */
  function hideEmptyLinks() {
    document.querySelectorAll('a[data-needs-url]').forEach(function (a) {
      if (!/^https?:\/\//.test(a.getAttribute('href') || '')) a.hidden = true;
    });
  }
  hideEmptyLinks();
  refreshers.push(hideEmptyLinks);

  /* ── Project fonts with missing characters ────────────────
     A theme can list the characters its display font really has:
       body { --cs-glyphs: "A-Za-z !',.:;?"; }   (a regex character class)
     and which font that list belongs to:
       body { --cs-glyphs-font: "Dosis Bleed"; }
     Any text BLOCK set in that font (title, paragraph, caption, tab, index
     name…) that needs another character is then set entirely in the
     fallback font (class cs-fb on the block), so a block never mixes two
     fonts. Re-checked after every language switch. */
  var glyphs = getComputedStyle(document.body).getPropertyValue('--cs-glyphs').trim().replace(/^["']|["']$/g, '');
  if (glyphs) {
    var missingRe;
    try { missingRe = new RegExp('[^\\s' + glyphs + ']'); } catch (_) { missingRe = null; }
    // A block is the nearest of these; failing that, the nearest element
    // (an index name, a tab, a button, a label).
    var BLOCK = 'p, li, h1, h2, h3, figcaption, blockquote, dt, dd, .cs-concept > *, .cs-label';
    var fallbackBlocks = function () {
      if (!missingRe) return;
      document.querySelectorAll('.cs-fb').forEach(function (b) { b.classList.remove('cs-fb'); });
      // Only text actually set in the listed font (--cs-glyphs-font) needs it.
      var font = getComputedStyle(document.body).getPropertyValue('--cs-glyphs-font').trim().replace(/^["']|["']$/g, '');
      var usesFont = function (e) {
        var f = getComputedStyle(e).fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
        return !font || f === font;
      };
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          var p = n.parentElement;
          if (!p || p.closest('script, style, title, .cs-sr, iframe')) return NodeFilter.FILTER_REJECT;
          return missingRe.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
      });
      var n;
      while ((n = walker.nextNode())) {
        var block = n.parentElement.closest(BLOCK) || n.parentElement;
        if (usesFont(n.parentElement)) block.classList.add('cs-fb');
      }
    };
    refreshers.push(fallbackBlocks);   // last: after every label is rewritten
  }

  /* ── Start ──────────────────────────────────────────────── */

  /* Links to a section or tab (…/index.html#formats, #web-icons) must open
     there in every case: first visit, reload, back/forward, phone or
     desktop. The page does the jump itself instead of trusting the
     browser, which on a reload restores the old scroll position. */
  function goToHash(id) {
    if (!id) return false;
    var j = steps.findIndex(function (s) { return s.dataset.section === id; });
    if (j >= 0) { jumpTo(j); return true; }
    if (openTab(id)) return true;
    j = steps.findIndex(function (s) { return s.sec.aliases.indexOf(id) >= 0; });
    if (j >= 0) { jumpTo(j); return true; }
    return false;
  }
  // Section a hash points to (a section id, or the section holding a tab).
  function hashSection(id) {
    if (!id) return null;
    for (var j = 0; j < steps.length; j++) {
      var s = steps[j];
      if (s.dataset.section === id || s.dataset.tab === id || s.sec.aliases.indexOf(id) >= 0 ||
          s.slides.some(function (sl) { return sl.dataset.tab === id; })) return s.dataset.section;
    }
    return null;
  }
  // When the address names a section and the visitor scrolls to another
  // one, update the address (no new history entry), so a reload or a shared
  // link shows what is really on screen. Pages opened without a # keep none.
  var hashReady = false;
  function keepHashTrue(section) {
    if (!hashReady) return;
    var id = location.hash.slice(1);
    var sec = hashSection(id);
    if (sec && sec !== section) history.replaceState(history.state, '', '#' + section);
  }
  function reduceMotion() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  var start = location.hash.slice(1);
  if (start && hashSection(start) && 'scrollRestoration' in history) history.scrollRestoration = 'manual';
  refreshLabels();
  showPos(stepFromScroll());
  goToHash(start);
  hashReady = true;
  if (curPos === 0) goBtn.classList.add('is-hint');

  // Late layout (fonts, images) or the browser's own restore must not undo
  // the jump, unless the visitor has already started moving.
  var moved = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) {
    window.addEventListener(ev, function () { moved = true; }, { passive: true, once: true });
  });
  function reassert() { if (!moved && hashSection(location.hash.slice(1))) goToHash(location.hash.slice(1)); }
  window.addEventListener('load', function () { reassert(); setTimeout(reassert, 0); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) reassert(); });


  /* ── Scroll bar ─────────────────────────────────────────────
     A thick, always visible bar on the right edge replaces the browser's
     thin one (only one bar at a time, also inside the homepage window): a
     rounded handle on a lighter track, in the project's colours
     (--cs-bar-thumb / --cs-bar-track in theme.css), with a small mark for
     each section. Drag the handle, or click the track. On the first
     screen the handle moves gently down and back twice with the round
     arrow, until the visitor scrolls. Phones: a slim bar that never
     catches a touch. Nothing moves with reduced motion. */
  (function () {
    var bar = el('div', 'cs-bar');
    bar.setAttribute('aria-hidden', 'true');
    var track = el('div', 'cs-bar-track');
    var thumb = el('div', 'cs-bar-thumb');
    // "scroll", written letter by letter beside the handle on the first
    // screen; it goes once the visitor scrolls.
    var word = el('span', 'cs-bar-word');
    'scroll'.split('').forEach(function (c, i) {
      var l = el('span'); l.textContent = c; l.style.setProperty('--i', i); word.appendChild(l);
    });
    thumb.appendChild(word);
    bar.appendChild(track);
    document.body.appendChild(bar);
    root.classList.add('cs-has-bar');
    var marks = sections.map(function (sec) {
      var m = el('span', 'cs-bar-mark');
      track.appendChild(m);
      return { el: m, trig: document.getElementById(sec.key) };
    });
    track.appendChild(thumb);
    var geo = { th: 40, max: 1, room: 1 };
    function measure() {
      var H = track.clientHeight;
      var doc = document.documentElement.scrollHeight, vh = window.innerHeight;
      geo.max = Math.max(1, doc - vh);
      geo.th = Math.max(36, Math.min(H, H * vh / doc));
      geo.room = Math.max(1, H - geo.th);
      thumb.style.height = geo.th + 'px';
      marks.forEach(function (m) {
        if (!m.trig) { m.el.hidden = true; return; }
        var y = m.trig.getBoundingClientRect().top + window.scrollY;
        m.el.style.top = (Math.min(1, y / geo.max) * geo.room + geo.th / 2) + 'px';
      });
      place();
    }
    var ticking = false;
    function place() {
      ticking = false;
      thumb.style.transform = 'translateY(' + (Math.min(1, window.scrollY / geo.max) * geo.room) + 'px)';
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(place); }
      root.classList.remove('cs-bar-hint');
    }, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    measure();
    // Drag the handle.
    var drag = null;
    thumb.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      thumb.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, top: window.scrollY };
      bar.classList.add('is-dragging');
      root.classList.remove('cs-bar-hint');
    });
    thumb.addEventListener('pointermove', function (e) {
      if (!drag) return;
      window.scrollTo({ top: drag.top + (e.clientY - drag.y) * geo.max / geo.room, behavior: 'instant' });
    });
    function endDrag() { drag = null; bar.classList.remove('is-dragging'); }
    thumb.addEventListener('pointerup', endDrag);
    thumb.addEventListener('pointercancel', endDrag);
    // Click the track: go there (the handle centres on the click).
    track.addEventListener('pointerdown', function (e) {
      if (e.target === thumb) return;
      var r = track.getBoundingClientRect();
      var t = Math.max(0, Math.min(1, (e.clientY - r.top - geo.th / 2) / geo.room));
      window.scrollTo({ top: t * geo.max, behavior: reduceMotion() ? 'auto' : 'smooth' });
    });
    // A full-colour screen in the handle's own colour (e.g. Asli on Jamun):
    // the handle and the track swap colours, whichever stands out more.
    function lumOf(c) {
      var m = (c || '').match(/[\d.]+/g); if (!m) return 1;
      var f = function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
      return .2126 * f(+m[0]) + .7152 * f(+m[1]) + .0722 * f(+m[2]);
    }
    function ratio(a, b) { return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }
    function flip() {
      bar.classList.remove('is-flipped');
      var bg = lumOf(getComputedStyle(document.body).backgroundColor);
      var th = lumOf(getComputedStyle(thumb).backgroundColor), tr = lumOf(getComputedStyle(track).backgroundColor);
      bar.classList.toggle('is-flipped', ratio(tr, bg) > ratio(th, bg) && ratio(th, bg) < 3);
    }
    new MutationObserver(function () { setTimeout(flip, 450); flip(); }).observe(root, { attributes: true, attributeFilter: ['data-tone'] });
    flip();
    // The first-screen hint, with the round arrow.
    if (goBtn.classList.contains('is-hint') && !reduceMotion()) root.classList.add('cs-bar-hint');
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (ev) {
      window.addEventListener(ev, function () { root.classList.remove('cs-bar-hint'); }, { passive: true, once: true });
    });
  })();

  // The address changes while the page is open (typed, or a link elsewhere).
  window.addEventListener('hashchange', function () { goToHash(location.hash.slice(1)); });
})();
