// The question somebody else asked aloud, and the sentence of the owner's papers that answers it
// (papers/overheard.mjs, bestPlaces in features/papers.mjs, captions-asked in features/captions.mjs).
// What decides is that a wrong sentence is not shown; that some answers are missed is the price.
//
// The questions are made up, over made-up papers, and written without knowledge of the matcher. Two sets:
// overheard-tune.json, which it was tuned with, and overheard-held.json, which it was not. Each question
// is there as it was meant, and in *-heard.json as the real speech models wrote it down when a synthetic
// voice said it, clean and in a noisy room.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as OpenCC from 'opencc-js';
import captions, { lastAsked } from '../features/captions.mjs';
import { bestPlaces } from '../features/papers.mjs';
import { takeApart } from '../papers/find.mjs';
import { overheard, coreOf } from '../papers/overheard.mjs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { confirmed } from '../papers/confirm.mjs';
import { setUse } from '../assistant/allowed.mjs';
import { watched, sound } from './fixtures/watch.mjs';

const fixture = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/overheard-${name}.json`, import.meta.url), 'utf8'));
const convert = OpenCC.Converter({ from: 'tw', to: 'cn' }), simple = (t) => (/[\u3400-\u9fff]/.test(t) ? convert(t) : t);
const open = (papers) => papers.map((p, i) => takeApart({ id: String(i), name: p.name, text: p.text }, simple));
const bare = (s) => s.replace(/\s+/g, '');

const LEASE = 'Office lease\nNotice\nEither party may end this lease by giving the other six months\' written notice.\fRent\nThe rent is £48,600 a year, payable in advance on the first day of each quarter.\nPets\nAnimals are not permitted in the building.';
const OLD = LEASE.replace('six months', 'three months').replace('48,600', '41,000');
const ASKED = 'Do you remember how much notice we have to give on the office?';
const paper = (name, text) => ({ name, text });

test('the flagship: the question from across the table finds its sentence, and an older lease that says something else stands second', () => {
  const [one, two] = overheard(open([paper('Office lease.pdf', LEASE), paper('Office lease 2021.pdf', OLD)]), ASKED);
  assert.deepEqual([one.name, one.page], ['Office lease.pdf', 1]); assert.match(one.key, /six months' written notice/);
  assert.equal(two.name, 'Office lease 2021.pdf'); assert.match(two.key, /three months' written notice/);
});
test('the same sentence in two papers is shown once', () => {
  assert.equal(overheard(open([paper('Office lease.pdf', LEASE), paper('Office lease copy.pdf', LEASE)]), ASKED).length, 1);
});
test('what only the person who was asked can know is looked for in no paper', () => {
  for (const s of ['Can you send me the lease?', 'Did you give notice at your gym?', 'Are you coming on Sunday?', 'When did Anna send the lease?', 'How much is your rent?', '你能把合同发给我吗？', '你昨天跟房东谈了吗？']) assert.equal(coreOf(s, simple), '', s);
  for (const s of [ASKED, 'How much notice do you have to give?', '你还记得租金是多少吗？']) assert.notEqual(coreOf(s, simple), '', s);
});
test('a sentence without the kind of thing that was asked for is not shown, nor a number that is only a condition', () => {
  const p = open([paper('Handbook.txt', 'The windows of the office are cleaned twice a year.\nTravel costs of more than £500 need the approval of the manager.\nThe two safety officers of the office can be asked at any time.')]);
  for (const s of ['Which months do they clean the office windows?', 'How much do travel costs need?', 'Who are the two safety officers of the office?']) assert.deepEqual(overheard(p, s), [], s);
});
test('a clause that goes on after a semicolon is shown to its end: the rest can turn it round', () => {
  const [one] = overheard(open([paper('租赁合同.pdf', '房屋租赁合同\n房东应在接到报修后四十八小时内派人维修；漏水的，应在当日处理。\n租金按季度支付。')]), '房东多久之内得派人来修？', { simple });
  assert.match(one.key, /四十八小时.*；漏水的，应在当日处理。$/);
});

// ---- the computer's side ----------------------------------------------------------------
function withPapers(t, papers, more = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'overheard-')), dir = path.join(folder, 'papers'); fs.mkdirSync(dir);
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  papers.forEach((p, i) => fs.writeFileSync(path.join(dir, `${String(i).padStart(12, 'a')}.txt`), `${JSON.stringify({ name: p.name, kind: 'pdf', pages: 2, note: '', added: 1000 - i, chars: p.text.length })}\n${p.text}`));
  const asked = [], wrote = [];
  return { folder, dir, asked, zh: false, lang: 'en', mark: '', cfg: { provider: { cloud: false, ask: () => { asked.push('provider'); } }, llmUrl: 'http://127.0.0.1:1234/v1', sttUrl: '', languages: ['en'] }, wrote, async write(ask) { asked.push('model'); wrote.push(ask); return 'YES'; }, ...more };
}
const post = (name, ctx, body) => captions.phone[`POST ${name}`](ctx, { body, query: new URLSearchParams() });

test('captions-asked answers the question at once; captions-places has the sentence the model confirms, and nothing is written', async (t) => {
  const ctx = withPapers(t, [paper('Office lease.pdf', LEASE)]), before = fs.readdirSync(ctx.dir), lines = [], log = console.log;
  console.log = (...a) => lines.push(a.join(' '));
  let r, p; try { r = await post('captions-asked', ctx, { text: `Good morning. ${ASKED} I think it was long.` }); assert.deepEqual(ctx.asked, [], 'no model before the question is shown'); p = await post('captions-places', ctx, { words: r.words }); } finally { console.log = log; }
  assert.deepEqual(r, { words: ASKED, after: 'I think it was long.', places: [], late: true });
  assert.deepEqual(p, { places: [{ name: 'Office lease.pdf', page: 1, key: "Either party may end this lease by giving the other six months' written notice." }] });
  assert.deepEqual(ctx.asked, ['model']); assert.deepEqual(lines, []); assert.deepEqual(fs.readdirSync(ctx.dir), before);
  const [{ system, want, asIs }] = ctx.wrote;
  assert.match(system, /YES or NO/); assert.ok(want.includes(ASKED) && want.indexOf(p.places[0].key) < want.indexOf(ASKED) && asIs, want);
});
test('nothing but a plain yes shows the sentence: no, a doubt, an essay, an error or silence leave the question alone', async (t) => {
  const ctx = withPapers(t, [paper('Office lease.pdf', LEASE)]), places = async (write) => (await post('captions-places', { ...ctx, write }, { words: ASKED })).places.length;
  for (const reply of ['NO', 'No.', '', 'Yes, but it is about the old lease.', 'Probably yes', 'YES or NO', 'maybe', '否', '不是']) assert.equal(await places(async () => reply), 0, reply);
  for (const reply of ['YES', 'yes.', ' Yes\n', '**YES**', '是']) assert.equal(await places(async () => reply), 1, reply);
  assert.equal(await places(async () => { throw new Error('LM Studio is not running'); }), 0);
  assert.equal(await places(undefined), 0);
});
test('a model that thinks too long is not waited for, and is told to stop', async () => {
  let told = false;
  const from = Date.now(), got = await confirmed(({ unless }) => new Promise(() => { unless.addEventListener('abort', () => { told = true; }); }), ASKED, [{ name: 'a', key: 'b' }, { name: 'c', key: 'd' }], 100);
  assert.deepEqual([got, told], [[], true]); assert.ok(Date.now() - from < 2000);
});
test('no model that may confirm: a cloud service, one on another computer, or Work IQ. Nothing of a paper is asked or shown', async (t) => {
  for (const change of [(c) => { c.provider.cloud = true; }, (c) => { c.llmUrl = 'http://192.168.1.30:1234/v1'; }, (c) => { c.workIq = { via: 'program' }; }]) {
    const ctx = withPapers(t, [paper('Office lease.pdf', LEASE)]); change(ctx.cfg);
    for (const [name, body] of [['captions-asked', { text: ASKED }], ['captions-places', { words: ASKED }]]) { const r = await post(name, { ...ctx, encrypted: true }, body); assert.deepEqual([r.places, r.late], [[], undefined], name); }
    assert.deepEqual(ctx.asked, []);
  }
});
test('nothing in the papers, no papers, a paper deleted meanwhile, a damaged folder: the question alone, and no model', async (t) => {
  const ctx = withPapers(t, [paper('Office lease.pdf', LEASE)]);
  assert.deepEqual(await post('captions-asked', ctx, { text: 'Can you send me the slides?' }), { words: 'Can you send me the slides?', after: '', places: [] });
  assert.equal((await bestPlaces(ctx, ASKED)).length, 1);
  for (const f of fs.readdirSync(ctx.dir)) fs.rmSync(path.join(ctx.dir, f));
  assert.deepEqual(await post('captions-asked', ctx, { text: ASKED }), { words: ASKED, after: '', places: [] });
  assert.deepEqual((await post('captions-asked', { ...ctx, folder: undefined }, { text: ASKED })), { words: ASKED, after: '', places: [] });
  for (const body of [{}, null, { words: 5 }]) assert.deepEqual(await post('captions-places', ctx, body), { places: [] });
  assert.deepEqual(ctx.asked, []);
});
test('"what did I miss?" asks for the sentence too, also when the summary fails', async (t) => {
  const ctx = withPapers(t, [paper('Office lease.pdf', LEASE)]);
  assert.equal((await post('captions-missed', ctx, { text: ASKED })).late, true);
  assert.equal((await post('captions-missed', { ...ctx, write: async () => { throw new Error('no'); } }, { text: ASKED })).late, true);
});
test('papers that take long to open do not hold up the question: it comes with late, and the places on the next request', async (t) => {
  const ctx = withPapers(t, Array.from({ length: 60 }, (_, i) => paper(`Long ${i}.txt`, `${LEASE}\n${Array.from({ length: 6000 }, (_, k) => `Line ${k} of part ${i} speaks of matter ${k * 7} and nothing else.`).join('\n')}`)));
  const from = Date.now(), r = await post('captions-asked', ctx, { text: ASKED }), took = Date.now() - from;
  assert.equal(r.late, true); assert.ok(took < 2000, `${took} ms`);
  assert.ok((await post('captions-places', ctx, { words: ASKED })).places.length);
});
test('the papers switched off under "What the assistant may use": nothing is looked for in them', async (t) => {
  const ctx = withPapers(t, [paper('Office lease.pdf', LEASE)]);
  setUse(ctx.folder, 'own:papers', false);
  for (const [name, body] of [['captions-asked', { text: ASKED }], ['captions-missed', { text: ASKED }], ['captions-places', { words: ASKED }]]) { const r = await post(name, ctx, body); assert.deepEqual([r.places, r.late], [[], undefined], name); }
  setUse(ctx.folder, 'own:papers', true);
  assert.equal((await post('captions-places', ctx, { words: ASKED })).places.length, 1);
});
test('watched from outside: what was heard and the sentence out of the paper are written nowhere and go nowhere', async (t) => {
  const heard = 'Quastelhof', shown = 'Brimsholt';
  const w = await watched(t, {
    marks: [heard, shown], answer: 'YES', heard: `How much notice do we have to give on the office? I think ${heard} said it was long.`,
    before: (dir) => {
      const at = path.join(dir, 'kept', 'papers'), text = LEASE.replace('Either party', `Either ${shown} party`); fs.mkdirSync(at, { recursive: true });
      fs.writeFileSync(path.join(at, 'aaaaaaaaaaaa.txt'), `${JSON.stringify({ name: 'Office lease.pdf', kind: 'pdf', pages: 1, note: '', added: 1, chars: text.length })}\n${text}`);
    },
  });
  const json = { headers: { 'Content-Type': 'application/json' } };      // as the phone sends it
  const said = (await w.post('do/captions-hear', sound())).json.text; assert.match(said, /Quastelhof/);
  const asked = (await w.post('do/captions-asked', { text: said }, json)).json; assert.equal(asked.late, true, JSON.stringify(asked)); assert.equal(w.model.asked.length, 0);
  assert.match((await w.post('do/captions-places', { words: asked.words }, json)).json.places[0].key, /Brimsholt/);
  assert.equal(w.model.asked.length, 1, 'the model on this computer is asked once, whether the sentence answers');
  await w.post('do/captions-missed', { text: said }, json);
  await w.stop();
  w.stays(heard); w.stays(shown, { in: ['kept/papers/'] });                  // both go to that model and nowhere else
});

// ---- the numbers ------------------------------------------------------------------------
/** { right, wrong, silent } for the questions with an answer, and what was shown for those without. leaveOut: the paper with the answer is not there. */
function tally(set, forms, leaveOut = false) {
  const { papers, asked } = set, all = open(papers), out = { right: 0, wrong: [], silent: 0, none: [] };
  for (const a of asked) for (const text of forms(a)) {
    const words = lastAsked(text), has = (key, x) => bare(key).includes(bare(x)) || bare(x).includes(bare(key)), wanted = [a.answer, a.also].flat().filter(Boolean);
    const there = leaveOut ? all.filter((p, i) => !wanted.some((x) => bare(papers[i].text).includes(bare(x)))) : all;
    const got = words ? overheard(there, words, { simple }) : [];
    if (leaveOut || a.answer === null) { if (got.length) out.none.push(`${words} -> ${got[0].key}`); }
    else if (!got.length) out.silent++;
    else if (got.every((p) => wanted.some((x) => has(p.key, x)))) out.right++;
    else out.wrong.push(`${words} -> ${got.map((p) => p.key).join(' / ')}`);
  }
  return out;
}
const typed = (a) => [[a.before, a.q, a.after].filter(Boolean).join(a.lang === 'en' ? ' ' : '')];
test('the set it was tuned with: no wrong sentence, and what is found stays found', () => {
  const r = tally(fixture('tune'), typed);
  assert.deepEqual([r.wrong, r.none], [[], []]); assert.ok(r.right >= 26, `${r.right} of 100 found`);
});
test('the paper with the answer is not there: no other sentence takes its place', () => {
  assert.deepEqual(tally({ ...fixture('tune'), asked: fixture('tune').asked.filter((a) => a.answer !== null) }, typed, true).none, []);
});
// Both sets as the speech models wrote them (Whisper, the default, and SenseVoice). Whisper's forms, first measured, showed
// 3 wrong sentences for garbled Chinese: a single word, or "three months" come apart, was enough.
// The second set showed 2 wrong sentences the first time it was run, typed, and
// 1 heard (11 and 6 of its 80 found); the three rules below came from them, so it is no longer a set nobody tuned with.
test('as heard, and the second set: no wrong sentence', () => {
  for (const [name, least] of [['tune', 61], ['held', 16]]) {
    const set = fixture(name), heard = fixture(`${name}-heard`);
    for (const forms of [typed, (a) => (heard[a.id] ?? []).map((f) => f.text)]) {
      const r = tally(set, forms); assert.deepEqual([r.wrong, r.none], [[], []], name);
      if (forms !== typed) assert.ok(r.right >= least, `${name}: ${r.right} heard forms found`);
    }
  }
});
// A third set, written by someone who had seen neither the rules nor the other sets, typed only. Run first it showed 4
// right sentences, 1 wrong one, a wrong second one, and 2 where no paper answers; then three rules were tightened.
test('the third set: no wrong sentence', () => {
  const r = tally(fixture('third'), typed); assert.deepEqual([r.wrong, r.none], [[], []]); assert.ok(r.right >= 3, `${r.right} of 80 found`);
});
// From a review by someone who built none of it: the other party, the other end, another period, another case or
// action, and talk in the same breath that points at another thing
test('a review\'s wrong sentences stay away', () => {
  const none = (text, ...asked) => { for (const a of asked) assert.deepEqual(overheard(open([paper('Agreement.pdf', text)]), a, { simple }).map((p) => p.key), [], a); };
  none('Ending\nThe customer may cancel the agreement by giving three months notice.', 'How much notice must the supplier give to cancel the agreement?');
  none('解除\n承租方提前解约，应提前六个月书面通知对方。', '出租方提前解约要提前多久通知？');
  none('Meals\nDinner costs £45 per person.', 'How much is lunch?');
  none('Notice\nThe notice period during probation is two weeks.', 'How long is the notice period after probation?');
  none('Holiday\nNew employees may not take more than five days of holiday in their first three months.', 'How many holiday days can new employees take in their first year?');
  none('Claims\nClaims must be submitted within 60 days with receipts.', 'How many days do we have to claim expenses if there are no receipts?');
  none('Waiters\nEach extra hour costs £18 per waiter.', 'How much does a waiter cost?');
  none('Slides\nSpeakers must send their slides by 30 September.', 'When do speakers get their slides back?');
  none('病假\n病假前十天发全额工资。', '病假十天以后工资发多少？');
  none('暖气\n暖气故障应在五个工作日内修复。', '暖气什么时候开？');
  none('退货\n需方可在收货后14天内退回未开封货物。', '退款多少天内到账？', '开封的货物多少天内可以退？');
  const lease = 'Ending\nEither party may end this lease by giving the other six months\' written notice.';
  assert.equal(overheard(open([paper('Office lease.pdf', lease)]), 'How much notice do we have to give?').length, 1);
  none(lease, 'I signed up for a phone contract, how much notice do we have to give?', 'That was the gym, so how much notice do we have to give?');
  none('解除\n任何一方解除本租约，应提前六个月书面通知对方。', '我们另外租了个仓库，解除租约要提前多久通知？', '说的是员工宿舍，解除租约要提前多久通知对方？');
});
test('a statement is no question, though it starts like one', () => {
  for (const s of ['What we will do is send the figures.', 'So what we have is a plan.', 'Which is why we are late.', 'Is what it is.', '什么时候有空再说。', '他问我什么时候走。']) assert.equal(lastAsked(s), '', s);
});
// A fourth set, written blind once the rules were as they are now, typed only. Run first: 2 right of 80, no wrong
// sentence, and 1 shown where no paper answers (an arrival time asked, the departure shown), which a rule now stops.
// That is what to expect of questions nobody tuned to: mostly the question stands alone.
test('the fourth set: no wrong sentence', () => {
  const r = tally(fixture('fourth'), typed); assert.deepEqual([r.wrong, r.none], [[], []]); assert.ok(r.right >= 1, `${r.right} of 80 found`);
});
test('a garbled question in which one word is left brings up nothing', () => {
  const none = (name, text, ask) => assert.deepEqual(overheard(open([paper(name, text)]), ask, { simple }), [], ask);
  none('租赁合同.pdf', '解除\n任何一方解除合同的通知，应当写明理由和解除日期。', '明理拜天会然吗？');
  none('报价单.pdf', '报价\n壁挂空调 四台 每台2100元', '下天前要洗一次空调，洗一次大概要多少钱？');
  none('拨款信.pdf', '报告\n本会将在活动结束后三个月内向拨款机构提交总结报告。', '大概到三个月，该比好能到几个行上？');
});
test('a very long sentence is shown whole, or says that it is not', () => {
  const long = `The company pays at most 160 euros a night for a hotel room, ${'and this holds in every town that staff travel to for the company, '.repeat(5)}unless a director has agreed to more in writing.`;
  const [one] = overheard(open([paper('Handbook.pdf', `Travel\n${long}`)]), 'What is the limit for a hotel room?');
  assert.equal(one?.key, long);
  const endless = `The company pays at most 160 euros a night for a hotel room, ${'and this holds in every town that staff travel to for the company, '.repeat(30)}unless a director says no.`;
  assert.match(overheard(open([paper('Handbook.pdf', `Travel\n${endless}`)]), 'What is the limit for a hotel room?')[0].key, / \.\.\.$/);
});
test('the word that says which: the things counted, the date that is not a weekday, the other date, the lease said before', () => {
  const none = (name, text, ask) => assert.deepEqual(overheard(open([paper(name, text)]), ask), [], ask);
  none('Pallet wrapper manual.pdf', 'Delivery\nOne turntable, one loading ramp, two keys and one film roll for testing.', 'How many pallets do you get out of one roll of film?');
  none('Move minutes.pdf', 'Risks\nThe greatest are bad weather during the weekend of the move and too few people on Sunday.', "If we can't move that weekend, when's the back-up date?");
  none('Move minutes.pdf', 'Risks\nThe greatest is rain during the weekend of the move on 3 May.', "If we can't move that weekend, when's the back-up date?");
  none('Office lease.pdf', 'Charges\nThe contractor sends its invoice on the last working day of each month.', 'when does that lease send?');
});
test('questions written to make it show a wrong sentence', () => {
  const { papers, tune, own, arguable } = fixture('review'), shown = (there, asked) => asked.filter((q) => !arguable.includes(q) && overheard(there, q, { simple }).length);
  const theirs = open(fixture('tune').papers), ours = open(papers);
  assert.ok(tune.length + own.length > 250); assert.deepEqual([shown(theirs, tune), shown(ours, own), shown([...ours, ...theirs], own)], [[], [], []]);
});
test('a question is one without its question mark, and with other talk in the same breath: noisy rooms take both', () => {
  for (const [said, want] of [['Fine. How much notice do we have to give. The other one is full.', 'How much notice do we have to give.'], ['The cheap one is gone. Are we allowed dogs in this building.', 'Are we allowed dogs in this building.'], ['都好了。补一张门禁卡要多少钱。谢谢。', '补一张门禁卡要多少钱。']]) assert.equal(lastAsked(said), want);
  for (const s of ['What we need is more time.', 'I asked when the lease ends.', 'When we left, it was raining.', 'Which is fine by me.', 'I know how it works.', '有几个人没来。', '没什么问题。', '什么都行。']) assert.equal(lastAsked(s), '', s);
  assert.equal(coreOf("I'm booking for the fair, what's the limit for a hotel room, the cheap one is full."), "what's the limit for a hotel room");
});

test('two papers that say two things: both are judged and shown, one sentence of each, and not after its paper is gone', async () => {
  const places = [{ name: 'Old.pdf', key: 'Three months.' }, { name: 'Old.pdf', key: 'Again.' }, { name: 'New.pdf', key: 'Six months.' }, { name: 'Third.pdf', key: 'Nine.' }], asked = [];
  const got = await confirmed(async ({ want }) => { asked.push(want.split('\n')[0]); return 'YES'; }, 'How much notice?', places);
  assert.deepEqual(got.map((p) => p.name), ['Old.pdf', 'New.pdf']); assert.equal(asked.length, 2);
});

test('the wearer asks while a sentence is being checked: the check is stopped at once and the answer comes', async (t) => {
  const here = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'overheard-gives-way-')), key = 'test-key-0123456789abcdefghijklmn';
  const at = path.join(dir, 'kept', 'papers'); fs.mkdirSync(at, { recursive: true });
  fs.writeFileSync(path.join(at, 'aaaaaaaaaaaa.txt'), `${JSON.stringify({ name: 'Office lease.pdf', kind: 'pdf', pages: 1, note: '', added: 1, chars: LEASE.length })}\n${LEASE}`);
  let checks = 0, stoppedChecks = 0, checking; const asked = new Promise((r) => { checking = r; });
  const model = http.createServer((req, res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/v1/models') return res.end(JSON.stringify({ models: [{ type: 'llm', key: 'm', loaded_instances: [{ id: 'm' }] }] }));
    if (b.includes('Does the sentence answer')) { checks++; res.on('close', () => { stoppedChecks++; }); checking(); return; }     // never answers
    res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Otters swim.' } }] }));
  }); });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  const port = await freePort(); let log = '';
  const child = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'fixtures', 'fake-transformers-hook.mjs')).href, path.join(here, '..', 'server.mjs')], {
    env: cleanEnv({ SETTINGS_FILE: path.join(dir, 'settings.env'), DATA_DIR: dir, HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, LLM_URL: `http://127.0.0.1:${model.address().port}/v1` }) });
  for (const from of [child.stdout, child.stderr]) from.on('data', (d) => { log += d; });
  t.after(async () => { await stopped(child); model.closeAllConnections(); model.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  for (let i = 0; i < 300 && !log.includes('Privacy:') && child.exitCode === null; i++) await new Promise((r) => setTimeout(r, 100));
  assert.match(log, /Privacy:/, `the bridge did not start:\n${log}`);
  const go = async (route, body) => (await fetch(`http://127.0.0.1:${port}/k/${key}/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).text();
  const check = go('do/captions-places', { words: ASKED });
  await asked;
  const from = Date.now(), answer = await go('ask-text', { text: 'Tell me about otters.' });
  assert.match(answer, /Otters swim/); assert.ok(Date.now() - from < 3000, `the answer waited ${Date.now() - from} ms`);
  assert.deepEqual(JSON.parse(await check), { places: [] }); assert.equal(checks, 1, 'nothing is asked in front of the wearer'); assert.equal(stoppedChecks, 1, 'the request to the model is ended');
});
