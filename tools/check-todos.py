#!/usr/bin/env python3
"""List every TODO on the case-study pages, and check none can reach visitors.

  python3 tools/check-todos.py

A TODO is hidden from visitors when it is one of:
  · .cs-todo / .cs-todo-inline         (hidden by CSS unless ?drafts)
  · inside [data-visible="drafts"]      (taken out of the page unless ?drafts)
  · a video slot with data-src=""       (its slide is taken out)
The check fails if the word TODO (or "à confirmer" / "to confirm") appears in
the French HTML anywhere else. Pages with <body data-show-todos> (the
template) are listed but never fail. The browser test in Step 9 also checks
that no TODO is visible at 375/390/820/1440 px.
"""
import json
import os
import re
import sys
from html.parser import HTMLParser

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
WORDS = re.compile(r'\bTODO\b|à confirmer|to confirm', re.I)


def load_text(folder):
    p = os.path.join(folder, 'text.js')
    if not os.path.exists(p):
        return {}
    s = '\n'.join(l for l in open(p, encoding='utf-8').read().split('\n') if not l.strip().startswith('//'))
    return json.loads(s[s.index('{'):s.rindex('}') + 1])


class Scan(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []          # (tag, hidden_reason, section, key)
        self.found = []          # (reason, section, key, text)
        self.leaks = []
        self.show_todos = False
        self.section = ''

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get('class') or '').split()
        if tag == 'body' and 'data-show-todos' in a:
            self.show_todos = True
        if 'cs-section' in cls:
            self.section = a.get('id', '')
        reason = None
        if 'cs-todo' in cls or 'cs-todo-inline' in cls:
            reason = 'TODO box'
        elif a.get('data-visible') == 'drafts':
            reason = 'hidden section/slide'
        elif 'cs-vimeo' in cls and a.get('data-src', None) == '':
            reason = 'video link missing'
            self.found.append((reason, self.section, '', 'data-src=""'))
        parent_hidden = next((r for (_, r, _, _) in reversed(self.stack) if r), None)
        if tag not in VOID:
            self.stack.append((tag, reason or parent_hidden, self.section, a.get('data-i18n', '')))
        if reason == 'TODO box':
            self.current = [reason if not parent_hidden else parent_hidden + ' > TODO box', self.section, a.get('data-i18n', ''), '']

    def handle_endtag(self, tag):
        while self.stack:
            t, r, s, k = self.stack.pop()
            if t == tag:
                break

    def handle_data(self, data):
        if not data.strip() or not self.stack:
            return
        tag, hidden, sec, key = self.stack[-1]
        if tag in ('script', 'style'):
            return
        if hidden:
            if WORDS.search(data) or any(x for x in self.stack if 'TODO' in str(x[1])):
                self.found.append((hidden, sec, key or next((k for (_, _, _, k) in reversed(self.stack) if k), ''), data.strip()))
        elif WORDS.search(data):
            self.leaks.append((sec, key, data.strip()[:80]))


def main():
    bad = 0
    for name in sorted(os.listdir(os.path.join(ROOT, 'projects'))):
        folder = os.path.join(ROOT, 'projects', name)
        page = os.path.join(folder, 'index.html')
        if not os.path.exists(page):
            continue
        s = Scan()
        s.feed(open(page, encoding='utf-8').read())
        T = load_text(folder)
        seen, rows = set(), []
        for reason, sec, key, text in s.found:
            k = (sec, key, text)
            if k in seen:
                continue
            seen.add(k)
            en = T.get('en', {}).get(key, '') if key else ''
            rows.append((sec or '-', reason, key or '-', text, en))
        print('\n%s%s — %d TODO(s)' % (name, ' (template: shows TODOs on purpose)' if s.show_todos else '', len(rows)))
        for sec, reason, key, fr, en in rows:
            print('   [%s] %s · %s\n      FR: %s%s' % (sec, reason, key, fr, ('\n      EN: ' + en) if en else ''))
        if s.leaks and not s.show_todos:
            bad += 1
            print('   VISIBLE TO VISITORS:')
            for sec, key, text in s.leaks:
                print('      [%s] %s: %s' % (sec or '-', key or '-', text))
    print('\nTODO check: %s' % ('OK, no TODO can reach visitors' if not bad else 'FAILED'))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
