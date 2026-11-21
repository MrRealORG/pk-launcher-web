# PK Launcher website

Live: https://mrrealorg.github.io/pk-launcher-web/

A multi-page Vite site (vanilla TypeScript, no framework). The concept is **the world is the website**: the home page is a
hand-written WebGL voxel island the camera glides through as you scroll, with launcher UI panels floating in the world.
Every page is a slot in a hotbar (press 1–9), has its own colour mood taken from a launcher theme, and pages cross-fade
with View Transitions.

## Pages
| Path | Page | Mood |
| --- | --- | --- |
| `/` | Home (WebGL world, lazy-loaded) | PK Default |
| `/features/` | Features | Lush |
| `/rust-edition/` | Rust Edition (live Java/Rust switch) | Rust |
| `/themes/` | Themes (live theme switcher + pixel weather canvas) | Halloween → any |
| `/multiplayer/` | Multiplayer (coming soon parts labelled) | Winter |
| `/ai/` | AI & MCP (MCP labelled coming soon) | End |
| `/mobile/` | Mobile (both Android apps coming soon) | Mesa |
| `/download/` | Download (OS detection, release assets) | PK Default |
| `/changelog/` | Changelog | Halloween |
| `/docs/` | Docs & FAQ (search) | Ocean |
| `/report-a-bug/` | Report a bug (prefilled GitHub issue) | Nether |
| `404.html` | Not found | End |

## Where things live
- `vite.config.ts` — page list, and build-time partials: `<pk-head>`, `<pk-nav>`, `<pk-footer>`, `<pk-terrain>` (block-built dividers), `<pk-shot>` (AVIF/WebP `<picture>`).
- `src/config.ts` — every outside link (releases, issues) and the fallback version.
- `src/downloads.ts` — OS detection and the GitHub release lookup that switches platform buttons on.
- `src/world/voxel.ts` — the WebGL island (no dependencies, ~7 KB gzipped). `?poster` renders a still; `?poster=cut` a transparent cut-out.
- `src/fonts/pk-blockletter.woff2` — **PK Blockletter**, an original pixel display face drawn for this site by `scripts/pixelfont.py` (SIL OFL 1.1). Body text is Inter (OFL).

## Scripts
- `scripts/images.py`, `scripts/images2.py` — real launcher screenshots → responsive AVIF/WebP.
- `scripts/poster.py` — renders the home poster(s) and island art from a build (`npm run build` first).
- `scripts/og.py` — 1200×630 Open Graph cards in `public/img/og/`.
- `scripts/shots2.py` — desktop + mobile screenshots of every page.

## Build & deploy
```bash
npm ci && npm run build   # dist/
```
Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft. Rust Edition plays Horizon by the Horizon Team (LGPL-3.0-or-later).
