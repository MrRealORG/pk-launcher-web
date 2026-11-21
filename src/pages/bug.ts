import { $, $$, detectOS } from '../shared';
import { LINKS, VERSION } from '../config';
import '../inner.css';
import './bug.css';

const f = $<HTMLFormElement>('#bugForm')!;
const v = (id: string) => ($(`#${id}`) as HTMLInputElement).value.trim();
const os = detectOS();
const osGuess: Record<string, string> = { windows: 'Windows', mac: 'macOS', linux: 'Linux', android: 'Android', ios: 'iOS', unknown: '' };
const osIn = $<HTMLInputElement>('#bOs')!;
if (!osIn.value) osIn.value = osGuess[os] || '';
$<HTMLInputElement>('#bVer')!.value = VERSION;

const set = (id: string, text: string, ph: string) => { const el = $(`#${id}`)!; el.textContent = text || ph; el.classList.toggle('ph', !text); };
function preview() {
  set('pTitle', v('bTitle'), 'Your title');
  set('pWhat', v('bWhat'), '…');
  set('pSteps', v('bSteps'), '…');
  $('#pArea')!.textContent = ($('#bArea') as HTMLSelectElement).value;
  $('#pEd')!.textContent = (f.elements.namedItem('edition') as RadioNodeList).value;
  $('#pEnv')!.textContent = [v('bVer'), v('bOs')].filter(Boolean).join(' · ');
}
f.addEventListener('input', preview);
f.addEventListener('change', preview);
preview();

function check(id: string, err: string) {
  const el = $<HTMLInputElement>(`#${id}`)!; const ok = !!el.value.trim();
  el.setAttribute('aria-invalid', String(!ok)); $(`#${err}`)!.hidden = ok;
  return ok;
}
$$('#bTitle, #bWhat').forEach((el) => el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(el.id, el.id === 'bTitle' ? 'eTitle' : 'eWhat'); }));

f.addEventListener('submit', (e) => {
  e.preventDefault();
  const a = check('bTitle', 'eTitle'), b = check('bWhat', 'eWhat');
  if (!a || !b) { (a ? $('#bWhat') : $('#bTitle'))!.focus(); return; }
  const edition = (f.elements.namedItem('edition') as RadioNodeList).value;
  const area = ($('#bArea') as HTMLSelectElement).value;
  const p = new URLSearchParams({
    template: LINKS.issueTemplate,
    title: v('bTitle'),
    what: v('bWhat'),
    steps: v('bSteps'),
    area, edition,
    version: v('bVer'),
    os: v('bOs'),
  });
  const url = `${LINKS.issues}?${p.toString()}`.slice(0, 7800);
  window.open(url, '_blank', 'noopener');
  $('.prev__card')!.classList.remove('bump'); void ($('.prev__card') as HTMLElement).offsetWidth; $('.prev__card')!.classList.add('bump');
});
