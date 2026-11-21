# viewport screenshots at scroll fractions: python3 scripts/vp.py page_path kind out_prefix f1 f2 ...
import sys, os, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, path):
        p = path.split('?')[0]
        if p.startswith('/pk-launcher-web'): p = p[len('/pk-launcher-web'):] or '/'
        full = os.path.join(ROOT, 'dist', p.lstrip('/'))
        if os.path.isdir(full): full = os.path.join(full, 'index.html')
        return full if os.path.exists(full) else os.path.join(ROOT, 'dist', '404.html')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8823), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
path, kind, out = sys.argv[1], sys.argv[2], sys.argv[3]
fr = [float(x) for x in sys.argv[4:]]
mob = kind == 'mobile'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844} if mob else {'width': 1440, 'height': 900}, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob)
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8823/pk-launcher-web/' + path, wait_until='load'); pg.wait_for_timeout(1200)
    H_ = pg.evaluate('document.documentElement.scrollHeight - innerHeight')
    for i, f in enumerate(fr):
        y = int(H_ * f); pg.evaluate(f'window.scrollTo(0,{y})'); pg.wait_for_timeout(1300)
        pg.screenshot(path=f'{out}-{i}.png')
    b.close()
