import { $, $$, reduced } from '../shared';
import '../inner.css';
import './multiplayer.css';

const list = $('#srvList')!;
const rows = $$('li', list);
const count = $('#srvCount')!;
// ping bars
rows.forEach((li) => {
  const p = $('.ping', li)!; const n = Number(p.dataset.bars || 0);
  for (let i = 0; i < 5; i++) { const b = document.createElement('i'); b.style.height = `${8 + i * 3.5}px`; p.appendChild(b); }
  p.setAttribute('aria-hidden', 'true');
  (p as HTMLElement & { _n?: number })._n = n;
});
const fill = () => rows.forEach((li, r) => $$('.ping i', li).forEach((b, i) => {
  const n = Number(($('.ping', li) as HTMLElement).dataset.bars || 0);
  const go = () => b.classList.toggle('on', i < n);
  if (reduced()) go(); else setTimeout(go, 200 + r * 60 + i * 70);
}));
new IntersectionObserver(([e], io) => { if (e.isIntersecting) { fill(); io.disconnect(); } }, { threshold: 0.2 }).observe(list);

// tabs
const tabs = $$<HTMLButtonElement>('.srv__tabs button');
tabs.forEach((t) => t.addEventListener('click', () => {
  tabs.forEach((x) => x.setAttribute('aria-selected', String(x === t)));
  const f = t.dataset.f; let k = 0, n = 0;
  rows.forEach((li) => {
    const show = f === 'all' || li.dataset.s === f;
    li.classList.toggle('out', !show); li.classList.remove('pop');
    if (show) { n++; void li.offsetWidth; li.style.setProperty('--k', String(k++)); if (!reduced()) li.classList.add('pop'); }
  });
  count.textContent = `${n} ${n === 1 ? 'entry' : 'entries'}`;
}));
