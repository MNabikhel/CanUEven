// The examples on the phone page: tap one and it is asked, as if it had been said. Also what keeps
// the keyboard and a screen reader in their place there. Kept out of app.html's own script, which
// asks, listens and draws: if this file fails or is slow, all of that still works.
import { SAYINGS, sayingsLanguage } from './sayings.js';
import { keepKeyboard } from './keyboard.js';

const $ = (id) => document.getElementById(id);
const HEAD = { en: 'Tap one, or say it', zh: '点一句，或者直接说', 'zh-Hant': '點一句，或者直接說' };

function draw(health) {
  const lang = sayingsLanguage(health.stt?.languages, navigator.languages, health.stt?.chinese), work = Boolean(health.workIq?.on);
  $('sayings').lang = lang;
  $('sayings-head').textContent = HEAD[lang];
  // apps are left out: they are built for minutes and open on the computer, not here
  $('sayings-list').replaceChildren(...SAYINGS.filter((s) => s.by !== 'apps' && (s.needs !== 'workiq' || work)).map((s) => {
    const text = s.words[lang].say[0];
    const li = document.createElement('li'), b = document.createElement('button'), about = document.createElement('span');
    b.type = 'button'; b.className = 'saying'; b.textContent = text;
    about.textContent = s.words[lang].title;
    b.append(' ', about);
    b.onclick = () => {
      if ($('s').disabled) return;           // one question at a time
      $('q').value = text;
      window.askText(text);
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });   // the answer comes at the top
    };
    li.append(b);
    return li;
  }));
  waiting();
  $('sayings').hidden = false;
}
// While a question is on its way the examples say that they can't be pressed. They are not
// disabled for real: that would take the keyboard off the one just pressed.
function waiting() { for (const b of document.querySelectorAll('.saying')) b.setAttribute('aria-disabled', String($('s').disabled)); }
new MutationObserver(waiting).observe($('s'), { attributes: true, attributeFilter: ['disabled'] });

keepKeyboard();
// closing a tool hides the button that closed it
const row = $('tool-row');
new MutationObserver(() => {
  if (row.hidden && row.contains(document.activeElement)) ($('talk-row').hidden ? $('q') : $('b')).focus({ preventScroll: true });
}).observe(row, { attributes: true, attributeFilter: ['hidden'] });
// why a typed question had to wait, or that the microphone went off, stands only in the status line
new MutationObserver(() => {
  const text = $('st').textContent;
  if (text.startsWith('The microphone ') && $('say').textContent !== text) $('say').textContent = text;
}).observe($('st'), { childList: true });

for (let wait = 1000; ; wait = Math.min(wait * 2, 30000)) {
  const health = await fetch('health').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (health) { draw(health); break; }
  await new Promise((r) => setTimeout(r, wait));
}
