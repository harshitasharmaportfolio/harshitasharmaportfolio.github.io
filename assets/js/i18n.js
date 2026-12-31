/* FR / EN switch for case-study pages (one page, two languages).

   ── How a page is set up ───────────────────────────────────────────────
     <script src="text.js"></script>                ← window.PAGE_TEXT
     <script src="../../assets/js/i18n.js"></script>
     <script src="../../assets/js/case-study.js"></script>

   · French is the default and is written in the HTML (tools/sync-text.py
     copies it there from text.js), so the page reads fine without JS.
   · Text:        <p data-i18n="about.lead">…</p>          (inner HTML)
   · Attributes:  <img data-i18n-attr="alt:shoots.alt1">
                  several: data-i18n-attr="alt:k1; title:k2"
   · Keys starting with "ui." are interface words shared by every page
     (the UI table below); all other keys come from the page's text.js:
       window.PAGE_TEXT = { draft: [keys…], fr: {key: "…"}, en: {key: "…"} }
   · Show only in one language: data-lang-only="en" (e.g. a translation
     line under a French quote).
   · Text in another language inside French (a name like
     <span lang="en">Nowruz As Now!</span>) is left untouched by the
     French typography rules. In an attribute (alt…), where lang can't
     be marked, put a word joiner (\u2060) before the ! ? ; to keep it tight.

   Language: the visitor's saved choice, else French. Switching updates
   <html lang>, the title and meta description, announces the change and
   fires "cs:langchange" (case-study.js rebuilds its labels on it).

   Review mode: add ?drafts to the URL to outline every French string that
   is still a draft (listed in PAGE_TEXT.draft). */
(function () {
  'use strict';

  /* UI-TEXT-START (tools/sync-text.py reads this table: keep it JSON) */
  var UI_TEXT = {
    "fr": {
      "copied": "Copié", "copyHex": "Copier le code", "hex": "HEX", "rgb": "RVB", "cmyk": "CMJN", "pantone": "Pantone",
      "proportion": "Proportions", "contrastTitle": "Contraste du texte", "on": "sur",
      "aaa": "AAA", "aa": "AA", "aaLarge": "AA gros texte", "fail": "Insuffisant",
      "construction": "Afficher la construction", "compare": "Comparer avant et après",
      "open": "Agrandir", "prev": "Précédent", "next": "Suivant", "close": "Fermer",
      "image": "Image", "reel": "Reel avec le son", "of": "sur", "parts": "Parties",
      "before": "Avant", "after": "Après", "developed": "Devenu un projet complet",
      "role": "Mon rôle", "team": "Équipe", "tools": "Outils", "duration": "Durée", "year": "Année", "context": "Cadre",
      "figure": "chiffre", "name": "nom", "nextProject": "Projet suivant", "backToWork": "← Tous les projets",
      "backHome": "← Harshita Sharma", "sections": "Sections", "sound": "Son ↗",
      "langGroup": "Langue", "langNow": "Page en français", "seeMore": "Voir plus",
      "originAi": "Image générée par IA", "originMix": "Image en partie générée par IA", "originRef": "Image de référence",
      "goNext": "Suite", "personal": "Projets personnels"
    },
    "en": {
      "copied": "Copied", "copyHex": "Copy code", "hex": "HEX", "rgb": "RGB", "cmyk": "CMYK", "pantone": "Pantone",
      "proportion": "Proportions", "contrastTitle": "Text contrast", "on": "on",
      "aaa": "AAA", "aa": "AA", "aaLarge": "AA large text", "fail": "Fails",
      "construction": "Show construction", "compare": "Compare before and after",
      "open": "Open", "prev": "Previous", "next": "Next", "close": "Close",
      "image": "Image", "reel": "Reel with sound", "of": "of", "parts": "Parts",
      "before": "Before", "after": "After", "developed": "Developed into a full project",
      "role": "My role", "team": "Team", "tools": "Tools", "duration": "Duration", "year": "Year", "context": "Setting",
      "figure": "figure", "name": "name", "nextProject": "Next project", "backToWork": "← Back to all work",
      "backHome": "← Harshita Sharma", "sections": "Sections", "sound": "Sound ↗",
      "langGroup": "Language", "langNow": "Page in English", "seeMore": "See more",
      "originAi": "AI-generated image", "originMix": "Partly AI-generated image", "originRef": "Reference image",
      "goNext": "Next", "personal": "Personal projects"
    }
  };
  /* UI-TEXT-END */
  window.CS_UI_TEXT = UI_TEXT;

  var LANGS = ['fr', 'en'];
  var KEY = 'hs-lang';
  var PAGE = window.PAGE_TEXT || { fr: {}, en: {} };
  var root = document.documentElement;

  function saved() {
    try { var v = localStorage.getItem(KEY); return LANGS.indexOf(v) >= 0 ? v : null; } catch (_) { return null; }
  }
  function save(l) { try { localStorage.setItem(KEY, l); } catch (_) {} }

  function lookup(key, l) {
    if (key.indexOf('ui.') === 0) return (UI_TEXT[l] || {})[key.slice(3)];
    return (PAGE[l] || {})[key];
  }

  /* ── French typography ────────────────────────────────────
     No-break space (U+00A0) before ":" and inside « », narrow no-break
     space (U+202F) before ; ! ?  Runs on text only (never on markup or
     URLs), and skips anything marked as another language. */
  var NBSP = '\u00a0', NNBSP = '\u202f';
  function frTypo(s) {
    return s
      .replace(/«[ \t\u00a0\u202f]*/g, '«' + NBSP)
      .replace(/[ \t\u00a0\u202f]*»/g, NBSP + '»')
      // " :" or "word:" followed by a space / end → no-break space before ":"
      .replace(/[ \t\u202f]+:(?=\s|$)/g, NBSP + ':')
      .replace(/([^\s\d\u00a0\u202f(«]):(?=\s|$)/g, '$1' + NBSP + ':')
      // ; ! ? → narrow no-break space before
      .replace(/[ \t\u00a0]+([;!?])/g, NNBSP + '$1')
      .replace(/([^\s\u00a0\u202f\u2060(«;!?])([;!?])(?=[\s»)]|$)/g, '$1' + NNBSP + '$2');
  }
  function otherLang(node, stop) {
    for (var n = node.parentElement; n && n !== stop.parentElement; n = n.parentElement) {
      var l = n.getAttribute && n.getAttribute('lang');
      if (l) return !/^fr/i.test(l);
    }
    return false;
  }
  function typoTree(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = w.nextNode())) {
      if (otherLang(n, el)) continue;
      var t = frTypo(n.nodeValue);
      if (t !== n.nodeValue) n.nodeValue = t;
    }
  }
  window.csFrTypo = frTypo;

  /* ── Apply a language ───────────────────────────────────── */
  var current = null;
  var drafts = /[?&]drafts\b/.test(location.search);
  var draftSet = {};
  (PAGE.draft || []).forEach(function (k) { draftSet[k] = true; });

  function apply(l, announce) {
    current = l;
    root.lang = l;
    var missing = [];

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var v = lookup(key, l);
      if (v == null) { missing.push(key); return; }
      if (el.tagName === 'TITLE') el.textContent = v;
      else if (el.innerHTML !== v) el.innerHTML = v;
      if (l === 'fr' && el.tagName !== 'TITLE') typoTree(el);
      if (drafts) el.toggleAttribute('data-draft', l === 'fr' && !!draftSet[key]);
    });

    document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var i = pair.indexOf(':');
        if (i < 0) return;
        var attr = pair.slice(0, i).trim(), key = pair.slice(i + 1).trim();
        var v = lookup(key, l);
        if (v == null) { missing.push(key); return; }
        el.setAttribute(attr, l === 'fr' ? frTypo(v) : v);
      });
    });

    document.querySelectorAll('[data-lang-only]').forEach(function (el) {
      el.hidden = el.getAttribute('data-lang-only') !== l;
    });

    if (missing.length && window.console) console.warn('i18n: no ' + l + ' text for', missing);

    toggles.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.lang === l ? 'true' : 'false'); });
    if (group) group.setAttribute('aria-label', UI_TEXT[l].langGroup);
    if (announce && live) live.textContent = UI_TEXT[l].langNow;

    document.dispatchEvent(new CustomEvent('cs:langchange', { detail: { lang: l } }));
  }

  function set(l) {
    if (LANGS.indexOf(l) < 0 || l === current) return;
    save(l);
    apply(l, true);
  }

  /* ── The FR / EN toggle (in the header; pinned in the phone top bar) ── */
  var toggles = [], group = null, live = null;
  (function build() {
    var head = document.querySelector('.cs-head') || document.body;
    group = document.createElement('div');
    group.className = 'cs-lang';
    group.setAttribute('role', 'group');
    LANGS.forEach(function (l, i) {
      if (i) {
        var sep = document.createElement('span');
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '/';
        group.appendChild(sep);
      }
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.lang = l;
      b.lang = l;
      b.textContent = l.toUpperCase();
      b.setAttribute('aria-label', l === 'fr' ? 'Français' : 'English');
      b.addEventListener('click', function () { set(l); });
      toggles.push(b);
      group.appendChild(b);
    });
    head.insertBefore(group, head.firstChild);
    live = document.createElement('p');
    live.className = 'cs-sr';
    live.setAttribute('aria-live', 'polite');
    document.body.appendChild(live);
    if (drafts) root.classList.add('cs-show-drafts');
  })();

  // Runs now (end of <body>), before case-study.js builds the index, so the
  // page never flashes the wrong language.
  apply(saved() || 'fr', false);

  window.I18N = {
    get lang() { return current; },
    set: set,
    t: function (key) { var v = lookup(key, current); return v == null ? key : v; }
  };
})();
