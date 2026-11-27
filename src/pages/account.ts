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
const pwd = (id: string) => $<HTMLInputElement>(`#${id}`)?.value || '';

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

