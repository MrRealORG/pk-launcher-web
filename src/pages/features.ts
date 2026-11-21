import { $, $$, reduced } from '../shared';
import '../inner.css';
import './features.css';

/* Boost FPS run: ticks the list once it is on screen */
const boost = $('#boost')!;
const items = $$('.boost__list li', boost);
const count = $('#boostCount')!;
const runBoost = () => {
  let n = 0;
  items.forEach((li, i) => {
    const go = () => { li.classList.add('done'); if (!li.classList.contains('boost__skip')) count.textContent = String(++n); };
    if (reduced()) go(); else setTimeout(go, 140 + i * 150);
  });
};
new IntersectionObserver(([e], io) => { if (e.isIntersecting) { runBoost(); io.disconnect(); } }, { threshold: 0.35 }).observe(boost);

/* frame pacing segmented control */
const seg = $('.pacing__seg')!;
const thumb = $('.pacing__thumb', seg)!;
const btns = $$<HTMLButtonElement>('button', seg);
const outs = $$('.pacing__out p');
const place = (b: HTMLElement) => { thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = `translateX(${b.offsetLeft}px)`; };
btns.forEach((b) => b.addEventListener('click', () => {
  btns.forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  outs.forEach((o) => o.classList.toggle('on', o.dataset.p === b.dataset.p));
  place(b);
}));
seg.addEventListener('keydown', (e) => {
  const i = btns.findIndex((b) => b.getAttribute('aria-checked') === 'true');
  const j = e.key === 'ArrowRight' ? (i + 1) % 3 : e.key === 'ArrowLeft' ? (i + 2) % 3 : -1;
  if (j >= 0) { btns[j].click(); btns[j].focus(); e.preventDefault(); }
});
const placeOn = () => place(btns.find((b) => b.getAttribute('aria-checked') === 'true')!);
document.fonts.ready.then(placeOn); addEventListener('resize', placeOn);

/* start choices */
const starts = $$<HTMLButtonElement>('#starts button');
starts.forEach((b) => b.addEventListener('click', () => starts.forEach((x) => x.setAttribute('aria-pressed', String(x === b)))));

/* launcher scan */
const scan = $('#scan')!;
new IntersectionObserver(([e], io) => {
  if (!e.isIntersecting) return; io.disconnect();
  $$('li', scan).forEach((li, i) => (reduced() ? li.classList.add('found') : setTimeout(() => li.classList.add('found'), 200 + i * 160)));
}, { threshold: 0.4 }).observe(scan);

/* chapter rail */
const links = $$<HTMLAnchorElement>('.chap__rail a');
const io = new IntersectionObserver((ents) => ents.forEach((en) => {
  if (!en.isIntersecting) return;
  links.forEach((a) => a.classList.toggle('on', a.hash === '#' + en.target.id));
  const on = links.find((a) => a.classList.contains('on'));
  const rail = on?.parentElement; if (on && rail && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: on.offsetLeft - 16, behavior: reduced() ? 'auto' : 'smooth' });
}), { rootMargin: '-45% 0px -50% 0px' });
$$('.chap__body > section').forEach((s) => io.observe(s));
