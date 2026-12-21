// The examples on the phone page: tap one and it is asked, as if it had been said. Kept out of
// app.html's own script, which asks, listens and draws; if this file fails, all of that still works.
import { SAYINGS, sayingsLanguage } from './sayings.js';

const $ = (id) => document.getElementById(id);
const HEAD = { en: 'Things to say', zh: '可以这样说', 'zh-Hant': '可以這樣說' };
let shown = '';

function draw(health) {
  const lang = sayingsLanguage(health?.stt?.languages, navigator.languages), work = Boolean(health?.workIq?.on);
  if (shown === `${lang} ${work}`) return;
  shown = `${lang} ${work}`;
  const box = $('sayings');
  box.lang = lang;
  $('sayings-head').textContent = HEAD[lang];
  const list = $('sayings-list');
  list.replaceChildren();
  // apps are left out: they are built for minutes and open on the computer, not here
  for (const s of SAYINGS.filter((x) => x.by !== 'apps' && (x.needs !== 'workiq' || work))) {
    const text = s.words[lang].say[0];
    const li = document.createElement('li'), b = document.createElement('button'), about = document.createElement('span');
    b.type = 'button'; b.className = 'saying'; b.textContent = text;
    about.textContent = s.words[lang].title;
    b.append(about);
    b.onclick = () => {
      if ($('s').disabled) return;           // one question at a time
      $('q').value = text;
      window.askText(text);
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });   // the answer comes at the top
    };
    li.append(b); list.append(li);
  }
  box.hidden = false;
}
// While a question is on its way the examples say that they can't be pressed. They are not
// disabled for real: that would take the keyboard off the one just pressed.
new MutationObserver(() => { for (const b of document.querySelectorAll('.saying')) b.setAttribute('aria-disabled', String($('s').disabled)); })
  .observe($('s'), { attributes: true, attributeFilter: ['disabled'] });

for (let wait = 1000; ; wait = Math.min(wait * 2, 30000)) {
  const health = await fetch('health').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (health) { draw(health); break; }
  await new Promise((r) => setTimeout(r, wait));
}
