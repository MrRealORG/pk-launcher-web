import { esc, head, roleBadge } from '../social/social';
import { detailUrl, favs, fmt, type Skin } from './data';
import { lazyThumb, thumb } from './thumbs';

const HEART = '<svg viewBox="0 0 8 8" aria-hidden="true"><path d="M1 1h2v1h2V1h2v1h1v2H7v1H6v1H5v1H3V6H2V5H1V4H0V2h1z" fill="currentColor"/></svg>';
const DL = '<svg viewBox="0 0 8 8" aria-hidden="true"><path d="M3 0h2v4h2v1H6v1H5v1H3V6H2V5H1V4h2zM0 7h8v1H0z" fill="currentColor"/></svg>';

/** One grid card. Thumbnails are drawn lazily; hovering shows the back (drawn on first hover). */
export function card(s: Skin, i = 0): HTMLLIElement {
  const li = document.createElement('li');
  const liked = s.original ? favs().has(s.id) : !!s.likedByMe;
  const tag = s.tags[0];
  li.innerHTML = `<a class="sk" href="${detailUrl(s)}" style="--i:${i % 24}" aria-label="${esc(s.name)} by ${esc(s.original ? 'PK' : s.creator.username)}">
  <div class="sk__stage">
    <span class="sk__badge">${s.original ? '<span class="is-pk">PK Original</span>' : ''}${s.model === 'slim' ? '<span>Slim</span>' : ''}${s.status && s.status !== 'visible' ? `<span>${esc(s.status)}</span>` : ''}</span>
    <canvas class="sk__back" aria-hidden="true"></canvas>${s.thumb ? `<img class="sk__front" src="${s.thumb}" alt="" width="440" height="560" loading="${i < 8 ? 'eager' : 'lazy'}" decoding="async">` : '<canvas class="sk__front" aria-hidden="true"></canvas>'}
    <span class="sk__load" aria-hidden="true"><i></i></span>
  </div>
  <div class="sk__body">
    <span class="sk__name">${esc(s.name)}</span>
    <span class="sk__meta"><span class="sk__by"></span><span class="sk__nums">${
      s.likes !== null ? `<span class="${liked ? 'is-liked' : ''}">${HEART}${fmt.format(s.likes)}</span><span>${DL}${fmt.format(s.downloads ?? 0)}</span>` : liked ? `<span class="is-liked">${HEART}Saved</span>` : tag ? `<span>${esc(tag)}</span>` : ''
    }</span></span>
  </div>
</a>`;
  const by = li.querySelector('.sk__by')!;
  if (s.original) by.textContent = 'PK Team';
  else { by.append(head(s.creator.skinUrl)); by.insertAdjacentHTML('beforeend', `<span>${esc(s.creator.username)}</span>${roleBadge(s.creator.role, { quiet: true })}`); }
  const front = li.querySelector<HTMLCanvasElement | HTMLImageElement>('.sk__front')!, back = li.querySelector<HTMLCanvasElement>('.sk__back')!;
  if (front instanceof HTMLImageElement) {
    const on = () => front.classList.add('is-on');
    if (front.complete && front.naturalWidth) on(); else { front.addEventListener('load', on, { once: true }); front.addEventListener('error', () => lazyThumbInto(front, s.png), { once: true }); }
  } else lazyThumb(front, s.png, 0);
  const a = li.querySelector('a')!;
  let backDone = false;
  const showBack = async () => {
    if (backDone) return; backDone = true;
    const t = await thumb(s.png, Math.PI);
    if (!t || t.width === 16) return;
    back.width = t.width; back.height = t.height; back.getContext('2d')!.drawImage(t, 0, 0); back.classList.add('is-on');
  };
  a.addEventListener('pointerenter', showBack);
  a.addEventListener('focus', showBack);
  return li;
}
/** The pre-render failed to load: swap in a live-rendered canvas. */
function lazyThumbInto(img: HTMLImageElement, png: string) {
  const c = document.createElement('canvas'); c.className = 'sk__front'; c.setAttribute('aria-hidden', 'true');
  img.replaceWith(c); lazyThumb(c, png, 0);
}
