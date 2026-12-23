// Home By: what is said to it in English, how it is opened, and what it hears while closed.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { open } from './fixtures/glassapp.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';

const at = new Date(2026, 11, 23, 9, 0);
const a = open('home-by', { at, inside: ['takeApart'] });
await a.start();                                                              // the app reads its clock
/** "Budget 45, Email 20?, leave 18:00": ? is a guessed length. */
function read(said) {
  const g = { parts: (s) => partsAt(s) };
  return a.inside.takeApart(g, said).map((x) => (x.leave !== undefined ? `leave ${Math.floor(x.leave / 60)}:${String(x.leave % 60).padStart(2, '0')}` : `${x.came ? 'came' : x.name} ${x.min}${x.guess ? '?' : ''}`)).join(', ');
}
const partsAt = (s) => { const p = parts(s, +at); return { ...p, times: p.times.map((t) => new Date(t)) }; };
const { parts } = await import('../glassapps/spoken.mjs');

test('one sentence fills the day, with or without commas, in words or digits', () => {
  for (const [said, want] of [
    ['budget 45 minutes, email 20, leave at six', 'Budget 45, Email 20, leave 18:00'],
    ['budget forty five minutes email twenty leave at six', 'Budget 45, Email 20, leave 18:00'],
    ['Budget, 45 minutes. Email, 20. Leave at 6 p.m.', 'Budget 45, Email 20, leave 18:00'],
    ['um I have to do the budget for 45 minutes and then email 20 minutes then leave at 6', 'Do the budget 45, Email 20, leave 18:00'],
    ['budget 45 email 20', 'Budget 45, Email 20'],
    ['budget an hour and a half email half an hour', 'Budget 90, Email 30'],
    ['an hour and a half for slides and 20 minutes for email', 'Slides 90, Email 20'],
    ['twenty five minutes for the report', 'Report 25'],
    ['I need to finish the slides, that takes about an hour, and I have to leave by 5:30', 'Finish the slides 60, leave 17:30'],
    ['email 20 until 5:30', 'Email 20, leave 17:30'],
    ['work until six', 'leave 18:00'],
    ['I have to be home by six', 'leave 18:00'],
    ['I leave at half past five', 'leave 17:30'],
    ['something came up, 30 minutes', 'came 30'],
    ['something came up', 'came 30?'],
    ['I have to pick up the kids at 5', 'Pick up the kids 30?'],
    ['slides', 'Slides 30?'],
  ]) assert.equal(read(said), want, said);
});

test('closed: what is said is kept, and the answer says where to look, never when to go home', async () => {
  const a = open('home-by', { at });
  assert.equal(await a.said('when can I go home', { ask: true, say: 'when can I go home' }), 'When can you go home?');
  assert.match(a.text, /Tap to see your home time/); assert.doesNotMatch(a.text, /\d/);
  assert.equal(await a.said('I need 45 minutes for the budget', { ask: false, number: 45, text: 'the budget' }), 'Added: Budget, 45 min');
  assert.equal(await a.said('something came up for 30 minutes', { ask: false, number: 30 }), 'Added: Came up, 30 min');
  assert.equal(await a.said('I leave at half past five today', { ask: false, text: 'half past five' }), 'You leave at 5:30 PM');
});

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'home-by-said-'));
const ctxFor = (text) => {
  const ctx = { text, zh: false, lang: 'en', typed: false, tools: true, about: null, zone: 'Europe/Berlin', since: 'x', aside: false, mark: '', encrypted: true, here: false, cancel: null, folder, appsFolder: path.join(folder, 'apps'), features: FEATURES,
    cfg: { provider: { cloud: false }, workIq: null, chinese: 'simplified' }, script: async (t) => t, talk: () => [], kept: () => false, keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builderView: () => ({}), model: async () => 'x', write: async () => { throw new Error('No model is asked here.'); } };
  ctx.later = () => ctx;
  return ctx;
};
const { runner } = glassApps(ctxFor(''));
after(() => { runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });

test('"open Home By" opens it; "when can I go home" is its question and opens nothing', async () => {
  for (const said of ['open Home By', 'Open home by.', 'start home by']) {
    const got = await featureFor(said, ctxFor(said), FEATURES);
    assert.equal(got?.asked.do, 'open', said); assert.equal(got.asked.app.id, 'home-by', said);
  }
  for (const said of ['when can I go home', 'When can I go home?']) {
    const got = await featureFor(said, ctxFor(said), FEATURES);
    assert.equal(got?.feature.name, 'hears', said); assert.deepEqual(got.asked.waits.map((w) => w.app), ['home-by'], said);
  }
});

test('open: every way of taking back takes what was just added, and none of them becomes a task', async () => {
  for (const back of ['take it back', 'take back that', 'undo please', 'scrap that', '撤回', '撤消', '撤销刚才的', '撤回刚才的']) {
    const a = open('home-by', { at });
    const names = () => (a.kept.day?.own ?? []).map((o) => o.name);
    const toTalk = async () => { for (let i = 0; i < 8 && !/Tap: (talk|say)/.test(a.text); i++) { await a.down(); await a.wait(0.05); } };
    await a.start(); await a.tap(); await a.wait(1); await a.say('budget 45 minutes, email 20'); await a.wait(0.05); await toTalk();
    assert.deepEqual(names(), ['Budget', 'Email'], back);
    await a.say(back); await a.wait(0.05);
    assert.deepEqual(names(), [], back);
    await toTalk(); await a.say(back); await a.wait(0.05);                   // nothing is left to take back
    assert.deepEqual(names(), [], `${back}, said again`);
  }
});
