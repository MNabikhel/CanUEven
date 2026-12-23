// Promises in docs/security.md about what needs a tap, what Work IQ may be asked to do, and what a model in the
// cloud that writes an app is told of the connected services.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { firstMessage, withoutNames } from '../builder/prompt.mjs';
import { checkApp } from '../builder/check.mjs';
import { makeConnectors } from '../connectors/index.mjs';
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
