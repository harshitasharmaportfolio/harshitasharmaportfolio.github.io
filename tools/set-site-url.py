#!/usr/bin/env python3
"""Apply the live site URL from tools/site.json to every page.

Canonical links, og:url, og:image and twitter:image must be absolute and
literal in the HTML (link previews don't run JavaScript), so the URL can't be
read at runtime. This script rewrites them.

  python3 tools/set-site-url.py           # rewrite pages to the URL in site.json
  python3 tools/set-site-url.py --check   # only report pages that don't match

How it finds old URLs: any absolute URL inside a canonical / og: / twitter:
tag whose path starts at the site root is re-based onto the configured URL.
"""
import json
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SITE = json.load(open(os.path.join(ROOT, 'tools', 'site.json')))['url'].rstrip('/') + '/'
SKIP = {'.git', 'New projects', 'source', 'tools', 'elements', 'sonam', 'infuzze', 'node_modules'}

TAG_RE = re.compile(
    r'''(<link[^>]+rel=["']canonical["'][^>]*href=["']|'''
    r'''<meta[^>]+(?:property|name)=["'](?:og:url|og:image|twitter:image)["'][^>]*content=["'])'''
    r'''(https?://[^"']+)''', re.I)


def rebase(url, page_rel):
    """Keep the path of the old URL, swap the origin (+ any base path)."""
    # The path after the first "/" following the host, relative to the old site root.
    m = re.match(r'https?://[^/]+/(.*)', url)
    path = m.group(1) if m else ''
    # A GitHub Pages project site would add a repo folder: keep only the part
    # that exists in this project.
    parts = path.split('/')
    for i in range(len(parts)):
        candidate = '/'.join(parts[i:])
        target = os.path.join(ROOT, candidate.split('#')[0].split('?')[0])
        if candidate == '' or os.path.exists(target) or os.path.exists(os.path.join(target, 'index.html')):
            return SITE + candidate
    return SITE + path


def main():
    check = '--check' in sys.argv
    bad = 0
    for dirpath, dirnames, files in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP]
        for f in files:
            if not f.endswith('.html'):
                continue
            p = os.path.join(dirpath, f)
            rel = os.path.relpath(p, ROOT)
            s = open(p, encoding='utf-8').read()

            def fix(m):
                nonlocal bad
                new = rebase(m.group(2), rel)
                if new != m.group(2):
                    bad += 1
                    print(('MISMATCH ' if check else 'updated  ') + '%s: %s -> %s' % (rel, m.group(2), new))
                return m.group(1) + new

            out = TAG_RE.sub(fix, s)
            if out != s and not check:
                open(p, 'w', encoding='utf-8').write(out)
    print('Site URL: %s  (%d %s)' % (SITE, bad, 'mismatches' if check else 'changes'))
    sys.exit(1 if (check and bad) else 0)


if __name__ == '__main__':
    main()
