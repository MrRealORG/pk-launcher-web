import { $, reduced } from '../shared';
import { paintCTAs, loadRelease } from '../downloads';
import { pk, ROLES, type BoardEntry } from '../sdk/pk';
import { roleBadge, ROLE_LINE, head, boardValue, profileUrl, esc, skinFor, accountsOn } from '../social/social';
import './landing.css';

const B = import.meta.env.BASE_URL;
paintCTAs();
const idle = (cb: () => void) => ((window as Window & { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback || ((f: () => void) => setTimeout(f, 300)))(cb, { timeout: 1500 });
idle(() => loadRelease(() => {}));

/* ---- signed in: the main button becomes Play ---- */
const s = accountsOn() ? pk.session() : null;
if (s) {
  const main = $<HTMLAnchorElement>('#hxMain')!;
  main.href = `${B}play/`; main.querySelector('span')!.textContent = 'Play';
  $('#hxAlt')!.innerHTML = `Signed in as <a href="${B}me/">${esc(s.user.username)}</a>`;
  const pm = $<HTMLAnchorElement>('#pressMain')!; pm.href = `${B}me/`; pm.textContent = 'Open your profile';
  const road = document.querySelector('[data-step="account"]');
  if (road) { road.classList.add('is-done'); const a = road.querySelector<HTMLAnchorElement>('[data-road-link]')!; a.href = `${B}me/`; a.textContent = 'Done · your profile →'; }
}

/* ---- roles legend ---- */
$('#roleList')!.innerHTML = ROLES.map((r) => `<li>${roleBadge(r, { big: true })}<span>${ROLE_LINE[r]}</span></li>`).join('');

/* ---- 3D player over the board: #1's skin, else yours, else the PK default ---- */
let player: { setSkin(src: string): Promise<void>; gesture(g: 'wave' | 'jump'): void } | null = null;
let wantSkin: string | null = null;
async function stage(skinUrl: string | null) {
  const skin = await skinFor(skinUrl);
  wantSkin = skin;
  if (player) { player.setSkin(skin).catch(() => {}); return; }
}
function bootPlayer() {
  const canvas = $<HTMLCanvasElement>('#hxGl')!, wrap = canvas.parentElement!;
  const go = async () => {
    try {
      const { createPlayer } = await import('../hero/player');
      const p = await createPlayer(canvas, { skin: wantSkin || `${B}img/pk-skin.png`, still: reduced(), dprCap: 1.5 });
      if (!p) return;
      player = p; wrap.classList.add('gl-on');
      if (wantSkin) p.setSkin(wantSkin).catch(() => {});
      if (!reduced()) setTimeout(() => p.gesture('wave'), 700);
      canvas.addEventListener('click', () => p.gesture('jump'));
    } catch { /* keep the poster */ }
  };
  if (getComputedStyle(wrap).display === 'none') return;
  addEventListener('load', () => idle(go), { once: true });
  if (document.readyState === 'complete') idle(go);
}
bootPlayer();

/* ---- live top 5 ---- */
const list = $('#top5')!, empty = $('#topEmpty')!, meLine = $('#topMe')!, live = $('#topLive')!, crown = $('#hxCrown')!;
function row(e: BoardEntry, me = false) {
  const a = document.createElement('a'); a.className = `lb__r${me ? ' is-me' : ''}`; a.href = profileUrl(e.username); a.dataset.rank = String(e.rank);
  a.innerHTML = `<span class="lb__n">${e.rank}</span><span class="lb__h"></span><span class="lb__who"><b>${esc(e.username)}</b>${roleBadge(e.role, { quiet: true })}</span><span class="lb__v">${boardValue('level', e.value, e.level)}</span>`;
  a.querySelector('.lb__h')!.replaceWith(head(e.skinUrl));
  const li = document.createElement('li'); li.style.display = 'contents'; li.append(a); return li;
}
async function loadTop() {
  if (!accountsOn()) { empty.hidden = false; empty.innerHTML = '<b>The board opens with PK accounts.</b>'; meLine.textContent = ''; return; }
  const r = await pk.leaderboard('level', 5);
  if (r.ok && r.data.entries.length) {
    list.replaceChildren(...r.data.entries.slice(0, 5).map((e) => row(e, !!s && e.username.toLowerCase() === s.user.username.toLowerCase())));
    live.classList.remove('is-off');
    const top = r.data.entries[0];
    crown.innerHTML = `#1 · ${esc(top.username)}`;
    stage(top.skinUrl);
    meLine.innerHTML = r.data.me ? `You: <b>#${r.data.me.rank}</b> · ${boardValue('level', r.data.me.value, r.data.me.level)}` : s ? 'Play to get on the board.' : `<a class="inl" href="${B}signup/">Sign up</a> to get on it.`;
    return;
  }
  // empty board, endpoint not live yet, or a network problem: keep the ghost rows and say why
  empty.hidden = false;
  if (r.ok) empty.innerHTML = '<b>No one is on the board yet.</b> The first players to level up take the top spots.';
  else if (r.code === 'soon') empty.innerHTML = '<b>The live board switches on with the next server update.</b> Sign up now and you\'re on it from day one.';
  else empty.innerHTML = `<b>Couldn't load the board.</b> ${esc(r.message)}`;
  meLine.textContent = s ? `Signed in as ${s.user.username}` : '';
  if (s) stage(s.user.skinUrl);
}
loadTop();
