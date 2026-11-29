import { $, reduced } from '../shared';
import { paintCTAs, loadRelease } from '../downloads';
import { pk, ROLES, type BoardEntry } from '../sdk/pk';
import { roleBadge, ROLE_LINE, head, boardValue, profileUrl, esc, accountsOn } from '../social/social';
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

/* ---- hero player: the PK mascot (an original skin drawn for this page), poster first, then live 3D ---- */
const HERO_SKIN = `${B}img/pk-hero-skin.png`;
const stageEl = $('#hxStage')!;
const poster = stageEl.querySelector<HTMLImageElement>('.hx__poster')!;
const showPoster = () => stageEl.classList.add('is-poster');
if (poster.complete && poster.naturalWidth) showPoster(); else { poster.addEventListener('load', showPoster, { once: true }); poster.addEventListener('error', () => stageEl.classList.add('gl-off'), { once: true }); }
function bootPlayer() {
  const canvas = $<HTMLCanvasElement>('#hxGl')!;
  const go = async () => {
    try {
      const { createPlayer } = await import('../hero/player');
      const p = await createPlayer(canvas, { skin: HERO_SKIN, still: reduced(), dprCap: 1.75 });
      if (!p) { stageEl.classList.add('gl-off'); return; }
      stageEl.classList.add('gl-on');
      canvas.addEventListener('click', () => p.gesture('jump'));
      if (reduced()) return;
      setTimeout(() => p.gesture('wave'), 900);
      // a gentle idle: every so often a look around or a nod, only while the card is on screen
      let onScreen = true;
      new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; }).observe(canvas);
      const moves = ['look', 'nod', 'look', 'wave'] as const; let k = 0;
      setInterval(() => { if (onScreen && document.visibilityState === 'visible') p.gesture(moves[k++ % moves.length]); }, 9000);
    } catch { stageEl.classList.add('gl-off'); /* keep the poster */ }
  };
  if (getComputedStyle(stageEl).display === 'none') return;
  if (document.readyState === 'complete') idle(go); else addEventListener('load', () => idle(go), { once: true });
}
bootPlayer();

/* ---- screenshots: soft skeleton, then a blur-up once each image arrives ---- */
document.querySelectorAll<HTMLImageElement>('.fx__it .frame img').forEach((im) => {
  if (im.complete && im.naturalWidth) return;
  const f = im.closest('.frame')!; f.classList.add('is-wait');
  const done = () => f.classList.remove('is-wait');
  im.addEventListener('load', done, { once: true }); im.addEventListener('error', done, { once: true });
});

/* ---- live top 5 ---- */
const list = $('#top5')!, empty = $('#topEmpty')!, meLine = $('#topMe')!, live = $('#topLive')!, crown = $('#hxCrown')!;
function row(e: BoardEntry, me = false) {
  const a = document.createElement('a'); a.className = `lb__r${me ? ' is-me' : ''}`; a.href = profileUrl(e.username); a.dataset.rank = String(e.rank);
  a.innerHTML = `<span class="lb__n">${e.rank}</span><span class="lb__h"></span><span class="lb__who"><b>${esc(e.username)}</b>${roleBadge(e.role, { quiet: true })}</span><span class="lb__v">${boardValue('level', e.value, e.level)}</span>`;
  a.querySelector('.lb__h')!.replaceWith(head(e.skinUrl));
  const li = document.createElement('li'); li.style.display = 'contents'; li.append(a); return li;
}
function settle(ok: boolean) {
  list.setAttribute('aria-busy', 'false'); meLine.classList.remove('is-loading');
  list.classList.add(ok ? 'is-in' : 'is-idle');
}
async function loadTop() {
  if (!accountsOn()) { settle(false); empty.hidden = false; empty.innerHTML = '<b>The board opens with PK accounts.</b>'; meLine.textContent = ''; return; }
  const r = await pk.leaderboard('level', 5);
  if (r.ok && r.data.entries.length) {
    list.replaceChildren(...r.data.entries.slice(0, 5).map((e) => row(e, !!s && e.username.toLowerCase() === s.user.username.toLowerCase())));
    settle(true);
    live.classList.remove('is-off');
    const top = r.data.entries[0];
    crown.innerHTML = `<b>#1</b> · ${esc(top.username)}`;
    meLine.innerHTML = r.data.me ? `You: <b>#${r.data.me.rank}</b> · ${boardValue('level', r.data.me.value, r.data.me.level)}` : s ? 'Play to get on the board.' : `<a class="inl" href="${B}signup/">Sign up</a> to get on it.`;
    return;
  }
  // empty board, endpoint not live yet, or a network problem: keep the ghost rows and say why
  settle(false);
  empty.hidden = false;
  if (r.ok) empty.innerHTML = '<b>No one is on the board yet.</b> The first players to level up take the top spots.';
  else if (r.code === 'soon') empty.innerHTML = '<b>The live board switches on with the next server update.</b> Sign up now and you\'re on it from day one.';
  else empty.innerHTML = `<b>Couldn't load the board.</b> ${esc(r.message)}`;
  meLine.textContent = s ? `Signed in as ${s.user.username}` : '';
}
loadTop();
