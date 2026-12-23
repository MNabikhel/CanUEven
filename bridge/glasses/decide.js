// Help with a decision: short questions, answered out loud, and at the end the wearer's own words
// for and against. The questions are ours and the sorting follows from the question, so no model
// takes part: what is said is turned into words on the computer and goes nowhere else. All of it
// is held here and gone when it closes.
import { cut, wrap, inLanguage, LINE_WIDTH, LINES, PASS, STAY } from './text.js';
import { spaced } from './menu.js';
import { makeSpeaker, meantElsewhere, SPEAK } from './speak.js';

const WORDS = {
  en: {
    title: 'Your decision', first: 'Tap: talk   Down: skip', keys: 'Tap: talk   Up: back   Down: skip', hint: 'Your words stay on your computer.', you: 'Noted', check: 'Tap: see your reasons   Up: say it again', matters: 'What matters most to you:', sumKeys: 'Up: back   Double tap: close', starNext: 'Tap: matters most   Down: next', starSum: 'Tap: matters most   Down: sum up', none: 'No reasons yet, so there is nothing to weigh.',
    plus: 'For', minus: 'Against', star: 'Tap: matters most   Double tap: close', friend: 'To a friend',
    one: [['+', 'What is good about it?'], ['-', 'What worries you about it?'], ['+', 'What would you miss if you said no?'], ['-', 'What would you give up if you said yes?'], ['+', 'What could be better a year from now?'], ['-', 'What could go wrong?'], ['=', 'What would you tell a friend to do?']],
    two: [['+', 'What is good about {o}?'], ['-', 'What worries you about {o}?']],
  },
  zh: {
    title: '你的决定', first: '轻点：说话   下滑：跳过', keys: '轻点：说话   上滑：返回   下滑：跳过', hint: '你说的话只留在你的电脑上。', you: '已记下', check: '轻点：看你的理由   上滑：重说', matters: '对你最重要的：', sumKeys: '上滑：返回   点两下：关闭', starNext: '轻点：最重要   下滑：下一条', starSum: '轻点：最重要   下滑：小结', none: '还没有说出理由，没有可以比较的内容。',
    plus: '支持', minus: '反对', star: '轻点：最重要   点两下：关闭', friend: '给朋友的建议',
    one: [['+', '它好在哪里？'], ['-', '你担心什么？'], ['+', '如果拒绝，你会错过什么？'], ['-', '如果答应，你要放弃什么？'], ['+', '一年后，什么会变得更好？'], ['-', '可能会出什么问题？'], ['=', '你会建议朋友怎么做？']],
    two: [['+', '{o}：好在哪里？'], ['-', '{o}：你担心什么？']],
  },
  'zh-Hant': {
    title: '你的決定', first: '輕點：說話   下滑：跳過', keys: '輕點：說話   上滑：返回   下滑：跳過', hint: '你說的話只留在你的電腦上。', you: '已記下', check: '輕點：看你的理由   上滑：重說', matters: '對你最重要的：', sumKeys: '上滑：返回   點兩下：關閉', starNext: '輕點：最重要   下滑：下一條', starSum: '輕點：最重要   下滑：小結', none: '還沒有說出理由，沒有可以比較的內容。',
    plus: '支持', minus: '反對', star: '輕點：最重要   點兩下：關閉', friend: '給朋友的建議',
    one: [['+', '它好在哪裡？'], ['-', '你擔心什麼？'], ['+', '如果拒絕，你會錯過什麼？'], ['-', '如果答應，你要放棄什麼？'], ['+', '一年後，什麼會變得更好？'], ['-', '可能會出什麼問題？'], ['=', '你會建議朋友怎麼做？']],
    two: [['+', '{o}：好在哪裡？'], ['-', '{o}：你擔心什麼？']],
  },
};
const NOTHING = /^(?:nothing|none|no|nope|skip|i don't know|not really|没有|沒有|没|沒|不知道|跳过|跳過)(?: else| more)?[.!。！]?$/i;
/** What was said as separate reasons: a sentence each, without the "um" it began with. */
export const reasons = (text) => (String(text).match(/[^.!?。！？]+(?:[.!?](?!\s|$)[^.!?。！？]*)*[.!?。！？]*/gu) ?? [])
  .map((s) => s.trim().replace(/^(?:(?:um+|uh+|er+|well|so|and|嗯|呃|那个|那個)[,，\s]+)+/iu, '').replace(/[.。\s]+$/u, '').trim())
  .filter((s) => /[\p{L}\p{N}]/u.test(s) && !NOTHING.test(s)).map((s) => s.charAt(0).toUpperCase() + s.slice(1));

// about the red car, but about "Stay"
const named = (name) => (/^(?:the|an?|my|our|this|that) /i.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : `"${name}"`);

export default {
  kind: 'decide',
  create(page) {
    const { open, tell, redraw } = page;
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
      d.at = 0; d.summed = false;
      d.check = Boolean(d.said[d.n - 1]?.length);                            // what was heard last is shown once, like all the others
      if (!d.items.length) { const { none } = w(); d = null; tell(none); }
    }
    const drop = () => { speaker.stop(); d = null; };
    function screen() {
      const t = w(), s = inLanguage(SPEAK, d.lang);
      const heard = d.n ? (d.said[d.n - 1] ?? []).map((i) => i.words).join('. ') : '';
      if (over()) return d.check ? [cut(d.topic || t.title), '', ...wrap(`${t.you}: ${heard}`, LINE_WIDTH, 4), t.check] : result(t);
      const q = d.questions[d.n], count = `   ${d.n + 1}/${d.questions.length}`, head = cut(d.topic || t.title, LINE_WIDTH - count.length) + count;
      const ask = wrap(q.ask, LINE_WIDTH, 3), noted = heard ? wrap(`${t.you}: ${heard}`, LINE_WIDTH, 2) : [];
      if (speaker.state !== 'ready') return [head, '', ...ask, '', speaker.words];
      if (speaker.note) return [head, '', ...ask, ...wrap(speaker.note, LINE_WIDTH, 2), speaker.canRetry ? s.retry : d.n ? t.keys : t.first];
      return [head, ...noted, '', ...ask, ...(d.n ? [] : ['', t.hint]), d.n ? t.keys : t.first];   // what was heard, above the new question
    }
    return {
      take(tool) {
        speaker.stop(); speaker.drop(); speaker.speak(tool.lang);
        const t = inLanguage(WORDS, tool.lang), options = tool.options ?? [];
        const questions = options.length === 2 ? t.two.flatMap(([side, ask]) => options.map((name, o) => ({ side, ask: ask.replace('{o}', named(name)), o }))).concat({ side: '=', ask: t.one.at(-1)[1], o: 2 })
          : t.one.map(([side, ask]) => ({ side, ask, o: 0 }));
        d = { lang: tool.lang, topic: options.length === 2 ? '' : tool.topic, options, questions, said: [], n: 0, items: [], at: 0 };
        return open();
      },
      screen: () => spaced(screen()),
      voice: () => (over() ? null : speaker.voice(d.questions[d.n].ask)),
      tap() { if (!over()) speaker.tap(); else if (d.check) d.check = false; else if (!d.summed) { const item = d.items[d.at]; item.star = !item.star; } },
      listens: () => !over() && speaker.wouldListen,
      wantsWords: () => !over() && speaker.byHand,
      /** Holding, and the phone's Talk button, answer too. Under the finished list they are for a question. */
      hold() { if (!over()) speaker.hold(); else if (!d.check) return PASS; },
      letGo: () => speaker.letGo(),
      talk() { if (!over()) speaker.tap(); else if (!d.check) return PASS; },
      up() {
        if (over() && d.check) { d.n--; d.said[d.n] = []; return; }
        if (over()) { if (d.summed) d.summed = false; else d.at = Math.max(0, d.at - 1); return; }
        if (speaker.state !== 'ready') return;
        if (speaker.canRetry || speaker.note) return speaker.drop();
        if (d.n) { d.n--; d.said[d.n] = []; }
      },
      down() {
        if (over()) { if (d.check) d.check = false; else if (d.at < d.items.length - 1) d.at++; else d.summed = starred().length > 0; return; }
        if (speaker.state !== 'ready') return;
        speaker.drop(); d.said[d.n] = []; next();
      },
      typed(text) {
        if (meantElsewhere(text)) return null;
        if (over()) { if (!d.check) return null; d.n--; }                  // typed in place of what was misheard
        speaker.stop(); speaker.drop(); said(text);
        return true;
      },
      tick: () => speaker.tick(),
      rest() { speaker.stop(); redraw(); },
      keeps: () => (d ? d.topic || d.options.join(', ') || w().title : ''),
      /** While something is said, a double tap ends only that. */
      close() { if (d && !over() && speaker.cancel()) return STAY; return drop(); },
      forget: drop, away: drop,
    };
    function group(t, item) { return item.side === '=' ? t.friend : `${d.options.length === 2 ? `${cut(d.options[item.o], 26)}: ` : ''}${item.side === '+' ? t.plus : t.minus}`; }
    /** Lines under their headings; which: the place in the list that is shown in full. */
    function grouped(t, items, which = -1) {
      return items.flatMap((item, i) => {
        const head = `- ${group(t, item)} -`, mark = `${i === which ? '>' : '  '} ${item.side}${item.star ? '* ' : ' '}`, width = LINE_WIDTH - 7;
        const words = i === which ? wrap(item.words, width, 3) : [cut(item.words, width)];
        return [...(i && head === `- ${group(t, items[i - 1])} -` ? [] : [{ head, text: head, i: -1 }]), ...words.map((l, n) => ({ head, text: n ? `      ${l}` : mark + l, i }))];
      });
    }
    function starred() { return d.items.filter((i) => i.star); }
    function result(t) {
      if (d.summed) {
        const all = grouped(t, starred().map((i) => ({ ...i, star: false }))), room = LINES - 2;
        return [t.matters, ...(all.length > room ? [...all.slice(0, room - 1), { text: `... +${all.slice(room - 1).filter((l) => l.i >= 0).length}` }] : all).map((l) => l.text), t.sumKeys];
      }
      const count = (side, o) => d.items.filter((i) => i.side === side && i.o === o).length;
      const top = d.options.length === 2 ? d.options.map((name, o) => `${cut(name, 14)} +${count('+', o)} -${count('-', o)}`).join('   ') : `${t.plus} ${count('+', 0)}   ${t.minus} ${count('-', 0)}`;
      const lines = grouped(t, d.items, d.at), room = LINES - 2, from = Math.max(0, Math.min(lines.findIndex((l) => l.i === d.at) - 2, lines.length - room));
      const seen = lines.slice(from, from + room);
      if (seen[0].i !== -1) seen[0] = { text: seen[0].head, i: -1 };          // the heading stays above its lines
      if (seen[0].i === -1 && seen[1]?.i === -1) seen.shift();               // and none stands there without them
      if (seen.at(-1).i === -1) seen.pop();
      return [top, ...seen.map((l) => l.text), d.at < d.items.length - 1 ? t.starNext : starred().length ? t.starSum : t.star];
    }
  },
};
