// node test/make-samples.mjs [id ...]: draws one screen of each app that comes with CanUEven, with made-up data, in
// English and in Chinese, and keeps it beside the app as sample.json. The screens Apps and Home paint it. Run it
// again after an included app draws something else, in the daytime (TZ=Etc/GMT-5 moves the clock), and then node test/make-traditional.mjs, which reads the pictures' words. It is no check; showcase.test.mjs sees that every app has one.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tryApp } from '../glassapps/trial.mjs';

const INCLUDED = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'glassapps', 'included');
/** What is done in the app before the picture is taken: [English, Chinese] where words are said. pick: which screen, the last one if left out. kept: what it has kept before. */
const say = (en, zh) => (lang) => [{ say: lang === 'zh' ? zh : en }, 'tap'];
const HOW = {
  'day-board': { steps: [], pick: -1 },
  'draw-this': { steps: ['tap', 'tap'] },
  'fair-talk': { steps: [say('Anna, Ben and Carla', '小李、小王和老张'), 'tap', 'tap', { wait: 260000 }, 'down', { wait: 170000 }, 'down', { wait: 65000 }] },
  'focus-tree': { steps: [], pick: 0 },
  'friend-sky': { steps: [], pick: 0 },
  habits: { steps: ['down', 'tap', 'tap'] },
  'last-time': { steps: [say('fed the baby 40 minutes ago', '40分钟前喂了宝宝'), { wait: 3000 }, 'tap'] },
  'look-up': { steps: [say('London', '伦敦')] },
  'meeting-pilot': { steps: [], pick: -1 },
  'mind-reader': { steps: [], pick: 0 },
  'my-week': { steps: [], pick: -1 },
  'next-meeting': { steps: [], pick: -1 },
  promises: { steps: [], pick: 0 },
  'ready-together': { steps: ['down'] },
  score: { steps: ['tap', ...['up', 'up', 'up', 'down', 'up', 'up', 'down', 'up'].flatMap((t) => [{ wait: 3000 }, t])] },
  'spin-it': { steps: [], pick: 0 },
  'three-cards': { steps: ['tap', { wait: 3000 }], pick: /.*/ },
  'two-hour-plan': { steps: [say('emails 25 minutes, write the report 50 minutes, a walk 20 minutes', '回邮件25分钟，写报告50分钟，散步20分钟'), 'tap', { wait: 420000 }] },
  'work-bars': { steps: ['tap', { wait: 600000 }], kept: (lang) => ({ work: { projects: (lang === 'zh' ? ['网站', '报税', '客户报告'] : ['Website', 'Tax return', 'Client report']).map((name, i) => ({ id: `p${i + 1}`, name })), sel: 'p1', since: 0, seen: 0, stopped: 0, days: { [dayOf(new Date())]: { p1: 130 * 60000, p2: 45 * 60000, p3: 75 * 60000 } }, next: 3 } }) },
};
const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** A week with something on most days, for the one app that draws a week. */
function week(zh) {
  const at = (days, hour, long, title) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); d.setHours(hour); return { title, start: +d, end: +d + long * 60000, allDay: false, where: '' }; };
  return [at(1, 9, 90, zh ? '例会' : 'Team meeting'), at(2, 9, 240, zh ? '准备展会' : 'Plan the fair'), at(2, 14, 135, zh ? '印海报' : 'Print the posters'), at(3, 10, 120, zh ? '客户来访' : 'Client visit'), at(4, 13, 200, zh ? '培训' : 'Training'), at(6, 16, 45, zh ? '看牙医' : 'Dentist')];
}
function madeUp(lang, id) {
  const two = (n) => String(n).padStart(2, '0'), now = Date.now();
  const event = (title, inMinutes, long, where = '') => {
    const s = new Date(Math.ceil((now + inMinutes * 60000) / 300000) * 300000), e = new Date(+s + long * 60000), time = (d) => `${two(d.getHours())}:${two(d.getMinutes())}`;
    return { title, start: +s, end: +e, allDay: false, day: `${s.getFullYear()}-${two(s.getMonth() + 1)}-${two(s.getDate())}`, time: time(s), until: time(e), where };
  };
  const zh = lang === 'zh';
  return (connector, tool) => (id === 'my-week' ? { events: week(zh), more: 0 } : tool === 'events' ? { events: [event(zh ? '和小陈喝咖啡' : 'Coffee with Priya', 24, 30, zh ? '街角咖啡馆' : 'Corner Café'), event(zh ? '给水管工打电话' : 'Call the plumber', 110, 15)] }
    : tool === 'todos' ? { todos: (zh ? ['写周报', '把幻灯片发给小林', '约牙医', '给植物浇水', '买牛奶'] : ['Write the report', 'Send the slides to Sam', 'Book the dentist', 'Water the plants', 'Buy milk']).map((text, i) => ({ id: String(i + 1), text, due: '', done: false })) } : {});
}
const round = (v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : Array.isArray(v) ? v.map(round) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round(x)])) : v);

// Their pictures were made from a life already lived in (kites in the sky, a tank half full), not from a first open: a run for all leaves them.
const BY_HAND = ['paper-kites', 'big-climb', 'door-run', 'money-tank', 'fridge-shelf', 'far-windows', 'fair-split', 'coffee-round'];
const asked = process.argv.slice(2);
for (const id of asked.length ? asked : fs.readdirSync(INCLUDED).filter((id) => !BY_HAND.includes(id))) {
  const at = path.join(INCLUDED, id), how = HOW[id] ?? { steps: [], pick: -1 }, sample = {};
  for (const lang of ['en', 'zh']) {
    const steps = how.steps.flatMap((s) => (typeof s === 'function' ? s(lang) : [s]));
    const t = await tryApp({ code: fs.readFileSync(path.join(at, 'app.js'), 'utf8'), about: JSON.parse(fs.readFileSync(path.join(at, 'about.json'), 'utf8')), lang, ...(lang === 'zh' ? { hour12: false } : {}), steps, kept: how.kept?.(lang) ?? {}, answers: { use: madeUp(lang, id) } });
    const drawn = t.screens.filter((s) => s.shapes), one = how.pick instanceof RegExp ? drawn.findLast((s) => how.pick.test(JSON.stringify(s.shapes))) : drawn.at(how.pick ?? -1);
    if (!one) throw new Error(`${id} drew nothing in ${lang}: ${t.error}`);
    if (t.error) console.log(`${id} (${lang}): ${t.error}`);
    sample[lang] = { shapes: round(one.shapes), words: one.words, bottom: one.bottom };
  }
  fs.writeFileSync(path.join(at, 'sample.json'), `${JSON.stringify(sample)}\n`);
  console.log(id, fs.statSync(path.join(at, 'sample.json')).size);
}
