import { $ } from '../shared';
import { esc } from '../social/social';
import CAT from '../cosmetics/catalog.json';
import '../inner.css';
import './social-pages.css';
import './cosmetics.css';

const B = import.meta.env.BASE_URL;
type Item = { id: string; name: string; slot: string; rarity: string; about: string; animated: boolean; free: boolean };
const items = CAT.items as Item[];
const slots = CAT.slots as { id: string; label: string }[];
const RAR = ['common', 'rare', 'epic', 'legendary'];
const grid = $('#cosGrid')!;
let slot = '', rar = '';

const chip = (v: string, label: string, n: number) => `<button class="skt${v === '' ? ' is-on' : ''}" data-v="${v}" aria-pressed="${v === ''}">${esc(label)}<small>${n}</small></button>`;
$('#cosSlots')!.innerHTML = chip('', 'All', items.length) + slots.filter((s) => items.some((i) => i.slot === s.id)).map((s) => chip(s.id, s.label, items.filter((i) => i.slot === s.id).length)).join('');
$('#cosRar')!.innerHTML = chip('', 'Any', items.length) + RAR.map((r) => chip(r, r, items.filter((i) => i.rarity === r).length)).join('');

function paint() {
  const list = items.filter((i) => (!slot || i.slot === slot) && (!rar || i.rarity === rar));
  grid.innerHTML = list.map((i, k) => `<li class="cos cos--${i.rarity}" style="--i:${k % 16}">
  <div class="cos__img"><img src="${B}img/cosmetics/${i.id}.webp" alt="${esc(i.name)} worn by the PK mascot" width="440" height="500" loading="${k < 8 ? 'eager' : 'lazy'}" decoding="async"></div>
  <div class="cos__body">
    <div class="cos__top"><b>${esc(i.name)}</b><span class="cos__r">${esc(i.rarity)}</span></div>
    <p>${esc(i.about)}</p>
    <div class="cos__tags"><span class="tag tag--plain">${esc(slots.find((s) => s.id === i.slot)?.label || i.slot)}</span>${i.animated ? '<span class="tag tag--plain">Animated</span>' : ''}<span class="tag ${i.free ? '' : 'tag--plain'}">${i.free ? 'Free' : 'Store'}</span></div>
  </div>
</li>`).join('');
}
function wire(box: string, set: (v: string) => void) {
  $(box)!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b) return;
    $(box)!.querySelectorAll('button').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    set(b.dataset.v || ''); paint();
  });
}
wire('#cosSlots', (v) => (slot = v));
wire('#cosRar', (v) => (rar = v));
paint();
