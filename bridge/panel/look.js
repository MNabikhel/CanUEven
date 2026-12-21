// Two things for the computer's own screens: the examples on "What to say", and the tools (a
// timer, a list, a quiz) on Try it, run by the same code as on the glasses (glasses/index.js).
import { SAYINGS, sayingsLanguage } from '../glasses/sayings.js';
import { makeTools } from '../glasses/index.js';

const HOME = 'The answer appears here.';
const make = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });

/** $: an element by its id. draw(text): into the black box. say(text): read out. busy(): is a
 *  question on its way. tryIt(text): ask it on Try it. build(text): fill it in on Apps. */
export function makeLook({ $, draw, say, busy, call, post, tryIt, build }) {
  // ---- the examples ----
  let picked = '', shown = '';
  async function sayings(health) {
    const [heard, chinese] = await call('settings').then((s) => [s.language === 'auto' ? [] : s.language.split(','), s.chinese]).catch(() => [health?.stt?.languages, 'simplified']);
    const has = (l) => !heard?.length || heard.includes(l), zh = chinese === 'traditional' ? 'zh-Hant' : 'zh';
    const both = has('en') && has('zh'), work = Boolean(health?.workIq?.on), cloud = Boolean(health?.llm?.cloud);
    // Chinese first only for a reader whose browser asks for it; which characters is chosen in Settings
    const first = sayingsLanguage(heard, navigator.languages);
    const lang = !both ? (first === 'en' ? 'en' : zh) : picked ? (picked === 'zh' ? zh : 'en') : first === 'en' ? 'en' : zh;
    $('sayings-langs').hidden = !both;
    $('sayings-en').setAttribute('aria-pressed', String(lang === 'en'));
    $('sayings-zh').setAttribute('aria-pressed', String(lang !== 'en'));
    for (const l of ['en', 'zh']) $(`sayings-${l}`).onclick = () => { picked = l; sayings(health); };
    const key = `${lang} ${work && !cloud}`;
    if (key === shown) return;                                  // the same examples: the keyboard stays where it is
    shown = key;
    const list = $('sayings-list');
    list.lang = lang;
    list.replaceChildren(...SAYINGS.filter((s) => s.needs !== 'workiq' || (work && !cloud)).map((s) => {
      const { title, about, say: lines } = s.words[lang];
      const box = make('div', 'kind'), head = make('div'), ul = make('ul');
      head.append(make('h2', '', title));
      if (about) head.append(make('p', 'help', about));
      ul.append(...lines.map((text) => {
        const li = make('li'), b = make('button', 'plain small', 'Try');
        b.type = 'button'; b.lang = 'en'; b.setAttribute('aria-label', `Try: ${text}`);
        b.onclick = () => (s.by === 'apps' ? build(text) : tryIt(text));
        li.append(make('span', '', text), b);
        return li;
      }));
      box.append(head, ul);
      return box;
    }));
  }

  // ---- the tools ----
  const buttons = () => {
    const row = $('tool-row'), had = row.contains(document.activeElement);
    row.hidden = !tools.open;
    // a tool says itself what matters; a timer's every second is not read out
    $('lens').setAttribute('aria-live', tools.open ? 'off' : 'polite');
    if (row.hidden && had) $('q').focus();                      // the button just pressed is gone
  };
  const tools = makeTools({
    draw, say, current: () => $('lens').textContent, free: () => !busy(),
    home: (under) => { const text = under || [tools.note, HOME].filter(Boolean).join('\n\n'); draw(text); say(text); },
    get: (name) => call(`do/${name}`), post: (name, body) => post(`do/${name}`, body),
    ask: tryIt, hear: async () => false, deaf() {},             // there is no microphone on this screen
  });
  for (const what of ['up', 'tap', 'down', 'close']) $(`t-${what}`).onclick = () => { tools[what](); buttons(); };
  setInterval(() => { tools.tick(); buttons(); }, 1000);

  return {
    sayings,
    /** Opens what the computer sent for the glasses. False when this page does not know it. */
    open(tool) { $('lens').setAttribute('aria-live', 'off'); const done = tools.take(tool); buttons(); return done; },
    /** A question takes the black box; a running timer runs on. */
    away() { tools.away(); buttons(); },
  };
}
