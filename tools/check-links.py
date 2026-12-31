#!/usr/bin/env python3
"""Local link checker for the portfolio (not part of the site).

Scans every .html, .css and .js file and checks that local paths point to a
real file or folder, with the EXACT letter case (macOS ignores case, GitHub
Pages does not).

  python3 tools/check-links.py          # from the project root
  python3 tools/check-links.py --quiet  # only the summary

Checks: href, src, poster, data-src, srcset, content="…" of og:image,
url(…) in CSS (files, <style> blocks, style="" attributes) and quoted path
strings inside JavaScript. JS paths are resolved against every HTML page that
loads the script, because the browser resolves them from the page, not from
the script file.

Skipped: http(s):, //, mailto:, tel:, data:, javascript:, #anchors, empty
values (listed as info), and strings built at runtime (`${…}`, "a" + b).

Exit code 1 if anything is missing or has the wrong case.
"""
import os
import re
import sys
from urllib.parse import unquote

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SKIP_DIRS = {'.git', 'New projects', 'source', 'tools', 'node_modules', '.claude',
             'sonam', 'infuzze', 'Screenshots'}
# elements/ is mostly ignored working files; only elements/portraits is site content.
SKIP_PREFIXES = ('elements/',)
KEEP_PREFIXES = ('elements/portraits/',)

ATTR_RE = re.compile(r'''\b(href|src|poster|data-src|srcset)\s*=\s*(["'])(.*?)\2''', re.I | re.S)
OG_RE = re.compile(r'''<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']*)["']''', re.I)
CSS_URL_RE = re.compile(r'''url\(\s*(["']?)([^)"']*)\1\s*\)''', re.I)
STYLE_BLOCK_RE = re.compile(r'<style[^>]*>(.*?)</style>', re.I | re.S)
STYLE_ATTR_RE = re.compile(r'''\bstyle\s*=\s*(["'])(.*?)\1''', re.I | re.S)
SCRIPT_BLOCK_RE = re.compile(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', re.I | re.S)
SCRIPT_SRC_RE = re.compile(r'''<script[^>]*\bsrc\s*=\s*["']([^"']+)["']''', re.I)
JS_STR_RE = re.compile(r'''(["'])((?:(?!\1)[^\\\n]|\\.)*)\1''')
EXT_RE = re.compile(r'\.(html?|css|js|png|jpe?g|gif|webp|svg|avif|mp4|webm|mov|pdf|ttf|otf|woff2?|json|ico|txt|xml)$', re.I)
COMMENT_RE = re.compile(r'<!--.*?-->', re.S)

missing, case_bad, empty = [], [], []


def rel(p):
    return os.path.relpath(p, ROOT)


def is_external(v):
    v = v.strip()
    return (not v or v.startswith(('#', 'http:', 'https:', '//', 'mailto:', 'tel:', 'sms:',
                                    'data:', 'javascript:', 'blob:', 'about:'))
            or '${' in v or '{{' in v
            or "' +" in v or "+ '" in v or '" +' in v or '+ "' in v)


def clean(v):
    v = v.strip().split('#', 1)[0].split('?', 1)[0]
    return unquote(v)


def case_check(abs_path):
    """Return the first path part whose case differs from the disk, or None."""
    parts = os.path.relpath(abs_path, ROOT).split(os.sep)
    cur = ROOT
    for part in parts:
        if part in ('.', ''):
            continue
        if part == '..':
            cur = os.path.dirname(cur)
            continue
        try:
            names = os.listdir(cur)
        except OSError:
            return None
        if part not in names:
            real = [n for n in names if n.lower() == part.lower()]
            return (part, real[0]) if real else None
        cur = os.path.join(cur, part)
    return None


def check(value, base_dir, src_file, line, kind):
    if value.strip() == '':
        empty.append((src_file, line, kind))
        return
    if is_external(value):
        return
    path = clean(value)
    if not path:
        return
    if path.startswith('/'):
        target = os.path.join(ROOT, path.lstrip('/'))
    else:
        target = os.path.normpath(os.path.join(base_dir, path))
    where = '%s:%d' % (rel(src_file), line)
    if not os.path.exists(target):
        missing.append((where, value))
        return
    bad = case_check(target)
    if bad:
        case_bad.append((where, value, bad))


def line_of(text, idx):
    return text.count('\n', 0, idx) + 1


def scan_css(text, base_dir, src_file, offset_text=None, offset=0):
    for m in CSS_URL_RE.finditer(text):
        ln = line_of(offset_text, offset + m.start()) if offset_text else line_of(text, m.start())
        check(m.group(2), base_dir, src_file, ln, 'url()')


def js_paths(text):
    """Yield (index, string) for quoted strings that look like local file paths."""
    for m in JS_STR_RE.finditer(text):
        s = m.group(2)
        if is_external(s) or ' + ' in s or '<' in s:
            continue
        # Skip string fragments glued at runtime: "'.jpg'" or "-thumb.jpg".
        end = m.end()
        after = text[end:end + 3].lstrip()
        before = text[max(0, m.start() - 3):m.start()].rstrip()
        if after.startswith('+') or before.endswith('+'):
            continue
        if not EXT_RE.search(s) or s.startswith('.') or '\n' in s:
            continue
        # A bare image name ("2.png") in JS is joined to a folder at runtime
        # (e.g. `loewe/${name}`), so it can't be resolved on its own. Bare page,
        # style and script names ("loewe.html") are real links and are kept.
        if '/' not in s and not re.search(r'\.(html?|css|js)$', s, re.I):
            continue
        yield m.start(), s


def walk():
    for dirpath, dirnames, filenames in os.walk(ROOT):
        r = os.path.relpath(dirpath, ROOT)
        rp = '' if r == '.' else r.replace(os.sep, '/') + '/'
        dirnames[:] = [d for d in dirnames
                       if d not in SKIP_DIRS
                       and not ((rp + d + '/').startswith(SKIP_PREFIXES)
                                and not (rp + d + '/').startswith(KEEP_PREFIXES)
                                and not any(k.startswith(rp + d + '/') for k in KEEP_PREFIXES))]
        for f in filenames:
            if f.lower().endswith(('.html', '.htm', '.css', '.js')):
                yield os.path.join(dirpath, f)


def main():
    quiet = '--quiet' in sys.argv
    files = sorted(walk())
    pages_for_script = {}   # abs js path -> [page dirs]
    counted = 0

    for f in files:
        if not f.lower().endswith(('.html', '.htm')):
            continue
        counted += 1
        raw = open(f, encoding='utf-8', errors='replace').read()
        text = COMMENT_RE.sub(lambda m: '\n' * m.group(0).count('\n'), raw)
        d = os.path.dirname(f)
        for m in ATTR_RE.finditer(text):
            attr, val = m.group(1).lower(), m.group(3)
            ln = line_of(text, m.start())
            if attr == 'srcset':
                for part in val.split(','):
                    check(part.strip().split(' ')[0], d, f, ln, attr)
            else:
                check(val, d, f, ln, attr)
        for m in OG_RE.finditer(text):
            check(m.group(1), d, f, line_of(text, m.start()), 'og:image')
        for m in STYLE_BLOCK_RE.finditer(text):
            scan_css(m.group(1), d, f, text, m.start(1))
        for m in STYLE_ATTR_RE.finditer(text):
            scan_css(m.group(2), d, f, text, m.start(2))
        for m in SCRIPT_BLOCK_RE.finditer(text):
            for i, s in js_paths(m.group(1)):
                check(s, d, f, line_of(text, m.start(1) + i), 'js')
        for m in SCRIPT_SRC_RE.finditer(text):
            if is_external(m.group(1)):
                continue
            js = os.path.normpath(os.path.join(d, clean(m.group(1))))
            pages_for_script.setdefault(js, []).append(d)

    for f in files:
        low = f.lower()
        if low.endswith('.css'):
            counted += 1
            scan_css(open(f, encoding='utf-8', errors='replace').read(), os.path.dirname(f), f)
        elif low.endswith('.js'):
            counted += 1
            text = open(f, encoding='utf-8', errors='replace').read()
            bases = sorted(set(pages_for_script.get(os.path.normpath(f), [])))
            if not bases:
                continue   # script not loaded by any page: nothing to resolve against
            for i, s in js_paths(text):
                for b in bases:
                    check(s, b, f, line_of(text, i), 'js')

    def dedupe(items):
        seen, out = set(), []
        for it in items:
            k = repr(it)
            if k not in seen:
                seen.add(k)
                out.append(it)
        return out

    m, c, e = dedupe(missing), dedupe(case_bad), dedupe(empty)
    if not quiet:
        if m:
            print('\nMISSING FILES (%d)' % len(m))
            for where, v in m:
                print('  %-48s %s' % (where, v))
        if c:
            print('\nCASE MISMATCHES (%d)  works on macOS, breaks on GitHub Pages' % len(c))
            for where, v, (wrote, real) in c:
                print('  %-48s %s   ("%s" is "%s" on disk)' % (where, v, wrote, real))
        if e:
            print('\nEMPTY VALUES (%d)  info only, often filled in by JS' % len(e))
            for f, ln, kind in e:
                print('  %s:%d  %s=""' % (rel(f), ln, kind))
    print('\nChecked %d files: %d missing, %d case mismatches, %d empty (info).'
          % (counted, len(m), len(c), len(e)))
    sys.exit(1 if (m or c) else 0)


if __name__ == '__main__':
    main()
