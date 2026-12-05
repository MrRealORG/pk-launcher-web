import { $, reduced } from '../shared';
import { mcSkin } from '../social/mcskin';
import { pk, type Profile, type Me } from '../sdk/pk';
import { roleBadge, nf, hours, joined, esc, skinFor, accountsOn, profileUrl, DEFAULT_SKIN } from '../social/social';
import '../inner.css';
import './account.css';
import './social-pages.css';

const B = import.meta.env.BASE_URL;
const isMe = document.body.classList.contains('p-me');
const params = new URLSearchParams(location.search);

/* ---- 3D player ---- */
const canvas = $<HTMLCanvasElement>('#pfGl')!, stageEl = $('#pfStage')!;
type P = { setSkin(s: string): Promise<void>; gesture(g: 'wave' | 'sixseven' | 'jump'): void };
let player: P | null = null, pending: string | null = null, booting = false;
async function show(skin: string) {
  pending = skin;
  if (player) { await player.setSkin(skin).catch(() => player!.setSkin(DEFAULT_SKIN)); return; }
  if (booting) return; booting = true;
  try {
    const { createPlayer } = await import('../hero/player');
    let p = await createPlayer(canvas, { skin: pending, still: reduced() }).catch(() => null);
    if (!p) p = await createPlayer(canvas, { skin: DEFAULT_SKIN, still: reduced() }).catch(() => null);
    if (!p) return;
    player = p; stageEl.classList.add('gl-on');
    if (pending && pending !== skin) p.setSkin(pending).catch(() => {});
    if (!reduced()) setTimeout(() => p!.gesture('wave'), 500);
    canvas.addEventListener('click', () => p!.gesture('jump'));
  } finally { booting = false; }
}
document.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((b) => b.addEventListener('click', () => player?.gesture(b.dataset.move as 'wave')));

/* ---- painting ---- */
const nameEl = $('#pfName')!, tags = $('#pfTags')!, lv = $('#pfLv')!, stats = $('#pfStats')!, line = $('#pfLine')!, act = $('#pfAct')!;
const human = (k: string) => k.replace(/^badge:/, '').replace(/_?(Sec|Seconds|Secs)$|_sec(onds)?$/, '').replace(/[_:-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^\w/, (c) => c.toUpperCase());
function badgeName(b: Profile['badges'][number]) { return typeof b === 'string' ? human(b) : human(b.label || b.name || b.id || ''); }
function statValue(k: string, v: unknown) {
  if (typeof v === 'number') return /sec|playtime|time/i.test(k) ? hours(v) : nf.format(v);
  if (typeof v === 'string' || typeof v === 'boolean') return String(v);
  return null;
}
function title(n: string) { nameEl.textContent = n; document.title = `${n} — PK Launcher`; }
function paintProfile(p: Profile) {
  title(p.username);
  const badges = (p.badges || []).map(badgeName).filter(Boolean);
  tags.innerHTML = roleBadge(p.role, { big: true }) + badges.map((b) => `<span class="badge px">${esc(b)}</span>`).join('');
  lv.hidden = false;
  lv.querySelector('[data-v=level]')!.textContent = nf.format(p.level ?? 0);
  lv.querySelector('[data-v=season]')!.textContent = nf.format(p.seasonLevel ?? 0);
  lv.querySelector('[data-v=joined]')!.textContent = joined(p.createdAt);
  const rows = Object.entries(p.stats || {}).map(([k, v]) => [human(k), statValue(k, v)] as const).filter(([, v]) => v !== null).slice(0, 8);
  stats.hidden = !rows.length;
  stats.innerHTML = rows.map(([k, v]) => `<div><dt class="label">${esc(k)}</dt><dd class="px">${esc(v)}</dd></div>`).join('');
}
function paintBasic(username: string, role: unknown, createdAt?: number | string) {
  title(username);
  tags.innerHTML = roleBadge(role, { big: true });
  if (createdAt) { lv.hidden = false; lv.querySelector('[data-v=joined]')!.textContent = joined(createdAt); }
}
const btn = (href: string, text: string, cls = 'btn btn--sm btn--line') => `<a class="${cls}" href="${href}">${text}</a>`;

/* ================= public profile /u/?name= (also /u/#name and /u/<name> via 404 redirect) ================= */
async function loadPublic(raw: string) {
  const name = raw.trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9_]{1,16}$/.test(name)) { show(DEFAULT_SKIN); return; }
  title(name); line.textContent = 'Loading…';
  if (!accountsOn()) { line.textContent = 'Profiles open with PK accounts.'; show(DEFAULT_SKIN); return; }
  const r = await pk.profile(name);
  const mine = pk.session()?.user.username.toLowerCase() === name.toLowerCase();
  const share = `<button class="btn btn--sm" type="button" id="pfShare">Copy link</button>`;
  if (r.ok) {
    paintProfile(r.data);
    line.textContent = mine ? 'This is your public page. Anyone with the link sees this.' : '';
    line.hidden = !line.textContent;
    act.innerHTML = share + btn(`${B}leaderboard/`, 'Leaderboard') + (mine ? btn(`${B}me/`, 'Edit your profile') : '');
    show(await skinFor(r.data.skinUrl));
  } else if (r.code === 'soon') {
    paintBasic(name, mine ? pk.session()!.user.role : 'member');
    line.textContent = 'Public profiles switch on with the next PK server update. This link will work then.';
    act.innerHTML = share + btn(`${B}leaderboard/`, 'Leaderboard');
    show(mine ? await skinFor(pk.session()!.user.skinUrl) : DEFAULT_SKIN);
  } else if (r.code === 'not_found') {
    title('No such player');
    line.innerHTML = `Nobody has the PK name <b>${esc(name)}</b> yet. <a href="${B}signup/">Claim it</a>.`;
    show(DEFAULT_SKIN);
  } else {
    line.textContent = r.message; show(DEFAULT_SKIN);
  }
  $('#pfShare')?.addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(new URL(profileUrl(name), location.href).href); b.textContent = 'Copied'; } catch { b.textContent = 'Copy failed'; }
    setTimeout(() => (b.textContent = 'Copy link'), 1400);
  });
}

if (!isMe) {
  const name = params.get('name') || params.get('u') || decodeURIComponent(location.hash.slice(1));
  if (name) loadPublic(name); else show(DEFAULT_SKIN);
  $('#pfFind')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = ($<HTMLInputElement>('#pfQ')!.value || '').trim();
    if (q) location.href = profileUrl(q);
  });
}

/* ================= own profile /me/ ================= */
if (isMe) {
  const s = accountsOn() ? pk.session() : null;
  if (!s) {
    title('Not signed in');
    line.textContent = accountsOn() ? 'Sign in to see your profile, your level and your rank.' : 'PK accounts are not open yet.';
    act.innerHTML = btn(`${B}signin/?next=me/`, 'Sign in', 'btn') + btn(`${B}signup/`, 'Sign up');
    show(DEFAULT_SKIN);
  } else {
    const box = $('#meBox')!; box.hidden = false;
    let baseSkin = DEFAULT_SKIN;
    const paintMe = (me: Me) => {
      paintBasic(me.username, me.role, me.createdAt);
      $('#meEmail')!.textContent = me.email || '—';
      $('#meName')!.textContent = me.username;
      if (me.minecraft?.length) $('#meMc')!.textContent = me.minecraft.map((m) => m.name).join(', ');
      $('#meVerify')!.hidden = !!me.emailVerified;
    };
    paintMe(s.user);
    line.textContent = params.has('welcome') ? `Welcome to PK, ${s.user.username}. This is your profile.` : '';
    line.hidden = !line.textContent;
    act.innerHTML = btn(profileUrl(s.user.username), 'Public page', 'btn btn--sm') + btn(`${B}leaderboard/`, 'Leaderboard') + btn(`${B}play/`, 'Play');
    (async () => {
      const r = await pk.me();
      if (!r.ok) { if (r.code === 'unauthorized') location.href = `${B}signin/?next=me/`; return; }
      pk.remember(r.data); paintMe(r.data);
      const byName = r.data.mcName ? await mcSkin(r.data.mcName) : null;
      const mcSkinUrl = r.data.minecraft?.[0]?.skinUrl || byName?.url || null;
      const pr = await pk.profile(r.data.username);
      if (pr.ok) { paintProfile(pr.data); baseSkin = await skinFor(pr.data.skinUrl || r.data.skinUrl || mcSkinUrl); }
      else baseSkin = await skinFor(r.data.skinUrl || mcSkinUrl);
      if (!pr.ok && pr.code === 'soon') { lv.hidden = false; }
      show(baseSkin);
    })();
    show(DEFAULT_SKIN);
    $('#meOut')!.addEventListener('click', () => { pk.logout(); location.href = B; });
    const skinMsg = $('#skinMsg')!;
    $('#skinForm')!.addEventListener('submit', async (e) => {
      e.preventDefault();
      const n = ($<HTMLInputElement>('#skinName')!.value || '').trim();
      if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { skinMsg.textContent = 'Minecraft names are 3 to 16 letters, numbers or _.'; return; }
      skinMsg.textContent = 'Loading…';
      const found = await mcSkin(n);
      if (found.missing) { skinMsg.textContent = `No Minecraft: Java Edition player is called ${n}.`; return; }
      const url = found.url;
      const ok = (await skinFor(url)) === url;
      if (!ok) { skinMsg.textContent = `Couldn't load a skin for ${n}. Try again in a moment.`; return; }
      await show(url); skinMsg.textContent = `Previewing ${n}'s skin. Only you see this.`;
      player?.gesture('wave');
    });
    $('#skinReset')!.addEventListener('click', () => { show(baseSkin); skinMsg.textContent = 'Back to your skin.'; });
  }
}
