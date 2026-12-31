#!/usr/bin/env python3
"""Copy each case study's French text from text.js into its HTML.

You edit text in ONE place: projects/<name>/text.js (both languages).
The HTML must also contain the French (it's the default language, it must
read without JavaScript, and search engines read it), so this script writes
it there, with French typography applied (no-break spaces before : and
inside « », narrow no-break spaces before ; ! ?).

  python3 tools/sync-text.py              # update every projects/*/index.html
  python3 tools/sync-text.py gulaal       # one project
  python3 tools/sync-text.py --check      # report only (exit 1 if anything is off)

The check reports, per page: keys used in the HTML but missing in fr or en,
keys in text.js that the page never uses, and HTML that differs from text.js.
"ui.*" keys come from the table in assets/js/i18n.js.
"""
import html
import json
import os
import re
import sys
from html.parser import HTMLParser

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
NBSP, NNBSP = '\u00a0', '\u202f'


def load_js_object(path, start=None, end=None):
    """Read the JSON object inside a .js file (full-line // comments allowed)."""
    s = open(path, encoding='utf-8').read()
    if start:
        s = s[s.index(start) + len(start):s.index(end)]
    s = '\n'.join(l for l in s.split('\n') if not l.strip().startswith('//'))
    s = s[s.index('{'):s.rindex('}') + 1]
    return json.loads(s)


UI = load_js_object(os.path.join(ROOT, 'assets', 'js', 'i18n.js'),
                    'UI-TEXT-START (tools/sync-text.py reads this table: keep it JSON) */',
                    '/* UI-TEXT-END */')


def fr_typo_text(s):
    """Same rules as csFrTypo() in i18n.js, on plain text."""
    s = re.sub('«[ \t\u00a0\u202f]*', '«' + NBSP, s)
    s = re.sub('[ \t\u00a0\u202f]*»', NBSP + '»', s)
    s = re.sub(r'[ \t\u202f]+:(?=\s|$)', NBSP + ':', s)
    s = re.sub(r'([^\s\d\u00a0\u202f(«]):(?=\s|$)', '\\1' + NBSP + ':', s)
    s = re.sub(r'[ \t\u00a0]+([;!?])', NNBSP + r'\1', s)
    s = re.sub(r'([^\s\u00a0\u202f\u2060(«;!?])([;!?])(?=[\s»)]|$)', '\\1' + NNBSP + r'\2', s)
    return s


def fr_typo_html(s):
    """Apply French typography to the text parts of an HTML snippet, skipping
    markup and anything inside an element marked with another lang."""
    out, stack = [], []
    for part in re.split(r'(<[^>]+>)', s):
        if part.startswith('<'):
            m = re.match(r'<\s*(/)?\s*([a-zA-Z0-9]+)', part)
            if m:
                closing, tag = m.group(1), m.group(2).lower()
                if closing:
                    if stack:
                        stack.pop()
                elif tag not in VOID and not part.rstrip().endswith('/>'):
                    lm = re.search(r'\blang\s*=\s*["\']([^"\']+)', part)
                    stack.append(bool(lm and not lm.group(1).lower().startswith('fr')))
            out.append(part)
        elif any(stack):
            out.append(part)
        else:
            out.append(html.escape(fr_typo_text(html.unescape(part)), quote=False))
    return ''.join(out)


class Finder(HTMLParser):
    """Locate elements with data-i18n (inner HTML span) and data-i18n-attr
    (start-tag span) by character offset."""

    def __init__(self, src):
        super().__init__(convert_charrefs=False)
        self.src = src
        self.lines = [0]
        for i, ch in enumerate(src):
            if ch == '\n':
                self.lines.append(i + 1)
        self.stack, self.inner, self.attrs = [], [], []

    def off(self):
        l, c = self.getpos()
        return self.lines[l - 1] + c

    def handle_starttag(self, tag, attrs):
        start = self.off()
        text = self.get_starttag_text()
        a = dict(attrs)
        if 'data-i18n-attr' in a:
            self.attrs.append((start, start + len(text), a['data-i18n-attr']))
        if tag in VOID:
            return
        self.stack.append((tag, a.get('data-i18n'), start + len(text)))

    def handle_startendtag(self, tag, attrs):
        start = self.off()
        text = self.get_starttag_text()
        a = dict(attrs)
        if 'data-i18n-attr' in a:
            self.attrs.append((start, start + len(text), a['data-i18n-attr']))

    def handle_endtag(self, tag):
        end = self.off()
        while self.stack:
            t, key, inner_start = self.stack.pop()
            if key:
                self.inner.append((inner_start, end, key))
            if t == tag:
                break


def lookup(page, key, lang):
    if key.startswith('ui.'):
        return UI.get(lang, {}).get(key[3:])
    return page.get(lang, {}).get(key)


def set_attr(tag_text, attr, value):
    v = html.escape(value, quote=True)
    pat = re.compile(r'(\s%s\s*=\s*)(["\'])(.*?)\2' % re.escape(attr), re.S)
    if pat.search(tag_text):
        return pat.sub(lambda m: m.group(1) + '"' + v + '"', tag_text, count=1)
    return re.sub(r'(\sdata-i18n-attr\s*=)', ' %s="%s"\\1' % (attr, v), tag_text, count=1)


def process(project, check):
    folder = os.path.join(ROOT, 'projects', project)
    page_html, text_js = os.path.join(folder, 'index.html'), os.path.join(folder, 'text.js')
    if not (os.path.exists(page_html) and os.path.exists(text_js)):
        return 0
    page = load_js_object(text_js)
    src = open(page_html, encoding='utf-8').read()
    f = Finder(src)
    f.feed(src)
    problems, edits, used = [], [], set()

    for start, end, key in f.inner:
        used.add(key)
        fr, en = lookup(page, key, 'fr'), lookup(page, key, 'en')
        if fr is None:
            problems.append('no fr text: ' + key)
            continue
        if en is None:
            problems.append('no en text: ' + key)
        new = fr_typo_html(fr)
        if src[start:end] != new:
            edits.append((start, end, new))
            if check:
                problems.append('HTML differs from text.js: ' + key)

    for start, end, spec in f.attrs:
        tag_text = src[start:end]
        new_tag = tag_text
        for pair in spec.split(';'):
            if ':' not in pair:
                continue
            attr, key = [x.strip() for x in pair.split(':', 1)]
            used.add(key)
            fr, en = lookup(page, key, 'fr'), lookup(page, key, 'en')
            if fr is None:
                problems.append('no fr text: %s (%s)' % (key, attr))
                continue
            if en is None:
                problems.append('no en text: %s (%s)' % (key, attr))
            new_tag = set_attr(new_tag, attr, fr_typo_text(fr))
        if new_tag != tag_text:
            edits.append((start, end, new_tag))
            if check:
                problems.append('HTML attribute differs from text.js: ' + spec)

    # Keys read by a page script (e.g. a lightbox caption: data-cap-key="…").
    used.update(re.findall(r'data-cap-key="([^"]+)"', src))
    for lang in ('fr', 'en'):
        for key in page.get(lang, {}):
            if key not in used:
                problems.append('unused %s key in text.js: %s' % (lang, key))
    for key in page.get('draft', []):
        if key not in page.get('fr', {}):
            problems.append('draft list names a key with no fr text: ' + key)

    if not check and edits:
        for start, end, new in sorted(edits, reverse=True):
            src = src[:start] + new + src[end:]
        open(page_html, 'w', encoding='utf-8').write(src)

    drafts = len(page.get('draft', []))
    print('%-12s %3d keys, %3d French drafts to review, %d %s, %d problem(s)'
          % (project, len(used), drafts, len(edits), 'to update' if check else 'updated', len(problems)))
    for p in problems:
        print('   - ' + p)
    return len(problems)


def main():
    check = '--check' in sys.argv
    names = [a for a in sys.argv[1:] if not a.startswith('-')]
    if not names:
        names = sorted(d for d in os.listdir(os.path.join(ROOT, 'projects'))
                       if os.path.isdir(os.path.join(ROOT, 'projects', d)))
    bad = sum(process(n, check) for n in names)
    sys.exit(1 if (check and bad) else 0)


if __name__ == '__main__':
    main()
