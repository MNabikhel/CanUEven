// Last Time: "Fed the baby: 2 h 10 min ago." Things you do now and then, and when you last did them.
// It only says when. It never says that something is due or allowed.
const WORDS = {
  en: {
    title: 'Last Time', hello: ['When did I last do that?', '', 'Say something you did just now:', '"fed the baby", "took the pill",', '"watered the plants"'], helloKeys: 'Tap: speak', hint: 'What did you do?',
    fresh: 'Something new', remove: 'Remove one', keysList: 'Tap: open   Swipe: move', keysRemove: 'Tap: remove it for good', stop: 'Keep them all',
    never: 'Not noted yet', now: 'just now', ago: '{t} ago', days: '{n} days ago', day: 'yesterday', today: 'today', yesterday: 'yesterday', before: 'Before that:', about: 'Most often {t} apart',
    ask: 'Did you do it now?', askEarlier: 'Did you do it at {t}?', keysAsk: 'Tap: yes   Up: earlier   Down: back', noted: 'Noted: {t}', keysNoted: 'Tap: my list   Down: take it back', week: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '),
    full: '20 things fit. Remove one first.',
  },
  zh: {
    title: '上一次', hello: ['我上次是什么时候做的？', '', '说一件刚做的事：', '“喂了宝宝”，“吃了药”，', '“浇了花”'], helloKeys: '点一下：说话', hint: '您做了什么？',
    fresh: '添加新的', remove: '删除一项', keysList: '点一下：打开   滑动：移动', keysRemove: '点一下：永久删除', stop: '全部保留',
    never: '还没有记录', now: '刚刚', ago: '{t}前', days: '{n}天前', day: '昨天', today: '今天', yesterday: '昨天', before: '再之前：', about: '多数相隔{t}',
    ask: '是现在做的吗？', askEarlier: '是在 {t} 做的吗？', keysAsk: '点一下：是   上滑：更早   下滑：返回', noted: '已记下：{t}', keysNoted: '点一下：列表   下滑：撤回', week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    full: '最多20项，请先删除一项。',
  },
};
const ms = (g) => g.now().getTime();
const MIN = 60000, HOUR = 60 * MIN;
let w, zh, things = [], at = 0, view = 'list', open = null, earlier = 0, busy = false, since = 0, note = '';
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const clock = (ms) => { const d = new Date(ms); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const midnight = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const daysAgo = (ms, now) => Math.round((midnight(now) - midnight(ms)) / (24 * HOUR));
function span(ms) {
  const m = Math.round(ms / MIN), h = Math.floor(m / 60);
  if (m >= 48 * 60) return zh ? `${Math.round(m / 1440)}天` : `${Math.round(m / 1440)} days`;
  return zh ? `${h ? `${h}小时` : ''}${m % 60 || !h ? `${m % 60}分钟` : ''}` : `${h ? `${h} h ` : ''}${m % 60 || !h ? `${m % 60} min` : ''}`.trim();
}
function ago(ms, now) {
  const days = daysAgo(ms, now);
  if (now - ms < MIN) return w.now;
  if (now - ms < 24 * HOUR) return say(w.ago, { t: span(now - ms) });
  return days <= 1 ? w.day : say(w.days, { n: days });
}
/** "today 8:05", "Mon 21:10", "3.12. 8:00" */
function when(ms, now) {
  const days = daysAgo(ms, now), d = new Date(ms);
  return `${days === 0 ? w.today : days === 1 ? w.yesterday : days < 7 ? w.week[d.getDay()] : zh ? `${d.getMonth() + 1}月${d.getDate()}日` : `${d.getDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getMonth()]}`} ${clock(ms)}`;
}
/** "I've just fed the baby." -> "Fed the baby" */
function tidy(text) {
  let t = text.replace(/["“”]/g, '').replace(/[\s.!?。！？,，]+$/u, '').trim(), was;
  do { was = t; t = t.replace(/^(?:um|uh|okay|ok|well|so|i|i've|i have|we|we've|just|just now|now|today)[\s,]+/i, '').replace(/[\s,]+(?:just now|now|today|again)$/i, '').replace(/^(?:我们|我們|我|刚才|剛才|刚刚|剛剛|刚|剛|今天|已经|已經)/, ''); } while (t !== was);
  return t.slice(0, 40).trim().replace(/^[a-z]/, (c) => c.toUpperCase());
}
const same = (a, b) => { const k = (s) => s.toLowerCase().replace(/^([a-z]+?)e?d\b/, '$1').replace(/\b(the|my|a|an|some)\b|[\s了的]/g, ''); return k(a) === k(b); };
const keep = (g) => g.save('things', things);
const rows = () => (view === 'remove' ? [...things.map((t) => t.name), w.stop] : [...things.map((t) => t.name), w.fresh, w.remove]);

function draw(g) {
  const now = ms(g);
  if (view === 'one' || view === 'noted') {
    const [last, ...before] = open.times, asked = now - earlier * MIN;
    const gaps = open.times.slice(0, -1).map((t, i) => t - open.times[i + 1]).sort((a, b) => a - b);
    const body = [last ? `${ago(last, now)}, ${when(last, now)}` : w.never];
    if (before.length) body.push(`${w.before} ${before.slice(0, 2).map((t) => when(t, now)).join(', ')}`);
    if (gaps.length >= 3) body.push(say(w.about, { t: span(gaps[Math.floor(gaps.length / 2)]) }));
    body.push('', view === 'noted' ? say(w.noted, { t: when(note, now) }) : earlier ? say(w.askEarlier, { t: when(asked, now) }) : w.ask);
    return g.show({ top: open.name, body, bottom: view === 'noted' ? w.keysNoted : w.keysAsk });
  }
  if (!things.length) return g.show({ top: w.title, body: w.hello, bottom: w.helloKeys });
  // the chosen thing takes a second line: how long ago, and the time of day
  const all = rows(), from = Math.max(0, Math.min(at - 2, all.length - 5));
  const body = all.slice(from, from + 5).flatMap((name, i) => {
    const n = from + i, last = things[n]?.times[0];
    if (n !== at) return [`   ${name}`];
    return things[n] ? [`> ${name}`, `      ${last ? `${ago(last, now)}, ${when(last, now)}` : w.never}`] : [`> ${name}`];
  });
  g.show({ top: note === 'full' ? w.full : `${w.title}   ${clock(now)}`, body, bottom: view === 'remove' && at < things.length ? w.keysRemove : w.keysList });
}
async function speak(g) {
  if (busy) return;
  busy = true;
  let text = '';
  try { text = tidy(String(await g.listen(w.hint) ?? '')); } finally { busy = false; }
  if (text) {
    open = things.find((t) => same(t.name, text));
    if (!open) { open = { name: text, times: [] }; things.push(open); }    // written down only with its first "yes"
    at = things.indexOf(open); view = 'one'; earlier = 0; since = ms(g);
  }
  draw(g);
}
const back = () => { things = things.filter((t) => t.times.length || t.kept); at = Math.max(0, things.indexOf(open)); view = 'list'; open = null; earlier = 0; note = ''; };

app({
  start(g) {
    zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh;
    things = g.load('things') ?? [];
    at = Math.max(0, things.reduce((best, t, i) => ((t.times[0] ?? 0) > (things[best]?.times[0] ?? 0) ? i : best), 0));
    draw(g);
  },
  tap(g) {
    since = ms(g);
    if (view === 'noted') back();
    else if (view === 'one') {
      note = ms(g) - earlier * MIN;
      open.times = [note, ...open.times].sort((a, b) => b - a).slice(0, 12); open.kept = true;
      view = 'noted'; keep(g);
    } else if (!things.length) return speak(g);
    else if (view === 'remove') {
      if (at < things.length) { things.splice(at, 1); keep(g); }
      view = 'list'; at = 0;
    } else if (at < things.length) { open = things[at]; view = 'one'; earlier = 0; } else if (at === things.length) {
      if (things.length < 20) return speak(g);
      note = 'full';
    } else { view = 'remove'; at = things.length; }
    draw(g);
  },
  up(g) {
    since = ms(g); if (note === 'full') note = '';
    if (view === 'one') earlier += earlier < 30 ? 5 : earlier < 120 ? 15 : 60;
    else if (view !== 'noted') at = Math.max(0, at - 1);
    draw(g);
  },
  down(g) {
    since = ms(g); if (note === 'full') note = '';
    if (view === 'noted') { open.times.splice(open.times.indexOf(note), 1); note = ''; earlier = 0; view = 'one'; keep(g); } else if (view === 'one') back();
    else if (things.length) at = Math.min(rows().length - 1, at + 1);
    draw(g);
  },
  tick(g) {
    if (busy) return;
    if (view === 'noted' && ms(g) - since > 15000) back();
    draw(g);
  },
});
