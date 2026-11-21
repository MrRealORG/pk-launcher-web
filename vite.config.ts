import { defineConfig, type Plugin } from 'vite';

// Expands <pk-shot name="home" alt="…" [eager] [sizes="…"]></pk-shot> into a responsive
// <picture> (AVIF + WebP, 760w / 1440w) at build time, so images need no JS.
function pkShots(): Plugin {
  return {
    name: 'pk-shots',
    transformIndexHtml(html) {
      return html.replace(/<pk-shot([^>]*)><\/pk-shot>/g, (_m, attrs: string) => {
        const get = (k: string) => (attrs.match(new RegExp(`${k}="([^"]*)"`)) || [])[1];
        const name = get('name');
        const alt = get('alt') ?? '';
        const sizes = get('sizes') ?? '(max-width: 800px) 100vw, 60vw';
        const eager = /\beager\b/.test(attrs);
        const cls = get('class') ? ` class="${get('class')}"` : '';
        const set = (ext: string) => `img/${name}-760.${ext} 760w, img/${name}-1440.${ext} 1440w`;
        return `<picture${cls}><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="img/${name}-1440.webp" alt="${alt}" width="1440" height="900" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></picture>`;
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [pkShots()],
  build: { target: 'es2020', cssMinify: true, assetsInlineLimit: 2048 },
});
