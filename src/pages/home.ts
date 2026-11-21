import { $, $$, reduced, finePointer } from '../shared';
import { paintCTAs, loadRelease } from '../downloads';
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

function hasGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl')); } catch { return false; }
}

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

async function bootWorld() {
  if (!hasGL()) { html.classList.add('no-gl'); return; }
  try {
    const mod = await import('../world/voxel');
    api = mod.createWorld({
      canvas, still,
      onFrame: (project) => placePanels(project),
    });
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
