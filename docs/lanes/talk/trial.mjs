// node trial.mjs file.jsonl[,file] out.jsonl [workers]: every sentence through the real bridge and the real glasses tools, with stand-ins
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { spawn } from 'node:child_process';
const B = process.env.BRIDGE || '/home/user/CanUEven/bridge', { cleanEnv } = await import(`${B}/test/helpers.mjs`), { freePort } = await import(`${B}/test/fixtures/port.mjs`), { makeTools } = await import(`${B}/glasses/index.js`), { daysOf } = await import(`${B}/features/connect.mjs`);
const K = 'test-key-0123456789abcdefghijklmn', listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
const sound = Buffer.alloc(32000); for (let i = 0; i < 16000; i++) sound.writeInt16LE(Math.floor(i / 2400) % 3 === 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
const STEPS = '1. Get a pan and an egg.\n2. Boil the water in the pan.\n3. Put the egg in.\n4. Boil it for 8 minutes.\n5. Cool it and peel it.';
export async function start() {
  const w = { asked: [], next: '' };
  const lm = http.createServer((q, r) => { const b = []; q.on('data', (c) => b.push(c)); q.on('end', () => {
    if (/transcriptions/.test(q.url)) { r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ text: w.next })); }
    if (/chat\/completions/.test(q.url)) { const a = JSON.parse(Buffer.concat(b)); w.asked.push(a); const sys = JSON.stringify(a.messages[0]); const content = /one step at a time/.test(sys) ? STEPS : /write checklists/.test(sys) ? 'Passport\nCharger\nSocks\nTickets' : /write quizzes/.test(sys) ? 'Q1: What is the capital of France?\nRIGHT: Paris\nWRONG: Rome\nWRONG: Madrid' : 'Paris is the capital of France, a large city on the river Seine with many museums.';
      if (a.stream) { r.writeHead(200, { 'Content-Type': 'text/event-stream' }); r.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`); r.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n`); return r.end('data: [DONE]\n\n'); }
      r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }] })); }
    r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(/api\/v1/.test(q.url) ? { models: [{ type: 'llm', key: 'm', loaded_instances: [{ id: 'm' }] }] } : { data: [{ id: 'm' }] })); }); });
  const at = `http://127.0.0.1:${await listen(lm)}`, port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'talk-'));
  const b = spawn(process.execPath, ['--import', '/tmp/claude-0/s/640383035059/scratchpad/often.mjs', `${B}/server.mjs`], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: `${dir}/s.env`, HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: K, LLM_URL: `${at}/v1`, STT_URL: `${at}/v1`, START_LM_STUDIO: '0', OPEN_BROWSER: '0' }), stdio: ['ignore', 'ignore', 'pipe'] });
  let err = ''; b.stderr.on('data', (d) => { err += d; });
  const url = `http://127.0.0.1:${port}/k/${K}/`; w.url = url;
  for (let i = 0; ; i++) { if (i > 100) throw new Error(`no start ${err}`); try { if ((await fetch(`${url}pc`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  const ce = await (await fetch(`${url}pc/connect-example`, { method: 'POST', headers: { Origin: `http://127.0.0.1:${port}`, 'Content-Type': 'application/json' }, body: '{}' })).text(); if (!/true/.test(ce)) throw new Error(ce);
  const call = (n, body) => fetch(`${url}do/${n}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
  w.page = () => { const p = { now: 1e12, text: '', home: true }; p.tools = makeTools({ draw: (t) => { p.text = t; p.home = false; }, say: (t) => { p.said = t; }, home: () => { p.home = true; p.text = ''; }, now: () => p.now, current: () => p.text, get: (n) => call(n), post: call, ask() {}, hear: async () => true, deaf() {}, voice: () => true, sheet() {}, photo() {}, confirms: false, closing: { known: () => false, done() {} }, forgot() {} }); return p; };
  w.say = async (p, text) => { w.next = text; w.asked.length = 0; p.tools.away(); const about = p.tools.about, has = p.tools.has;
    const r = await (await fetch(`${url}ask-audio`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Tools': Buffer.from(JSON.stringify({ about, has, hour12: false })).toString('base64') }, body: sound })).json();
    for (const a of r.also ?? []) p.tools.behind?.(a.tool); p.took = false; p.answer = !r.tool; if (r.tool) { p.took = p.tools.take(r.tool); if (!p.took) p.text = r.reply; } else { p.text = r.reply; p.home = false; }
    if (r.under) p.tools.under?.(r.under);
    return { ...r, asked: w.asked.map((a) => a.messages.filter((m) => m.role !== 'system').map((m) => (typeof m.content === 'string' ? m.content : ''))) }; };
  w.reset = async () => { w.next = 'forget everything'; await fetch(`${url}ask-audio`, { method: 'POST', body: sound }); await fetch(`${url}reset`, { method: 'POST' }); };
  w.stop = () => { b.kill(); lm.closeAllConnections(); lm.close(); fs.rmSync(dir, { recursive: true, force: true }); };
  return w;
}
const T10 = ['Set a timer for ten minutes'], LIST = ['Shopping list with milk, eggs, bread and apples'], STEP = ['Walk me through boiling an egg', 'next step'];
const ZT = ['十分钟计时'], ZL = ['购物清单，牛奶、鸡蛋、面包和苹果'], ZS = ['一步一步教我煮鸡蛋', '下一步'];
export const BEFORE = { 'timer-left': [T10, ZT], 'timer-add': [T10, ZT], 'timer-change': [T10, ZT], 'timer-stop': [T10, ZT], 'timer-pause': [T10, ZT], 'timer-never': [T10, ZT],
  'steps-next': [STEP, ZS], 'steps-back': [STEP, ZS], 'steps-repeat': [STEP, ZS], 'steps-goto': [STEP, ZS], 'steps-ask': [STEP, ZS], 'steps-stop': [STEP, ZS],
  'list-add': [['Shopping list with milk and eggs'], ['购物清单，牛奶和鸡蛋']], 'list-tick': [LIST, ZL], 'list-fix': [LIST, ZL], 'list-show': [[...LIST, 'Why is the sky blue?'], [...ZL, '天空为什么是蓝色的？']],
  'app-close': [['Open My Habits'], ['打开我的习惯']], 'app-other': [['Open Score'], ['打开记分板']], 'cal-follow': [["What's on my calendar today?"], ['我今天有什么安排？']],
  'again-shorter': [['Why is the sky blue?'], ['天空为什么是蓝色的？']], 'again-simple': [['Why is the sky blue?'], ['天空为什么是蓝色的？']], 'again-wrong': [['What is the capital of Austria?'], ['三十加十五是多少？']], 'again-follow': [['What is the capital of France?'], ['法国的首都是哪里？']], 'stop-now': [['Why is the sky blue?'], ['天空为什么是蓝色的？']] };
const secs = (s) => s.split('\n').map((l) => [...l.matchAll(/(?<![\d:])(?:(\d+):)?(\d+):(\d\d)(?![\d:])/g)].at(-1)).filter(Boolean).map((m) => Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])).sort((a, b) => a - b);
const sim = (a, b) => { const x = String(a).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), y = String(b).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); return x && y && (x.includes(y) || y.includes(x) || x.replace(/s$/, '') === y.replace(/s$/, '')); };
const listKeep = (p) => p.tools.peek?.('list');
/** 'right', 'choice' (offered, one tap away), 'missed' (went to the model or said so) or 'wrong' (did something else) */
export function judge({ s, want }, r, p, before) {
  const t = r.tool, k = t?.kind, timers = () => secs(p.keep.timer?.() ?? ''), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), plain = r.asked.length > 0 && !t && !r.again;
  const or = (ok) => (ok ? 'right' : t && (t.do === 'choose' && k !== 'interpreter' || (k === 'app' && t.do === 'list' && s !== 'app-list')) ? 'choice' : plain ? 'missed' : ((!t && !r.again) || (k === 'steps' && t.do === 'answer')) ? 'missed' : 'wrong');
  const items = () => (p.keep.list?.() ?? []);
  switch (s) {
    case 'timer-start': case 'timer-fix-in': return or(same(timers(), [want.seconds]));
    case 'timer-two': return or(same(timers(), [...want.timers].sort((a, b) => a - b)));
    case 'timer-left': return or(k === 'timer' && t.do === 'show');
    case 'timer-add': return or(same(timers(), [600 + want.seconds]));
    case 'timer-change': return or(same(timers(), [want.seconds]));
    case 'timer-stop': case 'timer-never': return or(!timers().length);
    case 'timer-pause': return or(/paused|暂停/.test(p.keep.timer() ?? ''));
    case 'steps-make': return or(k === 'steps' && t.do === 'start');
    case 'steps-next': return or(k === 'steps' && t.do === 'go' && t.by === 1);
    case 'steps-back': return or(k === 'steps' && t.do === 'go' && t.by === -1);
    case 'steps-repeat': return or(k === 'steps' && t.do === 'show');
    case 'steps-goto': return or(k === 'steps' && t.do === 'go' && String(t.to) === String(want.n) || (want.n === 1 && t?.by === -1 && t.do === 'go') || (want.n === 3 && t?.by === 1 && t.do === 'go'));
    case 'steps-ask': return or((k === 'steps' && t.do === 'answer') || plain);
    case 'steps-stop': return or(k === 'steps' && t.do === 'stop');
    case 'list-make': return or(k === 'list' && t.do === 'start' && r.asked.length > 0);
    case 'list-said': return or(k === 'list' && t.do === 'start' && !r.asked.length && t.items.length === want.items.length && want.items.every((i) => t.items.some((x) => sim(x, i)))) ;
    case 'list-add': return or(items().length === 2 + want.items.length && want.items.every((i) => items().some((x) => sim(x.text, i))));
    case 'list-tick': return or(items().length === 4 && items().filter((x) => x.done).length === 1 && TICK(items().find((x) => x.done).text, want.item));
    case 'list-fix': return or(!items().some((x) => TICK(x.text, want.remove)) && items().length === (want.add ? 4 : 3) && (!want.add || items().some((x) => sim(x.text, want.add))));
    case 'list-show': return or(k === 'list' && t.do === 'show');
    case 'app-open': case 'app-other': return or(k === 'app' && t.do === 'run' && APPS[t.app.id] === want.app) === 'choice' && !t.apps.some((a) => APPS[a.id] === want.app) ? 'missed' : or(k === 'app' && t.do === 'run' && APPS[t.app.id] === want.app);
    case 'app-list': return or(k === 'app' && t.do === 'list' && t.apps.length > 10);
    case 'app-close': return or(!plain && (/closed|已关闭/.test(r.reply) || r.forget));
    case 'cal-day': case 'cal-follow': case 'cal-free': case 'cal-next': return r.cal ? 'right' : r.calWrong ? 'wrong' : or(false);
    case 'again-shorter': return or(r.again === 'shorter'); case 'again-simple': return or(r.again === 'simply');
    case 'again-wrong': { const q = r.asked.at(-1)?.at(-1) ?? ''; return /Australia|五十|50/.test(q) && !/Austria|三十/.test(q) || /65|六十五/.test(r.reply) ? 'right' : 'missed'; }
    case 'again-follow': return r.asked.at(-1)?.length >= 3 ? 'right' : r.again ? 'wrong' : t ? 'wrong' : 'missed';
    case 'nothing-never': case 'stop-now': return or(!t && !plain && !r.again);
    case 'focus-start': return or(k === 'focus' && t.do === 'start' && (!want.minutes || t.work === want.minutes));
    case 'captions': return or(k === 'captions'); case 'translate': return or(k === 'interpreter' && t.do === 'start' && t.them && t.them.code?.split('-')[0] === LANG[String(want.language).replace(/^./, (x) => x.toUpperCase())]) === 'right' || /not one of the languages|不在/.test(r.reply) && /Tamil|Malay/.test(want.language) ? 'right' : or(k === 'interpreter' && t.do === 'start' && !t.them && /Tamil|Malay/.test(want.language));
    case 'two-wishes': { const all = [t, ...(r.also ?? []).map((x) => x.tool)], got = all.filter(Boolean).map((x) => ({ timer: 'timer', list: 'list', app: 'app' }[x.kind] ?? x.kind)); if (r.cal) got.push('calendar'); if (r.asked.length && !got.includes('list') || r.also?.some((x) => !x.tool)) got.push('question'); const n = [want.first, want.second].filter((x) => got.includes(x)).length; return n === 2 ? 'right' : n === 1 ? 'half' : or(false); }
    case 'question': return plain || (!t && /worked out|算出来的/.test(r.reply)) ? 'right' : 'wrong';
  }
  return '?';
}
const LANG = { Spanish: 'es', French: 'fr', German: 'de', Italian: 'it', Portuguese: 'pt', Japanese: 'ja', Korean: 'ko', Mandarin: 'zh', Chinese: 'zh', English: 'en', Russian: 'ru', Arabic: 'ar', Turkish: 'tr', Polish: 'pl', Dutch: 'nl', Vietnamese: 'vi', Thai: 'th', Hindi: 'hi', Indonesian: 'id', Greek: 'el', Ukrainian: 'uk', Cantonese: 'yue', Swedish: 'sv' };
const ZHI = { milk: '牛奶', eggs: '鸡蛋', egg: '鸡蛋', bread: '面包', apples: '苹果', apple: '苹果' }, TICK = (x, w) => sim(x, w) || sim(x, ZHI[String(w).toLowerCase()] ?? w) || Object.entries(ZHI).some(([e, z]) => z === w && sim(x, e));
export const APPS = Object.fromEntries(fs.readdirSync(`${B}/glassapps/included`).map((id) => { const d = `${B}/glassapps/included/${id}/`; const f = fs.readdirSync(d).find((x) => x.endsWith('.json') && x !== 'sample.json'); return [id, JSON.parse(fs.readFileSync(d + f)).name]; }));
export async function one(w, c) {
  await w.reset(); const p = w.page(); p.keep = { timer: () => { p.tools.away(); const k = p.tools.take({ kind: 'timer', do: 'show', lang: 'en' }); const t = p.said; return /No timer/.test(t) ? '' : t; }, list: () => { p.tools.take({ kind: 'list', do: 'show', lang: 'en' }); const all = []; for (let i = 0; i < 25; i++) p.tools.up(); for (let i = 0, was = ''; i < 25; i++) { for (const m of p.text.matchAll(/\[(x|  )\] (.+)/g)) if (!all.some((a) => a.text === m[2])) all.push({ done: m[1] === 'x', text: m[2] }); if (p.text === was) break; was = p.text; p.tools.down(); } return all; } };
  const zh = c.lang === 'zh' || (c.lang === 'mix' && /[\u3400-\u9fff]/.test(c.say)); for (const b of BEFORE[c.s]?.[zh ? 1 : 0] ?? []) await w.say(p, b);
  const r = await w.say(p, c.say); const asked = r.asked;
  if (/^cal-|two-wishes/.test(c.s) && !r.tool && !asked.length) { const q = c.s === 'cal-next' ? 'When is my next appointment?' : `What is on my calendar ${dayIn(c.want.when)}?`, other = await w.say(w.page(), q); const same = (t) => String(t).replace(/in \d+ min|\d+ 分钟后|now/g, ''); const x = String(r.reply), y = String(other.reply);
    const zhq = c.s === 'cal-next' ? '我的下一个安排是什么时候？' : ''; const alt = zh ? await w.say(w.page(), zhq || `我${ZHDAY(dayIn(c.want.when))}有什么安排？`) : null;
    r.cal = c.s === 'two-wishes' ? (/Sample|示例/.test(x) ? {} : null) : same(x) === same(y) || (alt && same(alt.reply) === same(x)) ? { do: 'next', when: c.want.when } : null; if (!r.cal && c.s !== 'two-wishes') r.calWrong = /Sample|示例/.test(x); }
  const back = r.also ? r.also.map((x) => x.reply) : undefined, shown = p.text.slice(0, 120);
  return { ...c, got: judge(c, r, p), what: r.again ? `again ${r.again}` : r.tool ? `${r.tool.kind} ${r.tool.do} ${JSON.stringify(Object.fromEntries(Object.entries(r.tool).filter(([k]) => ['seconds', 'label', 'timers', 'items', 'item', 'to', 'by', 'name', 'all', 'topic', 'title', 'work', 'note', 'remove', 'set'].includes(k))))} ${r.tool.app?.name ?? ''}${(r.tool.apps ?? []).slice(0, 4).map((a) => a.name)}` : r.asked.length ? 'model' : `says ${r.reply?.slice(0, 80)}`, heard: r.heard !== c.say ? r.heard : undefined, back, shown };
}
const dayIn = (t) => { const w = String(t ?? 'today').toLowerCase().replace(/lunch ?time|at noon|noon|lunch/, 'afternoon').replace(/^(?:on|this) (?=\w+day)/, ''); if (/today|tonight|this (?:morning|afternoon|evening)/.test(w)) return /evening|night/.test(w) ? 'tonight' : /morning|afternoon/.test(w) ? `this ${w.match(/morning|afternoon/)[0]}` : 'today'; return w.match(/(?:the day after tomorrow|next week|this week(?!end)|(?:this |next )?weekend|next month|this month|tomorrow|(?:next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: (?:morning|afternoon|evening|night))?/)?.[0].replace(/^next weekend/, 'weekend') ?? w; };
const ZHDAY = (d) => d.replace(/this (?=morning|afternoon)/, '今天').replace('tonight', '今晚').replace('the day after tomorrow', '后天').replace('tomorrow', '明天').replace('today', '今天').replace('this weekend', '周末').replace('weekend', '周末').replace('next week', '下周').replace('this week', '这周').replace('next month', '下个月').replace('this month', '这个月').replace(/next (?=\w+day)/, '下').replace(/(\w+)day/, (a) => `周${{ monday: '一', tuesday: '二', wednesday: '三', thursday: '四', friday: '五', saturday: '六', sunday: '日' }[a] ?? a}`).replace(/ ?morning/, '上午').replace(/ ?afternoon/, '下午').replace(/ ?(?:evening|night)/, '晚上').replace(/ /g, '');
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [, , files, out, n = 4] = process.argv, cases = files.split(',').flatMap((f) => fs.readFileSync(f, 'utf8').trim().split('\n').map(JSON.parse)).map((c) => (c.s ? c : { ...c, s: 'question' })).filter((c) => !process.env.ONLY || new RegExp(process.env.ONLY).test(c.s) || c.s === 'question');
  const t0 = Date.now(), done = []; let i = 0;
  await Promise.all(Array.from({ length: Number(n) }, async () => { const w = await start(); try { while (i < cases.length) { const c = cases[i++]; try { done.push(await one(w, c)); } catch (e) { done.push({ ...c, got: 'error', what: e.message }); } } } finally { w.stop(); } }));
  fs.writeFileSync(out, done.map((d) => JSON.stringify(d)).join('\n') + '\n');
  const by = {}; for (const d of done) ((by[d.s] ??= {})[d.got] ??= 0, by[d.s][d.got]++); const all = {}; for (const d of done) all[d.got] = (all[d.got] ?? 0) + 1;
  for (const [s, v] of Object.entries(by)) console.log(s.padEnd(15), JSON.stringify(v)); console.log('ALL', JSON.stringify(all), Date.now() - t0, 'ms'); process.exit(0);
}
