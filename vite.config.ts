import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ACCOUNTS_ENABLED, DOWNLOAD_URL, VERSION } from './src/config';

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
  { id: 'skins', path: 'skins/', label: 'Skins', short: 'Skins', slot: 7, desc: '' },
  { id: 'download', path: 'download/', label: 'Download (soon)', short: 'Soon', slot: 8, desc: '' },
  { id: 'cosmetics', path: 'cosmetics/', label: 'Cosmetics', short: 'Cosmetics', slot: 9, desc: 'Hats, wings, pets and auras' },
  { id: 'themes', path: 'themes/', label: 'Themes', short: 'Themes', slot: 9, desc: '11 launcher looks, 8 animated' },
  { id: 'multiplayer', path: 'multiplayer/', label: 'Multiplayer', short: 'Servers', slot: 9, desc: 'Servers, LAN and quick join' },
  { id: 'ai', path: 'ai/', label: 'AI & MCP', short: 'AI', slot: 9, desc: 'PK Assistant and MCP' },
  { id: 'mobile', path: 'mobile/', label: 'Mobile', short: 'Mobile', slot: 9, desc: 'The Android companion' },
  { id: 'changelog', path: 'changelog/', label: 'Changelog & roadmap', short: 'Roadmap', slot: 9, desc: 'What shipped and what is next' },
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
  { id: 'skin', path: 'skins/skin/', label: 'Skin' },
  { id: 'creator', path: 'skins/creator/', label: 'Creator' },
  { id: 'upload', path: 'skins/upload/', label: 'Share a skin' },
];

const attr = (s: string, k: string) => (s.match(new RegExp(`${k}="([^"]*)"`)) || [])[1];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const MOOD_COLOR: Record<string, string> = {
  pk: '#141518', lush: '#0D1712', rust: '#120D0C', synthwave: '#150A26', winter: '#0C1520',
  end: '#0C0A16', halloween: '#130B12', mesa: '#1A0F0B', ocean: '#06161F', nether: '#170707',
};

const ORG = { '@type': 'Organization', '@id': `${SITE}#org`, name: 'Team RealHackers', url: SITE, logo: `${SITE}img/icon-512.png`, sameAs: ['https://github.com/MrRealORG'] };
const APP = {
  '@type': 'SoftwareApplication', '@id': `${SITE}#app`, name: 'PK Launcher', url: SITE,
  description: 'A free launcher for Minecraft: Java Edition with checked performance mods, animated themes, an AI assistant that installs mods, and Rust Edition powered by Horizon. Not an official Minecraft product.',
  applicationCategory: 'GameApplication', applicationSubCategory: 'Game launcher', operatingSystem: 'Windows 10, Windows 11',
  softwareVersion: VERSION, isAccessibleForFree: true, image: `${SITE}img/og/home.png`,
  screenshot: [`${SITE}img/home-1440.webp`, `${SITE}img/performance-1440.webp`, `${SITE}img/assistant-1440.webp`],
  releaseNotes: `${SITE}changelog/`, publisher: { '@id': `${SITE}#org` }, author: { '@id': `${SITE}#org` },
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: DOWNLOAD_URL ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder' },
};
const SITE_LD = { '@type': 'WebSite', '@id': `${SITE}#site`, name: 'PK Launcher', url: SITE, inLanguage: 'en', publisher: { '@id': `${SITE}#org` } };
const APP_PAGES = new Set(['', 'about/', 'download/', 'features/']);
const ld = (o: object) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const isNoindex = (a: string) => { const path = attr(a, 'path') ?? ''; return path === '404' || /\bprivate\b/.test(a) || /\bnoindex\b/.test(a); };

function head(a: string) {
  const title = attr(a, 'title') || 'PK Launcher';
  const desc = attr(a, 'desc') || '';
  const og = attr(a, 'og') || 'home';
  const ogAlt = attr(a, 'ogalt') || `${title.replace(/ — PK Launcher$/, '')}: PK Launcher, a free launcher for Minecraft: Java Edition`;
  const path = attr(a, 'path') ?? '';
  const mood = attr(a, 'mood') || 'pk';
  const url = SITE + path;
  const noindex = isNoindex(a);
  const page = [...PAGES, ...EXTRA].find((p) => p.path === path);
  const graph: object[] = [ORG, SITE_LD];
  if (!noindex) {
    graph.push({ '@type': 'WebPage', '@id': `${url}#page`, url, name: title, description: desc, isPartOf: { '@id': `${SITE}#site` }, inLanguage: 'en', primaryImageOfPage: `${SITE}img/og/${og}.png`, ...(APP_PAGES.has(path) ? { about: { '@id': `${SITE}#app` } } : {}) });
    if (APP_PAGES.has(path)) graph.push(APP);
    if (path) graph.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
      { '@type': 'ListItem', position: 2, name: page ? page.label.replace(/ \(soon\)$/, '') : title.replace(/ — PK Launcher$/, ''), item: url },
    ] });
  }
  const api = /\bapi\b/.test(a) && ACCOUNTS_ENABLED;
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex, follow">' : `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1"><link rel="canonical" href="${url}">`}
<meta name="theme-color" content="${MOOD_COLOR[mood] || '#141518'}">
<meta name="color-scheme" content="dark">
<meta name="author" content="Team RealHackers">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PK Launcher">
<meta property="og:locale" content="en_US">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}img/og/${og}.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE}img/og/${og}.png">
<meta name="twitter:image:alt" content="${esc(ogAlt)}">
<link rel="icon" href="${BASE}favicon.ico" sizes="32x32">
<link rel="icon" href="${BASE}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${BASE}img/apple-touch-icon.png">
<link rel="manifest" href="${BASE}site.webmanifest">
<link rel="sitemap" type="application/xml" href="${BASE}sitemap.xml">
${api ? '<link rel="preconnect" href="https://pk-api.pklauncher.workers.dev" crossorigin>' : ''}
${ld({ '@context': 'https://schema.org', '@graph': graph })}
<script type="speculationrules">{"prerender":[{"where":{"href_matches":"${BASE}*"},"eagerness":"moderate"}]}</script>
<script>document.documentElement.classList.add('js');try{if(matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('rm')}catch(e){}</script>`;
}

/** FAQPage from the visible <details><summary>Q</summary><p>A</p></details> blocks of a page. */
function faq(html: string) {
  const strip = (x: string) => x.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&rsquo;|&#39;/g, "'").replace(/&ldquo;|&rdquo;|&quot;/g, '"').trim();
  const qs = [...html.matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)]
    .map((m) => ({ q: strip(m[1]), a: strip(m[2]) })).filter((x) => x.q && x.a);
  if (qs.length < 2) return '';
  return ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qs.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) });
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
    <nav aria-label="Footer: product">${['about', 'features', 'skins', 'cosmetics', 'rust', 'themes', 'multiplayer', 'ai', 'mobile'].map(link).join('')}</nav>
    <nav aria-label="Footer: players">${['play', 'leaderboard'].map(link).join('')}${ACCOUNTS_ENABLED ? `<a href="${BASE}signup/">Sign up</a><a href="${BASE}signin/">Sign in</a><a href="${BASE}me/">Your profile</a>` : ''}</nav>
    <nav aria-label="Footer: help">${['download', 'changelog', 'docs', 'bug'].map(link).join('')}${DOWNLOAD_URL ? `<a href="${DOWNLOAD_URL}" rel="noopener">Get the build</a>` : ''}</nav>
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
        const indexable = !/<pk-head[^>]*\b(noindex|private)\b/.test(html) && !/<pk-head[^>]*path="404"/.test(html);
        const faqLd = indexable ? faq(html) : '';
        return html
          .replace(/<pk-head([^>]*)><\/pk-head>/g, (_m, a) => head(a) + faqLd)
          // No public build yet: links to the private repo's releases would 404, so they become plain "Coming soon" text.
          .replace(/<a ([^>]*)data-releases([^>]*)>([\s\S]*?)<\/a>/g, (_m, a1, a2, inner) => DOWNLOAD_URL ? `<a ${a1}${a2.replace(/href="[^"]*"/, `href="${DOWNLOAD_URL}"`)}>${inner}</a>` : `<span class="is-soon">${inner} (coming soon)</span>`)
          .replace(/<pk-nav([^>]*)><\/pk-nav>/g, (_m, a) => nav(a))
          .replace(/<pk-footer><\/pk-footer>/g, () => footer())
          .replace(/<pk-terrain([^>]*)><\/pk-terrain>/g, (_m, a) => terrain(attr(a, 'seed') || 'x', attr(a, 'kind') || 'grass', /\bflip\b/.test(a)))
          .replace(/<pk-shot([^>]*)><\/pk-shot>/g, (_m, a) => shot(a))
          .replace(/\{\{B\}\}/g, BASE);
      },
    },
  };
}

/** sitemap.xml: every indexable page, lastmod = the last git commit that touched it (or the build time). */
function sitemap(): Plugin {
  const lastmod = (file: string) => {
    try { const d = execSync(`git log -1 --format=%ct -- "${file}"`, { cwd: __dirname }).toString().trim(); if (/^\d+$/.test(d)) return new Date(+d * 1000).toISOString().replace(/\.\d{3}Z$/, '+00:00'); } catch { /* no git */ }
    return new Date().toISOString();
  };
  return {
    name: 'pk-sitemap',
    apply: 'build',
    generateBundle() {
      const rows = [...PAGES, ...EXTRA].filter((p) => {
        const src = readFileSync(resolve(__dirname, p.path, 'index.html'), 'utf8');
        const tag = (src.match(/<pk-head[^>]*>/) || [''])[0];
        return !isNoindex(tag);
      }).map((p) => {
        const pr = p.path === '' ? '1.0' : ['download/', 'features/', 'about/'].includes(p.path) ? '0.9' : '0.7';
        return `  <url><loc>${SITE}${p.path}</loc><lastmod>${lastmod(resolve(__dirname, p.path, 'index.html'))}</lastmod><priority>${pr}</priority></url>`;
      });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n` });
    },
  };
}

const input: Record<string, string> = { '404': resolve(__dirname, '404.html') };
for (const p of [...PAGES, ...EXTRA]) input[p.id] = resolve(__dirname, p.path, 'index.html');

export default defineConfig({
  base: BASE,
  plugins: [pkHtml(), sitemap()],
  build: { target: 'es2020', cssMinify: true, assetsInlineLimit: 2048, rollupOptions: { input } },
});
