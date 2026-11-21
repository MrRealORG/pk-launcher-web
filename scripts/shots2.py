# Screenshots of the built v2 site (served under /pk-launcher-web/) with Playwright.
# Usage: python3 scripts/shots2.py [page ids...]   env OUT=dir  KIND=desktop,mobile  URL=https://... (live)
import sys, os, threading, http.server, functools, json
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..')
OUT = os.environ.get('OUT', '/workspace/work/sites/shots/pk-web-v2').rstrip('/') + '/'; os.makedirs(OUT, exist_ok=True)
PAGES = {'home': '', 'features': 'features/', 'rust': 'rust-edition/', 'themes': 'themes/', 'multiplayer': 'multiplayer/', 'ai': 'ai/',
         'mobile': 'mobile/', 'download': 'download/', 'changelog': 'changelog/', 'docs': 'docs/', 'bug': 'report-a-bug/', '404': 'nope/'}
want = sys.argv[1:] or list(PAGES)
base = os.environ.get('URL')
if not base:
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def translate_path(self, path):
            p = path.split('?')[0]
            if p.startswith('/pk-launcher-web'): p = p[len('/pk-launcher-web'):] or '/'
            full = os.path.join(ROOT, 'dist', p.lstrip('/'))
            if os.path.isdir(full): full = os.path.join(full, 'index.html')
            if not os.path.exists(full): self._nf = True; return os.path.join(ROOT, 'dist', '404.html')
            return full
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8822), functools.partial(H, directory=os.path.join(ROOT, 'dist')))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = 'http://127.0.0.1:8822/pk-launcher-web/'
kinds = os.environ.get('KIND', 'desktop,mobile').split(',')
FULL = os.environ.get('FULL', '1') == '1'
report = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for kind in kinds:
        mob = kind == 'mobile'
        ctx = b.new_context(viewport={'width': 390, 'height': 844} if mob else {'width': 1440, 'height': 900}, device_scale_factor=2 if mob else 1,
                            is_mobile=mob, has_touch=mob,
                            user_agent=('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' if mob else
                                        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'))
        for pid in want:
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append('console:' + m.text) if m.type in ('error', 'warning') else None)
            pg.goto(base + PAGES[pid], wait_until='load'); pg.wait_for_timeout(1800)
            pg.screenshot(path=f'{OUT}{kind}-{pid}-top.png')
            if pid == 'home':
                H = pg.evaluate('document.querySelector("#world").offsetHeight - innerHeight')
                for i, f in enumerate([0.25, 0.5, 0.75, 1.0]):
                    pg.evaluate(f'window.scrollTo(0,{int(H*f)})'); pg.wait_for_timeout(2200)
                    pg.screenshot(path=f'{OUT}{kind}-home-beat{i+1}.png')
            # trigger reveals, then full page
            hgt = pg.evaluate('document.documentElement.scrollHeight')
            y = 0
            while y < hgt:
                pg.evaluate(f'window.scrollTo(0,{y})'); pg.wait_for_timeout(120); y += 500
            pg.evaluate('document.querySelectorAll(".rv,.rv-l").forEach(e=>e.classList.add("in"));document.querySelectorAll(".rule").forEach(e=>e.classList.add("lit"))')
            pg.wait_for_timeout(900)
            if FULL:
                if pid == 'home':
                    pg.evaluate('document.querySelector("#world").style.height="100vh"')
                    pg.wait_for_timeout(300)
                pg.screenshot(path=f'{OUT}{kind}-{pid}-full.png', full_page=True)
            ow = pg.evaluate('document.documentElement.scrollWidth - innerWidth')
            report[f'{kind}-{pid}'] = {'overflow': ow, 'errors': errs[:6]}
            pg.close()
        ctx.close()
    b.close()
print(json.dumps(report, indent=1))
