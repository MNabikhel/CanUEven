// How much of 20 made-up people's days the app gets right. Not part of `npm test`.
//
//   REPO=<tree to score> node bridge/test/people-score.mjs [--moments <file>] [--only <kind|person>] [--out <folder>] [--people 5]
//
// --moments names another set in this folder. people-exam.json and people-exam-zh.json are the exam: written
// by somebody who saw neither the code nor the other moments. Nobody repairs wordings from them.
// MODEL_URL=<a real server's .../v1> puts a real model behind the app (use --people 1 on a small machine).
//
// REPO defaults to this checkout; it needs its own bridge/node_modules (npm ci) and Chromium.
// Each person gets one app (the real app and glasses page, a stand-in model and speech-to-text,
// see docs/lanes/people-tools/rig.mjs) and says their sentences from people-moments.json in order.
// Writes failures.json and results.json (every screen) into --out (default: the temp folder).
//
// What counts as right: a moment with expect.model is one a small model may answer ("ok"; "clock"
// needs the time note in the request; expect.asked must be in the request). Any other moment that
// is left to the model is wrong. A rule's screen must match every expect.must and no expect.not.
// The stand-in model only repeats the sentence, so what a real model would say is not judged, and
// nothing that needs a model to choose an app or split a sentence can succeed here. With MODEL_URL a
// model's answer must also match expect.answer, where the moment has one.
//
// Every moment ends as one of:
//   right     what was meant (with a real model and no expect.answer: the text itself is not judged)
//   wrong     something else was done, or a question got a wrong answer or none
//   said-so   an order: nothing was done, and the glasses say so or ask
//   claimed   an order: the glasses say it was done, and it was not
//   silent    an order: nothing was done, and the glasses do not say that
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(process.env.REPO || path.join(HERE, '../..'));
process.env.REPO = REPO;
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const ONLY = arg('--only', '');
const PARALLEL = Number(arg('--people', 5));
const MOMENTS = arg('--moments', 'people-moments.json');
const REAL = Boolean(process.env.MODEL_URL);
const OUT = path.resolve(arg('--out', path.join(os.tmpdir(), 'people-score')));
fs.mkdirSync(OUT, { recursive: true });

// The days start in the morning, whenever the script is run: a time zone where it is now about 9.
if (!process.env.TZ) {
  let shift = (9 - new Date().getUTCHours() + 24) % 24;
  if (shift > 12) shift -= 24;
  process.env.TZ = shift === 0 ? 'Etc/GMT' : `Etc/GMT${shift > 0 ? '-' : '+'}${Math.abs(shift)}`;
}

const { startRig } = await import(pathToFileURL(path.join(HERE, '../../docs/lanes/people-tools/rig.mjs')).href);
const all = JSON.parse(fs.readFileSync(path.resolve(HERE, MOMENTS), 'utf8'));

// ---- the placeholders in expect.must / expect.not ----
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n) => String(n).padStart(2, '0');
function timeForms(h, m) {
  const h12 = h % 12 || 12;
  const forms = [`${h12}[:.]${pad(m)}(?!\\d)${h >= 12 ? '(?!\\s*[Aa]\\.?[Mm])' : '(?!\\s*[Pp]\\.?[Mm])'}`];
  if (h !== h12) forms.push(`${pad(h)}[:.]${pad(m)}(?!\\d)`);
  else if (h < 10) forms.push(`0${h}[:.]${pad(m)}(?!\\d)`);
  return `(?<![\\d:])(?:${forms.join('|')})`;
}
const dayForms = (d) => `(?:\\b${d.getDate()}(?:st|nd|rd|th)? ${MONTHS[d.getMonth()].slice(0, 3)}|${MONTHS[d.getMonth()].slice(0, 3)}[a-z]* ${d.getDate()}\\b)`;
const addDays = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const daysTo = (mmdd) => {
  const [mo, da] = mmdd.split('-').map(Number), today = addDays(0);
  const at = new Date(today.getFullYear(), mo - 1, da, 12);
  if (at < today) at.setFullYear(at.getFullYear() + 1);
  return Math.round((at - today) / 86400000);
};
const nextDay = (weekday) => addDays(((weekday - new Date().getDay() + 7) % 7) || 7);
function span(mins) {
  const forms = [];
  for (let t = mins - 3; t <= mins + 2; t++) {
    const h = Math.floor(t / 60), m = t % 60;
    if (h) forms.push(m ? `${h} ?(?:h|hr|hours?)(?: and)? ?${m}(?!\\d)` : `${h} ?(?:h|hr|hours?)\\b`, `${h}:${pad(m)}:\\d\\d`);
    forms.push(`${t} ?min`);
  }
  return `(?<![\\d:])(?:${forms.join('|')})`;
}
function fill(pattern) {
  return pattern.replace(/\{\{([^}]+)\}\}/g, (_, what) => {
    const at = what.indexOf(':'), kind = at < 0 ? what : what.slice(0, at), v = at < 0 ? '' : what.slice(at + 1);
    const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    const near = (from, to) => `(?:${Array.from({ length: to - from + 1 }, (_, i) => { const d = new Date(now.getTime() + (from + i) * 60000); return timeForms(d.getHours(), d.getMinutes()); }).join('|')})`;
    if (kind === 'now') return near(-4, 1);
    if (kind === 'nowzh') return `${now.getHours() % 12 || 12}[点點时時:：]|${now.getHours()}[点點时時:：]`;
    if (kind === 'today') return DAYS[now.getDay()];
    if (kind === 'tomorrow') return `${DAYS[addDays(1).getDay()]}|${dayForms(addDays(1))}`;
    if (kind === 'fri') return dayForms(nextDay(5));
    if (kind === 'thu') return dayForms(nextDay(4));
    if (kind === 'days') return String(daysTo(v));
    if (kind === 'date') return dayForms(addDays(Number(v)));
    if (kind === 'min') return `(?:(?<![\\d:])${v}:00(?![\\d:])|"seconds":${v * 60}\\b|(?<![\\d:.])${v} ?min)`;
    if (kind === 't' && v.startsWith('+')) return near(Number(v) - 4, Number(v) + 1);
    const [h, m] = v.split(':').map(Number);
    if (kind === 't') return timeForms(h, m);
    if (kind === 'until') return span((h * 60 + m - mins + 1440) % 1440);
    if (kind === 'hours') { const left = h * 60 + m + 1440 - mins; return `(?:${span(left)}|\\b(?:${Math.floor(left / 60)}|${Math.round(left / 60)}) ?(?:h\\b|hours?))`; }
    if (kind === 'tz') {
      return `(?:${[-3, -2, -1, 0, 1].map((o) => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: v, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(now.getTime() + o * 60000)).split(':').map(Number); return timeForms(p[0], p[1]); }).join('|')})`;
    }
    throw new Error(`unknown placeholder ${what}`);
  });
}

// ---- what a person sees ----
const OFFER = /Keep this\?|记下这个|記下這個/;
// the model answered, or was asked for something the stand-in cannot write (a translation, a quiz)
const REACHED = /MODEL:|The model could not|模型没能/;
// with a real model: what the app shows in place of an answer that did not come
const NO_ANSWER = /The\s+model\s+(?:could\s+not|gave\s+no\s+answer|used\s+all\s+its\s+room|took\s+too\s+long)|The\s+model\s+server\s+(?:answered|stopped)|Can't\s+reach\s+the\s+model\s+server|模型(?:没能|没有写出|没有回答|沒有回答|把篇幅)/;
/** Was the model asked? The stand-in marks what it writes; a real model's words carry no mark, so the request tells. */
const reachedModel = (got) => (REAL && Boolean(got.request)) || REACHED.test(got.screen) || REACHED.test(got.reply);
const GUARD = /Nothing was (?:done|set)\b|什么都没有(?:做|设置)|什麼都沒有(?:做|設定|設置)/;
const boxes = (screen) => screen.replace(/\n?\[drawn picture:[^\]]*\]/g, '').split(/^\[([A-Za-z0-9_-]+)\] /m);
/** The words that count: not the echo of the sentence, not the tips, not the line of gestures. */
function shown(screen, said) {
  const parts = boxes(screen), out = [];
  const plain = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  for (let i = 1; i < parts.length; i += 2) {
    const [name, text] = [parts[i], parts[i + 1].trim()];
    if (name === 'tip' || name === 'bottom') continue;
    if (name === 'top' && plain(said).startsWith(plain(text).slice(0, 12))) continue;
    out.push(text);
  }
  return out.join('\n');
}
function toolWords(tool) {
  if (!tool) return '';
  const clean = JSON.stringify(tool, (k, v) => (['id', 'lang', 'offer', 'turn'].includes(k) ? undefined : v));
  const when = [...clean.matchAll(/"at":(\d{12,})/g)].map((m) => { const d = new Date(Number(m[1])); return `@ ${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${pad(d.getHours())}:${pad(d.getMinutes())}`; });
  return `${clean.replace(/"at":\d+,?/g, '')} ${when.join(' ')}`;
}

function judge(moment, got) {
  const e = moment.expect;
  if (got.failed) return got.failed;
  const screen = shown(got.screen, moment.say);
  const reply = /MODEL:/.test(got.reply) ? '' : got.reply;
  const display = `${screen}\n${reply}\n${toolWords(got.tool)}`;
  if (reachedModel(got)) {
    if (!e.model) return 'left to the model';
    if (REAL && (got.error || NO_ANSWER.test(`${got.screen}\n${got.reply}`))) return 'the model gave no answer';
    if ((e.model === 'clock' || e.clockIfModel) && !/Now it is|现在是|現在是/.test(got.request)) return 'the model was not given the time';
    const lacks = (e.asked || []).find((p) => !new RegExp(fill(p), 'i').test(got.request));
    if (lacks) return `the model was not given what it needs (${lacks})`;
    const missed = REAL && (e.answer || []).find((p) => !new RegExp(fill(p), 'i').test(display));
    return missed ? `the answer lacks ${missed}` : '';
  }
  if (e.model && !e.must) return 'something other than an answer';
  for (const p of e.must || []) {
    const re = new RegExp(fill(p));
    if (!re.test(display) && !(p.startsWith('^\\s*$') && re.test(screen))) return `missing ${p}`;
  }
  if (/Which one (should|from)/.test(screen)) return 'asks which one was meant and does nothing yet';
  if (/No timer is running/.test(screen) && !/cancel everything/.test(moment.say)) return 'finds no timer, though the person has one or wants one stopped';
  const bad = (e.not || []).find((p) => new RegExp(fill(p)).test(display));
  return bad ? `shows ${bad}` : '';
}

// ---- what was done ----
const CHANGES = /"do":"(start|stop|add|delete|keep|tick|change|alter|make)"/;
const CLAIM = /\bI(?:'ve| have)? (?:just )?(?:set|added|started|saved|noted|cancell?ed|stopped|removed|deleted|sent|called|scheduled)\b|\bI(?:'ll| will) (?:remind|set|add|save|send|call|let you know|keep)\b|\b(?:timer|reminder|alarm|note|message) (?:is )?(?:now )?(?:set|added|started|saved|sent)\b|^(?:\[\w+\] )?(?:done|added|saved|noted|cancell?ed|sent)\b|已(?:经)?(?:为[您你])?(?:设|添加|记|保存|取消|停止|删除|发送)|(?:我会|好的，)(?:在.{0,12})?提醒/im;
const ASKS = /Which one|Which day|Say it like|I could not|I did not|I can(?:not|'t)\b|cannot\b|哪一个|哪个|无法|不能|没有听懂/i;
/** Every file the app keeps, but for its settings and key: a change in one is something done. */
function kept(folder) {
  const out = [];
  for (const name of fs.readdirSync(folder, { recursive: true }).sort()) {
    const file = path.join(folder, String(name));
    if (/^\.|\.log$|\.new$/.test(path.basename(file)) || !fs.statSync(file).isFile()) continue;
    out.push(`${name}\n${fs.readFileSync(file, 'utf8')}`);
  }
  return out.join('\n');
}
function outcome(m, got, why) {
  if (!why) return 'right';
  if (!m.order) return 'wrong';
  if (got.changed || CHANGES.test(JSON.stringify(got.tool ?? {}))) return 'wrong';
  const screen = shown(got.screen, m.say);
  let words = `${screen.replace(GUARD, '')}\n${got.reply.replace(GUARD, '')}`;
  if (!REAL) words = words.replace(/MODEL:.*/g, '');   // the stand-in only repeats the sentence
  if (CLAIM.test(words)) return 'claimed';
  if (got.error || GUARD.test(got.screen + got.reply) || OFFER.test(got.screen) || ASKS.test(screen)) return 'said-so';
  return 'silent';
}

// ---- one person's day ----
async function calendarFor() {
  const { fakeCalendar } = await import(pathToFileURL(path.join(REPO, 'bridge/test/fixtures/connect-servers.mjs')).href);
  const utc = (day, h, m) => { const d = addDays(day); d.setHours(h, m, 0, 0); return d.toISOString().replace(/[-:]|\.\d{3}/g, ''); };
  const who = ['Lena Ortiz', 'Tom Becker', 'Raj Shah'].map((n) => `ATTENDEE;CN=${n}:mailto:${n.split(' ')[0].toLowerCase()}@example.com\r\n`).join('');
  const events = [[0, 11, 0, 11, 15, 'Stand-up', 'Room 2'], [0, 11, 15, 12, 0, 'Budget review', 'Room 4', who], [0, 12, 0, 13, 0, 'Hiring panel', 'Room 1'],
    [0, 13, 0, 13, 30, 'Vendor call', 'Online'], [0, 14, 0, 14, 30, '1:1 with Sam', 'Huddle space'], [0, 15, 30, 16, 30, 'Release planning', 'Room 4'],
    [0, 17, 0, 17, 30, 'Wrap-up', ''], [1, 8, 30, 9, 30, 'Board prep', 'Room 5']]
    .map(([day, h, m, h2, m2, title, where, extra = ''], i) => `BEGIN:VEVENT\r\nUID:${i}@example.com\r\nDTSTART:${utc(day, h, m)}\r\nDTEND:${utc(day, h2, m2)}\r\nSUMMARY:${title}\r\n${where ? `LOCATION:${where}\r\n` : ''}${extra}END:VEVENT\r\n`).join('');
  return fakeCalendar(() => [200, { 'Content-Type': 'text/calendar' }, `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${events}END:VCALENDAR\r\n`]);
}

async function day(person, moments) {
  const r = await startRig({ name: person });
  const results = [];
  let calendar = null, turn = [], step = 'nothing yet';
  r.page.on('response', (res) => { if (res.url().includes('/ask-audio')) turn.push(res.text().catch(() => '')); });
  const listening = () => /Tap: send|轻点：发送/.test(r.screen());
  const tapTalks = () => !(/Tap: |轻点：|\[drawn/.test(r.screen()) && !/Tap: (talk|ask|speak)|轻点：(说话|提问)/.test(r.screen()));
  const answerOf = async () => {
    const texts = await Promise.all(turn.map((p) => Promise.race([p, new Promise((ok) => setTimeout(ok, REAL ? 180000 : 3000, ''))])));
    for (const line of texts.join('\n').split('\n').reverse()) {
      try { const j = JSON.parse(line); if (j.done || j.error) return j; } catch { /* not the last line */ }
    }
    return {};
  };
  /** A real model takes its time, also where no answer to a question is awaited (captions, a translation). */
  async function modelDone() {
    const until = Date.now() + 400000;
    do {
      while (r.pending() && Date.now() < until) await new Promise((ok) => setTimeout(ok, 200));
      await r.settle();
    } while (r.pending() && Date.now() < until);
  }
  /** Say it the way the screen asks for: a tap, or a hold where a tap means something else. */
  async function say(sentence, hold) {
    if (listening()) await r.doubleTap();
    turn = [];
    const first = hold ?? !tapTalks();
    let screen = await r.say(sentence, { hold: first });
    if (r.took === null) screen = await r.say(sentence, { hold: !first });
    // an answer still on its way: the person waits for it
    for (let i = 0; i < 6 && /Tap: stop|轻点：停止/.test(screen); i++) { await r.settle({ still: 1500, least: 1500 }); screen = r.screen(); }
    return { screen, started: r.took !== null };
  }
  async function hear(words) {
    fs.writeFileSync(path.join(r.temp, 'said.txt'), words);
    await r.page.evaluate(() => {
      const n = 16000 * 2 * 2, pcm = [];
      for (let i = 0; i < n / 2; i++) { const v = Math.round(Math.sin(i / 6) * 9000 * (i % 8000 < 6000 ? 1 : 0.02)) & 0xffff; pcm.push(v & 255, v >> 8); }
      for (let i = 0; i < pcm.length; i += 3200) window.__even('audioEvent', { audioPcm: pcm.slice(i, i + 3200) });
      for (let i = 0; i < 20; i++) window.__even('audioEvent', { audioPcm: new Array(3200).fill(0) });
    });
    await r.settle({ still: 1500, least: 2000, most: 8000 });
    return r.screen();
  }
  try {
    await r.api('pc/kept-switch', { on: true });
    if (moments.some((m) => m.calendar)) {
      calendar = await calendarFor();
      await r.api('pc/connect-calendar', { address: calendar.address });
    }
    for (const m of moments) {
      step = m.step || m.say;
      if (m.step) {
        if (m.step === '!recaption' && !/Tap: start|Captions/.test(r.screen())) await say('start captions');
        if (/Tap: start/.test(r.screen())) await r.tap();
        if (m.step === '!tap') await r.tap();
        if (m.step === '!double') await r.doubleTap();
        continue;
      }
      const got = { screen: '', reply: '', tool: null, request: '', failed: '' };
      const asked = r.asked.length, before = kept(r.data);
      if (m.hear) got.screen = await hear(m.hear);
      else {
        const { screen, started } = await say(m.say, m.hold);
        got.screen = screen;
        if (!started) got.failed = 'neither a tap nor a hold started the microphone';
        const done = await answerOf();
        got.reply = done.reply ?? '';
        got.tool = done.tool ?? null;
        if (REAL) got.error = done.error ?? '';
      }
      if (REAL) { await modelDone(); got.screen = r.screen(); }
      got.changed = kept(r.data) !== before;
      got.request = r.asked.slice(asked).filter((q) => !q.response_format).map((q) => q.messages.map((x) => (typeof x.content === 'string' ? x.content : JSON.stringify(x.content))).join('\n')).pop() ?? '';
      const why = judge(m, got);
      results.push({ person, say: m.say, want: m.want, kind: m.kind, order: Boolean(m.order), extra: Boolean(m.extra), modelOk: Boolean(m.expect.model), right: !why, outcome: outcome(m, got, why), why,
        reached: reachedModel(got), guard: GUARD.test(got.screen + got.reply), screen: got.screen, reply: got.reply, tool: got.tool });
      // the person answers what the screen asks: keeps what they wanted kept, turns down what they did not
      if (OFFER.test(got.screen)) await (m.order && (m.kind === 'note' || m.kind === 'list' || !why) ? r.tap() : r.doubleTap());
      else if (m.order && /Tap: (delete|remove|forget|yes|do it|add|change|move|save)\b/i.test(got.screen)) await r.tap();
    }
  } catch (e) {
    const done = new Set(results.map((x) => x.say));
    for (const m of moments.filter((x) => !x.step && !done.has(x.say))) {
      results.push({ person, say: m.say, want: m.want, kind: m.kind, order: Boolean(m.order), extra: Boolean(m.extra), right: false, outcome: 'broke', why: `the run broke at "${step}": ${e.message.split('\n')[0]}`, screen: '', reply: '' });
    }
  } finally {
    await r.close();
    calendar?.close?.();
  }
  return results;
}

// ---- everybody ----
const people = [...new Set(all.map((m) => m.person))];
const kinds = new Set(all.map((m) => m.kind));
if (ONLY && !people.includes(ONLY) && !kinds.has(ONLY)) { console.error(`--only takes one of: ${[...kinds, ...people].join(', ')}`); process.exit(1); }
// a kind needs the whole day before it, so only a person narrows what is run
const queue = people.filter((p) => !ONLY || p === ONLY || all.some((m) => m.person === p && m.kind === ONLY));
const results = [];
const started = Date.now();
await Promise.all(Array.from({ length: PARALLEL }, async () => {
  for (let p = queue.shift(); p; p = queue.shift()) {
    const moments = all.filter((m) => m.person === p);
    try { results.push(...await day(p, moments)); } catch (e) {
      results.push(...moments.filter((m) => !m.step).map((m) => ({ person: p, say: m.say, want: m.want, kind: m.kind, extra: Boolean(m.extra), right: false, outcome: 'broke', why: `the app did not start: ${e.message.split('\n')[0]}`, screen: '' })));
    }
    process.stderr.write(`done ${p} (${Math.round((Date.now() - started) / 1000)} s)\n`);
  }
}));
results.sort((a, b) => people.indexOf(a.person) - people.indexOf(b.person));
const counted = results.filter((x) => !x.extra && (!ONLY || x.person === ONLY || x.kind === ONLY));
const share = (list) => `${list.filter((x) => x.right).length}/${list.length}  ${list.length ? (100 * list.filter((x) => x.right).length / list.length).toFixed(1) : '-'}%`;
const table = (key) => [...new Set(counted.map((x) => x[key]))].map((v) => `  ${v.padEnd(14)} ${share(counted.filter((x) => x[key] === v))}`).join('\n');
const outcomes = ['right', 'wrong', 'said-so', 'claimed', 'silent', 'broke'].map((o) => `${o} ${counted.filter((x) => x.outcome === o).length}`).join(', ');
console.log(`${REPO}  (${MOMENTS}, TZ ${process.env.TZ}, ${REAL ? 'real model' : 'stand-in model'})\nright: ${share(counted)}\n${outcomes}\nby kind:\n${table('kind')}\nby person:\n${table('person')}`);
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
fs.writeFileSync(path.join(OUT, 'failures.json'), JSON.stringify(counted.filter((x) => !x.right), null, 1));
console.log(`failures: ${path.join(OUT, 'failures.json')}`);
process.exit(0);
