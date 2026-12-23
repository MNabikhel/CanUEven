// What "Send" lets out of the apps that come with CanUEven, when one holds more than fits (assistant/sight.mjs). What they
// hold is made by their own code. All words here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { askFirst, takeAsked, stillAsAsked, setSight, newest } from '../assistant/sight.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { open, aboutOf } from './fixtures/glassapp.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sight-own-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const ctx = { folder: path.join(dir, 'kept'), appsFolder: path.join(dir, 'apps'), cfg: { provider: { cloud: true, name: 'OpenAI', identity: 'made-up' } } };
const say = async (id, times, words) => {
  let kept = {};
  for (let i = 1; i <= times; i++) { const a = open(id, { kept }); await a.said(words(i), {}); kept = a.kept; }
  return kept;
};
/** What would go of what this included app keeps. */
function sent(id, kept) {
  glassApps(ctx).store.keep(id, kept);
  setSight(ctx.folder, ctx.cfg, true, 'OpenAI');
  const got = askFirst(`What is in my ${aboutOf(id).name} app?`, ctx);
  return got.ticket ? { ...got, text: stillAsAsked(takeAsked(got.ticket).q, ctx).words } : got;
}

test('included apps: a due day or a time still to come does not make an old entry the newest', async (t) => {
  const kites = await say('paper-kites', 20, (i) => `Sam owes me the long and detailed quarterly report number ${i}${i < 3 ? ' by next Friday' : ''}`);
  const k = sent('paper-kites', kites);
  assert.ok(k.cut && k.text.includes(`number ${kites.kites.length}"`) && !k.text.includes('number 1"') && !k.text.includes('number 2"'), k.text.slice(0, 300));
  const day = await say('home-by', 40, (i) => `I have to finish report ${i} 20 minutes and leave at 6`);
  day.day.own[0].at = +new Date(2027, 0, 1);                                // as an appointment keeps its time
  const h = sent('home-by', day);
  assert.ok(h.cut && /report 40"/i.test(h.text) && !/report 1"/i.test(h.text), h.text.slice(0, 300));
});

test('included apps: what was let go last and the habits that run stay', async (t) => {
  let kept = {};
  for (let i = 1; i <= 40; i++) {
    const a = open('habits', { kept }); await a.start();
    const toNew = async () => { for (let j = 0; j < 8 && !/A new habit/.test(a.text); j++) await a.down(); };
    if (i === 1) { await toNew(); await a.say('water the fern'); await a.tap(); }
    await toNew(); await a.say(`walk the long way round number ${i}`); await a.tap();
    await toNew(); await a.say(`remove walk the long way round number ${i}`); await a.tap();
    kept = a.kept;
  }
  assert.ok(kept.away.length >= 39);
  const got = sent('habits', kept);
  assert.ok(got.cut && /number 40"/.test(got.text) && !/number 1"/.test(got.text) && /fern/i.test(got.text), got.text.slice(0, 300));
});

test('included apps: Promises, sorted by the day each is due, goes whole or not at all', async (t) => {
  const few = await say('promises', 3, (i) => `I promised Sam the report number ${i} for the quarterly project`);
  assert.ok(sent('promises', few).ticket);
  const many = await say('promises', 40, (i) => `I promised Sam the report number ${i} for the quarterly project`);
  assert.equal(many.items.length, 40);
  assert.deepEqual(sent('promises', many), { nothing: true, name: aboutOf('promises').name, long: true });
});

test('included apps: the projects keep their names when the oldest days are left out', async (t) => {
  let kept = {};
  for (let i = 0; i < 28; i++) {
    const a = open('work-bars', { kept, at: new Date(2026, 10, 1 + i, 9, 0) }); await a.start();
    if (!i) { await a.say('website, taxes, garden, mail, meetings, design'); await a.tap(); }
    if (i) await a.tap();                                                 // the first screen of a new day, then
    if (!a.kept.work.since) await a.tap();                                // the clock is started
    for (let j = 0; j < 6; j++) { await a.wait(30); await a.down(); }
    await a.tap();                                                        // and stopped for the night
    kept = a.kept;
  }
  const got = sent('work-bars', kept);
  assert.ok(got.cut && got.text.includes('"Website"') && got.text.includes('2026-11-28') && !got.text.includes('2026-11-01'), got.text.slice(0, 900));
});

/** As a person writes it, in this computer's time. */
const when = (t) => { const d = new Date(t), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`; };
test('times go as a date and time a person can read, with today\'s', () => {
  const at = +new Date(2026, 10, 3, 9, 5), iso = new Date(at).toISOString();
  const lines = newest({ log: [{ at, v: 'a' }, { when: iso, v: 'b' }, { since: Math.round(at / 1000), v: 'c' }], last: at, due: '2026-11-04', sum: 1500000, phone: 5551234567, seen: [at] }).lines.join('\n');
  assert.equal(lines.split(when(at)).length - 1, 5, lines);
  for (const raw of [String(at), iso, String(Math.round(at / 1000))]) assert.ok(!lines.includes(raw), lines);
  assert.ok(lines.includes('1500000') && lines.includes('5551234567') && lines.includes('2026-11-04'), lines);
});

test('included apps: the day numbers of Habits and Fridge Shelf go as dates, and today is named', async () => {
  const a = open('fridge-shelf', { kept: {} }); await a.start(); await a.say('milk'); await a.tap();
  const fridge = a.kept;
  const day = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
  const f = sent('fridge-shelf', fridge);
  assert.ok(f.text.includes(`"by":"${day(fridge.items[0].by)}"`), f.text);
  assert.ok(f.text.includes(`, ${when(Date.now()).slice(0, 10)}, and it is `), f.text);
  const h = sent('habits', { habits: [{ n: 'read', i: 'book', d: [20810, 20811] }], away: [] });
  assert.ok(h.text.includes(`"d":["${day(20810)}","${day(20811)}"]`), h.text);
});

test('included apps: Money Tank, with more spends than fit, keeps the newest', async (t) => {
  let kept = {};
  for (let i = 0; i < 60; i++) {
    const a = open('money-tank', { kept, at: new Date(+new Date(2026, 10, 1, 9) + i * 7 * 3600000) }); await a.start();
    if (!i) await a.say('my budget is 5000 a month');
    await a.say(`spent 3 on item number ${i}`);
    kept = a.kept;
  }
  const got = sent('money-tank', kept);
  assert.ok(got.cut && got.text.includes('item number 59"') && !got.text.includes('item number 0"') && got.text.includes('tank.budget: 5000'), got.text.slice(0, 600));
});

test('a time still to come, or a date inside the words, does not make an old entry the newest', () => {
  const at = (i) => +new Date(2026, 0, 1) + i * 86400000, rows = Array.from({ length: 60 }, (_, i) => ({ at: at(i), v: `entry number ${i} of a long enough list` }));
  rows[0].remind = +new Date(2031, 0, 1);
  rows[1].v = '2031-05-01 passport runs out';
  const got = newest({ log: rows });
  const text = got.lines.join('\n');
  assert.ok(got.cut && text.includes('number 59 ') && !text.includes('number 0 ') && !text.includes('passport'), text.slice(0, 300));
});
