# PK Launcher website

The marketing and download site for PK Launcher, deployed to GitHub Pages:
https://mrrealorg.github.io/pk-launcher-web/

- Static site: Vite + vanilla TypeScript, no UI framework, no animation library.
- Every push to `main` builds and deploys through `.github/workflows/deploy.yml`.
- Outside links (downloads, bug reports) live in `src/config.ts`.
- Download buttons point at the launcher's GitHub Releases. When the releases repo is public, the page
  reads the latest release at runtime and switches each platform button to its direct `.exe` / `.AppImage` /
  `.dmg` / `.apk` asset automatically.

## Develop

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

Images are real launcher screenshots converted to AVIF + WebP at 760w and 1440w by `scripts/images.py`.
`scripts/shots.py` takes desktop and mobile screenshots of the built site with Playwright.

## Legal

PK Launcher is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft.
Rust Edition is powered by Horizon by the Horizon Team (LGPL-3.0-or-later); PK Launcher is not affiliated with the Horizon Team.
Fonts: Inter, Space Grotesk, Pixelify Sans (SIL Open Font License 1.1).
