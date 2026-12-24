/*
 * Skins Marketplace data. Community skins come from pk-api (/v1/skins, pk-backend feat/skins-market);
 * the PK Originals (src/skins/seed.json, PNGs in public/skins/seed) ship with the site, so the
 * marketplace always has something to show and still works when the API can't be reached.
 */
import { API_BASE } from '../config';
import { pk, absUrl, type Role } from '../sdk/pk';
import SEED from './seed.json';

const B = import.meta.env.BASE_URL;
export const TAGS = ['pk', 'hoodie', 'armor', 'fantasy', 'sci-fi', 'robot', 'animal', 'nature', 'spooky', 'cute', 'pvp', 'minimal', 'retro', 'street', 'winter'] as const;
export type Tag = (typeof TAGS)[number];
export type Sort = 'new' | 'popular' | 'downloads';
export const REPORT_REASONS = [
  ['stolen', 'Someone else made it'],
  ['copyright', 'Copyrighted character or brand'],
  ['inappropriate', 'Inappropriate'],
  ['spam', 'Spam or low effort'],
  ['other', 'Something else'],
] as const;

export interface Creator { username: string; role: Role | string; skinUrl: string | null }
export interface Skin {
  id: string; name: string; description: string; model: 'classic' | 'slim'; tags: string[];
  free: boolean; likes: number | null; downloads: number | null; createdAt: number;
  png: string; creator: Creator;
  /** PK Originals ship with the site; their likes are local favourites. */
  original: boolean;
  /** Pre-rendered 3/4 front view (PK Originals), so the grid needs no WebGL for them. */
  thumb?: string;
  likedByMe?: boolean; mine?: boolean; status?: string;
}
export interface CreatorProfile extends Creator { skins: number; likes: number; downloads: number; joinedAt: number }
export interface Page { skins: Skin[]; next: string | null; live: boolean; creator?: CreatorProfile }
export interface Query { sort: Sort; tag?: string; free?: boolean; q?: string; creator?: string; cursor?: string; limit?: number }

/** PK Originals are dated to the marketplace launch so "New" sorts them under fresh uploads. */
const SEED_AT = Date.UTC(2026, 11, 20);
export const PK_TEAM: Creator = { username: 'PK', role: 'owner', skinUrl: null };
export const ORIGINALS: Skin[] = (SEED as { id: string; file: string; name: string; tags: string[]; description: string; model: 'classic' | 'slim' }[]).map((s, i) => ({
  id: s.id, name: s.name, description: s.description, model: s.model, tags: s.tags, free: true,
  likes: null, downloads: null, createdAt: SEED_AT - i, png: `${B}skins/seed/${s.file}`, thumb: `${B}skins/seed/render/${s.file.replace(/\.png$/, '.webp')}`, creator: PK_TEAM, original: true,
}));
export const isOriginal = (id: string) => id.startsWith('pk-');

/* ---- local favourites (PK Originals + offline) ---- */
const FAV_KEY = 'pk.skins.favs';
export function favs(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]')); } catch { return new Set(); } }
export function toggleFav(id: string): boolean {
  const f = favs(); const on = !f.has(id); if (on) f.add(id); else f.delete(id);
  try { localStorage.setItem(FAV_KEY, JSON.stringify([...f].slice(-300))); } catch { /* private mode */ }
  return on;
}

/* ---- API ---- */
type Res<T> = { ok: true; data: T } | { ok: false; status: number; code: string; message: string };
const base = () => API_BASE.replace(/\/$/, '');
async function req<T>(method: string, path: string, body?: BodyInit | object, timeoutMs = 6000, extra: Record<string, string> = {}): Promise<Res<T>> {
  if (!API_BASE) return { ok: false, status: 0, code: 'not_live', message: 'The PK server is not connected.' };
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  const headers: Record<string, string> = { 'X-PK-Client': 'web', ...extra };
  const s = pk.session(); if (s) headers.Authorization = `Bearer ${s.token}`;
  let payload: BodyInit | undefined;
  if (body instanceof Blob || body instanceof ArrayBuffer || typeof body === 'string') payload = body as BodyInit;
  else if (body !== undefined) { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
  try {
    const r = await fetch(base() + path, { method, headers, body: payload, signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = (j && j.error) || {};
      const soon = r.status === 404 && /no such endpoint/i.test(e.message || '');
      return { ok: false, status: r.status, code: soon ? 'soon' : e.code || 'internal', message: soon ? 'The marketplace server update is on its way.' : e.message || `Request failed (${r.status})` };
    }
    return { ok: true, data: j as T };
  } catch {
    return { ok: false, status: 0, code: 'network', message: "Couldn't reach the PK server." };
  } finally { clearTimeout(t); }
}

interface ApiSkin {
  id: string; name: string; description: string; model: 'classic' | 'slim'; tags: string[]; free: boolean;
  likes: number; downloads: number; createdAt: number; png: string; creator: Creator; likedByMe?: boolean; mine?: boolean; status?: string;
}
const fromApi = (s: ApiSkin): Skin => ({
  ...s, original: false, png: absUrl(s.png) || s.png,
  creator: { ...s.creator, skinUrl: absUrl(s.creator.skinUrl) },
});

function filterOriginals(q: Query): Skin[] {
  let list = ORIGINALS.slice();
  if (q.creator && q.creator.toLowerCase() !== 'pk') return [];
  if (q.tag) list = list.filter((s) => s.tags.includes(q.tag!));
  if (q.q) { const t = q.q.toLowerCase(); list = list.filter((s) => s.name.toLowerCase().includes(t) || 'pk originals'.includes(t)); }
  return list;
}

/** One page of skins: the server's community skins, with the PK Originals after them on the first page. */
export async function listSkins(q: Query): Promise<Page> {
  const originals = q.cursor ? [] : filterOriginals(q);
  const isPk = q.creator?.toLowerCase() === 'pk';
  if (isPk) return { skins: originals, next: null, live: true, creator: { ...PK_TEAM, skins: ORIGINALS.length, likes: 0, downloads: 0, joinedAt: SEED_AT } };
  const p = new URLSearchParams({ sort: q.sort, limit: String(q.limit ?? 24) });
  if (q.tag) p.set('tag', q.tag);
  if (q.free) p.set('free', '1');
  if (q.q) p.set('q', q.q);
  if (q.creator) p.set('creator', q.creator);
  if (q.cursor) p.set('cursor', q.cursor);
  const r = await req<{ skins: ApiSkin[]; next: string | null; creator?: CreatorProfile }>('GET', '/v1/skins?' + p.toString());
  if (!r.ok) return { skins: q.creator ? [] : originals, next: null, live: false };
  const community = r.data.skins.map(fromApi);
  const creator = r.data.creator ? { ...r.data.creator, skinUrl: absUrl(r.data.creator.skinUrl) } : undefined;
  // "Popular" and "Most downloaded" rank by real numbers: originals (no counts) go last either way.
  return { skins: [...community, ...originals], next: r.data.next, live: true, creator };
}

export async function getSkin(id: string): Promise<{ skin: Skin | null; live: boolean; message?: string }> {
  if (isOriginal(id)) return { skin: ORIGINALS.find((s) => s.id === id) ?? null, live: true };
  if (!/^sm_[0-9a-f]{22}$/.test(id)) return { skin: null, live: true };
  const r = await req<ApiSkin>('GET', '/v1/skins/' + id);
  if (r.ok) return { skin: fromApi(r.data), live: true };
  return { skin: null, live: r.status === 404 && r.code !== 'soon', message: r.message };
}

export async function like(id: string, on: boolean) { return req<{ liked: boolean; likes: number }>('POST', `/v1/skins/${id}/like`, { like: on }); }
export async function report(id: string, reason: string, note: string) { return req<{ ok: boolean; hidden: boolean; already: boolean }>('POST', `/v1/skins/${id}/report`, { reason, note }); }
export async function removeSkin(id: string) { return req<{ ok: boolean }>('DELETE', `/v1/skins/${id}`); }
export async function upload(png: Blob, meta: { name: string; model: string; tags: string[]; desc: string }) {
  const p = new URLSearchParams({ name: meta.name, model: meta.model, tags: meta.tags.join(','), desc: meta.desc, original: '1' });
  return req<{ skin: ApiSkin; review: boolean }>('POST', '/v1/skins?' + p.toString(), png, 15000, { 'Content-Type': 'image/png' });
}

/** Download URL that counts one download on the server (originals: the static PNG). */
export const downloadUrl = (s: Skin) => (s.original ? s.png : `${s.png}${s.png.includes('?') ? '&' : '?'}dl=1`);
export const detailUrl = (s: Skin | string) => `${B}skins/skin/?id=${encodeURIComponent(typeof s === 'string' ? s : s.id)}`;
export const creatorUrl = (name: string) => `${B}skins/creator/?name=${encodeURIComponent(name)}`;
/**
 * The launcher registers the pklauncher:// scheme (tauri deep-link). Skin links use
 * pklauncher://skin?url=<png>&model=<classic|slim>&name=<name>. The launcher side of this link is not
 * built yet, so the page always shows the manual steps next to the button.
 */
export const launcherLink = (s: Skin) => {
  const abs = new URL(s.png, location.href).href;
  return `pklauncher://skin?${new URLSearchParams({ url: abs, model: s.model, name: s.name }).toString()}`;
};
export const fmt = new Intl.NumberFormat('en', { notation: 'compact' });
