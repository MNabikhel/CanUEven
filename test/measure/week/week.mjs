import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { standIns, bridge, sound, sleep, HERE } from './load.mjs';
const tree = process.env.TREE || new URL('../../../bridge', import.meta.url).pathname;
const OUT = process.env.OUT || os.tmpdir(), N = Number(process.env.N || 5000), EVERY = Number(process.env.EVERY || 500), HEAP = process.env.HEAP === '1', only = process.env.ONLY || '';
const stand = await standIns(tree);
const dir = path.join(OUT, `data-${process.env.NAME || 'run'}`);
fs.rmSync(dir, { recursive: true, force: true });
const b = await bridge(tree, stand, { dir, env: {} });
let svc = await stand.fakeService(), svcPort = new URL(svc.address).port;
const pc = (method, route, body) => b.call(method, route, body, { from: 'pc' });
await pc('POST', 'pc/connect-service', { address: svc.address, name: 'Tasks' });
await pc('POST', 'pc/kept-switch', { on: true });
const apps = (await pc('GET', 'pc/glassapps')).json.apps.map((a) => a.id);
await pc('POST', 'pc/stage-save', { title: 'Budget', text: 'First point\nSecond point' });

let rnd = 12345; const random = () => (rnd = (rnd * 48271) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(random() * list.length)];
const problems = [], kinds = {};
const note = (what) => { if (problems.length < 60) problems.push(what); };
const tools = { 'x-tools': Buffer.from('{}').toString('base64') };
const told = new Set();
let remembered = 0, forgot = 0, timers = 0, opens = 0;

async function question(n) {
  const tag = `#q${n}`, r = random();
  const kind = process.env.KIND || (r < 0.30 ? 'typed' : r < 0.38 ? 'follow' : r < 0.46 ? 'order' : r < 0.51 ? 'appq' : r < 0.55 ? 'connect' : r < 0.65 ? 'spoken' : r < 0.71 ? 'along' : r < 0.76 ? 'chinese' : r < 0.90 ? 'cancel' : r < 0.93 ? 'error' : r < 0.933 ? 'retry' : 'live');
  kinds[kind] = (kinds[kind] || 0) + 1;
  const ask = async (text, more = {}) => {
    const x = await b.call('POST', `ask-text${more.stream ? '?stream=live' : ''}`, { text }, { headers: tools, ...more });
    if (!x.aborted && x.status !== 200 && !/#err|#html|#reset|#breaks/.test(text) && !stand.lm.down) note(`${kind} q${n}: ${x.status} ${x.text.slice(0, 150)}`);
    return x;
  };
  if (kind === 'typed') { const x = await ask(`why is the sea salty ${tag}`); if (x.status === 200 && !x.json.reply.includes(`q${n}.`)) note(`q${n} wrong answer: ${x.json.reply.slice(0, 80)}`); }
  else if (kind === 'follow') {
    const x = await ask(`tell me about rivers ${tag}`, { stream: true });
    const how = pick(['shorter', 'why?', 'no, I said lakes', 'more', 'continue']);
    if (how === 'why?') await ask(`and why is that ${tag}f`);
    else if (x.json?.turn && random() < 0.6) await b.call('POST', 'ask-again?stream=live', { how: pick(['shorter', 'more', 'simply', 'mandarin']), turn: x.json.turn });
    else await ask(how);
  } else if (kind === 'order') {
    const o = pick(['timer', 'timer', 'remember', 'recall', 'keep', 'newtalk', 'list', 'held', 'forgetthat', 'reset']);
    if (o === 'timer') { const x = await ask(`set a timer for ${1 + (n % 50)} minutes`); if (x.json?.tool?.kind !== 'timer') note(`q${n} no timer: ${x.text.slice(0, 100)}`); else timers++; }
    else if (o === 'remember') { const x = await ask(`remember that item number ${n} is in box ${n % 7}`); const id = x.json?.tool?.id; if (id) { const y = await b.call('POST', 'do/kept-yes', { id }); if (y.json?.ok !== false && y.status === 200) { remembered++; told.add(n); } else note(`q${n} yes: ${y.text.slice(0, 120)}`); if (random() < 0.3) { const z = await b.call('POST', 'do/kept-yes', { id }); if (z.json?.ok === true) remembered++; } } else note(`q${n} remember: ${x.text.slice(0, 120)}`); }
    else if (o === 'recall') await ask('what did I ask you to remember?');
    else if (o === 'keep') await ask('keep that');
    else if (o === 'newtalk') await ask('new conversation');
    else if (o === 'list') await ask('show my talks');
    else if (o === 'held') await ask('what do you hold?');
    else if (o === 'forgetthat') await ask('stop the timer');
    else await b.call('POST', 'reset');
  } else if (kind === 'appq') await ask(pick(['what time is it', 'what is 15 plus 8', `open ${pick(['Time Plan', 'Work Time'])}`, 'what can I say', 'open my talk', 'flip a coin', 'what day is tomorrow', 'quiz me about France', 'how do you say thank you in French']));
  else if (kind === 'connect') {
    const x = await ask(pick(['In Tasks, add buy milk', 'ask Tasks to find milk']), { stream: true });
    const id = x.json?.tool?.id;
    if (id && random() < 0.8) await b.call('POST', `do/connect-${random() < 0.5 ? 'yes' : 'no'}`, { id });
  } else if (kind === 'spoken') { const x = await b.call('POST', `ask-audio${random() < 0.5 ? '?stream=live' : ''}`, sound(1 + random() * 2, 0.5), { headers: tools }); if (x.status !== 200 && !stand.lm.down) note(`spoken q${n} ${x.status} ${x.text.slice(0, 120)}`); }
  else if (kind === 'along') {
    const id = crypto.randomBytes(12).toString('hex'), all = sound(2, 0.6); let got = 0;
    for (const to of [32000, 64000]) { const x = await b.call('POST', `hear?id=${id}&from=${got}`, all.subarray(got, to)); got = x.json?.got ?? got; }
    const end = random();
    if (end < 0.6) await b.call('POST', `ask-audio?stream=live&id=${id}&from=${got}`, all.subarray(got), { headers: tools });
    else if (end < 0.75) await b.call('POST', `hear/forget?id=${id}&from=0`, Buffer.alloc(0));
    // else: the phone leaves, the recording is never asked for
  } else if (kind === 'chinese') await ask(pick([`为什么海水是咸的 ${tag}`, `请用中文回答为什么天是蓝色的 ${tag}`, '设一个五分钟的计时器', '记住我把钥匙放在桌上', '现在几点']), { stream: random() < 0.5 });
  else if (kind === 'cancel') {
    const how = random();
    if (how < 0.4) await b.call('POST', 'ask-text?stream=live', { text: `tell a long story #cut ${tag}` }, { abort: 'first' });
    else if (how < 0.7) await b.call('POST', 'ask-text', { text: `tell a long story #slow ${tag}` }, { abort: Math.floor(random() * 40) });
    else if (how < 0.85) await b.call('POST', 'ask-audio?stream=live', sound(2, 0.5), { abort: Math.floor(random() * 20) });
    else await new Promise((done) => { b.call('POST', `ask-text`, { text: `two at once #slow ${tag}a` }).then(done); b.call('POST', 'ask-text?stream=live', { text: `second #slow ${tag}b` }, { abort: 10 }); });
  } else if (kind === 'error') await ask(`fail please ${pick(['#err400', '#html', '#reset', '#breaks', '#empty', '#length'])} ${tag}`, { stream: random() < 0.5 });
  else if (kind === 'retry') await ask(`fail please #err500 ${tag}`);
  else await ask(`why is the sky blue ${tag}`, { stream: true });
}

async function appRound(i) {
  const id = apps[i % apps.length];
  const x = await b.call('POST', 'do/app-open', { id, lang: 'en' });
  if (!x.json?.view?.id) note(`open ${id}: ${x.text.slice(0, 150)}`);
  opens++;
  const s = x.json?.view?.id;
  if (i % 3 === 0) await b.call('GET', `do/app-look?s=${s}&n=${x.json?.view?.n ?? 0}`, undefined, { abort: 50 });
  await b.call('POST', 'do/app-touch', { s, what: 'tap', lang: 'en' });
  if (i % 4 === 0) await b.call('POST', 'do/app-sound', { s, hear: 1, sound: sound(1).toString('base64') });
  await b.call('GET', 'do/app-reminders');
  if (i % 5 !== 0) await b.call('POST', 'do/app-close', { s });   // every fifth: the phone just leaves
}

async function other(i) {
  const k = i % 12;
  if (k === 0) await b.call('GET', 'health');
  else if (k === 1) await b.call('GET', '');
  else if (k === 2) await b.call('GET', 'do/stage-wait', undefined, { abort: 30 });
  else if (k === 3) { await pc('POST', 'pc/stage-send', { title: 'x', text: `send ${i}` }); const x = await b.call('GET', 'do/stage-wait'); if (x.json?.id) await b.call('POST', 'do/stage-got', { id: x.json.id }); }
  else if (k === 4) await b.call('POST', 'do/captions-hear?lang=en', sound(1));
  else if (k === 5) await b.call('POST', 'do/interpret-hear?lang=fr', sound(1), { abort: i % 24 === 5 ? 5 : null });
  else if (k === 6) await pc('GET', 'pc');
  else if (k === 7) await pc('GET', 'lmstudio');
  else if (k === 8) await pc('GET', 'settings');
  else if (k === 9) await pc('GET', 'pc/connect');
  else if (k === 10) { await pc('GET', 'apps'); await pc('GET', 'pc/kept'); }
  else await b.call('POST', 'do/practice-reply', { talk: 'order a coffee', said: [], lang: 'en' });
}

const rows = [];
async function sample(label) {
  await sleep(1500);
  const s = await b.sample(), files = b.files();
  rows.push({ label, rssMB: +(s.rss / 1048576).toFixed(0), peakMB: +(Number(fs.readFileSync(`/proc/${b.child.pid}/status`,'utf8').match(/VmHWM:\s*(\d+)/)[1]) / 1024).toFixed(0), abMB: +(s.ab / 1048576).toFixed(1), heapMB: +(s.heap / 1048576).toFixed(1), extMB: +(s.ext / 1048576).toFixed(1), fds: s.fds, sock: s.sockets, child: s.children,
    res: Object.entries(s.res).map(([k, v]) => `${k.replace('Wrap', '')}:${v}`).join(' '), log_kB: Math.round(b.logBytes / 1024), data: Object.entries(files).filter(([f]) => !f.startsWith('models')).map(([f, n]) => `${f}:${n}`).join(' ') });
  const r = rows.at(-1); console.log(JSON.stringify(r));
  if (HEAP) await b.heap(path.join(OUT, `heap-${process.env.NAME || 'run'}-${label}.heapsnapshot`));
}

await question(0); await sample('start');
const t0 = Date.now();
for (let n = 1; n <= N; n++) {
  if (n % 700 === 350) stand.lm.loaded = false;                                    // LM Studio put it away
  if (n % 1100 === 500) stand.lm.down = true;
  if (n % 1100 === 520) { stand.lm.down = false; stand.lm.loaded = false; }
  if (n % 900 === 400) { svc.close(); }                                            // the network to the service goes away
  if (n % 900 === 450) { svc = await stand.fakeService(); const r = await pc('GET', 'pc/connect'); await pc('POST', 'pc/connect-remove', { id: r.json.list[0]?.id }); await pc('POST', 'pc/connect-service', { address: svc.address, name: 'Tasks' }); }
  if (only) await (only === 'apps' ? appRound(n) : only === 'other' ? other(n) : question(n));
  else { await question(n); if (n % 17 === 0) await appRound(n / 17); if (n % 9 === 0) await other(n / 9); }
  if (n % EVERY === 0) await sample(String(n));
}
console.log(execFileSync('sh', [path.join(OUT, 'maps.sh'), String(b.child.pid)]).toString());
console.log('rss-detail', (await b.sample()).rss>>20, fs.readFileSync(`/proc/${b.child.pid}/status`,'utf8').match(/Vm(RSS|HWM).*|Rss(Anon|File).*|Threads.*/g).join(' | '));
console.log('seconds', (Date.now() - t0) / 1000, JSON.stringify(kinds), 'timers', timers, 'opens', opens);
await sleep(Number(process.env.SETTLE || 45000)); await sample('settled');
const dup = [...stand.lm.byTag].filter(([, c]) => c > 1);
console.log('model requests', stand.lm.requests, 'loads', stand.lm.loads, 'tags asked >1:', dup.length, dup.slice(0, 10));
const kept = (await pc('GET', 'pc/kept')).json;
console.log('kept: remembered', remembered, 'items on disk', kept.items?.length);
const texts = (kept.items || []).map((i) => JSON.stringify(i).match(/item number (\d+)/i)?.[1]).filter(Boolean).map(Number);
console.log('told to remember', told.size, 'on disk', texts.length, 'missing', [...told].filter((n) => !texts.includes(n)), 'twice', texts.filter((n, i) => texts.indexOf(n) !== i), 'first item', JSON.stringify(kept.items?.[0]).slice(0, 200));
console.log('problems', problems.length); console.log(problems.slice(0, 25).join('\n'));
const errs = {}; for (const l of b.tail.split('\n')) if (/error|Error|Warn|warn/.test(l)) errs[l.slice(11, 90)] = 1; console.log(Object.keys(errs).slice(0, 15));
await b.stop(); svc.close(); stand.close(); process.exit(0);
