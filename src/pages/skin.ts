import { $, $$, reduced } from '../shared';
import { pk } from '../sdk/pk';
import { accountsOn, esc, head, roleBadge } from '../social/social';
import { fastGL } from '../gpu';
import { REPORT_REASONS, creatorUrl, downloadUrl, favs, fmt, getSkin, launcherLink, like, listSkins, removeSkin, report, toggleFav, type Skin } from '../skins/data';
import { card } from '../skins/card';
import type { PlayerApi, Gesture } from '../hero/player';
import '../inner.css';
import './social-pages.css';
import './skins.css';

const B = import.meta.env.BASE_URL;
const id = new URLSearchParams(location.search).get('id') || location.hash.slice(1);
const stage = $('#sdStage')!, gl = $<HTMLCanvasElement>('#sdGl')!, poster = $<HTMLImageElement>('#sdPoster')!;
const nameEl = $('#sdName')!, msg = $('#sdMsg')!;
const likeBtn = $<HTMLButtonElement>('#sdLike')!;
let player: PlayerApi | null = null, skin: Skin | null = null;

const say = (html: string, keep = false) => { msg.hidden = false; msg.innerHTML = `<span>${html}</span>`; if (!keep) setTimeout(() => (msg.hidden = true), 6000); };

/* ---------- 3D viewer: drag to turn, moves, spin ---------- */
let yaw = 0, spin = false, raf = 0;
async function viewer(src: string) {
  const use3d = fastGL() || new URLSearchParams(location.search).has('3d');
  if (!use3d) { showPoster(src); return; }
  const { createPlayer } = await import('../hero/player');
  player = await createPlayer(gl, { skin: src, still: reduced(), dprCap: 2, view: { fit: 50, fitW: 40, cy: 15.5 } }).catch(() => null);
  if (!player) { showPoster(src); return; }
  poster.hidden = true;
  if (!reduced()) setTimeout(() => player?.gesture('wave'), 450);
  let drag: { x: number; y0: number } | null = null;
  gl.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y0: yaw }; gl.setPointerCapture(e.pointerId); stopSpin(); });
  gl.addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw = drag.y0 + (e.clientX - drag.x) / 90; player!.setView({ yaw }); stage.classList.add('is-turned');
  });
  const end = () => (drag = null);
  gl.addEventListener('pointerup', end); gl.addEventListener('pointercancel', end);
  gl.tabIndex = 0;
  gl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); yaw += e.key === 'ArrowLeft' ? -0.3 : 0.3; player!.setView({ yaw }); stage.classList.add('is-turned'); }
  });
}
function showPoster(src: string) {
  // no fast WebGL: a crisp flat front view from the PNG
  import('../skins/thumbs').then(async ({ thumb }) => {
    if (!poster.classList.contains('is-render')) { const t = await thumb(src); if (!t) return; poster.src = t.toDataURL(); }
    poster.hidden = false; gl.hidden = true; $('#sdHint')!.hidden = true;
  });
  $$<HTMLButtonElement>('.skd__moves button').forEach((b) => (b.disabled = true));
}
const spinBtn = $<HTMLButtonElement>('[data-spin]')!;
function stopSpin() { spin = false; spinBtn.setAttribute('aria-pressed', 'false'); cancelAnimationFrame(raf); }
spinBtn.addEventListener('click', () => {
  if (!player) return;
  spin = !spin; spinBtn.setAttribute('aria-pressed', String(spin));
  if (!spin) { cancelAnimationFrame(raf); return; }
  let last = performance.now();
  const step = (t: number) => { if (!spin) return; yaw += (t - last) / 1000 * 1.1; last = t; player!.setView({ yaw }); stage.classList.add('is-turned'); raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
});
$$<HTMLButtonElement>('[data-move]').forEach((b) => b.addEventListener('click', () => player?.gesture(b.dataset.move as Gesture)));

/* ---------- paint ---------- */
function paintLike() {
  if (!skin) return;
  const on = skin.original ? favs().has(skin.id) : !!skin.likedByMe;
  likeBtn.setAttribute('aria-pressed', String(on));
  likeBtn.querySelector('span')!.textContent = skin.original ? (on ? 'Saved' : 'Save') : `${on ? 'Liked' : 'Like'}${skin.likes ? ' · ' + fmt.format(skin.likes) : ''}`;
  likeBtn.title = skin.original ? 'PK Originals are saved in this browser' : '';
}
function paint(s: Skin) {
  skin = s;
  document.title = `${s.name}: ${s.original ? 'PK Original' : 'skin by ' + s.creator.username} — PK Launcher Skins`;
  nameEl.textContent = s.name; $('#sdCrumb')!.textContent = s.name;
  $('#sdTags')!.innerHTML = (s.original ? '<span class="tag">PK Original</span>' : '') + '<span class="tag tag--plain">Free</span>'
    + s.tags.map((t) => `<a class="tag tag--plain" href="${B}skins/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('');
  const by = $<HTMLAnchorElement>('#sdBy')!;
  by.href = creatorUrl(s.original ? 'PK' : s.creator.username);
  by.replaceChildren();
  if (!s.original) by.append(head(s.creator.skinUrl));
  by.insertAdjacentHTML('beforeend', s.original ? '<span>By <b>the PK Team</b></span>' : `<span>By <b>${esc(s.creator.username)}</b></span>${roleBadge(s.creator.role, { quiet: true })}`);
  $('#sdDesc')!.textContent = s.description;
  const stats = $('#sdStats')!;
  stats.innerHTML = s.original
    ? `<div><dt class="label">Collection</dt><dd class="px">PK</dd></div><div><dt class="label">Arms</dt><dd class="px">${s.model === 'slim' ? 'Slim' : 'Classic'}</dd></div><div><dt class="label">Price</dt><dd class="px">Free</dd></div>`
    : `<div><dt class="label">Likes</dt><dd class="px">${fmt.format(s.likes ?? 0)}</dd></div><div><dt class="label">Downloads</dt><dd class="px">${fmt.format(s.downloads ?? 0)}</dd></div><div><dt class="label">Shared</dt><dd class="px">${new Date(s.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</dd></div>`;
  const model = s.model === 'slim' ? 'Slim' : 'Classic';
  $('#sdModel')!.textContent = model; $('#sdModelTag')!.textContent = `${model} arms`;
  const dl = $<HTMLAnchorElement>('#sdDl')!; dl.href = downloadUrl(s); dl.download = s.name.replace(/[^A-Za-z0-9 _-]/g, '').trim().replace(/\s+/g, '-') + '.png';
  const use = $<HTMLAnchorElement>('#sdUse')!; use.href = launcherLink(s);
  use.addEventListener('click', () => {
    // If PK Launcher isn't installed nothing happens: open the manual steps after a moment.
    setTimeout(() => { if (document.visibilityState === 'visible') ($('#sdHow') as HTMLDetailsElement).open = true; }, 1400);
  });
  $('#sdReport')!.hidden = s.original || !!s.mine;
  $('#sdDelete')!.hidden = !s.mine;
  paintLike();
  if (s.thumb) { poster.src = s.thumb; poster.classList.add('is-render'); poster.hidden = false; }
  viewer(s.png);
  related(s);
}

async function related(s: Skin) {
  const page = await listSkins({ sort: 'popular', tag: s.tags[0], limit: 8 });
  const list = page.skins.filter((x) => x.id !== s.id).slice(0, 6);
  const box = $('#sdMore')!;
  if (!list.length) { $('.skd__more')!.remove(); return; }
  list.forEach((x, i) => box.append(card(x, i)));
}

/* ---------- actions ---------- */
likeBtn.addEventListener('click', async () => {
  if (!skin) return;
  likeBtn.classList.remove('is-pop'); void likeBtn.offsetWidth; likeBtn.classList.add('is-pop');
  if (skin.original) { toggleFav(skin.id); paintLike(); return; }
  if (!accountsOn() || !pk.session()) { say(`<a href="${B}signin/?next=${encodeURIComponent(location.pathname + location.search)}">Sign in</a> with your PK account to like skins.`); return; }
  const on = !skin.likedByMe;
  skin.likedByMe = on; skin.likes = Math.max(0, (skin.likes ?? 0) + (on ? 1 : -1)); paintLike(); // optimistic
  const r = await like(skin.id, on);
  if (r.ok) { skin.likes = r.data.likes; skin.likedByMe = r.data.liked; paintLike(); }
  else { skin.likedByMe = !on; skin.likes = Math.max(0, (skin.likes ?? 0) + (on ? -1 : 1)); paintLike(); say(esc(r.message)); }
});
$('#sdCopy')!.addEventListener('click', async (e) => {
  if (!skin) return;
  const b = e.currentTarget as HTMLButtonElement;
  try { await navigator.clipboard.writeText(new URL(skin.png, location.href).href); b.textContent = 'Copied'; } catch { b.textContent = 'Copy failed'; }
  setTimeout(() => (b.textContent = 'Copy skin link'), 1600);
});
$('#sdDelete')!.addEventListener('click', async () => {
  if (!skin || !confirm(`Delete “${skin.name}” from the marketplace? This can't be undone.`)) return;
  const r = await removeSkin(skin.id);
  if (r.ok) location.href = `${B}skins/`; else say(esc(r.message));
});

// report dialog
const dlg = $<HTMLDialogElement>('#sdRepDlg')!, repMsg = $('#sdRepMsg')!;
$('#sdRepReasons')!.insertAdjacentHTML('beforeend', REPORT_REASONS.map(([v, l], i) => `<label><input type="radio" name="reason" value="${v}"${i === 0 ? ' checked' : ''}><span>${l}</span></label>`).join(''));
$('#sdReport')!.addEventListener('click', () => {
  if (!accountsOn() || !pk.session()) { say(`<a href="${B}signin/?next=${encodeURIComponent(location.pathname + location.search)}">Sign in</a> to report a skin.`); return; }
  repMsg.hidden = true; dlg.showModal();
});
$('#sdRepForm')!.addEventListener('submit', async (e) => {
  const sub = (e as SubmitEvent).submitter as HTMLButtonElement | null;
  if (sub?.value !== 'send' || !skin) return;
  e.preventDefault();
  const reason = ($('#sdRepForm input[name=reason]:checked') as HTMLInputElement).value;
  const r = await report(skin.id, reason, $<HTMLTextAreaElement>('#sdRepNote')!.value.trim());
  if (r.ok) { dlg.close(); say(r.data.already ? 'You already reported this skin. Thanks.' : 'Thanks. A moderator will look at it.'); $('#sdReport')!.hidden = true; }
  else { repMsg.hidden = false; repMsg.innerHTML = `<span>${esc(r.message)}</span>`; }
});

/* ---------- boot ---------- */
(async () => {
  if (!id) { nameEl.textContent = 'No skin picked'; say(`<a href="${B}skins/">Browse the marketplace</a>.`, true); return; }
  const r = await getSkin(id);
  if (r.skin) { paint(r.skin); return; }
  nameEl.textContent = r.live ? 'Skin not found' : "Can't load this skin";
  say(r.live ? `It may have been removed. <a href="${B}skins/">Browse the marketplace</a>.` : `${esc(r.message || '')} <a href="${B}skins/">See the PK Originals</a>.`, true);
  $('.skd__acts')!.remove(); $('.skd__how')!.remove(); $('.skd__fine')!.remove(); $('.skd__moves')!.remove(); $('.skd__more')!.remove();
})();
