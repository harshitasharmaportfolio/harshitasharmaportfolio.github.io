#!/usr/bin/env python3
"""Structure check for the site's HTML pages (not part of the site).

  python3 tools/check-html.py

· Every opened tag is closed, in the right order (no stray </div>).
· On case-study pages (projects/*/index.html with a .cs-story): .cs-pane,
  .cs-triggers and .cs-index are direct children of .cs-story, so the
  pinned pane works. Plain pages (projects/personal) are skipped.
Exit code 1 if anything is wrong.
"""
import os
import sys
from html.parser import HTMLParser

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
# Closing tags HTML lets you omit; ignore them when they are left open.
OPTIONAL = {'p', 'li', 'dt', 'dd', 'option', 'tr', 'td', 'th', 'thead', 'tbody'}
SKIP = {'.git', 'New projects', 'source', 'tools', 'elements', 'sonam', 'infuzze', 'node_modules', 'archive'}


class Check(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack, self.errors, self.story_kids = [], [], {}

    def handle_starttag(self, tag, attrs):
        if tag in VOID:
            return
        cls = (dict(attrs).get('class') or '').split()
        parent = self.stack[-1] if self.stack else None
        if parent and 'cs-story' in parent[2]:
            for c in ('cs-pane', 'cs-triggers', 'cs-index'):
                if c in cls:
                    self.story_kids[c] = True
        self.stack.append((tag, self.getpos()[0], cls))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        while self.stack and self.stack[-1][0] != tag and self.stack[-1][0] in OPTIONAL:
            self.stack.pop()
        if not self.stack or self.stack[-1][0] != tag:
            opened = ' (open: <%s> from line %d)' % self.stack[-1][:2] if self.stack else ''
            self.errors.append('line %d: unexpected </%s>%s' % (self.getpos()[0], tag, opened))
            return
        self.stack.pop()


def main():
    bad = 0
    for dirpath, dirnames, files in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP]
        for f in files:
            if not f.endswith('.html'):
                continue
            p = os.path.join(dirpath, f)
            rel = os.path.relpath(p, ROOT)
            c = Check()
            c.feed(open(p, encoding='utf-8', errors='replace').read())
            errs = list(c.errors)
            left = [t for t in c.stack if t[0] not in OPTIONAL and t[0] not in ('html', 'body', 'head')]
            errs += ['never closed: <%s> from line %d' % t[:2] for t in left]
            src = open(p, encoding='utf-8', errors='replace').read()
            # Plain pages (e.g. projects/personal) have no pinned story.
            if rel.startswith('projects' + os.sep) and f == 'index.html' and 'cs-story' in src:
                for k in ('cs-pane', 'cs-triggers', 'cs-index'):
                    if not c.story_kids.get(k):
                        errs.append('.%s is not a direct child of .cs-story' % k)
            if errs:
                bad += 1
                print(rel)
                for e in errs[:8]:
                    print('   - ' + e)
    print('HTML structure: %s' % ('OK' if not bad else '%d page(s) with problems' % bad))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
