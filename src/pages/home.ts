import { fastGL } from '../gpu';
import { $, $$, reduced, finePointer } from '../shared';
import { paintCTAs, loadRelease } from '../downloads';
import { mcSkin } from '../social/mcskin';
import './home.css';

paintCTAs();
const idle = (cb: () => void) => ((window as Window & { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback || ((f: () => void) => setTimeout(f, 300)))(cb, { timeout: 1500 });
idle(() => loadRelease(() => {}));

const B = import.meta.env.BASE_URL;
const html = document.documentElement;
const params = new URLSearchParams(location.search);
const posterMode = params.has('poster');
if (posterMode) html.classList.add('poster-cap');

/* ================= the world ================= */
const world = $('#world')!;
const canvas = $<HTMLCanvasElement>('#gl')!;
const copy = $('#worldCopy')!;
const beats = $$('.beat');
const ticks = $$('.beatbar i');
const panels = $$('.wp');
const ORDER: Record<string, number> = { house: 1, tree: 2, forge: 3, tower: 4 };
const still = reduced() || posterMode;
if (still) html.classList.add('world-still');

let api: { setProgress(p: number): void; setPointer(x: number, y: number): void; setDay(d: number | null): void; day: number } | null = null;
let progress = 0;
let anchors: Record<string, [number, number, number]> = {};

function hasGL() { return fastGL(); }

function readProgress() {
  if (still) return 0;
  const r = world.getBoundingClientRect();
  const span = r.height - innerHeight;
  return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
}

let lastBeat = -1;
function paintBeats(p: number) {
  const f = p * 4;
  const k = Math.round(f);
  const near = Math.abs(f - k) < 0.38;
  const active = near ? k : -1;
  if (active !== lastBeat) {
    lastBeat = active;
    beats.forEach((b) => b.classList.toggle('on', Number(b.dataset.beat) === active));
    copy.classList.toggle('off', f > 0.45);
  }
  ticks.forEach((t, i) => t.classList.toggle('on', f >= i + 1 - 0.4));
}

const panelState = new Map<HTMLElement, string>();
function placePanels(project: (p: [number, number, number]) => [number, number, number]) {
  const f = progress * 4;
  for (const el of panels) {
    const id = el.dataset.anchor!;
    const a = anchors[id]; if (!a) continue;
    const [x, y, w] = project(a);
    const weight = Math.max(0, 1 - Math.abs(f - ORDER[id]) * 1.7);
    const s = 0.86 + weight * 0.14;
    const op = w > 0 ? weight : 0;
    const key = `${x.toFixed(1)}|${y.toFixed(1)}|${op.toFixed(2)}`;
    if (panelState.get(el) === key) continue;
    panelState.set(el, key);
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${s.toFixed(3)})`;
    el.style.opacity = op.toFixed(3);
    el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
  }
}

/* the trailer screen in the world: a button laid over it, opens the full trailer */
const tv = $<HTMLButtonElement>('#worldTv')!;
let tvCorners: () => [number, number, number][] = () => [];
let tvKey = '';
function placeTv(project: (p: [number, number, number]) => [number, number, number]) {
  const cs = tvCorners(); if (!cs.length) return;
  const q = cs.map(project);
  const front = q.every((p) => p[2] > 0) && ((q[1][0] - q[0][0]) * (q[3][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[3][0] - q[0][0])) < 0;
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const on = front && progress < 0.12 && x1 - x0 > 40 && x0 > -20 && x1 < innerWidth + 20 && y0 > 40;
  const key = on ? `${x0.toFixed(0)}|${y0.toFixed(0)}|${(x1 - x0).toFixed(0)}|${(y1 - y0).toFixed(0)}` : 'off';
  if (key === tvKey) return; tvKey = key;
  tv.classList.toggle('on', on);
  if (on) Object.assign(tv.style, { transform: `translate3d(${x0.toFixed(0)}px, ${y0.toFixed(0)}px, 0)`, width: `${(x1 - x0).toFixed(0)}px`, height: `${(y1 - y0).toFixed(0)}px` });
}
const tvd = $<HTMLDialogElement>('#tvDialog')!;
const tvv = $<HTMLVideoElement>('video', tvd)!;
tv.addEventListener('click', () => {
  if (!tvv.src) tvv.src = `${B}video/trailer-720.mp4`;
  if (typeof tvd.showModal === 'function') tvd.showModal(); else tvd.setAttribute('open', '');
  tvv.currentTime = 0; tvv.play().catch(() => {});
});
tvd.addEventListener('close', () => tvv.pause());
tvd.addEventListener('click', (e) => { if (e.target === tvd) tvd.close(); });
$('.tvd__x', tvd)!.addEventListener('click', () => tvd.close());

async function bootWorld() {
  if (!hasGL()) { html.classList.add('no-gl'); return; }
  try {
    const mod = await import('../world/voxel');
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    let video: HTMLVideoElement | undefined;
    if (!still && !saveData) {
      // muted, looping, inline; only fetched once the world boots, paused whenever the world is off screen
      video = document.createElement('video');
      video.muted = true; video.loop = true; video.playsInline = true; video.preload = 'none';
      video.setAttribute('muted', ''); video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
      video.className = 'world__vid';
      for (const [src, type] of [[`${B}video/trailer-360.webm`, 'video/webm'], [`${B}video/trailer-360.mp4`, 'video/mp4']]) {
        const s = document.createElement('source'); s.src = src; s.type = type; video.appendChild(s);
      }
      world.querySelector('.world__stick')!.appendChild(video);
    }
    api = mod.createWorld({
      canvas, still, video, poster: `${B}video/trailer-poster.jpg`,
      onFrame: (project) => { placePanels(project); placeTv(project); },
    });
    tvCorners = mod.screenCorners;
    anchors = mod.ANCHORS as typeof anchors;
    if (posterMode) api.setDay(1);
    requestAnimationFrame(() => html.classList.add('gl-on'));
  } catch (e) {
    html.classList.add('no-gl');
    console.warn('world: static poster', e);
  }
}
// start after first paint so the poster and type land first
if (document.readyState === 'complete') idle(bootWorld); else addEventListener('load', () => idle(bootWorld), { once: true });

let ticking = false;
function onScroll() {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    progress = readProgress();
    api?.setProgress(progress);
    paintBeats(progress);
  });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
paintBeats(0);

if (finePointer && !still) {
  addEventListener('pointermove', (e) => {
    if (!api) return;
    api.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });
}

// day / night
const dn = $<HTMLButtonElement>('#dayNight')!;
let night: boolean | null = null;
dn.addEventListener('click', () => {
  night = night === null ? (api ? api.day > 0.5 : true) : !night;
  api?.setDay(night ? 0 : 1);
  dn.setAttribute('aria-pressed', String(night));
  dn.querySelector('span')!.textContent = night ? 'Night' : 'Day';
  html.classList.toggle('is-night', night);
});

/* ================= index rows: cursor peek ================= */
const peek = $('#peek')!;
const peekImg = $<HTMLImageElement>('img', peek)!;
if (finePointer && !reduced()) {
  let tx = 0, ty = 0, cx = 0, cy = 0, on = false, raf = 0;
  const step = () => {
    cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16;
    peek.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    if (on || Math.abs(tx - cx) > 0.5) raf = requestAnimationFrame(step); else raf = 0;
  };
  $$('.row').forEach((row) => {
    row.addEventListener('pointerenter', (e) => {
      const n = row.dataset.peek!;
      const phone = row.hasAttribute('data-phone');
      peek.classList.toggle('peek--phone', phone);
      peekImg.src = `${B}img/${n}-${phone ? 390 : 760}.webp`;
      if (!on) { cx = tx = e.clientX + 24; cy = ty = e.clientY - 120; }
      on = true; peek.classList.add('on');
      if (!raf) raf = requestAnimationFrame(step);
    });
    row.addEventListener('pointermove', (e) => { tx = e.clientX + 28; ty = e.clientY - (peek.offsetHeight / 2); });
    row.addEventListener('pointerleave', () => { on = false; peek.classList.remove('on'); });
  });
}

/* ================= house rules light up ================= */
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((ents) => ents.forEach((en) => en.target.classList.toggle('lit', en.isIntersecting)), { rootMargin: '-38% 0px -38% 0px' });
  $$('.rule').forEach((r) => io.observe(r));
}

/* ================= reel: drag to scroll ================= */
const reel = $('#reel')!;
let down = false, sx = 0, sl = 0, moved = false;
reel.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = reel.scrollLeft; reel.classList.add('drag'); });
addEventListener('pointermove', (e) => { if (!down) return; const d = e.clientX - sx; if (Math.abs(d) > 4) moved = true; reel.scrollLeft = sl - d; });
addEventListener('pointerup', () => { if (!down) return; down = false; reel.classList.remove('drag'); });
reel.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
reel.addEventListener('dragstart', (e) => e.preventDefault());

/* ================= your player (v3): lazy 3D character ================= */
const meStage = $('.me__stage');
const meGl = $<HTMLCanvasElement>('#meGl');
const bubble = $('#meBubble');
const cardName = $('#cardTitle');
const cardFace = $<HTMLCanvasElement>('#cardFace');
const skinForm = $<HTMLFormElement>('#skinForm');
const skinInput = $<HTMLInputElement>('#skinName');
const skinMsg = $('#skinMsg');
type PlayerApi = import('../hero/player').PlayerApi;
let player: PlayerApi | null = null;
let booting: Promise<PlayerApi | null> | null = null;
const DEFAULT_SKIN = `${B}img/pk-skin.png`;
const EMOJI = ['👋', '🔥', '😂', '💎', '❤️', 'GG', '⛏️', '😎'];
let bubbleT = 0;

function say(text: string, ms = 1800) {
  if (!bubble || !player || !meStage) return;
  const place = () => {
    const [x, y] = player!.headScreen();
    bubble.style.transform = `translate3d(${x.toFixed(0)}px, ${y.toFixed(0)}px, 0) translate(-50%, -100%)`;
  };
  bubble.textContent = text; place(); bubble.classList.add('on');
  clearTimeout(bubbleT);
  const follow = setInterval(place, 50);
  bubbleT = window.setTimeout(() => { bubble.classList.remove('on'); clearInterval(follow); }, ms);
}

function paintCard(img: HTMLImageElement | null, name: string) {
  if (cardName) cardName.textContent = name || 'Your name';
  if (!cardFace) return;
  const x = cardFace.getContext('2d')!;
  x.clearRect(0, 0, 8, 8);
  if (!img) return;
  x.imageSmoothingEnabled = false;
  x.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8);
  // hat layer only if it has transparency (old skins fill it with solid black)
  const t = document.createElement('canvas'); t.width = 32; t.height = 16;
  const tx = t.getContext('2d', { willReadFrequently: true })!; tx.drawImage(img, 32, 0, 32, 16, 0, 0, 32, 16);
  const a = tx.getImageData(0, 0, 32, 16).data; let clear = false;
  for (let i = 3; i < a.length; i += 4) if (a[i] < 128) { clear = true; break; }
  if (clear) x.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);
}
function loadImg(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

function bootPlayer(): Promise<PlayerApi | null> {
  if (booting) return booting;
  booting = (async () => {
    if (!meGl || !hasGL()) return null;
    try {
      const { createPlayer } = await import('../hero/player');
      const saved = (() => { try { return localStorage.getItem('pk.skinName') || ''; } catch { return ''; } })();
      const p = await createPlayer(meGl, { skin: DEFAULT_SKIN, still: reduced() || posterMode, dprCap: innerWidth < 700 ? 1.25 : 1.5 });
      if (!p) return null;
      player = p;
      meStage!.classList.add('gl-on');
      if (posterMode) html.classList.add('player-ready');
      loadImg(DEFAULT_SKIN).then((i) => paintCard(i, '')).catch(() => {});
      if (saved) { skinInput!.value = saved; applySkin(saved, true); }
      if (!reduced() && !posterMode) scheduleIdle();
      return p;
    } catch (e) { console.warn('player: static poster', e); return null; }
  })();
  return booting;
}

async function applySkin(name: string, quiet = false) {
  const clean = name.trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(clean)) { if (skinMsg) skinMsg.textContent = 'Minecraft names are 3 to 16 letters, numbers or _.'; return; }
  if (skinMsg && !quiet) skinMsg.textContent = 'Loading skin…';
  const p = await bootPlayer();
  try {
    const found = await mcSkin(clean);
    if (found.missing) { if (skinMsg) skinMsg.textContent = `No Minecraft: Java Edition player is called “${clean}”. Check the spelling.`; return; }
    const img = await loadImg(found.url);
    await p?.setSkin(img);
    paintCard(img, clean);
    try { localStorage.setItem('pk.skinName', clean); } catch { /* private mode */ }
    if (skinMsg) skinMsg.textContent = p ? `Hi ${clean}. Move your cursor, or try the buttons.` : `Hi ${clean}. Your face is on the card. The 3D preview needs hardware graphics (add ?3d=1 to try anyway).`;
    if (!quiet) { p?.gesture('wave'); say('👋'); }
  } catch {
    if (skinMsg) skinMsg.textContent = `Couldn't load a skin for “${clean}”. Check the spelling, or try again later.`;
  }
}

function move(m: string) {
  if (!player) return;
  if (m === 'emote') { player.gesture('nod'); say(EMOJI[Math.floor(Math.random() * EMOJI.length)]); return; }
  player.gesture(m as 'wave' | 'sixseven' | 'jump');
  if (m === 'sixseven') say('6 7', 2600); else if (m === 'wave') say('👋');
}
function scheduleIdle() {
  const acts = ['look', 'wave', 'sixseven', 'emote', 'look', 'jump'];
  const next = () => setTimeout(() => {
    if (document.visibilityState === 'visible' && meStage && meStage.getBoundingClientRect().top < innerHeight) {
      const a = acts[Math.floor(Math.random() * acts.length)];
      if (a === 'look') player?.gesture('look'); else move(a);
    }
    next();
  }, 6000 + Math.random() * 5000);
  next();
}

skinForm?.addEventListener('submit', (e) => {
  e.preventDefault(); applySkin(skinInput!.value);
  if (meStage && meStage.getBoundingClientRect().bottom < 80) meStage.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
});
$$<HTMLButtonElement>('[data-move]').forEach((b) => b.addEventListener('click', async () => {
  await bootPlayer(); move(b.dataset.move!);
  if (meStage && meStage.getBoundingClientRect().bottom < 80) meStage.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
}));
meGl?.addEventListener('click', () => move(['wave', 'sixseven', 'emote', 'jump'][Math.floor(Math.random() * 4)]));

// Boot only when the section comes near the screen, after the page has loaded.
if (meStage) {
  const start = () => {
    if (posterMode || !('IntersectionObserver' in window)) { idle(bootPlayer); return; }
    const io = new IntersectionObserver((ents) => { if (ents.some((e) => e.isIntersecting)) { io.disconnect(); idle(bootPlayer); } }, { rootMargin: '400px 0px' });
    io.observe(meStage);
  };
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
}
