// One place for every outside link. Change these and rebuild.

/**
 * THE download link. Leave it '' while there is no PUBLIC release: every Download button on the
 * site then shows "Coming soon" instead of sending visitors to a 404.
 * MrRealORG/PK-Launcher is private (Nov 2026), so its releases/latest URL 404s for visitors.
 * When a public build exists, paste its URL here (a release page or a direct .exe link) and rebuild.
 */
export const DOWNLOAD_URL: string = '';

/**
 * Optional: a public GitHub "latest release" API URL. When set, the site reads it at runtime and
 * switches on per-platform buttons (.exe / .AppImage / .dmg / .apk) by itself.
 * '' = off (the private repo answers 404 and would only log a console error).
 * Example: 'https://api.github.com/repos/MrRealORG/PK-Launcher/releases/latest'
 */
export const REPO_API: string = '';

export const LINKS = {
  releases: DOWNLOAD_URL,
  // Bug reports: public issue form on this website's repo (the launcher repo is private).
  issues: 'https://github.com/MrRealORG/pk-launcher-web/issues/new',
  issueTemplate: 'bug_report.yml',
};

/** Public skin source for the 3D hero (CORS-enabled PNG, 64x64). {name} is replaced. */
export const SKIN_API = 'https://minotar.net/skin/{name}';

// Version shown until a public release says otherwise.
export const VERSION = '1.4.0';

/**
 * PK accounts on the website (sign up, log in, profile, settings).
 * API_BASE: the pk-backend API worker (MrRealORG/pk-backend). '' = backend not deployed yet:
 * the SDK answers every call with { ok: false, code: 'not_live' } and the pages say so.
 * ACCOUNTS_ENABLED: false keeps the account pages out of the nav, sitemap and search (noindex).
 * They still build, and ?accounts=preview shows them in their working state against the stub.
 * VITE_PK_API (build-time env) points a local/preview build at another API, e.g. a local `wrangler dev`.
 */
export const API_BASE: string = (import.meta.env?.VITE_PK_API as string | undefined) ?? 'https://pk-api.pklauncher.workers.dev';
export const ACCOUNTS_ENABLED: boolean = true;
