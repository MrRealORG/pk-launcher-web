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
  | 'too_large' | 'upstream' | 'internal' | 'not_live' | 'network';
export interface PublicUser { id: string; username: string; mcUuid: string | null; mcName: string | null; skinUrl: string | null }
export interface Me extends PublicUser {
  email: string; emailVerified: boolean; hasPassword: boolean; createdAt: number;
  usernameChangedAt: number | null; usernameChangeAvailableAt: number | null; role: 'user' | 'mod' | 'admin';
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
} as const;
type Route = keyof typeof ROUTES;

const TOKEN_KEY = 'pk.session';
export const live = () => !!API_BASE;
export function session(): Session | null {
  try { const s = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null') as Session | null; return s && s.expiresAt * 1000 > Date.now() ? s : null; } catch { return null; }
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
      if (r.status === 401) saveSession(null);
      return { ok: false, code: (e.code || (r.status === 401 ? 'unauthorized' : 'internal')) as ErrorCode, message: e.message || `Request failed (${r.status})` };
    }
    return { ok: true, data: j as T };
  } catch {
    return { ok: false, code: 'network', message: "Couldn't reach PK. Check your connection." };
  }
}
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
  logout: () => { saveSession(null); },
  logoutAll: async () => { const r = await call<{ ok: boolean }>('logoutAll', { body: {} }); saveSession(null); return r; },
};
