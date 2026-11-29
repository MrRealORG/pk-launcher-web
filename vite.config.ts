import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { ACCOUNTS_ENABLED } from './src/config';

// Site lives at https://pklauncher.xyz/ (Cloudflare Worker pk-web + R2 bucket pk-web)
const BASE = process.env.PK_BASE ?? '/';
const SITE = (process.env.PK_ORIGIN ?? 'https://pklauncher.xyz') + BASE;

// Pages: slot = hotbar key. `more` pages live in slot 9's drawer.
export const PAGES = [
  { id: 'home', path: '', label: 'Home', short: 'Home', slot: 1, desc: '' },
  { id: 'play', path: 'play/', label: 'Play', short: 'Play', slot: 2, desc: '' },
  { id: 'about', path: 'about/', label: 'About PK', short: 'About', slot: 3, desc: '' },
  { id: 'leaderboard', path: 'leaderboard/', label: 'Leaderboard', short: 'Ranks', slot: 4, desc: '' },
  { id: 'features', path: 'features/', label: 'Features', short: 'Features', slot: 5, desc: '' },
  { id: 'rust', path: 'rust-edition/', label: 'Rust Edition', short: 'Rust', slot: 6, desc: '' },
  { id: 'themes', path: 'themes/', label: 'Themes', short: 'Themes', slot: 7, desc: '' },
  { id: 'download', path: 'download/', label: 'Download', short: 'Get it', slot: 8, desc: '' },
  { id: 'multiplayer', path: 'multiplayer/', label: 'Multiplayer', short: 'Servers', slot: 9, desc: 'Servers, LAN and quick join' },
  { id: 'ai', path: 'ai/', label: 'AI & MCP', short: 'AI', slot: 9, desc: 'PK Assistant and MCP' },
  { id: 'mobile', path: 'mobile/', label: 'Mobile', short: 'Mobile', slot: 9, desc: 'The Android companion' },
  { id: 'changelog', path: 'changelog/', label: 'Changelog', short: 'Changelog', slot: 9, desc: 'Every release, newest first' },
  { id: 'docs', path: 'docs/', label: 'Docs & FAQ', short: 'Docs', slot: 9, desc: 'Answers, logs and how-tos' },
  { id: 'bug', path: 'report-a-bug/', label: 'Report a bug', short: 'Bug', slot: 9, desc: 'Tell us what broke' },
];

// Account pages (v4): out of the hotbar, reached from the account chip. noindex only while ACCOUNTS_ENABLED is false.
// `private` pages (your own account) stay noindex always: they show nothing useful to a search engine.
export const EXTRA = [
  { id: 'signin', path: 'signin/', label: 'Sign in' },
  { id: 'signup', path: 'signup/', label: 'Sign up' },
  { id: 'me', path: 'me/', label: 'Your profile' },
  { id: 'profile', path: 'u/', label: 'Player' },
  { id: 'account', path: 'account/', label: 'Account' },
  { id: 'settings', path: 'account/settings/', label: 'Settings' },
  { id: 'app', path: 'app/', label: 'Web app' },
];

const attr = (s: string, k: string) => (s.match(new RegExp(`${k}="([^"]*)"`)) || [])[1];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const MOOD_COLOR: Record<string, string> = {
  pk: '#141518', lush: '#0D1712', rust: '#120D0C', synthwave: '#150A26', winter: '#0C1520',
  end: '#0C0A16', halloween: '#130B12', mesa: '#1A0F0B', ocean: '#06161F', nether: '#170707',
};

function head(a: string) {
  const title = attr(a, 'title') || 'PK Launcher';
  const desc = attr(a, 'desc') || '';
  const og = attr(a, 'og') || 'home';
  const path = attr(a, 'path') ?? '';
  const mood = attr(a, 'mood') || 'pk';
  const url = SITE + path;
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="${MOOD_COLOR[mood] || '#141518'}">
<meta name="color-scheme" content="dark">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PK Launcher">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}img/og/${og}.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
${path === '404' || /\bprivate\b/.test(a) || (/\bnoindex\b/.test(a) && !ACCOUNTS_ENABLED) ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<link rel="icon" href="${BASE}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${BASE}favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="${BASE}img/apple-touch-icon.png">
<script type="speculationrules">{"prerender":[{"where":{"href_matches":"${BASE}*"},"eagerness":"moderate"}]}</script>
<script>document.documentElement.classList.add('js');try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('rm')}catch(e){}</script>`;
}

function nav(a: string) {
  const active = attr(a, 'active');
  const cur = PAGES.find((p) => p.id === active);
  const extra = EXTRA.find((p) => p.id === active);
  const slot = (n: number) => {
    const p = PAGES.find((q) => q.slot === n)!;
    const on = cur && cur.slot === n && n !== 9;
    if (n === 9) {
      const inMore = cur && cur.slot === 9;
      return `<li class="slot slot--more${inMore ? ' is-on' : ''}"><button class="slot__btn" id="moreBtn" aria-expanded="false" aria-controls="moreMenu"><kbd>9</kbd><span>${inMore ? cur!.short : 'More'}</span>${inMore ? '<i class="slot__sel" aria-hidden="true"></i>' : ''}</button></li>`;
    }
    return `<li class="slot${on ? ' is-on' : ''}"><a class="slot__btn" href="${BASE}${p.path}" data-key="${n}"${on ? ' aria-current="page"' : ''}><kbd>${n}</kbd><span>${p.short}</span>${on ? '<i class="slot__sel" aria-hidden="true"></i>' : ''}</a></li>`;
  };
  const more = PAGES.filter((p) => p.slot === 9)
    .map((p) => `<a href="${BASE}${p.path}"${p.id === active ? ' aria-current="page"' : ''}><b>${p.label}</b><small>${p.desc}</small></a>`).join('');
  const all = PAGES.map((p, i) => `<a href="${BASE}${p.path}"${p.id === active ? ' aria-current="page"' : ''}><kbd>${String(i + 1).padStart(2, '0')}</kbd><b>${p.label}</b></a>`).join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="brandbar">
  <a class="brand" href="${BASE}" aria-label="PK Launcher home"><img src="${BASE}img/mark.webp" alt="" width="28" height="32"><span class="px">PK LAUNCHER</span></a>
  <div class="brandbar__r">
    <p class="brandbar__where px" aria-hidden="true">${cur ? String(PAGES.indexOf(cur) + 1).padStart(2, '0') + ' / ' + cur.label : extra ? 'PK / ' + extra.label : '?? / LOST'}</p>
    ${ACCOUNTS_ENABLED ? `<div class="who" id="who"><a class="who__in px" href="${BASE}signin/">Sign in</a><a class="who__up px" href="${BASE}signup/">Sign up</a></div>` : ''}
  </div>
</header>
<nav class="hotbar" aria-label="Main">
  <ol class="hotbar__slots">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(slot).join('')}</ol>
  <div class="more" id="moreMenu" hidden>${more}</div>
  <button class="hotbar__menu" id="menuBtn" aria-expanded="false" aria-controls="sheet"><span class="px">MENU</span><i aria-hidden="true"></i></button>
</nav>
<div class="sheet" id="sheet" hidden><div class="sheet__in"><p class="px sheet__t">WHERE TO?</p>${all}</div></div>`;
}

function footer() {
  const link = (id: string) => { const p = PAGES.find((q) => q.id === id)!; return `<a href="${BASE}${p.path}">${p.label}</a>`; };
  return `<footer class="foot">
${terrain('foot', 'bedrock')}
<div class="foot__in">
  <div class="foot__big px" aria-hidden="true" data-t="PK"></div>
  <div class="foot__cols">
    <nav aria-label="Footer: product">${['about', 'features', 'rust', 'themes', 'multiplayer', 'ai', 'mobile'].map(link).join('')}</nav>
    <nav aria-label="Footer: players">${['play', 'leaderboard'].map(link).join('')}${ACCOUNTS_ENABLED ? `<a href="${BASE}signup/">Sign up</a><a href="${BASE}signin/">Sign in</a><a href="${BASE}me/">Your profile</a>` : ''}</nav>
    <nav aria-label="Footer: help">${['download', 'changelog', 'docs', 'bug'].map(link).join('')}<a data-releases href="https://github.com/MrRealORG/PK-Launcher/releases/latest" rel="noopener">GitHub Releases</a></nav>
    <div class="foot__legal">
      <p><b>Not an official Minecraft product.</b> PK Launcher is not approved by or associated with Mojang or Microsoft. Minecraft is a trademark of Mojang AB. Minecraft artwork seen inside launcher screenshots is © Mojang.</p>
      <p>Rust Edition plays <a href="https://playhorizon.dev" rel="noopener">Horizon</a>, made by the Horizon Team and licensed LGPL-3.0-or-later (earlier code MIT). PK Launcher bundles no Horizon code and is not affiliated with the Horizon Team.</p>
      <p>Built on open source, including Modrinth App (GPL-3.0), whisper.cpp (MIT) and skinview3d (MIT). Loader and mod names belong to their projects. Fonts: Inter (SIL OFL) and PK Blockletter, drawn for this site (SIL OFL).</p>
      <p>© 2026 PK Launcher</p>
    </div>
  </div>
</div>
</footer>`;
}

// Seeded block-built divider. Blocks stay square: the SVG is sliced, never stretched.
function terrain(seedStr: string, kind = 'grass', flip = false) {
  let s = 0; for (const c of seedStr) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const B = 16, cols = 120, H = 6; // 1920 x 96
  let h = 3;
  const top: number[] = [];
  for (let x = 0; x < cols; x++) {
    if (rnd() < 0.38) h += rnd() < 0.5 ? -1 : 1;
    h = Math.max(1, Math.min(H - 2, h));
    top.push(h);
  }
  const d = ['', '', '', ''];
  const r = (i: number, x: number, y: number, w: number, hh: number) => { d[i] += `M${x} ${y}h${w}v${hh}h-${w}z`; };
  for (let x = 0; x < cols; x++) {
    const t = top[x], y0 = (H - t) * B;
    r(0, x * B, y0, B, B);
    r(1, x * B, y0 + B, B, (t - 1) * B);
    if (rnd() < 0.5) r(2, x * B + 4 * Math.floor(rnd() * 3), y0 + B + 4 + 4 * Math.floor(rnd() * Math.max(1, (t - 1) * 3)), 4, 4);
    if (rnd() < 0.35) r(3, x * B + 8, y0, 4, 4);
  }
  const out = d.map((p, i) => `<path class="t${i + 1}" d="${p}"/>`).join('');
  return `<div class="terrain terrain--${kind}${flip ? ' terrain--flip' : ''}" aria-hidden="true"><svg viewBox="0 0 1920 ${H * B}" preserveAspectRatio="xMidYMax slice" focusable="false">${out}</svg></div>`;
}

function shot(attrs: string) {
  const name = attr(attrs, 'name');
  const alt = attr(attrs, 'alt') ?? '';
  const sizes = attr(attrs, 'sizes') ?? '(max-width: 800px) 100vw, 60vw';
  const eager = /\beager\b/.test(attrs);
  const phone = /\bphone\b/.test(attrs);
  const cls = attr(attrs, 'class') ? ` class="${attr(attrs, 'class')}"` : '';
  const [a, b, w, h] = phone ? [390, 780, 780, 1688] : [760, 1440, 1440, 900];
  const set = (ext: string) => `${BASE}img/${name}-${a}.${ext} ${a}w, ${BASE}img/${name}-${b}.${ext} ${b}w`;
  return `<picture${cls}><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="${BASE}img/${name}-${b}.webp" alt="${alt}" width="${w}" height="${h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></picture>`;
}

function pkHtml(): Plugin {
  return {
    name: 'pk-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html
          .replace(/<pk-head([^>]*)><\/pk-head>/g, (_m, a) => head(a))
          .replace(/<pk-nav([^>]*)><\/pk-nav>/g, (_m, a) => nav(a))
          .replace(/<pk-footer><\/pk-footer>/g, () => footer())
          .replace(/<pk-terrain([^>]*)><\/pk-terrain>/g, (_m, a) => terrain(attr(a, 'seed') || 'x', attr(a, 'kind') || 'grass', /\bflip\b/.test(a)))
          .replace(/<pk-shot([^>]*)><\/pk-shot>/g, (_m, a) => shot(a))
          .replace(/\{\{B\}\}/g, BASE);
      },
    },
  };
}

const input: Record<string, string> = { '404': resolve(__dirname, '404.html') };
for (const p of [...PAGES, ...EXTRA]) input[p.id] = resolve(__dirname, p.path, 'index.html');

export default defineConfig({
  base: BASE,
  plugins: [pkHtml()],
  build: { target: 'es2020', cssMinify: true, assetsInlineLimit: 2048, rollupOptions: { input } },
});
