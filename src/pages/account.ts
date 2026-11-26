import { $, $$, reduced } from '../shared';
import { ACCOUNTS_ENABLED, SKIN_API } from '../config';
import { pk, USERNAME_RE, type Result, type Me } from '../sdk/pk';
import '../inner.css';
import './account.css';

const B = import.meta.env.BASE_URL;
const params = new URLSearchParams(location.search);
// Accounts stay switched off until the flag is on. ?accounts=preview shows the working UI against the stub.
const enabled = ACCOUNTS_ENABLED || params.get('accounts') === 'preview';
const page = document.body.className;

$$('[data-acc-gate]').forEach((el) => (el.hidden = pk.live() && ACCOUNTS_ENABLED));
$$('[data-acc-soon]').forEach((el) => (el.hidden = pk.live() && ACCOUNTS_ENABLED));
$$<HTMLFieldSetElement>('[data-acc-fs]').forEach((fs) => (fs.disabled = !enabled));

function msg(form: Element, text: string, kind: 'ok' | 'err' | '' = '') {
  const m = $('.acc__msg', form) || $('#sessMsg');
  if (!m) return;
  m.textContent = text; m.className = `acc__msg${kind ? ' is-' + kind : ''}`;
}
const say = (form: Element, r: Result<unknown>, ok: string) => msg(form, r.ok ? ok : r.message, r.ok ? 'ok' : 'err');
const val = (id: string) => ($<HTMLInputElement>(`#${id}`)?.value || '').trim();
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/* ---------------- log in / sign up ---------------- */
const pwd = (id: string) => $<HTMLInputElement>(`#${id}`)?.value || '';
if (page.includes('p-account')) {
  const tabs = $$<HTMLButtonElement>('[role="tab"]');
  const show = (t: HTMLButtonElement) => {
    tabs.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $(`#${x.getAttribute('aria-controls')}`)!.hidden = !on; });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      const n = tabs[(i + d + tabs.length) % tabs.length]; show(n); n.focus();
    });
  });
  const hashTab: Record<string, number> = { '#signup': 1, '#code': 2, '#launcher': 3 };
  if (hashTab[location.hash] !== undefined) show(tabs[hashTab[location.hash]]);
  const done = () => { location.href = `${B}account/settings/`; };

  const login = $<HTMLFormElement>('#p-login')!;
  login.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!val('lLogin') || pwd('lPass').length < 8) return msg(login, 'Enter your email or PK name, and your password.', 'err');
    msg(login, 'Logging in…'); const r = await pk.login(val('lLogin'), pwd('lPass'));
    say(login, r, 'Logged in.'); if (r.ok) done();
  });
  $('#forgotBtn')!.addEventListener('click', async () => {
    if (!emailOk(val('lLogin'))) return msg(login, 'Type your email address in the first box, then press Forgot password again.', 'err');
    const r = await pk.forgotPassword(val('lLogin'));
    say(login, r, 'If that email has a PK account, a reset code is on its way.');
    if (r.ok) $('#resetBox')!.hidden = false;
  });
  $('#resetBtn')!.addEventListener('click', async () => {
    if (!/^\d{6}$/.test(val('rCode')) || pwd('rPass').length < 8) return msg(login, 'Type the 6-digit code and a new password of at least 8 characters.', 'err');
    const r = await pk.resetPassword(val('lLogin'), val('rCode'), pwd('rPass'));
    say(login, r, 'Password changed. You are logged in.'); if (r.ok) done();
  });

  // live username check (debounced)
  const nameIn = $<HTMLInputElement>('#sName')!, hint = $('#sNameHint')!;
  const BASE_HINT = hint.textContent || '';
  let nt = 0;
  nameIn.addEventListener('input', () => {
    nameIn.value = nameIn.value.replace(/[^A-Za-z0-9_]/g, '');
    clearTimeout(nt);
    const n = nameIn.value;
    if (!USERNAME_RE.test(n)) { hint.textContent = BASE_HINT; hint.className = 'hint'; return; }
    nt = window.setTimeout(async () => {
      const r = await pk.usernameAvailable(n);
      if (nameIn.value !== n) return;
      if (!r.ok) { hint.textContent = r.code === 'not_live' ? 'Names can be checked once accounts open.' : r.message; hint.className = 'hint'; return; }
      hint.textContent = r.data.available ? `${n} is free.` : (r.data.reason || `${n} is taken. Try another.`);
      hint.className = `hint ${r.data.available ? 'is-ok' : 'is-err'}`;
    }, 350);
  });
  const signup = $<HTMLFormElement>('#p-signup')!;
  signup.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!USERNAME_RE.test(val('sName'))) return msg(signup, 'Pick a PK name: 3 to 16 characters, starting with a letter.', 'err');
    if (!emailOk(val('sEmail'))) return msg(signup, 'Enter a valid email.', 'err');
    if (pwd('sPass').length < 8) return msg(signup, 'Use at least 8 characters for the password.', 'err');
    msg(signup, 'Creating your account…'); const r = await pk.register(val('sEmail'), pwd('sPass'), val('sName'));
    say(signup, r, 'Account created. We emailed you a 6-digit code to verify your address.');
    if (r.ok) { $('#verifyBox')!.hidden = false; $<HTMLInputElement>('#vCode')!.focus(); }
  });
  $('#verifyBtn')!.addEventListener('click', async () => {
    if (!/^\d{6}$/.test(val('vCode'))) return msg(signup, 'Type the 6-digit code from the email.', 'err');
    const r = await pk.verifyEmail(val('vCode'));
    say(signup, r, 'Email verified.'); if (r.ok) done();
  });
  $('#resendBtn')!.addEventListener('click', async () => { say(signup, await pk.resendVerification(), 'Sent. Check your inbox.'); });

  const codeF = $<HTMLFormElement>('#p-code')!;
  let codeSent = false;
  codeF.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!emailOk(val('cEmail'))) return msg(codeF, 'Enter a valid email.', 'err');
    if (!codeSent) {
      msg(codeF, 'Sending…'); const r = await pk.requestCode(val('cEmail'));
      say(codeF, r, 'If that email has a PK account, a code is on its way.');
      if (r.ok) { codeSent = true; $('#cCodeRow')!.hidden = false; $('#cBtn')!.textContent = 'Log in with code'; $<HTMLInputElement>('#cCode')!.focus(); }
      return;
    }
    if (!/^\d{6}$/.test(val('cCode'))) return msg(codeF, 'Type the 6-digit code from the email.', 'err');
    const r = await pk.verifyCode(val('cEmail'), val('cCode'));
    say(codeF, r, 'Logged in.'); if (r.ok) done();
  });

  const pairF = $<HTMLFormElement>('#p-pair')!;
  pairF.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!/^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/.test(val('pCode'))) return msg(pairF, 'Type the 8-character code your launcher shows.', 'err');
    const r = await pk.claimPairCode(val('pCode'));
    say(pairF, r, 'Logged in.'); if (r.ok) done();
  });
}

/* ---------------- settings ---------------- */
if (page.includes('p-settings')) {
  const s = pk.session();
  if (s) $('#whoami')!.textContent = `Logged in as ${s.user.username}.`;
  const paint = (me: Me) => {
    $<HTMLInputElement>('#pName')!.value = me.username;
    if (me.usernameChangeAvailableAt && me.usernameChangeAvailableAt > Date.now())
      $('#pNameHint')!.textContent = `You can pick a new name on ${new Date(me.usernameChangeAvailableAt).toLocaleDateString()}. Changing only capital letters is free.`;
    $('#emailState')!.textContent = `${me.email} · ${me.emailVerified ? 'verified' : 'not verified yet'}`;
    $('#evRow')!.hidden = me.emailVerified;
    const list = $('#mcList')!; list.innerHTML = '';
    if (!me.minecraft.length) { const li = document.createElement('li'); li.className = 'mute'; li.textContent = 'No Minecraft profile linked.'; list.append(li); }
    for (const mc of me.minecraft) {
      const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = mc.name;
      const btn = document.createElement('button'); btn.className = 'btn btn--sm btn--line'; btn.type = 'button'; btn.textContent = 'Unlink';
      btn.addEventListener('click', async () => { const r = await pk.unlinkMinecraft(mc.uuid); say($('#fMc')!, r, `${mc.name} unlinked.`); if (r.ok) paint(r.data); });
      li.append(b, btn); list.append(li);
    }
  };
  if (s) paint(s.user);
  if (s && enabled) pk.me().then((r) => { if (r.ok) paint(r.data); });

  const prof = $<HTMLFormElement>('#fProfile')!;
  prof.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!USERNAME_RE.test(val('pName'))) return msg(prof, 'PK names are 3 to 16 characters and start with a letter.', 'err');
    const r = await pk.changeUsername(val('pName')); say(prof, r, 'Name saved.'); if (r.ok) paint(r.data);
  });
  const em = $<HTMLFormElement>('#fEmail')!;
  em.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(val('evCode'))) return msg(em, 'Type the 6-digit code from the email.', 'err');
    say(em, await pk.verifyEmail(val('evCode')), 'Email verified.');
  });
  $('#evResend')!.addEventListener('click', async () => { say(em, await pk.resendVerification(), 'Sent. Check your inbox.'); });
  const pw = $<HTMLFormElement>('#fPass')!;
  pw.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (pwd('wNew').length < 8) return msg(pw, 'Use at least 8 characters.', 'err');
    say(pw, await pk.changePassword(pwd('wCur'), pwd('wNew')), 'Password changed. Other devices were signed out.');
  });
  const sess = $('#fSess')!;
  $('#logout')!.addEventListener('click', () => { pk.logout(); msg(sess, 'Logged out on this browser.', 'ok'); });
  $('#logoutAll')!.addEventListener('click', async () => { say(sess, await pk.logoutAll(), 'Logged out on every device.'); });
}

/* ---------------- web app (PK Web) ---------------- */
if (page.includes('p-app')) {
  $('#appForm')!.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget as HTMLFormElement;
    if (!/^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/.test(val('aCode'))) return msg(f, 'Type the 8-character code your launcher shows.', 'err');
    const r = await pk.claimPairCode(val('aCode'));
    say(f, r, 'Connected. Chat opens here with the next update of PK Web.');
  });
}

/* ---------------- public profile ---------------- */
if (page.includes('p-profile')) {
  const rawName = (params.get('name') || '').trim();
  const name = /^[A-Za-z0-9_]{3,16}$/.test(rawName) ? rawName : '';
  const id = (params.get('id') || '').trim().slice(0, 64);
  const canvas = $<HTMLCanvasElement>('#profGl')!, poster = $('#profPoster')!;
  const boot = async (skin: string) => {
    try {
      const { createPlayer } = await import('../hero/player');
      const p = await createPlayer(canvas, { skin, still: reduced() });
      if (p) { canvas.classList.add('on'); poster.hidden = true; if (!reduced()) setTimeout(() => p.gesture('wave'), 400); }
    } catch { /* keep the poster */ }
  };
  const mcSkin = (n: string) => SKIN_API.replace('{name}', encodeURIComponent(n));
  const title = (n: string) => { $('#profName')!.textContent = n; document.title = `${n} — PK Launcher`; };
  if (id) {
    (async () => {
      const r = await pk.user(id);
      if (r.ok) {
        title(r.data.username);
        $('#profLine')!.textContent = r.data.mcName ? `Plays as ${r.data.mcName}.` : 'PK player.';
        boot(r.data.skinUrl || (r.data.mcName ? mcSkin(r.data.mcName) : `${B}img/pk-skin.png`));
      } else {
        $('#profLine')!.textContent = r.code === 'not_live' ? 'Profiles open with PK accounts.' : r.code === 'not_found' ? 'No PK player with this id.' : r.message;
        boot(`${B}img/pk-skin.png`);
      }
    })();
  } else if (name) {
    title(name);
    $('#profLine')!.textContent = `A preview with the Minecraft skin for “${name}”. Real profiles open with PK accounts.`;
    boot(mcSkin(name));
  } else {
    boot(`${B}img/pk-skin.png`);
  }
}
