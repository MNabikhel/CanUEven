// What "Send" lets out of the apps that come with CanUEven, when one holds more than fits (assistant/sight.mjs). What they
// hold is made by their own code. All words here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { askFirst, takeAsked, stillAsAsked, setSight } from '../assistant/sight.mjs';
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
