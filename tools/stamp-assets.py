#!/usr/bin/env python3
"""Give every CSS and JS file a version stamp in the pages that load it.

Browsers keep old copies of style sheets and scripts. After a change, a
visitor (or you) could get the new page with an old script: new project
cards that do nothing when clicked, a grid without its styles. A stamp
(`case-study.js?v=5e4aff153966`) is a short fingerprint of the file's
content: when the file changes, the stamp changes, and browsers fetch it again.

  python3 tools/stamp-assets.py           # update the stamps
  python3 tools/stamp-assets.py --check   # report only (exit 1 if one is out of date)

Run it after editing any .css or .js file (Claude runs it before each commit).
"""
import glob
import hashlib
import os
import re
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PAGES = ['index.html'] + sorted(glob.glob(os.path.join('projects', '*', 'index.html')))
REF = re.compile(r'(href|src)="([^"#]+?\.(?:css|js))(?:\?v=[0-9a-f]*)?"')


def fingerprint(path):
    return hashlib.sha1(open(path, 'rb').read()).hexdigest()[:12]


def main():
    check = '--check' in sys.argv
    stale = 0
    for page in PAGES:
        path = os.path.join(ROOT, page)
        if not os.path.exists(path):
            continue
        html = open(path, encoding='utf-8').read()
        here = os.path.dirname(path)

        def stamp(m):
            nonlocal stale
            url = m.group(2)
            if re.match(r'^(https?:)?//', url):
                return m.group(0)
            f = os.path.normpath(os.path.join(here, url))
            if not os.path.exists(f):
                return m.group(0)
            new = '%s="%s?v=%s"' % (m.group(1), url, fingerprint(f))
            if new != m.group(0):
                stale += 1
            return new

        out = REF.sub(stamp, html)
        if out != html and not check:
            open(path, 'w', encoding='utf-8').write(out)
    if check:
        print('Asset stamps: %s' % ('OK' if not stale else '%d out of date (run python3 tools/stamp-assets.py)' % stale))
        sys.exit(1 if stale else 0)
    print('Asset stamps: %d updated' % stale)


if __name__ == '__main__':
    main()
