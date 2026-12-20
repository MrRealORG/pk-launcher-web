import { $, $$ } from '../shared';
import { pk } from '../sdk/pk';
import { accountsOn, esc } from '../social/social';
import { TAGS, detailUrl, upload } from '../skins/data';
import { thumb } from '../skins/thumbs';
import '../inner.css';
import './social-pages.css';
import './skins.css';

const B = import.meta.env.BASE_URL;
const form = $<HTMLFormElement>('#upForm')!, fields = $<HTMLFieldSetElement>('#upFields')!;
const fileIn = $<HTMLInputElement>('#upFile')!, drop = $('#upDrop')!, prev = $<HTMLCanvasElement>('#upPrev')!;
const fileErr = $('#upFileErr')!, msg = $('#upMsg')!, go = $<HTMLButtonElement>('#upGo')!;
const nameIn = $<HTMLInputElement>('#upName')!;
let png: Blob | null = null, url: string | null = null;

$('#upTags')!.innerHTML = TAGS.map((t) => `<label><input type="checkbox" value="${t}"><span>${t}</span></label>`).join('');
$('#upTags')!.addEventListener('change', (e) => {
  const on = $$<HTMLInputElement>('#upTags input:checked');
  if (on.length > 5) (e.target as HTMLInputElement).checked = false;
});

// Sign-in gate: uploads need a PK account (same account as the launcher).
const gate = $('#upGate')!;
if (!accountsOn()) { gate.hidden = false; gate.innerHTML = '<span>Sharing opens with PK accounts.</span>'; fields.disabled = true; }
else if (!pk.session()) {
  gate.hidden = false;
  gate.innerHTML = `<span><a href="${B}signin/?next=skins/upload/">Sign in</a> or <a href="${B}signup/?next=skins/upload/">make a PK account</a> to share a skin. Signed in to PK Launcher? Use <b>Pair</b> on the sign-in page.</span>`;
  fields.disabled = true;
}

const err = (t: string) => { fileErr.hidden = !t; fileErr.innerHTML = t ? `<span>${esc(t)}</span>` : ''; };
async function pick(f: File | undefined) {
  err(''); png = null;
  if (!f) return;
  if (f.type && f.type !== 'image/png') return err('That is not a PNG. Skins are .png files.');
  if (f.size > 16 * 1024) return err(`That file is ${Math.ceil(f.size / 1024)} KB. Skins must be 16 KB or less.`);
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(f);
  const ok = await new Promise<{ w: number; h: number } | null>((res) => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => res(null); i.src = url!; });
  if (!ok) return err("That PNG couldn't be read.");
  if (ok.w !== 64 || (ok.h !== 64 && ok.h !== 32)) return err(`That image is ${ok.w}x${ok.h}. Skins are 64x64 (or old 64x32).`);
  png = f;
  if (!nameIn.value) nameIn.value = f.name.replace(/\.png$/i, '').replace(/[_-]+/g, ' ').slice(0, 32);
  // slim skins leave the last 2 columns of the right arm empty
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const im = new Image(); im.src = url; await im.decode().catch(() => {});
  x.drawImage(im, 0, 0);
  if (ok.h === 64) { const d = x.getImageData(54, 20, 2, 12).data; let empty = true; for (let i = 3; i < d.length; i += 4) if (d[i]) { empty = false; break; } ($(`input[name=model][value=${empty ? 'slim' : 'classic'}]`) as HTMLInputElement).checked = true; }
  const t = await thumb(url);
  if (t) { prev.width = t.width; prev.height = t.height; const px = prev.getContext('2d')!; px.imageSmoothingEnabled = false; px.clearRect(0, 0, t.width, t.height); px.drawImage(t, 0, 0); }
  prev.style.imageRendering = t && t.width === 16 ? 'pixelated' : '';
  drop.classList.add('has-skin');
  $('#upDropT small')!.textContent = 'Click to pick another';
}
fileIn.addEventListener('change', () => pick(fileIn.files?.[0]));
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('is-over'); if (!fields.disabled) pick((e as DragEvent).dataTransfer?.files?.[0]); });

form.addEventListener('submit', async (e) => {
  e.preventDefault(); msg.hidden = true;
  const say = (t: string) => { msg.hidden = false; msg.innerHTML = `<span>${t}</span>`; };
  if (!png) return say('Pick your skin PNG first.');
  const name = nameIn.value.trim();
  if (name.length < 2) { nameIn.focus(); return say('Give your skin a name (2 to 32 characters).'); }
  if (!$<HTMLInputElement>('#upOwn')!.checked) return say('Tick the box to confirm you made this skin yourself.');
  go.disabled = true; go.classList.add('is-busy'); go.textContent = 'Sharing…';
  const r = await upload(png, {
    name, desc: $<HTMLTextAreaElement>('#upDesc')!.value.trim(),
    model: ($('input[name=model]:checked') as HTMLInputElement).value,
    tags: $$<HTMLInputElement>('#upTags input:checked').map((i) => i.value),
  });
  go.disabled = false; go.classList.remove('is-busy'); go.textContent = 'Share skin';
  if (r.ok) {
    say(r.data.review ? `Shared. A moderator checks new skins first; it shows up once approved. <a href="${detailUrl(r.data.skin.id)}">Open it</a>.` : `Shared! <a href="${detailUrl(r.data.skin.id)}">See your skin</a>.`);
    if (!r.data.review) setTimeout(() => (location.href = detailUrl(r.data.skin.id)), 1200);
  } else say(esc(r.code === 'soon' || r.code === 'network' ? 'Sharing opens with the next PK server update. Your skin is not uploaded yet.' : r.message));
});
