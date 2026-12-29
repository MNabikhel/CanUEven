// "GET day" (features/day.mjs): what the computer tells the first screen of the glasses about the saved reminders.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureRoute } from '../features/index.mjs';

const HOUR = 3600000, ask = (folder, more = {}) => featureRoute('phone', 'GET', 'day')({ folder, encrypted: true, ...more }, { query: new URLSearchParams(), body: null });
function folder(t, { on = true, encryptedOnly = false, items = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-day-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'remembered.json'), JSON.stringify({ on, encryptedOnly, items: [] }));
  if (items) fs.writeFileSync(path.join(dir, 'reminders.json'), typeof items === 'string' ? items : JSON.stringify({ items }));
  return dir;
}
const item = (id, inHours, label = 'Call Sam') => ({ id, at: Date.now() + inHours * HOUR, label, lang: 'en' });

test('the reminders of today go to the first screen, those of other days and those that are over do not', async (t) => {
  const r = await ask(folder(t, { items: [item('a', -1), item('b', 2), item('c', 24 * 3)] }));
  assert.equal(r.pieces.length, 1); assert.deepEqual([r.pieces[0].kind, r.pieces[0].title], ['reminder', 'Call Sam']); assert.ok(Math.abs(r.pieces[0].start - Date.now() - 2 * HOUR) < 5000);
  assert.equal(r.pieces[0].from, 'reminders'); assert.deepEqual([r.calendars, r.missing], [[], []]); assert.ok(Math.abs(r.now - Date.now()) < 5000);
});

test('with notes off there are none, and one for encrypted connections only stays away from a page without one', async (t) => {
  assert.deepEqual((await ask(folder(t, { on: false, items: [item('a', 2)] }))).pieces, []);
  const dir = folder(t, { encryptedOnly: true, items: [item('a', 2)] });
  assert.deepEqual((await ask(dir, { encrypted: false })).pieces, []); assert.equal((await ask(dir)).pieces.length, 1);
});

test('the mark of the reminders changes with them and with the switches, is the same in both answers, and holds no word', async (t) => {
  const dir = folder(t, { items: [item('a', 2)] }), file = path.join(dir, 'reminders.json'), due = (more = {}) => featureRoute('phone', 'GET', 'reminders-due')({ folder: dir, encrypted: true, ...more }, { query: new URLSearchParams(), body: null });
  const both = async (more) => { const one = (await ask(dir, more)).mark, two = (await due(more)).mark; assert.equal(one, two); assert.ok(one); assert.doesNotMatch(one, /Sam/); return one; };
  const had = await both(); assert.equal(await both(), had, 'the same while nothing changes');
  fs.writeFileSync(file, JSON.stringify({ items: [item('a', 2), item('b', 3)] })); const more = await both(); assert.notEqual(more, had);
  fs.writeFileSync(file, JSON.stringify({ items: [item('a', 2), item('b', 4)] })); fs.utimesSync(file, 1, 1); const moved = await both(); assert.notEqual(moved, more, 'as many, but another time');
  fs.writeFileSync(path.join(dir, 'remembered.json'), JSON.stringify({ on: true, encryptedOnly: true, items: [] })); assert.equal(await both(), moved); assert.notEqual(await both({ encrypted: false }), moved);
  fs.writeFileSync(path.join(dir, 'remembered.json'), JSON.stringify({ on: false, encryptedOnly: false, items: [] })); assert.notEqual(await both(), moved);
  fs.rmSync(file); fs.writeFileSync(path.join(dir, 'remembered.json'), JSON.stringify({ on: true, encryptedOnly: false, items: [] })); assert.notEqual(await both(), moved);
});

test('a damaged file is named as missing, without a word out of it, and nothing is written', async (t) => {
  const dir = folder(t, { items: '{"items": [ "Call Sam" ' }), before = fs.readdirSync(dir), r = await ask(dir);
  assert.deepEqual([r.pieces, r.missing], [[], ['reminders']]); assert.doesNotMatch(JSON.stringify(r), /Sam/); assert.deepEqual(fs.readdirSync(dir), before);
});
