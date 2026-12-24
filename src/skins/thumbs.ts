/*
 * 3D thumbnails for the skins grid from ONE shared WebGL player (browsers cap live WebGL
 * contexts at ~16, so a grid of 24 live players is not an option). Each skin is drawn once at
 * a 3/4 angle and copied into its card's own 2D canvas; the cards never hold a GL context.
 * Thumbnails are made lazily (when a card scrolls near the screen), one at a time, and cached.
 * Without WebGL a flat front view is painted from the skin PNG instead.
 */
import type { PlayerApi } from '../hero/player';

const W = 220, H = 280; // CSS px of the hidden render canvas (the drawing buffer is 2x)
let glCanvas: HTMLCanvasElement | null = null;
let player: Promise<PlayerApi | null> | null = null;
const cache = new Map<string, Promise<HTMLCanvasElement | null>>();
let chain: Promise<unknown> = Promise.resolve();

function boot(): Promise<PlayerApi | null> {
  if (player) return player;
  glCanvas = document.createElement('canvas');
  glCanvas.setAttribute('aria-hidden', 'true');
  Object.assign(glCanvas.style, { position: 'fixed', left: '-10000px', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none' });
  document.body.append(glCanvas);
  player = import('../hero/player')
    .then(({ createPlayer }) => createPlayer(glCanvas!, { skin: `${import.meta.env.BASE_URL}img/pk-skin.png`, still: true, dprCap: 2, view: { fit: 40, fitW: 26, cy: 15 } }))
    .catch(() => null);
  return player;
}

function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

/** Flat front view (no WebGL): head, body, arms, legs and their outer layers, 16 x 32 skin px. */
function flat(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 16; c.height = 32;
  const x = c.getContext('2d')!; x.imageSmoothingEnabled = false;
  const legacy = img.naturalHeight === 32;
  const d = (sx: number, sy: number, w: number, h: number, dx: number, dy: number, flip = false) => {
    if (flip) { x.save(); x.translate(dx + w, dy); x.scale(-1, 1); x.drawImage(img, sx, sy, w, h, 0, 0, w, h); x.restore(); }
    else x.drawImage(img, sx, sy, w, h, dx, dy, w, h);
  };
  d(8, 8, 8, 8, 4, 0); d(20, 20, 8, 12, 4, 8);
  d(44, 20, 4, 12, 0, 8); d(4, 20, 4, 12, 4, 20);
  if (legacy) { d(44, 20, 4, 12, 12, 8, true); d(4, 20, 4, 12, 8, 20, true); }
  else { d(36, 52, 4, 12, 12, 8); d(20, 52, 4, 12, 8, 20); d(40, 8, 8, 8, 4, 0); d(20, 36, 8, 12, 4, 8); d(44, 36, 4, 12, 0, 8); d(52, 52, 4, 12, 12, 8); d(4, 36, 4, 12, 4, 20); d(4, 52, 4, 12, 8, 20); }
  return c;
}

/** A thumbnail canvas (2x resolution) for the skin at `src`; null if the PNG can't load. */
export function thumb(src: string, yaw = 0): Promise<HTMLCanvasElement | null> {
  const key = src + '|' + yaw;
  let p = cache.get(key);
  if (p) return p;
  p = (chain = chain.then(async () => {
    const img = await load(src);
    if (!img) return null;
    const pl = await boot();
    if (!pl || !glCanvas) return flat(img);
    try {
      await pl.setSkin(img);
      pl.shot(null, 0, yaw, 0.02);
      const out = document.createElement('canvas'); out.width = glCanvas.width; out.height = glCanvas.height;
      out.getContext('2d')!.drawImage(glCanvas, 0, 0); // same task as the draw, so the GL buffer is still there
      return out;
    } catch { return flat(img); }
  })) as Promise<HTMLCanvasElement | null>;
  cache.set(key, p);
  return p;
}

/** Paints `src` into the card canvas `into` once it comes near the screen. */
const io = 'IntersectionObserver' in window ? new IntersectionObserver((ents) => {
  for (const e of ents) if (e.isIntersecting) { io!.unobserve(e.target); (e.target as HTMLCanvasElement & { _paint?: () => void })._paint?.(); }
}, { rootMargin: '300px 0px' }) : null;

export function lazyThumb(into: HTMLCanvasElement, src: string, yaw = 0) {
  const paint = async () => {
    const t = await thumb(src, yaw);
    if (!t) { into.closest('.sk')?.classList.add('is-broken'); return; }
    into.width = t.width; into.height = t.height;
    const x = into.getContext('2d')!; x.imageSmoothingEnabled = false; x.clearRect(0, 0, t.width, t.height); x.drawImage(t, 0, 0);
    into.classList.toggle('is-flat', t.width === 16);
    into.classList.add('is-on');
  };
  if (!io) { paint(); return; }
  (into as HTMLCanvasElement & { _paint?: () => void })._paint = paint;
  io.observe(into);
}
