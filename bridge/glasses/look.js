// The examples on the phone page: tap one and it is asked, as if it had been said. Also what keeps
// the keyboard and a screen reader in their place there. Kept out of app.html's own script, which
// asks, listens and draws: if this file fails or is slow, all of that still works.
import { sayingsLanguage } from './sayings.js';
import { keepKeyboard } from './keyboard.js';
import { pageLanguage } from './language.js';
import { ask } from './line.js';
import { sentences, toType } from './phone.js';

const $ = (id) => document.getElementById(id);
const HEAD = { en: 'Tap one, or say it', zh: '轻点一句，或直接说出来', 'zh-Hant': '輕點一句，或直接說出來' };
const quoted = (text, lang) => (lang === 'zh-Hant' ? `「${text}」` : `“${text}”`);

function draw(health) {
  const lang = sayingsLanguage(health.stt?.languages, [pageLanguage()], health.stt?.chinese), { first, more } = sentences(health, lang, new Date().getHours());
  $('sayings').lang = $('sayings-more').lang = lang;
  $('sayings-head').textContent = HEAD[lang];
  const example = ([s, text]) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.className = 'saying'; b.textContent = quoted(text, lang);
    b.onclick = () => {
      if ($('s').disabled) return;           // one question at a time
      if (s.by === 'apps') { $('q').value = text; toType(); return; }       // building takes minutes and can cost money: Ask is the person's to press
      window.tryIt(text);
    };
    li.append(b);
    return li;
  };
  $('sayings-list').replaceChildren(...first.map(example));
  $('sayings-more').replaceChildren(...more.map(([name, list]) => {
    const ul = document.createElement('ul');
    ul.className = 'said'; ul.setAttribute('aria-label', name); ul.append(...list.map(example));
    return ul;
  }));
  waiting();
  $('sayings').hidden = $('more-say').hidden = false;
}
// While a question is on its way the examples say that they can't be pressed. They are not
// disabled for real: that would take the keyboard off the one just pressed.
function waiting() { for (const b of document.querySelectorAll('.saying')) b.setAttribute('aria-disabled', String($('s').disabled)); }
new MutationObserver(waiting).observe($('s'), { attributes: true, attributeFilter: ['disabled'] });

keepKeyboard();
// why a typed question had to wait, or that the microphone went off, stands only in the status line
new MutationObserver(() => {
  const text = $('st').textContent;
  if (text.startsWith('The microphone ') && $('say').textContent !== text) $('say').textContent = text;
}).observe($('st'), { childList: true });

for (let wait = 1000; ; wait = Math.min(wait * 2, 30000)) {
  const health = await ask('health').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (health) { draw(health); addEventListener('page-language', () => draw(health)); break; }
  await new Promise((r) => setTimeout(r, wait));
}
