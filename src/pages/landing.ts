import { fastGL } from '../gpu';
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

/* ---- the PK mascot (an original skin drawn for this page) ----
 * Every stage shows a poster first (a still rendered from the same model and camera, so the swap
 * does not jump). One WebGL canvas exists on the page: it moves to whichever stage is most on
 * screen and takes that stage's camera. The renderer itself stops drawing when the canvas is
 * off-screen or the tab is hidden, and caps DPR at 2. */
type Api = import('../hero/player').PlayerApi;
type View = import('../hero/player').View;
const HERO_SKIN = `${B}img/pk-hero-skin.png`;
const RM = reduced();
const stages = Array.from(document.querySelectorAll<HTMLElement>('.stg[data-stage]'));
const viewOf = (el: HTMLElement): Partial<View> => ({ fit: +el.dataset.fit!, fitW: +el.dataset.fitw!, cy: +el.dataset.cy!, yaw: +el.dataset.yaw!, pitch: 0 });
stages.forEach((st) => {
  const im = st.querySelector<HTMLImageElement>('.stg__poster');
  if (!im) return;
  const on = () => st.classList.add('is-poster');
  if (im.complete && im.naturalWidth) on(); else { im.addEventListener('load', on, { once: true }); im.addEventListener('error', () => st.classList.add('gl-off'), { once: true }); }
});
const heroStage = $('#hxStage')!;
const canvas = $<HTMLCanvasElement>('#hxGl')!;
let player: Api | null = null;
let here: HTMLElement = heroStage;
const ratios = new Map<HTMLElement, number>();
const turnSec = $('#turn')!;
const turnLines = Array.from(turnSec.querySelectorAll('.turn__lines li'));
let turnP = 0, waved = { hero: false, press: false, turn: false };

function moveTo(st: HTMLElement) {
  if (!player || st === here) return;
  const prev = here; here = st;
  prev.classList.remove('gl-on');
  canvas.style.transition = 'none'; canvas.style.opacity = '0';
  st.appendChild(canvas);
  player.setView({ ...viewOf(st), yaw: st.dataset.stage === 'turn' ? turnYaw() : +st.dataset.yaw! });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    canvas.style.transition = ''; canvas.style.opacity = '';
    st.classList.add('gl-on');
    onArrive(st);
  }));
}
function onArrive(st: HTMLElement) {
  if (!player || RM) return;
  const k = st.dataset.stage;
  if (k === 'press') player.gesture('wave');
  else if (k === 'pose') player.gesture('walk');
  else if (k === 'hero' && !waved.hero) { waved.hero = true; setTimeout(() => player?.gesture('wave'), 700); }
}
function pick() {
  let best: HTMLElement | null = null, r = 0;
  ratios.forEach((v, el) => { if (v > r) { r = v; best = el; } });
  if (best && r > 0.15) moveTo(best);
}
const sio = new IntersectionObserver((es) => { es.forEach((e) => ratios.set(e.target as HTMLElement, e.intersectionRatio)); pick(); }, { threshold: [0, 0.15, 0.3, 0.5, 0.7, 0.9, 1] });

function bootPlayer() {
  // Software-drawn WebGL (no usable GPU) or Save-Data: keep the posters, which show the same mascot.
  if (!fastGL()) { stages.forEach((st) => st.classList.add('gl-off')); return; }
  const go = async () => {
    try {
      const { createPlayer } = await import('../hero/player');
      const p = await createPlayer(canvas, { skin: HERO_SKIN, still: RM, dprCap: 2, view: viewOf(heroStage) });
      if (!p) { stages.forEach((st) => st.classList.add('gl-off')); return; }
      player = p;
      heroStage.classList.add('gl-on');
      canvas.addEventListener('click', () => p.gesture('jump'));
      stages.forEach((st) => sio.observe(st));
      onArrive(heroStage);
      if (RM) return;
      // a gentle idle wherever the mascot is: a look around or a nod now and then
      const moves = ['look', 'nod', 'look', 'wave'] as const; let k = 0;
      setInterval(() => {
        if (document.visibilityState !== 'visible' || (ratios.get(here) ?? 1) < 0.15) return;
        const st = here.dataset.stage;
        if (st === 'turn') return;
        p.gesture(st === 'pose' ? (k++ % 2 ? 'walk' : 'look') : moves[k++ % moves.length]);
      }, 8000);
    } catch { stages.forEach((st) => st.classList.add('gl-off')); /* keep the posters */ }
  };
  if (document.readyState === 'complete') idle(go); else addEventListener('load', () => idle(go), { once: true });
}
bootPlayer();

/* ---- the light switch: a pull cord on the hero. On by default, the choice is remembered ---- */
{
  const btn = $<HTMLButtonElement>('#hxLight')!, root = document.documentElement, hx = $('.hx')!;
  const paint = () => btn.setAttribute('aria-pressed', String(!root.classList.contains('pk-dark')));
  hx.classList.add('no-tr'); paint(); requestAnimationFrame(() => requestAnimationFrame(() => hx.classList.remove('no-tr')));
  let pullT = 0;
  btn.addEventListener('click', () => {
    const dark = root.classList.toggle('pk-dark');
    try { localStorage.setItem('pk-light', dark ? 'off' : 'on'); } catch { /* private mode */ }
    paint();
    if (!RM) { btn.classList.add('is-pull'); clearTimeout(pullT); pullT = window.setTimeout(() => btn.classList.remove('is-pull'), 160); }
  });
}

/* ---- scroll: hero parallax, the turn section, numbers ---- */
const mark = $('.hx__mark')!;
const turnYaw = () => (RM ? 0 : Math.PI * 2 * Math.min(1, Math.max(0, (turnP - 0.08) / 0.62)));
function onScroll() {
  const y = scrollY, vh = innerHeight;
  document.body.classList.toggle('nav-on', y > vh * 0.55);
  if (!RM) {
    const k = Math.min(1, y / vh);
    mark.style.transform = `translate3d(0, ${(y * 0.22).toFixed(1)}px, 0)`;
    mark.style.opacity = String(Math.max(0, 1 - k * 1.4));
    heroStage.style.transform = `translate3d(0, ${(y * 0.1).toFixed(1)}px, 0) scale(${(1 + k * 0.04).toFixed(4)})`;
  }
  const r = turnSec.getBoundingClientRect();
  const span = Math.max(1, r.height - vh);
  turnP = Math.min(1, Math.max(0, -r.top / span));
  if (!RM) {
    const i = turnP < 0.34 ? 0 : turnP < 0.67 ? 1 : 2;
    turnLines.forEach((li, j) => li.classList.toggle('is-on', j === i));
    if (player && here.dataset.stage === 'turn') {
      player.setView({ yaw: turnYaw() });
      if (turnP > 0.78 && !waved.turn) { waved.turn = true; player.gesture('wave'); }
      if (turnP < 0.6) waved.turn = false;
    }
  }
}
let ticking = false;
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); } }, { passive: true });
addEventListener('resize', onScroll, { passive: true });
onScroll();
if (RM) turnLines.forEach((li) => li.classList.add('is-on'));

// big numbers count up once, when they come into view
if (!RM) {
  const nio = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; nio.unobserve(e.target);
    const el = e.target as HTMLElement, to = +el.dataset.count!; if (!to) return;
    const t0 = performance.now(), d = 1100;
    const step = (t: number) => { const q = Math.min(1, (t - t0) / d); el.textContent = String(Math.round(to * (1 - Math.pow(1 - q, 3)))); if (q < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  }), { threshold: 0.6 });
  document.querySelectorAll('[data-count]').forEach((el) => nio.observe(el));
}

/* ---- screenshots: soft skeleton, then a blur-up once each image arrives ---- */
document.querySelectorAll<HTMLImageElement>('.fx__it .frame img').forEach((im) => {
  if (im.complete && im.naturalWidth) return;
  const f = im.closest('.frame')!; f.classList.add('is-wait');
  const done = () => f.classList.remove('is-wait');
  im.addEventListener('load', done, { once: true }); im.addEventListener('error', done, { once: true });
});

/* ---- live top 5 ---- */
const list = $('#top5')!, empty = $('#topEmpty')!, meLine = $('#topMe')!, live = $('#topLive')!;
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
