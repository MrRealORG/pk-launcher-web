import { $, $$ } from '../shared';
import { pk, USERNAME_RE, type Result } from '../sdk/pk';
import { accountsOn } from '../social/social';
import '../inner.css';
import './account.css';
import './social-pages.css';

const B = import.meta.env.BASE_URL;
const page = document.body.className;
const params = new URLSearchParams(location.search);
// ?next=leaderboard/ sends you back after signing in. Only paths on this site.
const nextRaw = (params.get('next') || '').replace(/^\/+/, '');
const next = /^[a-z0-9/_\-?=&.%#]*$/i.test(nextRaw) && !nextRaw.includes('//') ? nextRaw : '';
const done = (fallback = 'me/') => { location.href = B + (next || fallback); };
$$<HTMLAnchorElement>('[data-keep-next]').forEach((a) => { if (next) a.href += `?next=${encodeURIComponent(next)}`; });

/* /account/ is the old combined page: send people where they meant to go */
if (page.includes('p-account-go')) location.replace(B + (pk.session() ? 'me/' : 'signin/') + location.search + location.hash);

const on = accountsOn();
$$('[data-acc-off]').forEach((el) => (el.hidden = on));
$$<HTMLFieldSetElement>('[data-acc-fs]').forEach((fs) => (fs.disabled = !on));

// already signed in: nothing to do here
if (on && pk.session() && (page.includes('p-signin') || page.includes('p-signup'))) done();

function msg(form: Element, text: string, kind: 'ok' | 'err' | '' = '') {
  const m = $('.acc__msg', form); if (!m) return;
  m.textContent = text; m.className = `acc__msg${kind ? ' is-' + kind : ''}`;
}
const val = (id: string) => ($<HTMLInputElement>(`#${id}`)?.value || '').trim();
const pwd = (id: string) => $<HTMLInputElement>(`#${id}`)?.value || '';
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const busy = (form: HTMLFormElement, b: boolean) => { const btn = $<HTMLButtonElement>('button[type=submit]', form); if (btn) { btn.disabled = b; btn.classList.toggle('is-busy', b); } };
const friendly = (r: Extract<Result<unknown>, { ok: false }>) =>
  r.code === 'rate_limited' ? 'Too many tries. Wait a minute and try again.' : r.code === 'network' ? "Couldn't reach PK. Check your connection." : r.message;

// show / hide password
$$<HTMLButtonElement>('[data-eye]').forEach((b) => b.addEventListener('click', () => {
  const i = $<HTMLInputElement>(`#${b.dataset.eye}`)!; const show = i.type === 'password';
  i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', String(show));
}));

/* ---------------- sign in ---------------- */
const fIn = $<HTMLFormElement>('#fSignin');
fIn?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!val('lLogin') || !pwd('lPass')) return msg(fIn, 'Enter your email or PK name, and your password.', 'err');
  busy(fIn, true); msg(fIn, 'Signing in…');
  const r = await pk.login(val('lLogin'), pwd('lPass'));
  busy(fIn, false);
  if (!r.ok) return msg(fIn, r.code === 'unauthorized' ? 'Wrong email, PK name or password.' : friendly(r), 'err');
  msg(fIn, `Welcome back, ${r.data.user.username}.`, 'ok'); done();
});

/* ---------------- sign up ---------------- */
const fUp = $<HTMLFormElement>('#fSignup');
if (fUp) {
  const nameIn = $<HTMLInputElement>('#sName')!, hint = $('#sNameHint')!;
  const BASE_HINT = hint.textContent || '';
  let nt = 0;
  nameIn.addEventListener('input', () => {
    const clean = nameIn.value.replace(/[^A-Za-z0-9_]/g, ''); if (clean !== nameIn.value) nameIn.value = clean;
    clearTimeout(nt);
    const n = nameIn.value;
    if (!USERNAME_RE.test(n)) { hint.textContent = BASE_HINT; hint.className = 'hint'; return; }
    nt = window.setTimeout(async () => {
      const r = await pk.usernameAvailable(n);
      if (nameIn.value !== n) return;
      if (!r.ok) { hint.textContent = BASE_HINT; hint.className = 'hint'; return; }
      hint.textContent = r.data.available ? `${n} is free.` : (r.data.reason || `${n} is taken. Try another.`);
      hint.className = `hint ${r.data.available ? 'is-ok' : 'is-err'}`;
    }, 350);
  });
  fUp.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!emailOk(val('sEmail'))) return msg(fUp, 'Enter a valid email.', 'err');
    if (!USERNAME_RE.test(val('sName'))) return msg(fUp, 'Pick a PK name: 3 to 16 characters, starting with a letter.', 'err');
    if (pwd('sPass').length < 8) return msg(fUp, 'Use at least 8 characters for the password.', 'err');
    busy(fUp, true); msg(fUp, 'Creating your account…');
    const r = await pk.register(val('sEmail'), pwd('sPass'), val('sName'));
    busy(fUp, false);
    if (!r.ok) return msg(fUp, r.code === 'conflict' ? r.message || 'That email or PK name is already used.' : friendly(r), 'err');
    msg(fUp, `You're in, ${r.data.user.username}.`, 'ok');
    location.href = B + (next || 'me/?welcome=1');
  });
}
