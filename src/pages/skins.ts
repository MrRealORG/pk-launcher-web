import { $, $$ } from '../shared';
import { listSkins, ORIGINALS, TAGS, type Query, type Sort } from '../skins/data';
import { card } from '../skins/card';
import '../inner.css';
import './social-pages.css';
import './skins.css';

const grid = $('#skGrid')!, more = $<HTMLButtonElement>('#skMore')!, none = $('#skNone')!, note = $('#skNote')!;
const qIn = $<HTMLInputElement>('#skQ')!, free = $<HTMLInputElement>('#skFree')!, tagsBox = $('#skTags')!;
const count = $('#skCount')!, offline = $('#skOffline')!;
const tabs = $$<HTMLButtonElement>('[data-sort]');

// state lives in the URL (?sort=&tag=&free=1&q=) so a filtered view can be shared and Back works
const url = new URLSearchParams(location.search);
const state: Query = {
  sort: (['new', 'popular', 'downloads'].includes(url.get('sort') || '') ? url.get('sort') : 'new') as Sort,
  tag: (TAGS as readonly string[]).includes(url.get('tag') || '') ? url.get('tag')! : undefined,
  free: url.get('free') === '1',
  q: (url.get('q') || '').slice(0, 40) || undefined,
};
let next: string | null = null, seq = 0, shown = 0;

// tag chips
for (const t of TAGS) {
  const b = document.createElement('button');
  b.className = 'skt'; b.dataset.tag = t; b.textContent = t; b.setAttribute('aria-pressed', 'false');
  tagsBox.insertBefore(b, tagsBox.querySelector('.skt--free'));
}
const syncUi = () => {
  tabs.forEach((t) => { const on = t.dataset.sort === state.sort; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
  $$<HTMLButtonElement>('button.skt', tagsBox).forEach((b) => { const on = (b.dataset.tag || undefined) === state.tag; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  free.checked = !!state.free; qIn.value = state.q || '';
};
const pushUrl = () => {
  const p = new URLSearchParams();
  if (state.sort !== 'new') p.set('sort', state.sort);
  if (state.tag) p.set('tag', state.tag);
  if (state.free) p.set('free', '1');
  if (state.q) p.set('q', state.q);
  history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash);
};

async function load(append = false) {
  const my = ++seq;
  grid.setAttribute('aria-busy', 'true');
  if (!append) { shown = 0; next = null; more.hidden = true; }
  else { more.disabled = true; more.textContent = 'Loading…'; }
  const page = await listSkins({ ...state, cursor: append ? next ?? undefined : undefined, limit: 24 });
  if (my !== seq) return;
  if (!append) grid.replaceChildren();
  page.skins.forEach((s) => grid.append(card(s, shown++)));
  next = page.next;
  more.hidden = !next; more.disabled = false; more.textContent = 'Load more';
  none.hidden = shown > 0;
  grid.setAttribute('aria-busy', 'false');
  offline.hidden = page.live;
  note.hidden = page.live;
  if (!page.live) note.innerHTML = "<span>Community skins can't be loaded right now, so you're seeing the PK Originals. Try again in a minute.</span>";
  if (!append) count.textContent = page.live ? 'Free skins' : `${ORIGINALS.length} PK Originals`;
}

tabs.forEach((t) => t.addEventListener('click', () => { if (state.sort === t.dataset.sort) return; state.sort = t.dataset.sort as Sort; syncUi(); pushUrl(); load(); }));
// arrow keys between the sort tabs
$('.skb__sort')!.addEventListener('keydown', (e) => {
  const k = (e as KeyboardEvent).key; if (k !== 'ArrowRight' && k !== 'ArrowLeft') return;
  const i = tabs.findIndex((t) => t.dataset.sort === state.sort); const n = tabs[(i + (k === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
  n.focus(); n.click();
});
tagsBox.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button.skt'); if (!b) return;
  const t = b.dataset.tag || undefined;
  state.tag = state.tag === t ? undefined : t; syncUi(); pushUrl(); load();
});
free.addEventListener('change', () => { state.free = free.checked; pushUrl(); load(); });
let deb = 0;
qIn.addEventListener('input', () => { clearTimeout(deb); deb = window.setTimeout(() => { state.q = qIn.value.trim() || undefined; pushUrl(); load(); }, 280); });
$('#skSearch')!.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(deb); state.q = qIn.value.trim() || undefined; pushUrl(); load(); });
more.addEventListener('click', () => load(true));

syncUi();
load();
