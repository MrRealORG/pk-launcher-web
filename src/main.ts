import { LINKS, REPO_API } from './config';

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T | null;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll(s)) as T[];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const root = document.documentElement;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------------- links ---------------- */
$$<HTMLAnchorElement>('[data-releases]').forEach((a) => { a.href = LINKS.releases; a.rel = 'noopener'; });
$$<HTMLAnchorElement>('[data-issues]').forEach((a) => { a.href = LINKS.issues; a.rel = 'noopener'; a.target = '_blank'; });
$$<HTMLAnchorElement>('[data-dl="windows"]').forEach((a) => { a.href = LINKS.releases; a.rel = 'noopener'; });

/* ---------------- intro loader ---------------- */
function runIntro() {
  const loader = $('#loader');
  const done = () => document.body.classList.add('ready');
  if (!loader || root.classList.contains('intro-seen')) { root.classList.remove('loading'); done(); return; }
  const bar = $('#loaderBar')!;
  const pct = $('#loaderPct')!;
  const t0 = performance.now();
  const minMs = reduced ? 250 : 1700;
  const maxMs = 4500;
  let target = 8;
  let shown = 0;
  const bump = (n: number) => { target = Math.max(target, Math.min(100, n)); };
  const heroImgs = $$<HTMLImageElement>('.hero img');
  let loadedImgs = 0;
  const onImg = () => { loadedImgs++; bump(10 + (loadedImgs / heroImgs.length) * 60); };
  heroImgs.forEach((img) => (img.complete ? onImg() : (img.addEventListener('load', onImg, { once: true }), img.addEventListener('error', onImg, { once: true }))));
  document.fonts?.ready.then(() => bump(target + 20));
  let finished = false;
  const finish = () => {
    if (finished) return; finished = true;
    pct.textContent = '100'; bar.style.transform = 'scaleX(1)';
    setTimeout(() => {
      loader.classList.add('out');
      setTimeout(() => { done(); root.classList.remove('loading'); }, reduced ? 0 : 380);
      setTimeout(() => loader.classList.add('gone'), reduced ? 50 : 1300);
      try { sessionStorage.setItem('pk.intro', '1'); } catch { /* private mode */ }
    }, reduced ? 0 : 180);
  };
  const tick = (now: number) => {
    const el = now - t0;
    const allIn = loadedImgs >= heroImgs.length && document.readyState === 'complete';
    if (allIn) bump(100);
    // time-based floor so the bar never stalls; held below 100 until loading is really done
    bump(Math.min(allIn ? 100 : 92, (el / maxMs) * 100));
    shown += (target - shown) * 0.12;
    const p = Math.min(100, Math.round(shown));
    pct.textContent = String(p).padStart(2, '0');
    bar.style.transform = `scaleX(${p / 100})`;
    if ((p >= 99 && el >= minMs) || el > maxMs) finish(); else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.addEventListener('load', () => bump(target + 10));
}
runIntro();

/* ---------------- split headings ---------------- */
function splitWords(el: Element) {
  let i = 0;
  const walk = (node: Node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = (child.textContent || '').split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
          const outer = document.createElement('span'); outer.className = 'sw';
          const inner = document.createElement('span'); inner.textContent = p;
          inner.style.setProperty('--i', String(i++));
          outer.appendChild(inner); frag.appendChild(outer);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) walk(child);
    });
  };
  walk(el);
}
$$('.split').forEach(splitWords);

/* ---------------- reveal on scroll ---------------- */
const io = new IntersectionObserver((entries) => {
  let batch = 0;
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target as HTMLElement;
    if (el.classList.contains('reveal')) el.style.setProperty('--d', `${Math.min(batch++, 6) * 70}ms`);
    el.classList.add('in');
    if (el.matches('.stat')) countUp(el);
    io.unobserve(el);
  });
}, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
$$('.reveal, .reveal-clip, .split').forEach((el) => io.observe(el));

function countUp(el: HTMLElement) {
  const b = $('b[data-count]', el); if (!b) return;
  const end = Number(b.dataset.count);
  if (reduced) { b.textContent = String(end); return; }
  const t0 = performance.now(); const dur = 1400;
  const step = (now: number) => {
    const k = clamp((now - t0) / dur); const e = 1 - Math.pow(1 - k, 4);
    b.textContent = String(Math.round(end * e));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------------- nav ---------------- */
const nav = $('#nav')!;
const burger = $('#burger')!;
burger.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  burger.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
});
$$('#navLinks a').forEach((a) => a.addEventListener('click', () => {
  nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); document.body.style.overflow = '';
}));

/* ---------------- OS detection + downloads ---------------- */
type OS = 'windows' | 'mac' | 'linux' | 'android' | 'ios' | 'unknown';
function detectOS(): OS {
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
const os = detectOS();
const available = new Set<OS>(['windows']);
const osName: Record<OS, string> = { windows: 'Windows', mac: 'macOS', linux: 'Linux', android: 'Android', ios: 'iOS', unknown: 'your device' };

function paintDownloads(version = '1.4.0') {
  $$('.dl').forEach((c) => c.classList.toggle('is-you', c.dataset.os === os));
  const detected = $('#dlDetected')!;
  const labels = $$('[data-os-label]');
  if (os === 'windows' || os === 'unknown') {
    detected.textContent = `Free. Latest version ${version}${os === 'windows' ? ' for Windows.' : '.'}`;
    labels.forEach((l) => (l.textContent = 'Download for Windows'));
  } else if (available.has(os)) {
    detected.textContent = `Free. Latest version ${version} for ${osName[os]}.`;
    labels.forEach((l) => (l.textContent = `Download for ${osName[os]}`));
  } else if (os === 'ios') {
    detected.textContent = 'PK Launcher is a desktop app. Open this page on your PC to download it.';
    labels.forEach((l) => (l.textContent = 'Get PK Launcher'));
  } else {
    detected.textContent = `You're on ${osName[os]}: that build is coming soon. Windows ${version} is available now.`;
    labels.forEach((l) => (l.textContent = 'Get PK Launcher'));
  }
}
paintDownloads();

// If the releases repo is public and a release exists, switch buttons to direct asset links.
function enableAsset(osKey: OS, url: string, label: string) {
  available.add(osKey);
  const card = $(`.dl[data-os="${osKey}"]`); if (!card) return;
  card.classList.remove('dl--soon');
  const btn = $('.btn', card)!;
  const a = document.createElement('a');
  a.className = 'btn btn--red'; a.href = url; a.textContent = label; a.rel = 'noopener';
  btn.replaceWith(a);
  const st = $('.dl__status', card); if (st) { st.textContent = 'Available'; st.classList.add('ok'); }
}
type Rel = { tag_name?: string; assets?: { name: string; browser_download_url: string }[] };
function loadRelease() {
  const apply = (rel: Rel) => {
    const assets = rel.assets || [];
    const find = (re: RegExp) => assets.find((x) => re.test(x.name));
    const win = find(/\.(exe|msi)$/i); if (win) enableAsset('windows', win.browser_download_url, 'Download .exe');
    const lin = find(/\.AppImage$/i) || find(/\.deb$/i); if (lin) enableAsset('linux', lin.browser_download_url, `Download .${lin.name.split('.').pop()}`);
    const mac = find(/\.dmg$/i); if (mac) enableAsset('mac', mac.browser_download_url, 'Download .dmg');
    const apk = find(/\.apk$/i); if (apk) enableAsset('android', apk.browser_download_url, 'Download .apk');
    const v = (rel.tag_name || '').replace(/^v/, '');
    paintDownloads(/^\d+\.\d+/.test(v) ? v : undefined);
  };
  try { const c = sessionStorage.getItem('pk.rel'); if (c) { apply(JSON.parse(c)); return; } } catch { /* ignore */ }
  fetch(REPO_API, { headers: { Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((rel: Rel) => { try { sessionStorage.setItem('pk.rel', JSON.stringify({ tag_name: rel.tag_name, assets: rel.assets })); } catch { /* ignore */ } apply(rel); })
    .catch(() => { /* private repo or no release yet: keep the Releases page links */ });
}
const idle = (cb: () => void) => ((window as Window & { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback || ((f: () => void) => setTimeout(f, 1200)))(cb);
idle(loadRelease);

/* ---------------- hero motion ---------------- */
const stage = $('#heroStage')!;
const win = $('#heroWindow')!;
const back = $('.hero__back')!;
const chips = $$('.float-chip');
if (finePointer && !reduced) {
  let px = 0, py = 0, pending = false;
  const applyTilt = () => {
    pending = false;
    win.style.setProperty('--ry', `${px * 7}deg`);
    win.style.setProperty('--rx', `${-py * 5}deg`);
    back.style.setProperty('--px', `${px * -22}px`);
    back.style.setProperty('--py', `${py * -16}px`);
    chips.forEach((c, i) => { const d = i ? -18 : 30; c.style.setProperty('--cx', `${px * d}px`); c.style.setProperty('--cy', `${py * d * 0.6}px`); });
  };
  $('.hero')!.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    px = clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2), -1, 1);
    py = clamp((e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2), -1, 1);
    if (!pending) { pending = true; requestAnimationFrame(applyTilt); }
  });
  $('.hero')!.addEventListener('pointerleave', () => { px = 0; py = 0; requestAnimationFrame(applyTilt); });

  // magnetic buttons
  $$('.magnetic').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty('--bx', `${(e.clientX - r.left - r.width / 2) * 0.22}px`);
      b.style.setProperty('--by', `${(e.clientY - r.top - r.height / 2) * 0.3}px`);
    });
    b.addEventListener('pointerleave', () => { b.style.setProperty('--bx', '0px'); b.style.setProperty('--by', '0px'); });
  });
}

/* ---------------- pixel embers (hero canvas) ---------------- */
function embers() {
  const cv = $<HTMLCanvasElement>('#embers'); if (!cv || reduced) return;
  const ctx = cv.getContext('2d', { alpha: true }); if (!ctx) return;
  const SCALE = 5;
  let w = 0, h = 0, running = false, visible = true, last = 0;
  const colors = ['#F2333F', '#F2333F', '#FF5A47', '#F0712C', '#F5B800', '#ECEEF2'];
  type P = { x: number; y: number; v: number; s: number; c: string; a: number; ph: number };
  let ps: P[] = [];
  const spawn = (anyY = false): P => ({ x: Math.random() * w, y: anyY ? Math.random() * h : h + 2, v: 0.15 + Math.random() * 0.45, s: Math.random() < 0.2 ? 2 : 1, c: colors[(Math.random() * colors.length) | 0], a: 0.25 + Math.random() * 0.6, ph: Math.random() * 6.28 });
  const resize = () => {
    w = Math.ceil(cv.clientWidth / SCALE); h = Math.ceil(cv.clientHeight / SCALE);
    cv.width = w; cv.height = h;
    const n = Math.round(Math.min(70, (w * h) / 260));
    ps = Array.from({ length: n }, () => spawn(true));
  };
  const frame = (t: number) => {
    if (!running) return;
    requestAnimationFrame(frame);
    if (t - last < 1000 / 30) return; last = t;
    ctx.clearRect(0, 0, w, h);
    for (const p of ps) {
      p.y -= p.v; p.ph += 0.03;
      const x = Math.round(p.x + Math.sin(p.ph) * 1.4);
      ctx.globalAlpha = p.a * clamp(p.y / (h * 0.6)); ctx.fillStyle = p.c;
      ctx.fillRect(x, Math.round(p.y), p.s, p.s);
      if (p.y < -2) Object.assign(p, spawn());
    }
    ctx.globalAlpha = 1;
  };
  const sync = () => { const should = visible && !document.hidden; if (should && !running) { running = true; requestAnimationFrame(frame); } else if (!should) running = false; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(cv);
  document.addEventListener('visibilitychange', sync);
  addEventListener('resize', resize, { passive: true });
  resize(); sync();
}
embers();

/* ---------------- rust edition switch ---------------- */
(function rust() {
  const sec = $('#rust')!; const title = $('.rust__title', sec)!;
  const btns = $$<HTMLButtonElement>('.seg button', sec);
  let auto = true; let timer = 0;
  const set = (ed: string) => {
    sec.dataset.edition = ed;
    btns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.ed === ed)));
    title.textContent = ed === 'rust' ? 'PK Launcher · Rust Edition · Powered by Horizon' : 'PK Launcher · Java Edition';
  };
  btns.forEach((b) => b.addEventListener('click', () => { auto = false; clearTimeout(timer); set(b.dataset.ed!); }));
  if (reduced) return;
  new IntersectionObserver(([e]) => {
    clearTimeout(timer);
    if (e.isIntersecting && auto) {
      const cycle = () => {
        if (!auto) return;
        set(sec.dataset.edition === 'rust' ? 'java' : 'rust');
        timer = window.setTimeout(cycle, 3600);
      };
      timer = window.setTimeout(cycle, 1400);
    }
  }, { threshold: 0.45 }).observe(sec);
})();

/* ---------------- themes: pinned horizontal scroll ---------------- */
const themes = $('#themes')!;
const track = $('#themesTrack')!;
const themesBar = $('#themesBar')!;
const pinMQ = matchMedia('(min-width: 801px) and (prefers-reduced-motion: no-preference)');
let pinDist = 0;
function layoutThemes() {
  if (!pinMQ.matches) { themes.classList.remove('pinned'); themes.style.height = ''; track.style.transform = ''; return; }
  themes.classList.add('pinned');
  pinDist = Math.max(0, track.scrollWidth - window.innerWidth);
  themes.style.height = `${window.innerHeight + pinDist + 80}px`;
}
pinMQ.addEventListener?.('change', layoutThemes);
const halloween = $('.theme--halloween');
if (halloween) new IntersectionObserver(([e]) => halloween.classList.toggle('in-view', e.intersectionRatio > 0.6), { threshold: [0, 0.6, 1] }).observe(halloween);

/* ---------------- gallery lightbox ---------------- */
const lb = $<HTMLDialogElement>('#lightbox')!;
const lbImg = $<HTMLImageElement>('#lightboxImg')!;
$$('.shot').forEach((s) => s.addEventListener('click', () => {
  lbImg.src = `img/${s.dataset.full}-1440.webp`;
  lbImg.alt = $('img', s)?.getAttribute('alt') || '';
  lb.showModal();
}));
$('.lightbox__close', lb)!.addEventListener('click', () => lb.close());
lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });

/* ---------------- one scroll loop ---------------- */
let lastY = 0; let ticking = false;
function onScroll() {
  ticking = false;
  const y = window.scrollY;
  nav.classList.toggle('scrolled', y > 20);
  if (!nav.classList.contains('open')) nav.classList.toggle('hide', y > 500 && y > lastY + 4);
  if (y < lastY - 4 || y < 500) nav.classList.remove('hide');
  lastY = y;
  if (!reduced && y < window.innerHeight * 1.2) stage.style.setProperty('--sp', String(clamp(y / window.innerHeight)));
  if (themes.classList.contains('pinned')) {
    const p = clamp((y - themes.offsetTop) / Math.max(1, themes.offsetHeight - window.innerHeight));
    track.style.transform = `translate3d(${-p * pinDist}px,0,0)`;
    themesBar.style.transform = `scaleX(${p})`;
  }
}
const requestScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', requestScroll, { passive: true });
addEventListener('resize', () => { layoutThemes(); requestScroll(); }, { passive: true });
layoutThemes(); onScroll();
