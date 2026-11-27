/*
 * Website client for the PK backend (MrRealORG/pk-backend, API worker, docs/API.md v1).
 * pk-backend ships its own SDK (@pk/client, packages/client) but it is not published to npm and the
 * repo is private, so this site keeps a small dependency-free wrapper with the same routes and shapes
 * (Session, Me, PublicUser, error envelope). Routes live in ROUTES, one place.
 * When API_BASE is '' (backend not deployed) every call returns { ok: false, code: 'not_live' }
 * without touching the network.
 */
import { API_BASE } from '../config';

export type ErrorCode = 'bad_request' | 'unauthorized' | 'forbidden' | 'not_found' | 'conflict' | 'rate_limited'
  | 'too_large' | 'upstream' | 'internal' | 'not_live' | 'network'
  /** The route itself isn't on the server yet (404 "No such endpoint"): show a "coming soon" state. */
  | 'soon';
/** Site roles. The server may still send the older 'user' for a plain member. */
export type Role = 'owner' | 'admin' | 'mod' | 'creator' | 'member';
export const ROLES: Role[] = ['owner', 'admin', 'mod', 'creator', 'member'];
export const normRole = (r: unknown): Role => (ROLES.includes(r as Role) ? (r as Role) : 'member');
export interface Profile {
  username: string; role: Role | string; level: number; seasonLevel: number; createdAt: number | string;
  skinUrl: string | null; badges: (string | { id?: string; name?: string; label?: string })[]; stats: Record<string, unknown>;
}
export type Board = 'level' | 'playtime' | 'creators';
export interface BoardEntry { rank: number; username: string; role: Role | string; level: number; value: number; skinUrl: string | null }
export interface Leaderboard { board: Board; entries: BoardEntry[]; me: BoardEntry | null }
export interface PublicUser { id: string; username: string; mcUuid: string | null; mcName: string | null; skinUrl: string | null }
export interface Me extends PublicUser {
  email: string; emailVerified: boolean; hasPassword: boolean; createdAt: number;
  usernameChangedAt: number | null; usernameChangeAvailableAt: number | null; role: Role | string;
  minecraft: { uuid: string; name: string; skinUrl: string | null; linkedAt: number }[];
}
/** expiresAt is unix SECONDS. */
export interface Session { token: string; expiresAt: number; user: Me }
export type Result<T> = { ok: true; data: T } | { ok: false; code: ErrorCode; message: string };

export const ROUTES = {
  nameCheck: 'GET /v1/usernames/check',              // ?u=Name -> { available, reason }
  register: 'POST /v1/auth/register',                // { email, password, username } -> Session & { verification }
  verifyEmail: 'POST /v1/auth/verify-email',         // { code } -> { ok, emailVerified }
  resendVerify: 'POST /v1/auth/resend-verification', // -> { ok, emailSent, retryAfterSec? }
  login: 'POST /v1/auth/login',                      // { login: email-or-username, password } -> Session
  codeRequest: 'POST /v1/auth/code/request',         // { email } -> { ok } (code by email, via Resend)
  codeVerify: 'POST /v1/auth/code/verify',           // { email, code } -> Session
  forgot: 'POST /v1/auth/password/forgot',           // { email } -> { ok }
  reset: 'POST /v1/auth/password/reset',             // { email, code, password } -> Session
  pairClaim: 'POST /v1/auth/pair/claim',             // { code } shown by a signed-in launcher -> Session
  me: 'GET /v1/me',
  username: 'PATCH /v1/me/username',                 // { username } -> Me (30-day cooldown)
  password: 'POST /v1/me/password',                  // { current, password } -> Session
  unlinkMc: 'DELETE /v1/me/minecraft/:uuid',         // -> Me
  logoutAll: 'POST /v1/auth/logout-all',
  user: 'GET /v1/users/:id',                         // -> PublicUser
  profile: 'GET /v1/u/:username',                    // -> Profile (public, by PK name)
  board: 'GET /v1/leaderboard',                      // ?board=level|playtime|creators&limit=50 -> Leaderboard
} as const;
type Route = keyof typeof ROUTES;

const TOKEN_KEY = 'pk.session';
/** Times from the API are unix seconds; accept ms or ISO strings too. */
export const toMs = (t: number | string | null | undefined): number => (t == null ? 0 : typeof t === 'string' ? (/^\d+$/.test(t) ? toMs(Number(t)) : Date.parse(t) || 0) : t < 1e12 ? t * 1000 : t);
export const live = () => !!API_BASE;
export function session(): Session | null {
  try { const s = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null') as Session | null; return s && toMs(s.expiresAt) > Date.now() ? s : null; } catch { return null; }
}
function saveSession(s: Session | null) {
  try { if (s) localStorage.setItem(TOKEN_KEY, JSON.stringify(s)); else localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ }
}

async function call<T>(route: Route, opt: { params?: Record<string, string>; query?: Record<string, string>; body?: unknown } = {}): Promise<Result<T>> {
  if (!API_BASE) return { ok: false, code: 'not_live', message: 'PK accounts are not open yet.' };
  const [method, path] = ROUTES[route].split(' ');
  let url = API_BASE.replace(/\/$/, '') + path.replace(/:(\w+)/g, (_m, k) => encodeURIComponent(opt.params?.[k] ?? ''));
  if (opt.query) url += '?' + new URLSearchParams(opt.query).toString();
  const headers: Record<string, string> = { 'X-PK-Client': 'web' };
  if (opt.body !== undefined) headers['Content-Type'] = 'application/json';
  const s = session(); if (s) headers.Authorization = `Bearer ${s.token}`;
  try {
    const r = await fetch(url, { method, headers, body: opt.body === undefined ? undefined : JSON.stringify(opt.body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = (j && j.error) || {};
      if (r.status === 401 && s) saveSession(null);
      if (r.status === 404 && /no such endpoint/i.test(e.message || '')) return { ok: false, code: 'soon', message: 'Coming soon' };
      return { ok: false, code: (e.code || (r.status === 401 ? 'unauthorized' : 'internal')) as ErrorCode, message: e.message || `Request failed (${r.status})` };
    }
    return { ok: true, data: j as T };
  } catch {
    return { ok: false, code: 'network', message: "Couldn't reach PK. Check your connection." };
  }
}
/** Absolute URL for a skin the API returned (it may be a path like /v1/u/name/skin). */
export const absUrl = (u: string | null | undefined) => (!u ? null : /^https?:|^data:/.test(u) ? u : API_BASE.replace(/\/$/, '') + (u.startsWith('/') ? u : '/' + u));
const keep = async <T extends Session>(r: Promise<Result<T>>) => { const x = await r; if (x.ok) saveSession(x.data); return x; };

/** Mirrors the server rule: 3-16, starts with a letter, letters/digits/_, no "__", no trailing "_". */
export const USERNAME_RE = /^(?!.*__)[A-Za-z][A-Za-z0-9_]{1,14}[A-Za-z0-9]$/;
export const pk = {
  live,
  session,
  usernameAvailable: (u: string) => call<{ available: boolean; reason?: string }>('nameCheck', { query: { u } }),
  register: (email: string, password: string, username: string) =>
    keep(call<Session & { verification?: { emailSent: boolean; retryAfterSec?: number } }>('register', { body: { email, password, username } })),
  verifyEmail: (code: string) => call<{ ok: boolean; emailVerified: boolean }>('verifyEmail', { body: { code } }),
  resendVerification: () => call<{ ok: boolean; emailSent: boolean; retryAfterSec?: number }>('resendVerify', { body: {} }),
  login: (login: string, password: string) => keep(call<Session>('login', { body: { login, password } })),
  requestCode: (email: string) => call<{ ok: true }>('codeRequest', { body: { email } }),
  verifyCode: (email: string, code: string) => keep(call<Session>('codeVerify', { body: { email, code } })),
  forgotPassword: (email: string) => call<{ ok: true }>('forgot', { body: { email } }),
  resetPassword: (email: string, code: string, password: string) => keep(call<Session>('reset', { body: { email, code, password } })),
  claimPairCode: (code: string) => keep(call<Session>('pairClaim', { body: { code: code.replace(/[\s-]/g, '').toUpperCase() } })),
  me: () => call<Me>('me'),
  changeUsername: (username: string) => call<Me>('username', { body: { username } }),
  changePassword: (current: string, password: string) => keep(call<Session>('password', { body: { current, password } })),
  unlinkMinecraft: (uuid: string) => call<Me>('unlinkMc', { params: { uuid } }),
  user: (id: string) => call<PublicUser>('user', { params: { id } }),
  profile: (username: string) => call<Profile>('profile', { params: { username } }),
  leaderboard: (board: Board, limit = 50) => call<Leaderboard>('board', { query: { board, limit: String(limit) } }),
  logout: () => { saveSession(null); },
  /** Keep the stored session's user fresh (role, name) after GET /v1/me. */
  remember: (me: Me) => { const s = session(); if (s) saveSession({ ...s, user: me }); },
  logoutAll: async () => { const r = await call<{ ok: boolean }>('logoutAll', { body: {} }); saveSession(null); return r; },
};
