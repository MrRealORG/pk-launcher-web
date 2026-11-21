import { $ } from '../shared';
import '../inner.css';
import './changelog.css';

// a Y-level meter: 64 at the surface, -64 at bedrock
const y = $('#ymeter b')!;
const strata = $('.strata')!;
let t = false;
const paint = () => {
  t = false;
  const r = strata.getBoundingClientRect();
  const p = Math.min(1, Math.max(0, (innerHeight * 0.5 - r.top) / r.height));
  y.textContent = String(Math.round(64 - p * 128));
};
addEventListener('scroll', () => { if (!t) { t = true; requestAnimationFrame(paint); } }, { passive: true });
paint();
