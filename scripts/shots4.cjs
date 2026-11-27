// v4 screenshots + checks. node scripts/shots4.cjs   env URL=base OUT=dir STATE=live|mock KIND=desktop,mobile ONLY=home,board
// STATE=live: API calls go to the real pk-api (forwarded with curl, the sandbox browser can't use the proxy + localhost at once).
// STATE=mock: signed in as a test user, API answers from fixtures below (to see filled boards/profiles before the backend ships them).
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');
const BASE = process.env.URL || 'http://localhost:4173/pk-launcher-web/';
const OUT = (process.env.OUT || '/workspace/work/pk-plan/web-shots/v4').replace(/\/$/, '') + '/';
const STATE = process.env.STATE || 'live';
fs.mkdirSync(OUT, { recursive: true });
const API = 'https://pk-api.pklauncher.workers.dev';
const cors = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };

const skin = (n) => `https://minotar.net/skin/${n}`;
const ME = { id: 'u_test', username: 'PKOwner', mcUuid: null, mcName: null, skinUrl: skin('jeb_'), email: 'owner@example.com', emailVerified: false, hasPassword: true,
  createdAt: 1764000000, usernameChangedAt: null, usernameChangeAvailableAt: null, role: 'owner', minecraft: [] };
const names = [['PKOwner', 'owner', 'jeb_'], ['Blaze_King', 'admin', 'Notch'], ['MossyMira', 'creator', 'Dinnerbone'], ['ByteRunner', 'mod', 'Grumm'], ['Zed_42', 'member', 'Technoblade'],
  ['NightOwl', 'member', 'Dream'], ['Kara_PK', 'creator', 'Sapnap'], ['Pixelsmith', 'member', 'xisuma'], ['Lumen', 'member', 'Mumbo'], ['Rook7', 'mod', 'Grian'],
  ['AnvilAhmed', 'member', 'Ph1LzA'], ['QuietTNT', 'member', 'TommyInnit']];
const board = (b) => ({ board: b, entries: names.map(([u, role, s], i) => ({ rank: i + 1, username: u, role, level: 60 - i * 4, value: b === 'level' ? 60 - i * 4 : b === 'playtime' ? (420 - i * 31) * 3600 + 1800 : 980 - i * 70, skinUrl: skin(s) })),
  me: { rank: 1, username: 'PKOwner', role: 'owner', level: 60, value: 60, skinUrl: skin('jeb_') } });
const profile = { username: 'PKOwner', role: 'owner', level: 60, seasonLevel: 14, createdAt: 1764000000, skinUrl: skin('jeb_'), badges: ['badge:founder', 'veteran', { id: 'recruiter', label: 'Recruiter' }],
  stats: { playtimeSec: 1512000, worldsCreated: 37, modsInstalled: 212, partiesHosted: 18 } };

function curlForward(route) {
  const req = route.request();
  const args = ['-s', '-i', '-X', req.method(), req.url(), '-H', 'Origin: https://mrrealorg.github.io'];
  for (const [k, v] of Object.entries(req.headers())) if (/^(authorization|content-type|x-pk-client)$/i.test(k)) args.push('-H', `${k}: ${v}`);
  if (req.postData()) args.push('--data-raw', req.postData());
  try {
    const out = execFileSync('curl', args).toString();
    const parts = out.split(/\r?\n\r?\n/); let i = 0; while (/^HTTP\/\S+ (1\d\d|200 Connection)/.test(parts[i])) i++;
    const status = Number((parts[i].match(/^HTTP\/\S+ (\d+)/) || [])[1] || 502);
    route.fulfill({ status, body: parts.slice(i + 1).join('\n\n'), headers: cors });
  } catch (e) { route.fulfill({ status: 502, body: '{}', headers: cors }); }
}
function mock(route) {
  const u = new URL(route.request().url());
  const j = (status, body) => route.fulfill({ status, body: JSON.stringify(body), headers: cors });
  if (u.pathname === '/v1/me') return j(200, ME);
  if (u.pathname === '/v1/leaderboard') return j(200, board(u.searchParams.get('board') || 'level'));
  if (u.pathname.startsWith('/v1/u/')) { const n = decodeURIComponent(u.pathname.split('/')[3]); return n.toLowerCase() === 'nobody_here' ? j(404, { error: { code: 'not_found', message: 'No such player' } }) : j(200, { ...profile, username: n, role: names.find((x) => x[0].toLowerCase() === n.toLowerCase())?.[1] || 'member' }); }
  return j(404, { error: { code: 'not_found', message: 'No such endpoint' } });
}
async function routes(ctx) {
  await ctx.route(/minotar\.net/, (route) => { try { const body = execFileSync('curl', ['-sf', route.request().url()]); route.fulfill({ status: 200, body, headers: { 'content-type': 'image/png', 'access-control-allow-origin': '*' } }); } catch { route.fulfill({ status: 404, body: '' }); } });
  await ctx.route((url) => url.href.startsWith(API), STATE === 'mock' ? mock : curlForward);
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || require('os').homedir() + '/.cache/ms-playwright/chromium-1248/chrome-linux-arm64/chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
  const report = {};
  let pages = { home: '', about: 'about/', signin: 'signin/', signup: 'signup/', play: 'play/', board: 'leaderboard/', me: 'me/', profile: 'u/?name=PKOwner' };
  if (STATE === 'mock') pages = { ...pages, missing: 'u/?name=nobody_here', boardPlay: 'leaderboard/#playtime' };
  delete (STATE === 'mock' ? pages : {}).signin; if (STATE === 'mock') delete pages.signup;
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  for (const k of Object.keys(pages)) if (only && !only.includes(k)) delete pages[k];
  for (const kind of (process.env.KIND || 'desktop,mobile').split(',')) {
    const mob = kind === 'mobile';
    const ctx = await b.newContext({ viewport: mob ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: mob ? 2 : 1, isMobile: mob, hasTouch: mob });
    await routes(ctx);
    if (STATE === 'mock') await ctx.addInitScript((me) => { localStorage.setItem('pk.session', JSON.stringify({ token: 't', expiresAt: Math.floor(Date.now() / 1000) + 86400, user: me })); }, ME);
    for (const [id, path] of Object.entries(pages)) {
      const pg = await ctx.newPage(); const errs = [];
      pg.on('pageerror', (e) => errs.push(String(e)));
      pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console:' + m.text()); });
      const resp = await pg.goto(BASE + path, { waitUntil: 'load' });
      await pg.waitForTimeout(2600);
      const tag = `${kind}-${STATE}-${id}`;
      await pg.screenshot({ path: `${OUT}${tag}-top.png` });
      const h = await pg.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < h; y += 700) { await pg.evaluate((y) => scrollTo(0, y), y); await pg.waitForTimeout(60); }
      await pg.evaluate(() => { document.querySelectorAll('.rv,.rv-l').forEach((e) => e.classList.add('in')); const w = document.querySelector('#world'); if (w) w.style.height = '100vh'; scrollTo(0, 0); });
      await pg.waitForTimeout(600);
      await pg.screenshot({ path: `${OUT}${tag}-full.png`, fullPage: true });
      report[tag] = { status: resp && resp.status(), url: pg.url().replace(BASE, '/'), overflow: await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        robots: await pg.evaluate(() => document.querySelector('meta[name=robots]')?.content || null), gl: await pg.evaluate(() => !!document.querySelector('.gl-on')), errors: errs.slice(0, 5) };
      await pg.close();
    }
    await ctx.close();
  }
  await b.close();
  fs.writeFileSync(OUT + `report-${STATE}-${process.env.KIND || 'all'}.json`, JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1));
})();
