"""Run before every commit:  python tools/stamp_version.py

1. Version numbers. GitHub Pages tells browsers to keep files for 10 minutes, so after an
   update a phone could mix old and new files. The import map below makes the browser fetch
   js/app.js?v=NUMBER and so on, so every update is a fresh, matching set.

2. Security policy (Content Security Policy). A rule in the page that tells the browser which
   sites it may load code from and send data to. Our own small inline scripts are allowed by
   their fingerprint (a sha256 hash), so if anything else were ever injected into the page,
   the browser would refuse to run it. The fingerprints change whenever the scripts change,
   which is why this tool recalculates them.
"""
import base64, hashlib, json, re, time, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
version = time.strftime('%Y%m%d%H%M%S')

# Every outside service the app is allowed to use, and what for
ALLOWED = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'wasm-unsafe-eval'", 'https://maps.googleapis.com', 'https://*.gstatic.com', 'https://gc.zgo.at'],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],   # Google Maps sets styles inline
    'font-src': ['https://fonts.gstatic.com'],
    'img-src': ["'self'", 'data:', 'blob:', 'https://*.googleapis.com', 'https://*.gstatic.com', 'https://*.google.com',
                'https://*.googleusercontent.com', 'https://icons.duckduckgo.com'],
    'connect-src': ["'self'", 'https://*.googleapis.com', 'https://*.google.com', 'https://*.gstatic.com',
                    'https://api.postcodes.io', 'https://valhalla1.openstreetmap.de',
                    'https://overpass-api.de', 'https://overpass.private.coffee', 'https://overpass.kumi.systems',
                    'https://maps.mail.ru', 'https://*.goatcounter.com', 'data:', 'blob:'],
    'worker-src': ['blob:'],
    'frame-src': ['https://*.google.com'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'none'"],
}

html = (root / 'index.html').read_text()

# 1. Import map with version numbers
modules = sorted(p.name for p in (root / 'js').glob('*.js'))
imports = {f'./js/{m}': f'./js/{m}?v={version}' for m in modules}
block = ('<!-- VERSION START (written by tools/stamp_version.py, do not edit by hand) -->\n'
         f'<script type="importmap">{json.dumps({"imports": imports}, indent=1)}</script>\n'
         f'<link rel="stylesheet" href="css/styles.css?v={version}">\n'
         '<!-- VERSION END -->')
if '<!-- VERSION START' in html:
    html = re.sub(r'<!-- VERSION START.*?<!-- VERSION END -->', lambda m: block, html, flags=re.S)
else:
    html = html.replace('<link rel="stylesheet" href="css/styles.css">', block)
html = re.sub(r'<script type="module" src="js/app\.js(\?v=\d+)?"></script>',
              f'<script type="module" src="js/app.js?v={version}"></script>', html)

# 2. Security policy with fingerprints of our own inline scripts
inline = re.findall(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, flags=re.S)
hashes = ["'sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() + "'" for s in inline]
policy = dict(ALLOWED)
policy['script-src'] = ALLOWED['script-src'] + hashes
csp = '; '.join(f'{k} {" ".join(v)}' for k, v in policy.items())
meta = f'<meta http-equiv="Content-Security-Policy" content="{csp}">'
if 'http-equiv="Content-Security-Policy"' in html:
    html = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', lambda m: meta, html)
else:
    html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + meta, 1)

(root / 'index.html').write_text(html)
print('Stamped version', version, 'with', len(hashes), 'inline scripts allowed')
