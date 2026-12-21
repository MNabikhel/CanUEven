// Help with a decision: short questions, answered out loud, and at the end the wearer's own words
// for and against. The questions are ours and the sorting follows from the question, so no model
// takes part: what is said is turned into words on the computer and goes nowhere else. All of it
// is held here and gone when it closes.
import { cut, wrap, inLanguage, LINE_WIDTH, LINES } from './text.js';
import { spaced } from './menu.js';
import { makeSpeaker, SPEAK } from './speak.js';

const WORDS = {
  en: {
    title: 'Your decision', first: 'Tap: speak   Down: skip', keys: 'Tap: speak   Up: back   Down: skip', hint: 'Your words stay on your computer.', you: 'You', none: 'You gave no reasons yet, so there is nothing to weigh.',
    plus: 'For', minus: 'Against', star: 'Tap: matters most   Double tap: close', friend: 'To a friend',
    one: [['+', 'What is good about it?'], ['-', 'What worries you about it?'], ['+', 'What would you miss if you said no?'], ['-', 'What would you give up if you said yes?'], ['+', 'What could be better a year from now?'], ['-', 'What could go wrong?'], ['=', 'What would you tell a friend to do?']],
    two: [['+', 'What is good about: {o}?'], ['-', 'What worries you about: {o}?']],
  },
  zh: {
    title: '你的决定', first: '点一下：说话   下滑：跳过', keys: '点一下：说话  上滑：返回  下滑：跳过', hint: '你说的话只留在你的电脑上。', you: '你', none: '还没有说出理由，没有可以比较的内容。',
    plus: '支持', minus: '反对', star: '点一下：最重要   点两下：关闭', friend: '给朋友的建议',
    one: [['+', '它好在哪里？'], ['-', '你担心什么？'], ['+', '如果拒绝，你会错过什么？'], ['-', '如果答应，你要放弃什么？'], ['+', '一年后，什么会变得更好？'], ['-', '可能会出什么问题？'], ['=', '你会建议朋友怎么做？']],
    two: [['+', '{o}：好在哪里？'], ['-', '{o}：你担心什么？']],
  },
  'zh-Hant': {
    title: '你的決定', first: '點一下：說話   下滑：跳過', keys: '點一下：說話  上滑：返回  下滑：跳過', hint: '你說的話只留在你的電腦上。', you: '你', none: '還沒有說出理由，沒有可以比較的內容。',
    plus: '支持', minus: '反對', star: '點一下：最重要   點兩下：關閉', friend: '給朋友的建議',
    one: [['+', '它好在哪裡？'], ['-', '你擔心什麼？'], ['+', '如果拒絕，你會錯過什麼？'], ['-', '如果答應，你要放棄什麼？'], ['+', '一年後，什麼會變得更好？'], ['-', '可能會出什麼問題？'], ['=', '你會建議朋友怎麼做？']],
    two: [['+', '{o}：好在哪裡？'], ['-', '{o}：你擔心什麼？']],
  },
};
const NOTHING = /^(?:nothing|none|no|nope|skip|i don't know|not really|没有|沒有|没|沒|不知道|跳过|跳過)(?: else| more)?[.!。！]?$/i;
/** What was said as separate reasons: a sentence each, without the "um" it began with. */
export const reasons = (text) => (String(text).match(/[^.!?。！？]+(?:[.!?](?!\s|$)[^.!?。！？]*)*[.!?。！？]*/gu) ?? [])
  .map((s) => s.trim().replace(/^(?:(?:um+|uh+|er+|well|so|and|嗯|呃|那个|那個)[,，\s]+)+/iu, '').replace(/[.。\s]+$/u, '').trim())
  .filter((s) => /[\p{L}\p{N}]/u.test(s) && !NOTHING.test(s)).map((s) => s.charAt(0).toUpperCase() + s.slice(1));

export default {
  kind: 'decide',
  create(page) {
    const { open, tell } = page;
    let d = null;
    const w = () => inLanguage(WORDS, d.lang);
    const speaker = makeSpeaker(page, (text) => said(text));
    const over = () => d.n >= d.questions.length;
    function said(text) {
      d.said[d.n] = reasons(text).map((words) => ({ words, star: false }));
      next();
    }
    function next() {
      d.n++;
      if (!over()) return;
      // for before against; with two choices, one after the other
      const order = d.questions.map((q, i) => ({ q, i })).sort((a, b) => a.q.o - b.q.o || '+-='.indexOf(a.q.side) - '+-='.indexOf(b.q.side));
      d.items = order.flatMap(({ q, i }) => (d.said[i] ?? []).map((item) => ({ ...item, side: q.side, o: q.o })));
      d.at = 0;
      if (!d.items.length) { const { none } = w(); d = null; tell(none); }
    }
    const drop = () => { speaker.stop(); d = null; };
    function screen() {
      const t = w(), s = inLanguage(SPEAK, d.lang);
      if (over()) return result(t);
      const q = d.questions[d.n], count = `   ${d.n + 1}/${d.questions.length}`, head = cut(d.topic || t.title, LINE_WIDTH - count.length) + count;
      const ask = wrap(q.ask, LINE_WIDTH, 3);
      if (speaker.state !== 'ready') return [head, '', ...ask, '', s[speaker.state]];
      if (speaker.note) return [head, '', ...ask, ...wrap(speaker.note, LINE_WIDTH, 2), speaker.canRetry ? s.retry : d.n ? t.keys : t.first];
      const before = d.n ? (d.said[d.n - 1] ?? []).map((i) => i.words).join('. ') : '';
      return [head, '', ...ask, '', ...(before ? wrap(`${t.you}: ${before}`, LINE_WIDTH, 2) : d.n ? [] : [t.hint]), d.n ? t.keys : t.first];
    }
    return {
      take(tool) {
        speaker.stop(); speaker.drop(); speaker.speak(tool.lang);
        const t = inLanguage(WORDS, tool.lang), options = tool.options ?? [];
        const questions = options.length === 2 ? t.two.flatMap(([side, ask]) => options.map((name, o) => ({ side, ask: ask.replace('{o}', name), o }))).concat({ side: '=', ask: t.one.at(-1)[1], o: 2 })
          : t.one.map(([side, ask]) => ({ side, ask, o: 0 }));
        d = { lang: tool.lang, topic: options.length === 2 ? '' : tool.topic, options, questions, said: [], n: 0, items: [], at: 0 };
        return open();
      },
      screen: () => spaced(screen()),
      tap() { if (over()) { const item = d.items[d.at]; item.star = !item.star; } else speaker.tap(); },
      up() {
        if (over()) { d.at = Math.max(0, d.at - 1); return; }
        if (speaker.state !== 'ready') return;
        if (speaker.canRetry || speaker.note) return speaker.drop();
        if (d.n) { d.n--; d.said[d.n] = []; }
      },
      down() {
        if (over()) { d.at = Math.min(d.items.length - 1, d.at + 1); return; }
        if (speaker.state !== 'ready') return;
        speaker.drop(); d.said[d.n] = []; next();
      },
      typed(text) {
        if (over() || speaker.state === 'hearing') return false;
        speaker.stop(); speaker.drop(); said(text);
        return true;
      },
      tick: () => speaker.tick(),
      rest: () => speaker.stop(),
      close: drop, away: drop,
    };
    function result(t) {
      const count = (side, o) => d.items.filter((i) => i.side === side && i.o === o).length;
      const here = d.items[d.at], two = d.options.length === 2;
      // where the wearer is: the group, then the reasons around it, that one in full
      const head = two ? d.options.map((name, o) => `${cut(name, 14)} +${count('+', o)} -${count('-', o)}`).join('   ') : `${t.plus} ${count('+', 0)}   ${t.minus} ${count('-', 0)}`;
      const group = here.side === '=' ? t.friend : `${two ? `${cut(d.options[here.o], 26)}: ` : ''}${here.side === '+' ? t.plus : t.minus}`;
      const full = wrap(here.words, LINE_WIDTH - 6, 3), room = LINES - 4 - (full.length - 1);
      const from = Math.max(0, Math.min(d.at - 1, d.items.length - room));
      return [head, `- ${group} -`, ...d.items.slice(from, from + room).flatMap((item, i) => {
        const at = from + i === d.at, mark = `${at ? '>' : '  '} ${item.star ? '*' : item.side} `;
        return at ? full.map((l, n) => (n ? `      ${l}` : mark + l)) : [mark + cut(item.words, LINE_WIDTH - 6)];
      }), '', t.star];
    }
  },
};
