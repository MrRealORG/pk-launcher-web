import { $, $$, swapMood, reduced } from '../shared';
import '../inner.css';
import './themes.css';

const B = import.meta.env.BASE_URL;
const list = $('#themeList')!;
const btns = $$<HTMLButtonElement>('button', list);
const stageImg = $('#stageImg')!;
const nameEl = $('#stageName')!;
const lineEl = $('#stageLine')!;
const cap = $('#stageCap')!;

function pictureFor(shot: string, alt: string) {
  const set = (ext: string) => `${B}img/${shot}-760.${ext} 760w, ${B}img/${shot}-1440.${ext} 1440w`;
  const p = document.createElement('picture');
  p.innerHTML = `<source type="image/avif" srcset="${set('avif')}" sizes="(max-width: 900px) 100vw, 62vw"><source type="image/webp" srcset="${set('webp')}" sizes="(max-width: 900px) 100vw, 62vw"><img src="${B}img/${shot}-1440.webp" alt="" width="1440" height="900" decoding="async">`;
  p.querySelector('img')!.alt = alt;
  return p;
}

function choose(b: HTMLButtonElement, focus = false) {
  if (b.getAttribute('aria-checked') === 'true') return;
  btns.forEach((x) => { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; });
  if (focus) b.focus();
  const d = b.dataset;
  const next = pictureFor(d.shot!, `${d.name} theme in PK Launcher`);
  const img = next.querySelector('img')!;
  const swap = () => swapMood(d.t!, () => {
    stageImg.querySelectorAll('.old').forEach((o) => o.remove());
    const cur = stageImg.querySelector('picture');
    if (cur) { cur.classList.remove('new'); cur.classList.add('old'); setTimeout(() => cur.remove(), 520); }
    next.classList.add('new'); stageImg.appendChild(next);
    nameEl.textContent = d.name!; lineEl.textContent = d.line!;
    cap.textContent = d.soon ? `Theme Store · ${d.soon} · coming soon` : `In the launcher${'anim' in d ? ' · Animated' : ''}`;
    weather.set(d.fx || 'none');
    try { sessionStorage.setItem('pk.theme', d.t!); } catch { /* ignore */ }
  });
  if (img.complete) swap(); else { img.decode().then(swap, swap); }
}
btns.forEach((b, i) => {
  b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1;
  b.addEventListener('click', () => choose(b));
  b.addEventListener('keydown', (e) => {
    const k = e.key; let j = -1;
    if (k === 'ArrowDown' || k === 'ArrowRight') j = (i + 1) % btns.length;
    if (k === 'ArrowUp' || k === 'ArrowLeft') j = (i - 1 + btns.length) % btns.length;
    if (j >= 0) { e.preventDefault(); choose(btns[j], true); btns[j].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  });
});

/* ---- weather: a tiny pixel canvas like the launcher's scenes ---- */
type P = { x: number; y: number; vx: number; vy: number; s: number; a: number; k: number };
const weather = (() => {
  const c = $<HTMLCanvasElement>('#weather')!;
  const ctx = c.getContext('2d')!;
  let fx = 'bats', parts: P[] = [], running = false, last = 0, W = 0, H = 0, raf = 0, t = 0;
  let col = { a: '#fff', b: '#fff', i: '#fff' };
  const T = 4; // texel size
  const size = () => { W = Math.ceil(innerWidth / T); H = Math.ceil(innerHeight / T); c.width = W; c.height = H; };
  const colors = () => { const s = getComputedStyle(document.documentElement); col = { a: s.getPropertyValue('--acc').trim(), b: s.getPropertyValue('--acc2').trim(), i: s.getPropertyValue('--ink').trim() }; };
  const R = Math.random;
  const spawn = (init = false): P => {
    switch (fx) {
      case 'rain': return { x: R() * (W + 40), y: init ? R() * H : -5, vx: -0.6, vy: 3 + R() * 1.5, s: 1, a: 0.5 + R() * 0.4, k: R() < 0.3 ? 1 : 0 };
      case 'snow': return { x: R() * (W + 60), y: init ? R() * H : -2, vx: -0.4 - R() * 0.5, vy: 0.3 + R() * 0.5, s: R() < 0.2 ? 2 : 1, a: 0.6 + R() * 0.4, k: 2 };
      case 'embers': case 'motes': case 'bubbles': return { x: R() * W, y: init ? R() * H : H + 2, vx: (R() - 0.5) * 0.3, vy: -(0.25 + R() * 0.6), s: R() < 0.25 ? 2 : 1, a: 0.5 + R() * 0.5, k: R() < 0.5 ? 0 : 1 };
      case 'drips': return { x: Math.floor(R() * W), y: init ? R() * H : -2, vx: 0, vy: 0.8 + R() * 1.2, s: 1, a: 0.7, k: R() < 0.7 ? 1 : 0 };
      case 'dust': return { x: init ? R() * W : -2, y: R() * H, vx: 0.4 + R() * 0.5, vy: (R() - 0.5) * 0.1, s: 1, a: 0.3 + R() * 0.4, k: 1 };
      case 'bats': return { x: init ? R() * W : -6, y: R() * H * 0.6, vx: 0.5 + R() * 0.5, vy: 0, s: 1, a: 1, k: Math.floor(R() * 10) };
      default: return { x: R() * W, y: R() * H, vx: 0, vy: 0, s: R() < 0.15 ? 2 : 1, a: R(), k: R() * 6.28 }; // stars / grid
    }
  };
  const count = () => ({ rain: 140, snow: 160, embers: 70, motes: 60, bubbles: 50, drips: 40, dust: 60, bats: 9, stars: 120, grid: 120, none: 0 } as Record<string, number>)[fx] ?? 0;
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    t += 1;
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy;
      if (fx === 'snow') p.x += Math.sin((t + p.y) * 0.03) * 0.15;
      if (fx === 'embers' || fx === 'motes') p.x += Math.sin((t + p.y * 3) * 0.04) * 0.2;
      const out = p.y > H + 6 || p.y < -8 || p.x < -10 || p.x > W + 70;
      if (out) Object.assign(p, spawn());
      let a = p.a;
      if (fx === 'stars' || fx === 'grid') a = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.03 + p.k));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.k === 1 ? col.b : p.k === 2 ? col.i : col.a;
      const x = Math.round(p.x), y = Math.round(p.y);
      if (fx === 'rain') { ctx.fillRect(x, y, 1, 3); continue; }
      if (fx === 'bats') { ctx.fillStyle = '#05030A'; ctx.globalAlpha = 0.85; const up = ((t >> 2) + p.k) % 2; ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x - 1, y + up, 2, 1); ctx.fillRect(x + 2, y + up, 2, 1); continue; }
      if (fx === 'bubbles') { ctx.globalAlpha = a * 0.6; ctx.fillRect(x, y, 2, 1); ctx.fillRect(x, y + 1, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); continue; }
      ctx.fillRect(x, y, p.s, p.s);
    }
    ctx.globalAlpha = 1;
  };
  const loop = (now: number) => { if (!running) return; raf = requestAnimationFrame(loop); if (now - last < 1000 / 20) return; last = now; draw(); };
  const start = () => { if (running || reduced() || document.hidden || fx === 'none') return; running = true; raf = requestAnimationFrame(loop); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  const set = (f: string) => { fx = f; colors(); parts = Array.from({ length: count() }, () => spawn(true)); if (fx === 'none') { stop(); ctx.clearRect(0, 0, W, H); } else if (reduced()) draw(); else start(); };
  size(); addEventListener('resize', () => { size(); if (reduced()) draw(); });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  return { set };
})();
weather.set('bats');

// remember the last theme within the session
try {
  const saved = sessionStorage.getItem('pk.theme');
  const b = saved && btns.find((x) => x.dataset.t === saved);
  if (b) { document.documentElement.dataset.mood = saved!; choose(b); }
} catch { /* ignore */ }
