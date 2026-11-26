// v3 screenshots + checks. node scripts/shots3.cjs [mode]   env URL=base (default local preview) OUT=dir
// Needs playwright from /workspace/work/pw (NODE_PATH) and PLAYWRIGHT_BROWSERS_PATH.
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');
// The sandbox browser can't use the outbound proxy and reach localhost at once, so outside skin requests are fetched with curl.
async function routeSkins(ctx) { await ctx.route(/minotar\.net|mc-heads\.net/, (route) => { try { const body = execFileSync('curl', ['-sf', route.request().url()]); route.fulfill({ status: 200, body, headers: { 'content-type': 'image/png', 'access-control-allow-origin': '*' } }); } catch { route.fulfill({ status: 404, body: '' }); } }); }
const BASE = process.env.URL || 'http://localhost:4173/pk-launcher-web/';
const OUT = (process.env.OUT || '/workspace/work/pk-plan/web-v3-shots').replace(/\/$/, '') + '/';
const mode = process.argv[2] || 'shots';
function proxy() { const s = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY; if (!s) return undefined; const u = new URL(s); return { server: `${u.protocol}//${u.host}`, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password), bypass: 'localhost,127.0.0.1' }; }
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
  const report = {};
  if (mode === 'poster') {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    pg.on('console', (m) => console.log('console', m.type(), m.text()));
    await pg.goto(BASE + '?poster', { waitUntil: 'load' });
    await pg.evaluate(() => document.querySelector('#player').scrollIntoView());
    await pg.waitForFunction(() => document.querySelector('.me__stage')?.classList.contains('gl-on'), null, { timeout: 20000 });
    await pg.evaluate(() => { const s = document.querySelector('.me__stage'); s.style.width = '560px'; s.style.maxWidth = '560px'; s.style.height = '700px'; document.querySelector('.me__floor').style.display = 'none'; document.documentElement.style.background = 'transparent'; document.body.style.background = 'transparent'; document.body.style.visibility = 'hidden'; document.querySelector('#meGl').style.visibility = 'visible'; document.querySelectorAll('section').forEach((x) => (x.style.background = 'transparent')); });
    await pg.waitForTimeout(800);
    await pg.locator('#meGl').screenshot({ path: OUT + 'player-poster.png', omitBackground: true });
    await b.close(); return;
  }
  const pages = { home: '', download: 'download/', account: 'account/', settings: 'account/settings/', profile: 'u/?name=Notch', app: 'app/', features: 'features/' };
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  for (const k of Object.keys(pages)) if (only && !only.includes(k)) delete pages[k];
  for (const kind of (process.env.KIND || 'desktop,mobile').split(',')) {
    const mob = kind === 'mobile';
    const ctx = await b.newContext({ viewport: mob ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: mob ? 2 : 1, isMobile: mob, hasTouch: mob,
      userAgent: mob ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
    if (!process.env.URL || true) await routeSkins(ctx);
    for (const [id, path] of Object.entries(pages)) {
      const pg = await ctx.newPage(); const errs = [];
      pg.on('pageerror', (e) => errs.push(String(e)));
      pg.on('console', (m) => { if (m.type() === 'error') errs.push('console:' + m.text()); });
      const resp = await pg.goto(BASE + path, { waitUntil: 'load' });
      await pg.waitForTimeout(2000);
      await pg.screenshot({ path: `${OUT}${kind}-${id}-top.png` });
      const r = { status: resp && resp.status() };
      if (id === 'home') {
        await pg.evaluate(() => document.querySelector('#player').scrollIntoView({ block: 'start' }));
        await pg.waitForTimeout(400);
        try { await pg.waitForFunction(() => document.querySelector('.me__stage').classList.contains('gl-on'), null, { timeout: 15000 }); r.player = 'webgl'; } catch { r.player = 'poster'; }
        await pg.click('[data-move="sixseven"]').catch(() => {});
        await pg.waitForTimeout(900);
        await pg.screenshot({ path: `${OUT}${kind}-home-player.png` });
        // skin by name
        await pg.fill('#skinName', 'Notch'); await pg.click('#skinForm button');
        await pg.waitForTimeout(3500);
        r.skinMsg = await pg.textContent('#skinMsg');
        await pg.screenshot({ path: `${OUT}${kind}-home-player-skin.png` });
        r.cta = await pg.textContent('[data-os-label]');
        r.meta = await pg.textContent('[data-os-meta]');
      }
      if (id === 'account') {
        r.disabled = await pg.evaluate(() => document.querySelector('[data-acc-fs]').disabled);
        r.robots = await pg.evaluate(() => document.querySelector('meta[name=robots]')?.content || null);
      }
      // reveal everything, full page
      const h = await pg.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < h; y += 600) { await pg.evaluate((y) => scrollTo(0, y), y); await pg.waitForTimeout(80); }
      await pg.evaluate(() => { document.querySelectorAll('.rv,.rv-l').forEach((e) => e.classList.add('in')); const w = document.querySelector('#world'); if (w) w.style.height = '100vh'; });
      await pg.waitForTimeout(700);
      await pg.screenshot({ path: `${OUT}${kind}-${id}-full.png`, fullPage: true });
      r.overflow = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      r.errors = errs.slice(0, 5);
      report[`${kind}-${id}`] = r;
      await pg.close();
    }
    // preview mode: forms enabled against stub
    if (!mob && (!only || only.includes('account'))) {
      const pg = await ctx.newPage();
      await pg.goto(BASE + 'account/?accounts=preview#signup', { waitUntil: 'load' });
      await pg.fill('#sName', 'Ahmad_Test'); await pg.fill('#sEmail', 'a@b.co'); await pg.fill('#sPass', 'longenough1');
      await pg.waitForTimeout(500);
      await pg.click('#p-signup button[type=submit]'); await pg.waitForTimeout(400);
      report.previewSignup = { name: await pg.inputValue('#sName'), hint: await pg.textContent('#sNameHint'), msg: await pg.textContent('#p-signup .acc__msg') };
      await pg.screenshot({ path: `${OUT}desktop-account-preview.png` });
      await pg.close();
    }
    await ctx.close();
  }
  await b.close();
  fs.writeFileSync(OUT + `report-${process.env.KIND || 'all'}-${process.env.ONLY || 'all'}.json`, JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1));
})();
