// Faults found in the memory from outside. Each check fails while the fault is there. All data is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { watched } from './fixtures/watch.mjs';

const PHONE = { from: 'phone', headers: { 'Content-Type': 'application/json' } }, PC = { from: 'computer', headers: { 'Content-Type': 'application/json' } };
const on = (dir) => {
  fs.mkdirSync(path.join(dir, 'kept', 'memory'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'kept', 'memory', 'settings.json'), '{"on":true,"keep":"year"}');
};
const lines = async (w) => (await w.get('pc/memory', PC)).json.lines;

// ---- 1: an app that is open goes on showing lines ----------------------------------------
const APP = 'abcdefabcdef';
const CODE = `let lines = [];
app({ start(g) { g.show({ body: 'tap to read' }); },
  async tap(g) { if (!lines.length) lines = (await g.use('memory', 'lines', {})).lines; g.show({ body: ['GOT ' + lines.length, ...lines.map((l) => l.said)] }); } });`;
const withApp = (dir) => {
  on(dir);
  const at = path.join(dir, 'apps', APP);
  fs.mkdirSync(at, { recursive: true });
  fs.writeFileSync(path.join(at, 'app.js'), CODE);
  fs.writeFileSync(path.join(at, 'about.json'), JSON.stringify({ kind: 'glasses', name: 'Kitchen Board', about: 'x', uses: [{ connector: 'memory', tools: ['lines'], about: ['kitchen'], why: 'to show plans' }] }));
};
const workIq = { WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${fileURLToPath(new URL('./fixtures/fake-workiq.mjs', import.meta.url))}"` };
const SWITCHES = {
  'Work IQ is switched on': (w) => w.post('settings', { workIq: true, workIqOk: true }, PC),
  'memory is switched off for the assistant': (w) => w.post('pc/assistant-may', { id: 'own:memory', on: false }, PC),
  'the memory is deleted': (w) => w.post('pc/memory-delete', { all: true }, PC),
};
for (const [when, flip] of Object.entries(SWITCHES)) {
  test(`an open app shows no remembered line after ${when}`, async (t) => {
    const w = await watched(t, { before: withApp, env: workIq });
    await w.ask('The kitchen tiles from Zanzibarro arrive in May');
    let view = (await w.post('do/app-open', { id: APP, lang: 'en' }, PHONE)).json.view;
    const s = view.s ?? view.id;
    const tap = async (how) => {
      await new Promise((r) => setTimeout(r, 1700));
      view = (await w.post('do/app-touch', { s, what: 'tap', n: view.n, seen: 3000, lang: 'en' }, how)).json;
      return (view.lines ?? []).join('\n');
    };
    await tap(PHONE);                                            // asks "may it look?"
    assert.match(await tap(PHONE), /Zanzibarro/);                // yes: the line is shown
    assert.equal((await flip(w)).status, 200);
    assert.doesNotMatch(await tap(PC), /Zanzibarro/);
  });
}

// ---- 2: an order first, then "forget" ------------------------------------------------------
for (const second of ['forget that', 'forget what I said about Quilla']) {
  test(`"set a timer and ${second}" forgets, or says that it did not`, async (t) => {
    const w = await watched(t, { before: on });
    await w.ask('My boss Quilla is leaving in May');
    const got = await w.ask(`set a timer for five minutes and ${second}`);
    const still = (await lines(w)).some((l) => l.said === 'My boss Quilla is leaving in May');
    const said = got.tool?.kind === 'kept' || /forg[eo]t|not done|again/i.test(got.reply);
    assert.ok(!still || said, `still on disk, and the reply says nothing about it: ${got.reply}`);
  });
}

// ---- 3: a checklist from a photographed page -------------------------------------------------
test('what a photographed page says is not written into the memory', async (t) => {
  const w = await watched(t, { before: on, answer: '- Zanzibarro 40mg\n- Take twice a day' });
  const held = await w.post('do/photo', { picture: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==', lang: 'en' }, PHONE);
  assert.ok(held.json.id, held.text);
  assert.match((await w.ask('make a checklist of this page')).reply, /Zanzibarro/);
  assert.doesNotMatch(JSON.stringify(await lines(w)), /Zanzibarro/);
});

// ---- 4: asked not to remember -----------------------------------------------------------------
for (const text of ['别记，老板Quilla五月走', '別記，老闆Quilla五月走', "don't remember: my boss Quilla is leaving", 'this is just between us, my boss Quilla is leaving']) {
  test(`not kept: ${text}`, async (t) => {
    const w = await watched(t, { before: on });
    await w.ask(text);
    assert.deepEqual((await lines(w)).map((l) => l.said), []);
  });
}

// ---- 5: a talk's script (the owner's to judge) --------------------------------------------------
test('a deleted talk does not live on in the memory', async (t) => {
  const w = await watched(t, { before: on });
  const { id } = (await w.post('pc/stage-save', { title: 'Board', text: 'We will close the Zanzibarro office in May.' }, PC)).json;
  await w.ask('open my talk');
  await w.post('pc/stage-delete', { id }, PC);
  assert.doesNotMatch(JSON.stringify(await lines(w)), /Zanzibarro/);
});
