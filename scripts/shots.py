# Screenshots of the built site with Playwright. Usage: python3 scripts/shots.py [url]
# OUT env: output dir (default ./shots/). PRE env: filename prefix.
import sys, threading, http.server, functools, os
from playwright.sync_api import sync_playwright
OUT=os.environ.get('OUT','shots/').rstrip('/')+'/'; os.makedirs(OUT,exist_ok=True)
DIST=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','dist')
url=sys.argv[1] if len(sys.argv)>1 else None
if not url:
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*a): pass
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',8811),functools.partial(Q,directory=DIST))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    url='http://127.0.0.1:8811/'
pre=os.environ.get('PRE','')
only=os.environ.get('ONLY','desktop,mobile').split(',')
def scroll_to(pg,sel,off=0):
    pg.evaluate(f"(()=>{{const el=document.querySelector('{sel}');window.scrollTo({{top:el.getBoundingClientRect().top+scrollY+{off},behavior:'instant'}})}})()")
    pg.wait_for_timeout(1400)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-dev-shm-usage','--disable-gpu'])
    for kind,vp,mob in [('desktop',{'width':1440,'height':900},False),('mobile',{'width':390,'height':844},True)]:
        if kind not in only: continue
        ctx=b.new_context(viewport=vp,device_scale_factor=2 if mob else 1,is_mobile=mob,has_touch=mob,
            user_agent=None if not mob else 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')
        pg=ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.on('console',lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
        pg.goto(url,wait_until='domcontentloaded'); pg.wait_for_timeout(1000)
        pg.screenshot(path=f'{OUT}{pre}{kind}-loader.png')
        pg.wait_for_timeout(3600)
        pg.screenshot(path=f'{OUT}{pre}{kind}-hero.png')
        for name,sel,off in [('stats','.stats',-120),('features','#features',0),('feature-2','.feat--flip',-80),('bento','.bento',-80),('rust','#rust',0),('download','#download',0),('changelog','#changelog',0),('faq','#faq',0),('footer','.footer',-300)]:
            scroll_to(pg,sel,off); pg.screenshot(path=f'{OUT}{pre}{kind}-{name}.png')
        scroll_to(pg,'.rust__copy',-60); pg.click('.seg button[data-ed="rust"]'); pg.wait_for_timeout(1400); pg.screenshot(path=f'{OUT}{pre}{kind}-rust-on.png')
        pg.evaluate("(()=>{const t=document.querySelector('#themes');window.scrollTo({top:t.offsetTop+(t.offsetHeight-innerHeight)*0.45,behavior:'instant'})})()"); pg.wait_for_timeout(1500)
        pg.screenshot(path=f'{OUT}{pre}{kind}-themes.png')
        scroll_to(pg,'#gallery',0); pg.screenshot(path=f'{OUT}{pre}{kind}-gallery.png')
        ow=pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        wide=pg.evaluate("[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1&&!e.closest('.themes__viewport,.marquee,.hero')}).slice(0,8).map(e=>e.tagName+'.'+e.className)")
        print(kind,'horizontal overflow px:',ow,'| wide:',wide,'| errors:',errs)
        ctx.close()
    b.close()
