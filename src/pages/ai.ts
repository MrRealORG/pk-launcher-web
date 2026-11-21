import { $, $$, reduced } from '../shared';
import '../inner.css';
import './ai.css';

const appr = $('#appr')!;
const bar = $('#apprBar')!;
const res = $('#apprRes')!;
let timer = 0;
const answer = (yes: boolean | null) => {
  clearTimeout(timer);
  appr.classList.add('done');
  bar.classList.remove('run'); bar.style.transform = 'scaleX(0)';
  res.hidden = false;
  res.innerHTML = yes === true ? '<b>Allowed.</b> The launcher deletes the instance and the client gets the result.'
    : yes === false ? '<b>Not allowed.</b> Nothing was deleted. The client is told you said no.'
    : '<b>No answer.</b> Treated as no. Nothing was deleted.';
  setTimeout(arm, 4200);
};
function arm() {
  appr.classList.remove('done'); res.hidden = true;
  bar.classList.remove('run'); bar.style.transform = ''; void bar.offsetWidth;
  if (!reduced()) { bar.classList.add('run'); timer = window.setTimeout(() => answer(null), 12000); }
}
$$<HTMLButtonElement>('button', appr).forEach((b) => b.addEventListener('click', () => answer(b.dataset.a === 'yes')));
new IntersectionObserver(([e], io) => { if (e.isIntersecting) { arm(); io.disconnect(); } }, { threshold: 0.6 }).observe(appr);
