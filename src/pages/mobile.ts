import { $, $$, reduced } from '../shared';
import '../inner.css';
import './mobile.css';

const B = import.meta.env.BASE_URL;
const pic = (shot: string, alt: string, lazy = false) => {
  const set = (e: string) => `${B}img/${shot}-390.${e} 390w, ${B}img/${shot}-780.${e} 780w`;
  const p = document.createElement('picture');
  p.innerHTML = `<source type="image/avif" srcset="${set('avif')}" sizes="300px"><source type="image/webp" srcset="${set('webp')}" sizes="300px"><img src="${B}img/${shot}-780.webp" width="780" height="1688" decoding="async"${lazy ? ' loading="lazy"' : ''}>`;
  p.querySelector('img')!.alt = alt;
  return p;
};
const items = $$('#pocketList li');
const screen = $('#screen')!;
const cap = $('#screenCap')!;
const narrow = matchMedia('(max-width: 800px)');

// phone screens inline on small screens
items.forEach((li) => {
  const w = document.createElement('div'); w.className = 'li-shot';
  const ph = document.createElement('div'); ph.className = 'phone step';
  const sc = document.createElement('div'); sc.className = 'phone__screen';
  sc.appendChild(pic(li.dataset.shot!, `Companion app: ${li.dataset.cap} screen`, true));
  ph.appendChild(sc); w.appendChild(ph); li.prepend(w);
});

let cur = 'm-themes';
function show(li: HTMLElement) {
  items.forEach((x) => x.classList.toggle('on', x === li));
  const shot = li.dataset.shot!;
  if (shot === cur) return; cur = shot;
  const next = pic(shot, `Companion app: ${li.dataset.cap} screen`);
  const go = () => {
    screen.querySelectorAll('.old').forEach((o) => o.remove());
    const old = screen.querySelector('picture');
    if (old) { old.classList.add('old'); setTimeout(() => old.remove(), 460); }
    if (!reduced()) next.classList.add('new');
    screen.appendChild(next);
    cap.innerHTML = `<i>›</i> ${li.dataset.cap}`;
  };
  next.querySelector('img')!.decode().then(go, go);
}
const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting && !narrow.matches) show(en.target as HTMLElement); }), { rootMargin: '-45% 0px -45% 0px' });
items.forEach((li) => io.observe(li));
