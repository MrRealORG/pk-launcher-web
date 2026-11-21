import { $, $$ } from '../shared';
import '../inner.css';
import './docs.css';

const q = $<HTMLInputElement>('#q')!;
const items = $$<HTMLDetailsElement>('#faq details');
const groups = $$('#faq .grp');
const none = $('#qNone')!;
const count = $('#qCount')!;
const orig = new Map(items.map((d) => [d, d.innerHTML]));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function filter() {
  const v = q.value.trim().toLowerCase();
  let n = 0;
  items.forEach((d) => {
    d.innerHTML = orig.get(d)!;
    const hit = !v || d.textContent!.toLowerCase().includes(v);
    d.classList.toggle('out', !hit);
    if (hit) n++;
    if (v.length >= 3 && hit) {
      d.open = true;
      const re = new RegExp(`(${esc(v)})`, 'gi');
      d.querySelectorAll('summary, p').forEach((el) => {
        el.childNodes.forEach((node) => {
          if (node.nodeType === 3 && re.test(node.textContent || '')) {
            const span = document.createElement('span');
            span.innerHTML = (node.textContent || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!)).replace(re, '<mark>$1</mark>');
            node.replaceWith(span);
          }
          re.lastIndex = 0;
        });
      });
    } else if (!v) d.open = false;
  });
  groups.forEach((g) => g.classList.toggle('out', !g.querySelector('details:not(.out)')));
  none.hidden = n > 0;
  count.textContent = v ? `${n} ${n === 1 ? 'answer' : 'answers'}` : '';
}
q.addEventListener('input', filter);

// open a question from the hash, e.g. #rust
const links = $$<HTMLAnchorElement>('.docs__toc a');
const io = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.hash === '#' + e.target.id)); }), { rootMargin: '-30% 0px -60% 0px' });
groups.forEach((g) => io.observe(g));
