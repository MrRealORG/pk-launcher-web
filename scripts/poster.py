# Renders the home world's static poster(s) and a transparent island cut-out from the built site.
import os, threading, http.server, functools
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
IMG = os.path.join(ROOT, 'public', 'img')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, path):
        p = path.split('?')[0]
        if p.startswith('/pk-launcher-web'): p = p[len('/pk-launcher-web'):] or '/'
        full = os.path.join(ROOT, 'dist', p.lstrip('/'))
        return os.path.join(full, 'index.html') if os.path.isdir(full) else full
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8824), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
U = 'http://127.0.0.1:8824/pk-launcher-web/'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for name, vp, dpr, q in [('world-poster', (1600, 1000), 1, '?poster'), ('world-poster-m', (390, 844), 2, '?poster'), ('island', (1100, 900), 1, '?poster=cut')]:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, device_scale_factor=dpr)
        pg = ctx.new_page(); pg.goto(U + q, wait_until='load'); pg.wait_for_timeout(3500)
        out = f'/tmp/{name}.png'
        if name == 'island':
            pg.evaluate("document.documentElement.style.background='transparent';document.body.style.background='transparent';document.querySelector('.world').style.background='transparent';document.querySelector('.world__poster').style.display='none'")
            pg.wait_for_timeout(300)
            pg.locator('#gl').screenshot(path=out, omit_background=True)
            im = Image.open(out).convert('RGBA'); im = im.crop(im.getbbox())
            im.save(f'{IMG}/island.webp', quality=88, method=6); im.save(os.path.join(ROOT, 'scripts', 'assets', 'island.png'))
        else:
            pg.screenshot(path=out)
            Image.open(out).convert('RGB').save(f'{IMG}/{name}.webp', quality=78, method=6)
        print(name, Image.open(out).size)
        ctx.close()
    b.close()
