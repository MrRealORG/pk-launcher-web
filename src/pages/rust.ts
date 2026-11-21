import { $, $$, swapMood, reduced } from '../shared';
import '../inner.css';
import './rust.css';

/* edition switch: re-skins the page between the PK and Rust looks */
const seg = $('.seg')!;
const thumb = $('.seg__thumb', seg)!;
const btns = $$<HTMLButtonElement>('button', seg);
const cap = $('#edCap')!;
const place = () => { const b = btns.find((x) => x.getAttribute('aria-checked') === 'true')!; thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = `translateX(${b.offsetLeft - 5}px)`; };
thumb.style.left = '5px';
btns.forEach((b) => b.addEventListener('click', () => {
  if (b.getAttribute('aria-checked') === 'true') return;
  const rust = b.dataset.ed === 'rust';
  btns.forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  place();
  swapMood(rust ? 'rust' : 'pk', () => { cap.textContent = rust ? 'Rust Edition look' : 'Java Edition look'; });
}));
seg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const o = btns.find((x) => x.getAttribute('aria-checked') !== 'true')!; o.click(); o.focus(); } });
document.fonts.ready.then(place); addEventListener('resize', place);

/* sparks in the hero */
if (!reduced()) {
  const s = document.createElement('div'); s.className = 'sparks'; s.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 14; i++) {
    const e = document.createElement('i');
    e.style.left = `${8 + Math.random() * 84}%`; e.style.animationDelay = `${-Math.random() * 5}s`;
    e.style.animationDuration = `${4 + Math.random() * 3}s`; e.style.setProperty('--dx', `${(Math.random() - .5) * 120}px`);
    s.appendChild(e);
  }
  $('.rhero')!.appendChild(s);
}

/* pipeline fills as you scroll */
const pipe = $('#pipe')!;
const steps = $$('li', pipe);
let tick = false;
const paint = () => {
  tick = false;
  const r = pipe.getBoundingClientRect();
  const mid = innerHeight * 0.6;
  const p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
  pipe.style.setProperty('--p', p.toFixed(3));
  steps.forEach((li) => li.classList.toggle('lit', li.getBoundingClientRect().top + 30 < mid));
};
addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(paint); } }, { passive: true });
paint();
