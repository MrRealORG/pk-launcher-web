import { $, $$ } from '../shared';
import { pk, type Board, type BoardEntry, type Leaderboard } from '../sdk/pk';
import { accountsOn, head, paintHead, roleBadge, boardValue, BOARD_UNIT, profileUrl, esc } from '../social/social';
import '../inner.css';
import './social-pages.css';

const B = import.meta.env.BASE_URL;
const BOARDS: Board[] = ['level', 'playtime', 'creators'];
const tabs = $$<HTMLButtonElement>('[role=tab]');
const list = $('#bdList')!, note = $('#bdNote')!, none = $('#bdNone')!, meBox = $('#bdMe')!, live = $('#lbLive')!, q = $<HTMLInputElement>('#bdQ')!;
const pods = $$('.pod__c');
const s = accountsOn() ? pk.session() : null;
const cache = new Map<Board, Leaderboard | { err: string }>();
let board: Board = BOARDS.includes(location.hash.slice(1) as Board) ? (location.hash.slice(1) as Board) : 'level';

function row(e: BoardEntry, b: Board) {
  const li = document.createElement('li'); li.style.display = 'contents';
  const mine = !!s && e.username.toLowerCase() === s.user.username.toLowerCase();
  li.innerHTML = `<a class="lb__r${mine ? ' is-me' : ''}" data-rank="${e.rank}" href="${profileUrl(e.username)}" data-name="${esc(e.username.toLowerCase())}"><span class="lb__n">${e.rank}</span><span class="lb__h"></span><span class="lb__who"><b>${esc(e.username)}</b>${roleBadge(e.role, { quiet: true })}</span><span class="lb__v">${boardValue(b, e.value, b === 'level' ? e.level : undefined)}${b !== 'level' ? `<small>LV ${e.level}</small>` : ''}</span></a>`;
  li.querySelector('.lb__h')!.replaceWith(head(e.skinUrl));
  return li;
}
function paintPod(entries: BoardEntry[], b: Board) {
  const byRank = [entries[1], entries[0], entries[2]]; // visual order 2-1-3
  pods.forEach((c, i) => {
    const e = byRank[i];
    const p = c.querySelector('.pod__p')!;
    c.classList.toggle('is-empty', !e);
    let h: HTMLElement;
    if (e) { const c = document.createElement('canvas'); c.className = 'head pod__h'; c.setAttribute('aria-hidden', 'true'); paintHead(c, e.skinUrl); h = c; }
    else { h = document.createElement('span'); h.className = 'head pod__h pod__q px'; h.textContent = '?'; h.setAttribute('aria-hidden', 'true'); }
    p.innerHTML = e
      ? `<a class="pod__a" href="${profileUrl(e.username)}"></a><b class="px">${esc(e.username)}</b>${roleBadge(e.role, { quiet: true })}<span class="pod__v px">${boardValue(b, e.value, b === 'level' ? e.level : undefined)}</span>`
      : `<span class="pod__a"></span><b class="px">Open</b><span class="pod__v px">&nbsp;</span>`;
    p.querySelector('.pod__a')!.append(h);
    if (e) p.querySelector('.pod__a')!.setAttribute('aria-label', `#${e.rank} ${e.username}`);
  });
}
function filter() {
  const t = q.value.trim().toLowerCase();
  let shown = 0;
  $$<HTMLAnchorElement>('.lb__r', list).forEach((a) => { const hit = !t || a.dataset.name!.includes(t); (a.parentElement as HTMLElement).hidden = !hit; a.hidden = !hit; if (hit) shown++; });
  const data = cache.get(board);
  if (data && !('err' in data) && data.entries.length && t && !shown) {
    none.hidden = false;
    none.innerHTML = `No one called “${esc(t)}” in the top 50. <a href="${profileUrl(q.value.trim())}">Open their profile →</a>`;
  } else if (data && !('err' in data) && data.entries.length) none.hidden = true;
}
function paint() {
  const data = cache.get(board);
  $('#bdPanel')!.setAttribute('aria-labelledby', `tab-${board}`);
  if (!data) return;
  meBox.hidden = true; note.hidden = true; none.hidden = true;
  if ('err' in data) {
    list.replaceChildren(); paintPod([], board);
    note.hidden = false; note.innerHTML = `<span>${data.err}</span>`;
    live.classList.add('is-off');
    return;
  }
  live.classList.remove('is-off');
  paintPod(data.entries.slice(0, 3), board);
  list.replaceChildren(...data.entries.slice(3).map((e) => row(e, board)));
  if (!data.entries.length) { none.hidden = false; none.textContent = `No one on the ${BOARD_UNIT[board].toLowerCase()} board yet. The first players take the top spots.`; }
  else if (data.entries.length <= 3) { none.hidden = false; none.textContent = 'More spots open as players join.'; }
  const me = data.me;
  if (me && !data.entries.some((e) => e.username.toLowerCase() === me.username.toLowerCase())) {
    meBox.hidden = false; meBox.innerHTML = '<p class="label"><i>You</i></p><ol class="lb"></ol>'; meBox.querySelector('ol')!.append(row(me, board));
  } else if (s && !me) {
    meBox.hidden = false; meBox.innerHTML = `<p class="mute">You're not on this board yet, ${esc(s.user.username)}. Play with PK Launcher to climb.</p>`;
  } else if (!s) {
    meBox.hidden = false; meBox.innerHTML = `<p class="mute"><a href="${B}signup/">Sign up</a> or <a href="${B}signin/?next=leaderboard/">sign in</a> to see where you stand.</p>`;
  }
  filter();
}
async function load(b: Board) {
  if (!cache.has(b)) {
    if (!accountsOn()) cache.set(b, { err: '<b>The board opens with PK accounts.</b>' });
    else {
      list.innerHTML = Array.from({ length: 6 }, (_, i) => `<li class="lb__r lb__r--ghost"><span class="lb__n">${i + 4}</span><span class="head"></span><span class="lb__who"><i></i></span><span class="lb__v"><i></i></span></li>`).join('');
      const r = await pk.leaderboard(b, 50);
      cache.set(b, r.ok ? r.data : { err: r.code === 'soon' ? '<b>The live board switches on with the next PK server update.</b> Everyone who signs up now is on it from day one.' : `<b>Couldn't load the board.</b> ${esc(r.message)}` });
    }
  }
  if (b === board) paint();
}
function select(b: Board, focus = false) {
  board = b;
  tabs.forEach((t) => { const on = t.dataset.board === b; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
  history.replaceState(null, '', b === 'level' ? location.pathname + location.search : `#${b}`);
  load(b);
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t.dataset.board as Board));
  t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
    select(tabs[(i + d + tabs.length) % tabs.length].dataset.board as Board, true);
  });
});
q.addEventListener('input', filter);
$('#bdSearch')!.addEventListener('submit', (e) => {
  e.preventDefault();
  const v = q.value.trim(); if (!v) return;
  const hit = $<HTMLAnchorElement>(`.lb__r[data-name="${CSS.escape(v.toLowerCase())}"]`, list) || pods.map((p) => p.querySelector<HTMLAnchorElement>('a.pod__a')).find((a) => a && a.getAttribute('aria-label')?.toLowerCase().endsWith(' ' + v.toLowerCase()));
  location.href = hit ? hit.href : profileUrl(v);
});
select(board);
