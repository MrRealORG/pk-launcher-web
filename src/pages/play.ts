import { $ } from '../shared';
import { paintCTAs, loadRelease } from '../downloads';
import { pk } from '../sdk/pk';
import { accountsOn, head, roleBadge, esc, profileUrl } from '../social/social';
import '../inner.css';
import './social-pages.css';

const B = import.meta.env.BASE_URL;
paintCTAs(); loadRelease(() => {});
const s = accountsOn() ? pk.session() : null;
if (s) {
  const u = s.user;
  $('#stAccount')!.classList.add('is-done');
  $('#stAccountDo')!.innerHTML = `<span class="pl__ok px">✓ Done</span><a class="btn btn--line" href="${B}me/">Your profile</a>`;
  $('#plLede')!.textContent = `You're signed in as ${u.username}. Three steps to go.`;
  const who = $('#plWho')!;
  who.innerHTML = `<span class="pl__h"></span><div><b class="px">${esc(u.username)}</b>${roleBadge(u.role)}</div><a class="btn btn--sm btn--line" href="${profileUrl(u.username)}">Public page</a>`;
  who.querySelector('.pl__h')!.replaceWith(head(u.skinUrl));
} else if (!accountsOn()) {
  $('#stAccountDo')!.innerHTML = '<span class="tag tag--soon">Opening soon</span>';
} else {
  $('#plWho')!.insertAdjacentHTML('beforeend', `<a class="btn btn--sm" href="${B}signup/">Sign up free</a>`);
}
