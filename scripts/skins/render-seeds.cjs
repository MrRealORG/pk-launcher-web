// Renders public/skins/seed/render/*.webp (3/4 front views for the grid) with the site's own player.
// Run `npx vite --port 5330` first, then: node scripts/skins/render-seeds.cjs (CHROMIUM=/usr/bin/chromium), then convert out/*.png to webp (q84).
const { chromium } = require(process.env.PW_PATH || 'playwright');
const fs = require('fs');
const seeds = JSON.parse(fs.readFileSync(require('path').join(__dirname, '../../src/skins/seed.json'), 'utf8'));
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('err', e.message));
  await p.goto('http://127.0.0.1:5330/cosmetics/', { waitUntil: 'load' });
  const out = await p.evaluate(async (seeds) => {
    const { createPlayer } = await import('/src/hero/player.ts');
    const c = document.createElement('canvas');
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', width: '220px', height: '280px' });
    document.body.append(c);
    const pl = await createPlayer(c, { skin: '/skins/seed/' + seeds[0].file, still: true, dprCap: 2, view: { fit: 40, fitW: 26, cy: 15 } });
    const res = {};
    for (const s of seeds) {
      await pl.setSkin('/skins/seed/' + s.file);
      pl.shot(null, 0, 0, 0.02);
      res[s.file] = c.toDataURL('image/png');
    }
    return res;
  }, seeds);
  fs.mkdirSync(require('path').join(__dirname, 'out'), { recursive: true });
  for (const [f, u] of Object.entries(out)) fs.writeFileSync(require('path').join(__dirname, 'out') + '/' + f, Buffer.from(u.split(',')[1], 'base64'));
  console.log(Object.keys(out).length);
  await b.close();
})();
