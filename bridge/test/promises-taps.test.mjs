// Promises in docs/security.md about what needs a tap (also: nothing is sent when the thing changed meanwhile), what Work IQ may be asked to do, and what a model in the
// cloud that writes an app is told of the connected services.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { firstMessage, withoutNames } from '../builder/prompt.mjs';
import { checkApp } from '../builder/check.mjs';
import { connectorsFor, makeConnectors } from '../connectors/index.mjs';
import feature from '../features/connect.mjs';
import { makeTools } from '../glasses/index.js';
import { named } from '../connectors/looked.mjs';
import { workIqConfig } from '../workiq.mjs';

const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'promises-taps-'));
const HERE = { cloud: false, llmUrl: 'http://127.0.0.1:1234/v1' };

test('Work IQ is never offered a tool that sends, deletes or changes, also one written in by hand', () => {
  for (const tool of ['send_mail', 'sendMail', 'sendmail', 'delete-event', 'reply_to_message', 'move_file', 'accept_invite', 'UpdateTask', 'mail.forward', 'create_event']) {
    assert.throws(() => workIqConfig({ WORK_IQ: '1', WORK_IQ_TOOLS: `ask ${tool}` }, HERE), /a tool that changes things/, tool);
  }
  assert.deepEqual(workIqConfig({ WORK_IQ: '1', WORK_IQ_TOOLS: 'ask list_agents search_entities get_schema fetch' }, HERE).tools.length, 5);
});

test('Work IQ cannot be connected as a connector, however its name is written', async () => {
  const c = makeConnectors(folder());
  for (const [command, name] of [['work_iq mcp', ''], ['workiq.exe mcp', ''], ['npx -y @microsoft/workiq mcp', ''], ['node server.js', 'Work IQ'], ['node server.js', 'Work_IQ']]) {
    await assert.rejects(c.addProgram({ command, name, agreed: true }), /Work IQ is not a connector/, `${command} ${name}`);
  }
  for (const address of ['https://workiq.svc.cloud.microsoft/mcp', 'https://agent365.svc.cloud.microsoft/agents/x', 'https://example.com/work_iq/mcp']) {
    await assert.rejects(c.addService({ address }), /Work IQ is not a connector/, address);
  }
  assert.deepEqual(c.list(), []);
});

const NAMES = ['Zwetschgenweg renovation', 'Nachbar Quastelhof'];
const TOOLS = [{ id: 'todo', name: 'Lists', kind: 'web', tools: [{ name: 'add', title: 'Add', about: 'Adds a task.', reads: false, on: true, args: [
  { name: 'project', type: 'string', needed: true, about: '', choices: NAMES },
  { name: 'more', type: 'object', needed: false, about: '', fields: [{ name: 'label', type: 'string', needed: false, about: '', choices: ['Waschbaerweg'] }] },
] }] }];

test('a model in the cloud that writes an app is told how many choices there are, not what they are called', () => {
  const told = firstMessage({ wish: 'add a task', connected: withoutNames(TOOLS) });
  assert.doesNotMatch(told, /Zwetschgenweg|Quastelhof|Waschbaerweg/);
  assert.match(told, /project: one of 2 choices \(get them with g\.choices\(connector, tool, "project"\)\)/);
  assert.match(firstMessage({ wish: 'add a task', connected: TOOLS }), /Zwetschgenweg/, 'the model on this computer may see them');
});

test('an app that asks for the choices passes its trial run, and the made-up ones are all the run knows', async () => {
  const code = `app({ async start(g) { g.show({ body: 'Add a task', bottom: 'Tap: add' }); },
    async tap(g) { try { const all = await g.choices('todo', 'add', 'project'); await g.use('todo', 'add', { project: all[1] }); g.show({ body: 'Added to ' + all[1], bottom: 'Tap: add' }); } catch (e) { g.show({ body: e.message, bottom: 'Tap: add' }); } } });`;
  const about = { name: 'Adder', about: 'Adds a task.', uses: [{ connector: 'todo', tools: ['add'], why: 'to add' }] };
  const seen = await checkApp({ code, about, connected: withoutNames(TOOLS) });
  assert.deepEqual(seen.problems, []);
  assert.doesNotMatch(JSON.stringify(seen), /Zwetschgenweg|Quastelhof/);
});

test('a change that was tapped is not sent when the thing changed meanwhile', async () => {
  const c = makeConnectors(folder());
  await c.addExample();
  const open = async () => (await c.call('example', 'todos', {})).data.todos;
  const [first, second] = await open();
  // somebody else ticks it off between the question and the yes
  await assert.rejects(c.call('example', 'finish_todo', { id: first.id }, { confirm: async () => { await c.call('example', 'finish_todo', { id: first.id }, { confirm: async () => true }); return true; } }),
    (e) => e.code === 'changed' && /could not be found/.test(e.message));
  // the same between the question as it was put (plan) and the yes
  const plan = await c.plan('example', 'finish_todo', { id: second.id });
  assert.equal(plan.saw[0].now.title, second.text);
  await assert.rejects(c.call('example', 'finish_todo', { id: second.id }, { saw: [{ ...plan.saw[0], now: { ...plan.saw[0].now, day: 'some other day' } }], confirm: async () => true }),
    (e) => e.code === 'changed' && e.now.includes(second.text));
  assert.ok((await open()).some((t) => t.id === second.id), 'nothing was sent');
  await c.call('example', 'finish_todo', { id: second.id }, { saw: plan.saw, confirm: async (p) => p.mark === plan.mark });
  assert.ok(!(await open()).some((t) => t.id === second.id), 'unchanged, it is sent');
});

test('which things a change is about', () => {
  assert.deepEqual(named({ name: 'move_task' }, { task_id: '7', project_id: '3' }), [{ field: 'task_id', id: '7' }], 'the task, not the project it goes to');
  assert.deepEqual(named({ name: 'add_task' }, { project_id: '3' }), [], 'something new has nothing to look at');
});

test('changed while "Do this?" stood there: the glasses show how it is now and ask again', async () => {
  const d = folder(), c = connectorsFor(d), ctx = { folder: d, cfg: { ...HERE, provider: { cloud: false, name: 'LM Studio' }, workIq: false }, zh: false, lang: 'en', encrypted: true, script: (x) => x, keepInTalk() {}, write: async () => '' };
  await c.addExample();
  // the to-do is the same one, and its words are not: as a service would answer after somebody renamed it
  const real = c.plan.bind(c);
  let doctored = true;
  c.plan = async (...a) => { const p = await real(...a); return doctored ? { ...p, saw: p.saw.map((x) => ({ ...x, now: { ...x.now, title: 'What it was called before' } })) } : p; };
  await feature.run(await feature.match('What is on my to-do list?', ctx), ctx);
  const { tool } = await feature.run(await feature.match('finish the first one', ctx), ctx);
  assert.equal(tool.kind, 'connect');
  doctored = false;
  const open = async () => (await c.call('example', 'todos', {})).data.todos.length, before = await open();
  const no = await feature.phone['POST connect-yes'](ctx, { body: { id: tool.id, lang: 'en' } });
  assert.equal(no.ok, false); assert.match(no.en, /nothing was sent/);
  assert.equal(await open(), before);
  assert.match(no.again.lines[0], /^It changed\. It is now: Buy oat milk/);
  assert.equal(no.again.todo, undefined);
  // the glasses
  let shown = '', now = 1000;
  const sent = [], tools = makeTools({ draw: (x) => { shown = x; }, now: () => now, post: async (name, body) => { sent.push(body.id); return sent.length === 1 ? no : { ok: true }; } });
  tools.take({ kind: 'connect', id: 'a', connector: 'Sample', title: 'Tick off a to-do', lines: ['id: t1'], lang: 'en' });
  now += 700; tools.tap(); await new Promise((r) => setTimeout(r, 5));
  assert.match(shown, /It changed\. It is now: Buy oat milk/); assert.match(shown, /Tap: do it/);
  tools.tap(); assert.equal(sent.length, 1, 'a tap meant for the screen before is no yes');
  now += 700; tools.tap(); await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(sent, ['a', no.again.id]); assert.match(shown, /^Done\./);
  assert.deepEqual(await feature.phone['POST connect-yes'](ctx, { body: { id: no.again.id } }), { ok: true });
  assert.equal(await open(), before - 1);
});
