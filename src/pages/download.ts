import { $, $$ } from '../shared';
import { os, osName, available, assets, loadRelease, paintCTAs, version, hasDownload } from '../downloads';
import { LINKS } from '../config';
import '../inner.css';
import './download.css';

const name = $('#osName')!, label = $('#mainLabel')!, meta = $('#mainMeta')!, note = $('#osNote')!, btn = $<HTMLAnchorElement>('#mainBtn')!;
const ext: Record<string, string> = { windows: '.exe', linux: '.AppImage', mac: '.dmg', android: '.apk' };

function paint() {
  const v = version;
  $$('.plat').forEach((li) => li.classList.toggle('is-you', li.dataset.os === os));
  if (os === 'unknown') name.textContent = 'a computer.';
  else name.textContent = `${osName[os]}.`;
  const has = available.has(os);
  if (!hasDownload()) {
    label.textContent = 'Coming soon'; meta.textContent = `v${v} · public build on the way`;
    btn.href = '#platT'; btn.setAttribute('aria-disabled', 'true'); btn.classList.add('is-soon');
    note.textContent = 'The first public download is being prepared. This button switches on by itself when it is out.';
    return;
  }
  if (os === 'windows' || os === 'unknown' || has) {
    const k = has ? os : 'windows';
    label.textContent = `Download for ${osName[k]}`;
    meta.textContent = `v${v} · ${assets[k]?.name.split('.').pop() ? '.' + assets[k]!.name.split('.').pop() : ext[k]} · 64-bit`;
    btn.href = assets[k]?.browser_download_url || LINKS.releases;
    note.textContent = k === 'windows' ? 'Free. Installs for your user only, so it needs no admin rights.' : 'Free.';
  } else if (os === 'ios') {
    label.textContent = 'Get it on your PC'; meta.textContent = 'Windows · free';
    note.textContent = "PK Launcher is a desktop app, and there's no iPhone version. Open this page on your PC to download it.";
  } else {
    label.textContent = 'Download for Windows'; meta.textContent = `v${v} · .exe · 64-bit`;
    note.textContent = os === 'android'
      ? 'The Android apps are coming soon. On your PC, the Windows build is ready now.'
      : `The ${osName[os]} build is coming soon. The Windows build is ready now.`;
  }
  // enable rows whose assets exist
  (['windows', 'linux', 'mac', 'android'] as const).forEach((k) => {
    const a = assets[k]; if (!a) return;
    const li = $(`.plat[data-os="${k}"]`); if (!li) return;
    li.classList.remove('plat--soon');
    const st = $('.plat__st', li)!; st.className = 'tag plat__st'; st.textContent = 'Available';
    const old = $('.plat__btn', li)!; const n = document.createElement('a');
    n.className = 'btn btn--sm plat__btn'; n.href = a.browser_download_url; n.rel = 'noopener'; n.textContent = `Download .${a.name.split('.').pop()}`;
    old.replaceWith(n);
  });
}
paint(); paintCTAs();
loadRelease(paint);
