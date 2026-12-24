// "I need 10 minutes for the pasta": a timer, or a task for Home By? With Home By closed both are offered to be tapped
// (features/home-or-timer.mjs, glasses/meant.js) and nothing is done before the tap. With it open it is Home By's.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import meant from '../glasses/meant.js';
import { watched } from './fixtures/watch.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'home-or-timer-'));
const ctxFor = (text, more = {}) => {
  const zh = /\p{Script=Han}/u.test(text);
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', typed: false, tools: true, about: null, has: [], timers: [], zone: 'Europe/Berlin', since: 'x', aside: false, mark: '', encrypted: true, here: false, cancel: null, folder, appsFolder: path.join(folder, 'apps'), features: FEATURES,
    cfg: { provider: { cloud: false }, workIq: null, chinese: 'simplified' }, script: async (t) => t, talk: () => [], kept: () => false, keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builderView: () => ({}), model: async () => 'x', write: async () => { throw new Error('No model is asked here.'); }, ...more };
  ctx.later = () => ctx;
  return ctx;
};
const { store, runner } = glassApps(ctxFor(''));
after(() => { runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });
beforeEach(() => { runner.drop('home-by'); store.forgetKept('home-by'); });

/** What the sentence does: { reply, tool }, or null when no rule takes it. */
async function say(text, more) {
  const ctx = ctxFor(text, more), got = await featureFor(text, ctx, FEATURES);
  return got ? got.feature.run(got.asked, ctx) : null;
}
const tasks = () => (runner.kept('home-by', 'day')?.own ?? []).map((t) => `${t.name} ${t.min}`);
const which = (got) => got?.tool?.kind === 'meant' && got.tool.which === true;
/** The card on the glasses, with the real code for it. tap(row) answers the sentence that the tap asks. */
function card(got) {
  const asked = [], it = meant.create({ open: () => true, ask: (s) => asked.push(s) });
  it.take(got.tool);
  return { screen: () => it.screen().join('\n'), tap(row = 0) { for (let i = 0; i < row; i++) it.down(); it.tap(); return asked.at(-1); }, asked };
}

const OFFERED = [
  ['I need 10 minutes for the pasta', '10 min timer: pasta', 'Add to Home By', 600, 'Pasta 10'],
  ['I need half an hour for the report', '30 min timer: report', 'Add to Home By', 1800, 'Report 30'],
  ['煮面要花10分钟', '10分钟计时：煮面', '添加到几点下班', 600, '煮面 10'],
  ['煮麵要花10分鐘', '10分钟计时：煮麵', '添加到几点下班', 600, '煮麵 10'],
  ['我需要10分钟写邮件', '10分钟计时：邮件', '添加到几点下班', 600, null],
];
for (const [said, timer, home, seconds, task] of OFFERED) {
  test(`closed: "${said}" offers two and does nothing; each tap does what it says`, async () => {
    const got = await say(said);
    assert.ok(which(got), JSON.stringify(got?.tool));
    assert.deepEqual(got.tool.offers.map((o) => o.label), [timer, home]);
    assert.deepEqual(tasks(), []);
    const first = card(got);
    assert.match(first.screen(), /Nothing is done yet|什么都没做|什麼都沒做/);
    assert.ok(first.screen().includes(`> ${timer}`), first.screen());
    assert.equal(first.asked.length, 0);
    const started = await say(first.tap(0));
    assert.deepEqual([started.tool.kind, started.tool.do, started.tool.seconds], ['timer', 'start', seconds]);
    assert.deepEqual(tasks(), [], 'the timer puts nothing into Home By');
    const added = await say(card(got).tap(1));
    assert.deepEqual([added.tool.kind, added.tool.do, added.tool.app.id], ['app', 'visit', 'home-by']);
    if (task) assert.deepEqual(tasks(), [task]); else assert.equal(tasks().length, 1);
  });
}

// questions, refusals and talk about the past: no card, no timer, nothing in Home By
const NOTHING = [
  'I need 10 minutes for the pasta?', 'do I need 10 minutes for the pasta', 'how long do I need for the pasta', 'I don\'t need 10 minutes for the pasta',
  'I needed 10 minutes for the pasta', 'I need 10 minutes for the pasta yesterday', 'he says I need 10 minutes for the pasta',
  '煮面要花10分钟吗？', '煮面要花多少分钟', '煮面不要花10分钟', '煮面不用花10分钟', '昨天煮面要花10分钟', '他说煮面要花10分钟', '煮麵不要花10分鐘', '以前煮面要花10分钟',
];
test('closed: a question, a refusal or talk about the past offers nothing and changes nothing', async () => {
  assert.ok(NOTHING.length >= OFFERED.length);
  const wrong = [];
  for (const text of NOTHING) {
    const got = await say(text);
    if (which(got) || got?.tool?.kind === 'timer' || got?.tool?.kind === 'app' || tasks().length) wrong.push([text, got?.tool, tasks()]);
  }
  assert.deepEqual(wrong, []);
});

test('open on the glasses: it is Home By\'s, as before', async () => {
  await runner.open('home-by', { lang: 'en', hour12: true, ctx: ctxFor('') });
  const got = await say('I need 10 minutes for the pasta', { about: { kind: 'app', app: 'home-by' } });
  assert.equal(which(got), false);
  assert.equal(got.tool.app.id, 'home-by');
  assert.deepEqual(tasks(), ['Pasta 10']);
});

test('a work word, and Home By used today: "Add to Home By" stands first; either one alone does not', async () => {
  const order = async (text) => (await say(text)).tool.offers.map((o) => o.label);
  assert.deepEqual(await order('I need 10 minutes for the email'), ['10 min timer: email', 'Add to Home By'], 'not used today');
  await say('Add to Home By: I need 45 minutes for the budget');
  assert.deepEqual(await order('I need 10 minutes for the email'), ['Add to Home By', '10 min timer: email']);
  assert.deepEqual(await order('我需要10分钟写邮件'), ['添加到几点下班', '10分钟计时：邮件']);
  assert.deepEqual(await order('I need 10 minutes for the pasta'), ['10 min timer: pasta', 'Add to Home By']);
});

test('what says which one it is stays as it was', async () => {
  for (const text of ['set a 10 minute timer for the pasta', '设一个10分钟的煮面计时器']) assert.equal((await say(text)).tool.kind, 'timer', text);
  for (const text of ['Add to Home By: I need 10 minutes for the pasta', 'I need 10 minutes for the pasta in Home By', 'tomorrow I need 30 minutes for the report', 'something came up for 30 minutes']) {
    const got = await say(text);
    assert.equal(got?.tool?.app?.id, 'home-by', text);
  }
});

test('one part of a longer order: the rest is done, both ways are said, nothing goes to Home By', async () => {
  const got = await say('把牛奶加到清单，我需要10分钟写邮件');
  assert.match(got.reply, /还没做：“我需要10分钟写邮件”。请说“设一个10分钟的邮件计时器”，或“添加到几点下班：我需要10分钟写邮件”/);
  assert.match(JSON.stringify(got.tool), /牛奶/);
  assert.deepEqual(tasks(), []);
});

test('the whole program, in traditional characters: the card, both taps, and "never mind"', async (t) => {
  const w = await watched(t, { env: { STT_CHINESE: 'traditional' } });
  const got = await w.ask('煮麵要花10分鐘');
  assert.ok(which(got), JSON.stringify(got));
  assert.equal(got.tool.lang, 'zh-Hant');
  assert.match(got.reply, /要哪一個？現在還什麼都沒做/);
  const timer = await w.ask(card(got).tap(0));
  assert.deepEqual([timer.tool.kind, timer.tool.do, timer.tool.seconds], ['timer', 'start', 600], JSON.stringify(timer));
  const added = await w.ask(card(got).tap(1));
  assert.deepEqual([added.tool?.kind, added.tool?.app?.id], ['app', 'home-by'], JSON.stringify(added));
  const again = await w.ask('I need 10 minutes for the pasta');
  assert.ok(which(again));
  assert.doesNotMatch((await w.ask('never mind')).reply, /back|removed/i);
  const typed = await w.post('chat/say', { text: 'I need 10 minutes for the pasta' }, { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } });
  assert.match(typed.text, /"say":"set a 10 minute timer for the pasta"/);
  assert.match(typed.text, /"say":"Add to Home By: I need 10 minutes for the pasta"/);
  assert.equal(w.model.asked.length, 0);
});
