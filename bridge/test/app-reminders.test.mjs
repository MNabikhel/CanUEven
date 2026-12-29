// A reminder that an included app has set (Promises, Door Run) outlasts a restart of CanUEven, and is named when the wearer asks for
// the reminders. What it says stays in that app's own folder, and goes with the app's data and with "forget everything".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { together } from './fixtures/together.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';

test('a promise still reminds after CanUEven was closed, "what are my reminders" names it, and "forget everything" takes it for good', async (t) => {
  const g = await together(); t.after(() => g.close());
  const waits = async () => (await g.call('do/app-reminders')).reminders.length;
  assert.equal((await g.say('what are my reminders')).reply, 'You have no reminders.');
  await g.say('I promised Anna the report by Friday'); await g.pass(4); assert.equal(await waits(), 1);
  await new Promise((r) => setTimeout(r, 400)); await g.restart();
  assert.equal(await waits(), 1, 'after the restart, with the app never opened');
  const list = (await g.say('what are my reminders')).reply; assert.match(list, /You have set no reminders yourself\.\nPromises will remind you: .*9:00\nTo change that, open the app\./);
  assert.doesNotMatch(list, /report|Anna/, 'which app and when, not what about');
  assert.match((await g.say('cancel the reminder')).reply, /There is no reminder of your own[^]*Promises will remind you/);
  assert.match((await g.say('我有什么提醒')).reply, /你自己没有设提醒。\n“Promises”会提醒你：/);
  await g.say('forget everything'); await g.call('do/app-forget', {}); assert.equal(await waits(), 0);
  await g.restart(); assert.equal(await waits(), 0, 'nothing comes back');
  assert.equal((await g.say('what are my reminders')).reply, 'You have no reminders.');
});

const AT = +new Date(2026, 11, 22, 17, 0), HOUR = 3600000;
function desk(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'app-reminders-')), all = [];
  t.after(() => { for (const r of all) r.end(); fs.rmSync(dir, { recursive: true, force: true }); });
  const store = makeGlassStore(dir), file = (id) => path.join(dir, id, 'reminders.json');
  return { dir, store, file, start(at = AT) { const clock = { at }, runner = makeRunner({ store: makeGlassStore(dir), now: () => clock.at }); all.push(runner); return Object.assign(runner, { clock }); } };
}
const ctx = { cfg: {}, encrypted: true, mark: '', script: async (x) => x };
const row = (id, at, more = {}) => ({ id, name: 'Promises', at, text: `Today: ${id}`, lang: 'en', ...more });

test('one that came due while CanUEven was closed is shown late with its time, once, and one from yesterday is not', async (t) => {
  const d = desk(t); d.store.keepRinging('promises', [row('late', AT - HOUR), row('old', AT - 13 * HOUR), row('next', AT + HOUR)]);
  const a = d.start(); assert.deepEqual(a.reminders().map((r) => r.id), ['late', 'next']);
  assert.deepEqual(await a.due('late', ctx), { name: 'Promises', text: '(Due 16:00) Today: late', lang: 'en' }); a.end();
  assert.deepEqual(d.start().reminders().map((r) => r.id), ['next'], 'it rang: it does not come again');
  assert.deepEqual(JSON.parse(fs.readFileSync(d.file('promises'), 'utf8')).map((r) => r.id), ['next']);
});

test('a damaged file, or one with anything else in it, stops nothing', (t) => {
  for (const text of ['', '{', 'null', '{"a":1}', '[1,null,{}]', JSON.stringify([row('x', 'soon'), row(5, AT + HOUR), row('y', AT + HOUR, { text: null })])]) {
    const d = desk(t); fs.mkdirSync(path.join(d.dir, 'promises'), { recursive: true }); fs.writeFileSync(d.file('promises'), text); assert.deepEqual(d.start().reminders(), [], text);
  }
});

test('what is deleted takes its reminders along, and an app of one\'s own writes none down', async (t) => {
  for (const go of [(d, r) => { r.drop('promises'); d.store.forgetKept('promises'); }, (d, r) => { r.drop('promises'); d.store.remove('promises'); }, (d, r) => r.forgetReminders(), (d, r) => r.forgetReminders('promises')]) {
    const d = desk(t); d.store.keepRinging('promises', [row('a', AT + HOUR)]); const r = d.start(); assert.equal(r.reminders().length, 1);
    go(d, r); assert.ok(!fs.existsSync(d.file('promises')), String(go)); assert.deepEqual(d.start().reminders(), []);
  }
  const d = desk(t), id = d.store.save('', { name: 'Mine', uses: [], stays: false }, "app({ start(g) { g.show('hi'); g.remind(g.now() + 600000, 'tea'); } });"), r = d.start(); await r.open(id, { lang: 'en', ctx });
  for (let i = 0; i < 100 && !r.reminders().length; i++) await new Promise((f) => setTimeout(f, 30));
  assert.equal(r.reminders().length, 1); r.end(); assert.ok(!fs.existsSync(d.file(id)));
});
