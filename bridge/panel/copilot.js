// What GitHub Copilot needs before a key is of use: GitHub's own program, fetched when somebody presses for it, and the
// steps to a key that can do nothing else. On Settings and under Apps ("Change" beside the model that builds).
import { make } from './rows.js';
import { KEYS_AT } from './keys.js';
import { wordsIn } from '../glasses/language.js';

const EVERY_MS = 1000;

/** box: where it stands. call(route, data): asks this computer; with data it is a POST. t: the words of the page's language.
 *  onChange(here): the program came or went. -> { draw(view, { key }), look(), here() }. look: asks the computer itself. view: what the computer says of it
 *  (copilot-part.mjs, partView). key: one is saved, so the steps are read. */
export function copilotPart({ box, call, t = wordsIn('en', {}), onChange = () => {} }) {
  let now = null, saved = false, timer = 0, failed = '';
  const about = make('p', { className: 'small soft' }), said = make('p', { className: 'small' }), get = make('button', { type: 'button', className: 'btn' }), stop = make('button', { type: 'button', className: 'btn' });
  const steps = make('ol', { className: 'small soft' }), remove = make('button', { type: 'button', className: 'text' }), left = make('p', { className: 'small' }, remove);
  get.id = `${box.id}-get`;
  said.setAttribute('role', 'status');
  const buttons = make('p', { className: 'buttons' }, get, stop);
  box.replaceChildren(about, said, buttons, steps, left);
  const here = () => now?.state === 'here';

  function paint() {
    const v = now ?? { state: 'none' }, busy = v.state === 'busy', old = Boolean(v.node);
    about.hidden = here(); buttons.hidden = here() || old;
    about.textContent = t(v.state === 'old' ? "This version of CanUEven needs a newer copy of GitHub's program: about 110 MB to download."
      : "Copilot needs a program made by GitHub: about 110 MB to download, and up to 300 MB on this computer. It runs only while Copilot is in use.");
    get.textContent = t("Get GitHub's program"); stop.textContent = t('Stop the download');
    get.hidden = busy; stop.hidden = !busy;
    const words = busy ? t("Downloading GitHub's program: {n} MB so far.", { n: v.mb }) : t(failed || v.node || v.problem || '');
    if (said.textContent !== words) said.textContent = words;
    said.hidden = !words; said.className = busy ? 'small' : 'small bad';
    left.hidden = !here() || saved; remove.textContent = t("Remove GitHub's program again");
    steps.hidden = !here() || saved;
    steps.replaceChildren(
      make('li', {}, make('a', { className: 'text', href: KEYS_AT.copilot, target: '_blank', rel: 'noopener', textContent: t("Open GitHub's page for a new key") }), make('span', { textContent: ` ${t('and sign in. Name, 30 days and the permission are filled in.')}` })),
      make('li', { textContent: t('Look before you go on: the owner is you, and the only permission is "Copilot Requests". Then press Generate token.') }),
      make('li', { textContent: t('Copy the key and paste it here. It begins with github_pat_.') }));
  }
  const again = () => { clearTimeout(timer); if (now?.state === 'busy') timer = setTimeout(() => ask('copilot'), EVERY_MS); };
  async function ask(route, data) {
    const was = here();
    try { now = await call(route, data); failed = ''; } catch (e) { failed = e.message; }
    paint(); again();
    if (here() !== was) onChange(here());
  }
  get.onclick = async () => { get.disabled = true; await ask('copilot/get', {}); get.disabled = false; if (!stop.hidden) stop.focus(); };
  stop.onclick = async () => { stop.disabled = true; await ask('copilot/stop', {}); stop.disabled = false; };
  remove.onclick = (e) => { if (!(e?.detail > 1)) ask('copilot/remove', {}); };
  return { here, look: () => ask('copilot'), draw(view, { key = false } = {}) { if (view) now = view; saved = key; paint(); again(); } };
}
