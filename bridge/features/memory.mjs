// The memory's orders, and the screen under My things (memory/). By voice only one thing is deleted: the sentence just
// before, shown whole on the display, with a tap on it. Everything else is deleted on the computer.
import crypto from 'node:crypto';
import { isChinese } from '../lib.mjs';
import { pagesOf } from '../glasses/kept.js';
import { read, setOn, remove, removeAll, FILE, MOST } from '../memory/store.mjs';
import { order } from '../memory/words.mjs';
import { modelHere } from '../memory/index.mjs';
import { mayUse } from '../assistant/allowed.mjs';

const SAY = {
  forget: ['Forget this?', '要忘掉这条吗？'],
  tap: ['(Only a tap on the glasses deletes it.)', '（在眼镜上轻点才会删除。）'],
  notKept: ['That was not kept.', '那句话没有记下。'],
  computer: ['Nothing was deleted. Open My things on the computer to see and delete what is remembered.', '什么都没有删除。请在电脑上打开“我的内容”查看和删除。'],
  stopped: ['I will remember nothing new. What is kept stays until you delete it under My things.', '以后不再记新的内容。已经记下的会保留，直到你在“我的内容”里删除。'],
  count: ['I remember {n} sentences you said. Open My things on the computer to see them.', '我记得你说过的 {n} 句话。请在电脑上打开“我的内容”查看。'],
  late: ['Nothing was deleted: that was too long ago. Say it once more.', '什么都没有删除：时间太久了，请再说一遍。'],
};
// Only what one page of the card shows whole, cut nowhere, is offered for a tap (glasses/kept.js lays it out the same way).
const whole = (s) => { const pages = pagesOf(s, 4); return pages.length === 1 && pages[0].join('').replace(/\s/g, '') === s.replace(/\s/g, ''); };

const WAITS_MS = 10 * 60000;
const offers = new Map();                                // id -> { line, until }: what a tap may delete
const done = new Set();                                  // taps already carried out: sent again, they are still "yes"
const gone = new Set();                                  // called after something was deleted (server.mjs: nothing keeps a copy)
export const onDeleted = (fn) => gone.add(fn);
const told = () => { offers.clear(); for (const fn of gone) fn(); };

/** The tap on "Forget this?" (features/kept.mjs sends it here). */
export function forgetOffered(folder, id) {
  if (done.has(String(id))) return { ok: true };
  const o = offers.get(String(id));
  if (!o || o.until < Date.now()) return { ok: false, en: SAY.late[0], zh: SAY.late[1] };
  remove(folder, o.line);
  done.add(String(id));
  told();
  return { ok: true };
}

export default {
  name: 'memory',
  quiet: true,                                           // never in the log
  match(text, ctx) {
    const what = order(text);
    if (!what) return null;
    const d = read(ctx.folder);
    if (!d.on && !d.lines.length) return null;           // a memory never used: the words mean what they meant before
    // "delete that" with a timer, steps, a list or an app on the display is about that
    if (what === 'forgetLast' && ['timer', 'steps', 'list', 'app'].includes(ctx.about?.kind)) return null;
    return { do: what };
  },
  async run(asked, ctx) {
    const say = (key, n) => ctx.script(SAY[key][isChinese(ctx.text) ? 1 : 0].replace('{n}', n));
    if (asked.do === 'stop') { setOn(ctx.folder, false); return { reply: await say('stopped') }; }
    if (asked.do === 'count') return { reply: await say('count', read(ctx.folder).lines.length) };
    if (asked.do === 'delete' || ctx.saidBefore === undefined) return { reply: await say('computer') };      // a wider order, or not from the glasses
    const line = read(ctx.folder).lines.find((l) => l.id === ctx.saidBefore);
    if (!line) return { reply: await say('notKept') };
    if (ctx.cfg.workIq || !mayUse(ctx.folder)('own:memory') || !whole(line.said)) return { reply: await say('computer') };
    const id = `mem:${crypto.randomBytes(6).toString('hex')}`;
    offers.clear();
    offers.set(id, { line: line.id, until: Date.now() + WAITS_MS });
    return { reply: `${await say('forget')}\n\n"${line.said}"\n\n${await say('tap')}`, tool: { kind: 'kept', do: 'forget', items: [{ id, at: line.at, text: line.said }] } };
  },
  forget() { offers.clear(); },
  // ---- My things on this computer ---------------------------------------------------------
  pc: {
    'GET memory-ask': (ctx) => { const d = read(ctx.folder); return { ask: !d.asked && !d.damaged }; },
    'POST memory-answer': (ctx, { body }) => { setOn(ctx.folder, body?.yes === true); return { ok: true }; },
    'GET memory': (ctx) => {
      const d = read(ctx.folder);
      return { on: d.on, damaged: Boolean(d.damaged), full: d.lines.length >= MOST, total: d.lines.length, here: modelHere(ctx.cfg), file: FILE, lines: d.lines.slice(-500).reverse() };
    },
    'POST memory-switch': (ctx, { body }) => { if (typeof body?.on === 'boolean') setOn(ctx.folder, body.on); return { ok: true }; },
    'POST memory-delete': (ctx, { body }) => {
      if (body?.all === true) removeAll(ctx.folder); else remove(ctx.folder, String(body?.id ?? ''));
      told();
      return { ok: true };
    },
  },
};
