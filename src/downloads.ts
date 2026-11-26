import { DOWNLOAD_URL, REPO_API, VERSION } from './config';
import { $, $$, detectOS, type OS } from './shared';

export const os = detectOS();
export const osName: Record<OS, string> = { windows: 'Windows', mac: 'macOS', linux: 'Linux', android: 'Android', ios: 'iOS', unknown: 'your device' };
export const available = new Set<OS>(DOWNLOAD_URL ? ['windows'] : []);
/** True when there is something real to download. */
export const hasDownload = () => available.size > 0;
export let version = VERSION;
export type Asset = { name: string; browser_download_url: string };
export const assets: Partial<Record<OS, Asset>> = DOWNLOAD_URL
  ? { windows: { name: /\.(exe|msi)$/i.test(DOWNLOAD_URL) ? DOWNLOAD_URL.split('/').pop()! : 'Windows installer.exe', browser_download_url: DOWNLOAD_URL } }
  : {};

/** Paints every [data-os-label] / [data-os-meta] on the page for this visitor's OS. */
export function paintCTAs() {
  let label = 'Download for Windows', meta = `v${version} · Free · Windows 10/11`;
  if (!hasDownload()) {
    label = 'Coming soon';
    meta = os === 'ios' || os === 'android' ? 'A desktop app · public build coming soon' : 'Public download coming soon';
    $$('[data-os-label]').forEach((l) => (l.textContent = label));
    $$('[data-os-meta]').forEach((l) => (l.textContent = meta));
    $$('[data-os-cta]').forEach((a) => a.classList.add('is-soon'));
    return;
  }
  if (available.has(os) && os !== 'windows') { label = `Download for ${osName[os]}`; meta = `v${version} · Free · ${osName[os]}`; }
  else if (os === 'mac' || os === 'linux') { label = 'Get PK Launcher'; meta = `${osName[os]} build coming soon · Windows ready now`; }
  else if (os === 'android') { label = 'Get PK Launcher'; meta = 'Android companion coming soon'; }
  else if (os === 'ios') { label = 'Get PK Launcher'; meta = 'A desktop app · open this on your PC'; }
  $$('[data-os-label]').forEach((l) => (l.textContent = label));
  $$('[data-os-meta]').forEach((l) => (l.textContent = meta));
}

/** Reads the latest public release, if any, and enables platform assets. Cached per session. */
export function loadRelease(after: () => void) {
  const apply = (rel: { tag_name?: string; assets?: Asset[] }) => {
    const list = rel.assets || [];
    const find = (re: RegExp) => list.find((x) => re.test(x.name));
    const pairs: [OS, Asset | undefined][] = [
      ['windows', find(/setup.*\.exe$/i) || find(/\.(exe|msi)$/i)],
      ['linux', find(/\.AppImage$/i) || find(/\.deb$/i)],
      ['mac', find(/\.dmg$/i)],
      ['android', find(/\.apk$/i)],
    ];
    for (const [k, a] of pairs) if (a) { available.add(k); assets[k] = a; }
    const v = (rel.tag_name || '').replace(/^v/, '');
    if (/^\d+\.\d+/.test(v)) version = v;
    paintCTAs(); after();
  };
  if (!REPO_API) { paintCTAs(); after(); return; }
  try { const c = sessionStorage.getItem('pk.rel'); if (c) { apply(JSON.parse(c)); return; } } catch { /* ignore */ }
  fetch(REPO_API, { headers: { Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((rel) => { try { sessionStorage.setItem('pk.rel', JSON.stringify({ tag_name: rel.tag_name, assets: rel.assets })); } catch { /* ignore */ } apply(rel); })
    .catch(() => { /* private repo or no release yet: keep the Releases page link */ });
}
export const releasesUrl = DOWNLOAD_URL;
export { $ };
