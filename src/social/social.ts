/* v4 social layer: role badges, player heads, number formats and the account chip in the top bar.
 * Imported by shared.ts, so it runs on every page. No DOM helpers from shared (avoids a cycle). */
import './social.css';
import { mcSkin } from './mcskin';
import { ACCOUNTS_ENABLED } from '../config';
import { pk, normRole, absUrl, toMs, type Role, type Board } from '../sdk/pk';

const B = import.meta.env.BASE_URL;
export const DEFAULT_SKIN = `${B}img/pk-skin.png`;
export const accountsOn = () => ACCOUNTS_ENABLED && pk.live();

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const ICON: Record<Role, string> = {
  owner: 'M0 2h1v1h1v1h1V1h2v3h1V3h1V2h1v6H0z',
  admin: 'M1 1h6v4H6v1H5v1H3V6H2V5H1z',
  mod: 'M1 1h6v3H5v4H3V4H1z',
  creator: 'M3 0h2v2h3v2H7v1h1v3H5V7H3v1H0V5h1V4H0V2h3z',
  member: 'M2 2h4v4H2z',
};
const LABEL: Record<Role, string> = { owner: 'Owner', admin: 'Admin', mod: 'Mod', creator: 'Creator', member: 'Member' };
export const ROLE_LINE: Record<Role, string> = {
  owner: 'Runs PK Launcher. One of a kind.',
  admin: 'Keeps the servers and the site running.',
  mod: 'Keeps chat, parties and the shop fair.',
  creator: 'Makes themes, packs and videos for PK.',
  member: 'Every player with a PK name.',
};
/** A role badge. `quiet` hides "member" (it's the default, so lists stay clean). */
export function roleBadge(r: unknown, opt: { quiet?: boolean; big?: boolean } = {}) {
  const role = normRole(r);
  if (opt.quiet && role === 'member') return '';
  return `<span class="role role--${role}${opt.big ? ' role--big' : ''}" title="${LABEL[role]}"><svg viewBox="0 0 8 8" aria-hidden="true"><path d="${ICON[role]}"/></svg>${LABEL[role]}</span>`;
}

/* ---- player heads: the 8x8 face (+ hat layer) cut from a skin, drawn crisp ---- */
const cache = new Map<string, Promise<HTMLImageElement | null>>();
function load(src: string, cors: boolean) {
  return new Promise<HTMLImageElement | null>((res) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
// CORS first (lets us read the hat layer); a host without CORS still gets a face.
function img(src: string) {
  if (!cache.has(src)) cache.set(src, load(src, true).then((i) => i || load(src, false)));
  return cache.get(src)!;
}
/** Old 64x32 skins often fill the hat area with one solid colour (the game ignores it); skip such a hat. */
function solidHat(im: HTMLImageElement) {
  try {
    const t = document.createElement('canvas'); t.width = 8; t.height = 8;
    const x = t.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 40, 8, 8, 8, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 255 || d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2]) return false;
    return true;
  } catch { return im.height === 32; } // tainted: trust only 64x64 hats
}
/** Paints a head into `c` (drawn at 8x8 and scaled up by CSS with pixelated rendering). */
export async function paintHead(c: HTMLCanvasElement, skinUrl: string | null | undefined) {
  c.width = 8; c.height = 8;
  const x = c.getContext('2d'); if (!x) return;
  let im = await img(absUrl(skinUrl) || DEFAULT_SKIN);
  if (!im || im.width < 64) im = await img(DEFAULT_SKIN);
  if (!im) return;
  x.imageSmoothingEnabled = false;
  x.clearRect(0, 0, 8, 8);
  x.drawImage(im, 8, 8, 8, 8, 0, 0, 8, 8);
  if (!solidHat(im)) x.drawImage(im, 40, 8, 8, 8, 0, 0, 8, 8);
}
export function head(skinUrl: string | null | undefined, cls = '') {
  const c = document.createElement('canvas'); c.className = `head ${cls}`.trim(); c.setAttribute('aria-hidden', 'true');
  paintHead(c, skinUrl);
  return c;
}
/** Skin for a 3D view: the API's skin if it loads (CORS), else the PK default. */
export async function skinFor(skinUrl: string | null | undefined) {
  const u = absUrl(skinUrl);
  if (!u) return DEFAULT_SKIN;
  const ok = await new Promise<boolean>((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i.width >= 64); i.onerror = () => res(false); i.src = u; });
  return ok ? u : DEFAULT_SKIN;
}

/* ---- numbers ---- */
export const nf = new Intl.NumberFormat('en');
/** Playtime comes from the API in MINUTES (playtimeMinutes / playtime board value). */
export function hours(min: number) { const h = min / 60; return h >= 100 ? `${nf.format(Math.round(h))} h` : h >= 1 ? `${h.toFixed(1)} h` : `${Math.max(0, Math.round(min))} min`; }
export function boardValue(board: Board, v: number, level?: number) {
  if (board === 'playtime') return hours(v);
  if (board === 'creators') return nf.format(v);
  return `LV ${nf.format(level ?? v)}`;
}
export const BOARD_UNIT: Record<Board, string> = { level: 'Level', playtime: 'Playtime', creators: 'Supporters' };
export function joined(t: number | string) { const ms = toMs(t); return ms ? new Date(ms).toLocaleDateString('en', { month: 'short', year: 'numeric' }) : '—'; }
export const profileUrl = (name: string) => `${B}u/?name=${encodeURIComponent(name)}`;

/* ---- account chip (top right) ---- */
function chip() {
  const who = document.getElementById('who');
  if (!who || !accountsOn()) { who?.remove(); return; }
  const s = pk.session();
  if (!s) return; // keeps the Sign in / Sign up links rendered at build time
  const paint = () => {
    const u = pk.session()?.user; if (!u) return;
    who.innerHTML = `<details class="who__menu"><summary class="who__me" aria-label="Your account: ${esc(u.username)}"><span class="who__h"></span><b class="px">${esc(u.username)}</b>${roleBadge(u.role, { quiet: true })}</summary>
      <div class="who__pop step"><a href="${B}me/">Your profile</a><a href="${profileUrl(u.username)}">Public page</a><a href="${B}leaderboard/">Leaderboard</a><a href="${B}account/settings/">Settings</a><button type="button" data-signout>Sign out</button></div></details>`;
    const h = head(u.skinUrl || null); who.querySelector('.who__h')!.append(h);
    if (!u.skinUrl && u.mcName) mcSkin(u.mcName).then((m) => { if (m.url) paintHead(h, m.url); });
    who.querySelector('[data-signout]')!.addEventListener('click', () => { pk.logout(); location.href = B; });
    const d = who.querySelector('details')!;
    document.addEventListener('click', (e) => { if (d.open && !d.contains(e.target as Node)) d.open = false; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') d.open = false; });
  };
  paint();
  // refresh the stored user once per tab (role / name may have changed)
  try {
    if (!sessionStorage.getItem('pk.meFresh')) {
      pk.me().then((r) => { if (r.ok) { pk.remember(r.data); sessionStorage.setItem('pk.meFresh', '1'); paint(); } else if (r.code === 'unauthorized') location.reload(); });
    }
  } catch { /* storage blocked */ }
}
chip();
