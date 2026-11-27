import './base.css';
import './social/social';
import { LINKS } from './config';

export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T | null;
export const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll(s)) as T[];
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// outside links from config
// No public release yet: hide "GitHub Releases" links instead of sending visitors to a 404.
$$<HTMLAnchorElement>('[data-releases]').forEach((a) => {
  if (LINKS.releases) { a.href = LINKS.releases; return; }
  if (a.closest('.foot')) { a.remove(); return; }
  const s = document.createElement('span'); s.className = `${a.className} is-soon`; s.setAttribute('aria-disabled', 'true');
  s.innerHTML = a.innerHTML; a.replaceWith(s);
});
$$<HTMLAnchorElement>('[data-issues]').forEach((a) => (a.href = `${LINKS.issues}?template=${LINKS.issueTemplate}`));

/* ---- hotbar ---- */
const moreBtn = $<HTMLButtonElement>('#moreBtn');
const more = $('#moreMenu');
const menuBtn = $<HTMLButtonElement>('#menuBtn');
const sheet = $('#sheet');
function setMore(open: boolean) {
  if (!more || !moreBtn) return;
  more.hidden = !open; moreBtn.setAttribute('aria-expanded', String(open));
  if (open) $<HTMLAnchorElement>('a', more)?.focus({ preventScroll: true });
}
function setSheet(open: boolean) {
  if (!sheet || !menuBtn) return;
  sheet.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open));
  document.documentElement.style.overflow = open ? 'hidden' : '';
}
moreBtn?.addEventListener('click', (e) => { e.stopPropagation(); setMore(more!.hidden); });
menuBtn?.addEventListener('click', () => setSheet(sheet!.hidden));
sheet?.addEventListener('click', (e) => { if (e.target === sheet) setSheet(false); });
document.addEventListener('click', (e) => { if (more && !more.hidden && !more.contains(e.target as Node)) setMore(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { setMore(false); setSheet(false); return; }
  const t = e.target as HTMLElement;
  if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) return;
  if (e.key === '9') { setMore(!!more?.hidden); return; }
  const a = $<HTMLAnchorElement>(`.hotbar a[data-key="${e.key}"]`);
  if (a) { location.href = a.href; }
});

/* ---- reveal on scroll ---- */
export function reveal(root: ParentNode = document) {
  const els = $$('.rv, .rv-l', root);
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  els.forEach((el) => io.observe(el));
}
reveal();

/* ---- OS detection ---- */
export type OS = 'windows' | 'mac' | 'linux' | 'android' | 'ios' | 'unknown';
export function detectOS(): OS {
  const uad = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData;
  const p = (uad?.platform || navigator.platform || '').toLowerCase();
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return 'android';
  if (/iphone|ipad|ipod/.test(ua) || (p === 'macintel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/win/.test(p) || /windows/.test(ua)) return 'windows';
  if (/mac/.test(p) || /mac os/.test(ua)) return 'mac';
  if (/linux|x11|cros/.test(p + ua)) return 'linux';
  return 'unknown';
}

/* Smoothly swap the page's mood (CSS vars) — with a View Transition where available. */
export function swapMood(mood: string, mutate?: () => void) {
  const run = () => { document.documentElement.dataset.mood = mood; mutate?.(); };
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !reduced()) d.startViewTransition(run); else run();
}

/* Copy buttons */
$$<HTMLButtonElement>('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  const src = document.getElementById(b.dataset.copy!);
  try { await navigator.clipboard.writeText(src?.textContent || ''); b.dataset.done = '1'; const t = b.textContent; b.textContent = 'Copied'; setTimeout(() => { b.textContent = t; delete b.dataset.done; }, 1400); } catch { /* clipboard blocked */ }
}));
