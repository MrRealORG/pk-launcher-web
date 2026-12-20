import { $ } from '../shared';
import { pk } from '../sdk/pk';
import { esc, joined, nf, paintHead, profileUrl, roleBadge } from '../social/social';
import { listSkins, ORIGINALS } from '../skins/data';
import { card } from '../skins/card';
import '../inner.css';
import './social-pages.css';
import './skins.css';

const B = import.meta.env.BASE_URL;
const raw = (new URLSearchParams(location.search).get('name') || location.hash.slice(1)).trim().replace(/^@/, '');
const name = /^[A-Za-z0-9_]{2,16}$/.test(raw) ? raw : '';
const grid = $('#crGrid')!, more = $<HTMLButtonElement>('#crMore')!, note = $('#crNote')!;
let next: string | null = null, shown = 0;

const stat = (k: string, v: string) => `<div><dt class="label">${k}</dt><dd class="px">${v}</dd></div>`;

async function load(append = false) {
  const page = await listSkins({ sort: 'new', creator: name, cursor: append ? next ?? undefined : undefined, limit: 24 });
  if (!append && page.creator) {
    const c = page.creator, isPk = c.username === 'PK';
    $('#crName')!.textContent = isPk ? 'PK Originals' : c.username;
    document.title = `${isPk ? 'PK Originals' : c.username}: skins — PK Launcher`;
    $('#crTags')!.innerHTML = isPk ? '<span class="tag">PK Team</span>' : roleBadge(c.role, { big: true });
    $('#crLine')!.textContent = isPk ? 'Skins drawn by the PK team, free for everyone.' : `Sharing skins since ${joined(c.joinedAt)}.`;
    $('#crStats')!.innerHTML = isPk ? stat('Skins', String(ORIGINALS.length)) + stat('Price', 'Free') + stat('Made by', 'PK')
      : stat('Skins', nf.format(c.skins)) + stat('Likes', nf.format(c.likes)) + stat('Downloads', nf.format(c.downloads));
    if (isPk) paintHead($<HTMLCanvasElement>('#crHead')!, `${B}img/pk-hero-skin.png`); else paintHead($<HTMLCanvasElement>('#crHead')!, c.skinUrl);
    const mine = pk.session()?.user.username.toLowerCase() === c.username.toLowerCase();
    $('#crActs')!.innerHTML = (isPk ? '' : `<a class="btn btn--sm btn--line" href="${profileUrl(c.username)}">PK profile</a>`) + (mine ? `<a class="btn btn--sm" href="${B}skins/upload/">Share a skin</a>` : '') + `<a class="btn btn--sm btn--line" href="${B}skins/">All skins</a>`;
  }
  if (!append && !page.creator) {
    $('#crName')!.textContent = name || 'Creator';
    note.hidden = false;
    note.innerHTML = page.live ? '<span>No PK creator by that name.</span>' : "<span>Creator pages can't be loaded right now. Try again in a minute.</span>";
    $('#crActs')!.innerHTML = `<a class="btn btn--sm btn--line" href="${B}skins/">All skins</a>`;
  }
  page.skins.forEach((s) => grid.append(card(s, shown++)));
  next = page.next; more.hidden = !next;
  $('#crNone')!.hidden = shown > 0 || !page.creator;
}
more.addEventListener('click', () => load(true));
if (!name) { $('#crName')!.textContent = 'No creator picked'; note.hidden = false; note.innerHTML = `<span><a href="${B}skins/">Browse the marketplace</a>.</span>`; }
else load();
void esc;
