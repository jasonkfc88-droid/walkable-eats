"""Gives every CSS and JavaScript file a fresh version number in index.html.

Why: GitHub Pages tells browsers to keep files for 10 minutes. Without a version
number, a phone could keep some old files and fetch some new ones after an update,
which can break the app. The version makes the browser fetch a matching set.

How: the import map tells the browser "when any file asks for js/app.js, fetch
js/app.js?v=NUMBER instead". Run this before every commit:  python tools/stamp_version.py
"""
import json, re, time, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
version = time.strftime('%Y%m%d%H%M%S')
modules = sorted(p.name for p in (root / 'js').glob('*.js'))
imports = {f'./js/{m}': f'./js/{m}?v={version}' for m in modules}
block = ('<!-- VERSION START (written by tools/stamp_version.py, do not edit by hand) -->\n'
         f'<script type="importmap">{json.dumps({"imports": imports}, indent=1)}</script>\n'
         f'<link rel="stylesheet" href="css/styles.css?v={version}">\n'
         '<!-- VERSION END -->')

html = (root / 'index.html').read_text()
if '<!-- VERSION START' in html:
    html = re.sub(r'<!-- VERSION START.*?<!-- VERSION END -->', block, html, flags=re.S)
else:
    html = html.replace('<link rel="stylesheet" href="css/styles.css">', block)
html = re.sub(r'<script type="module" src="js/app\.js(\?v=\d+)?"></script>',
              f'<script type="module" src="js/app.js?v={version}"></script>', html)
(root / 'index.html').write_text(html)
print('Stamped version', version)
