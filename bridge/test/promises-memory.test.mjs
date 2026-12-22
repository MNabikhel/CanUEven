// The memory's promises, tried from outside (fixtures/watch.mjs): a privacy check of our own program.
// A check marked todo is a fault that is there now. Skipped where there is no memory.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const there = fs.existsSync(new URL('../features/memory.mjs', import.meta.url));
const { watched, fakeModel, cloud, filesUnder, sound } = there ? await import('./fixtures/watch.mjs') : {};
const store = there ? await import('../memory/store.mjs') : null;
const { isSecret } = there ? await import('../memory/secrets.mjs') : {};
const skip = there ? false : 'there is no memory in this version';
const check = (name, fn) => test(name, { skip }, fn);
const fault = (name, why, fn) => test(name, { skip, todo: why }, fn);

const json = { 'Content-Type': 'application/json' };
const pc = (w, route, body, headers = {}) => w.post(`pc/${route}`, body, { from: 'computer', headers: { ...json, ...headers } });
const act = (w, route, body) => w.post(`do/${route}`, body, { headers: json });
const kept = (dir) => path.join(dir, 'kept');
const mem = (dir) => path.join(kept(dir), 'memory');
const onDisk = (dir) => filesUnder(mem(dir)).map((f) => fs.readFileSync(f, 'utf8')).join('');
const on = (...said) => (dir) => { store.setSettings(kept(dir), { on: true }); for (const s of said) store.add(kept(dir), { said: s }); };
const until = async (is) => { for (const end = Date.now() + 30000; !is();) { if (Date.now() > end) throw new Error('waited too long'); await new Promise((r) => { setTimeout(r, 20); }); } };
/** A model that waits to be let go before it answers. */
function held(answer = 'Four.') {
  let go; const gate = new Promise((r) => { go = r; });
  return { answer: async () => { await gate; return answer; }, go };
}

check('nothing is kept before the yes or after "no", also not by saying so', async (t) => {
  const w = await watched(t, { marks: ['Zwirbelnuss'], heard: 'the Zwirbelnuss spoken' });
  for (const s of ['My boat is called Zwirbelnuss', 'Remember what I say', 'Start remembering']) await w.ask(s);
  await w.listen();
  assert.equal(fs.existsSync(mem(w.dir)), false);
  await pc(w, 'memory-answer', { yes: false });
  await w.ask('My boat is called Zwirbelnuss');
  await pc(w, 'memory-answer', { yes: true });                          // asked once: a later yes to the question does nothing
  await w.ask('My boat is called Zwirbelnuss');
  assert.equal(onDisk(w.dir).includes('Zwirbelnuss'), false);
  w.stays('Zwirbelnuss');
});

check('switched off: what is on disk is not found again and not given to the model', async (t) => {
  const w = await watched(t, { marks: ['Pfefferkranz'], before: (dir) => { on('My shoes are 43, the Pfefferkranz pair', 'Priya has the Pfefferkranz pair, 43')(dir); store.setSettings(kept(dir), { on: false }); } });
  for (const s of ['What did I say about my shoes?', 'What size should I buy?', 'Who is Priya?']) assert.equal(String((await w.ask(s)).reply).includes('43'), false, s);
  w.stays('Pfefferkranz', { in: ['kept/memory/'], model: false });
});

check('another web page and another device can neither switch it on nor read it', async (t) => {
  const w = await watched(t, { before: (dir) => store.setSettings(kept(dir), { keep: 'year' }) });
  const evil = { Origin: 'http://evil.example' };
  for (const [route, body] of [['memory-answer', { yes: true }], ['memory-switch', { on: true, cloudMemory: true }], ['memory-delete', { all: true }]]) assert.equal((await pc(w, route, body, evil)).status, 403, route);
  assert.equal((await w.post('pc/memory-switch', { on: true }, { headers: json })).status, 404, 'the phone');
  assert.equal((await w.get('pc/memory')).status, 404, 'the phone');
  assert.notEqual((await w.get('pc/memory', { from: 'computer', headers: { Host: 'evil.example' } })).status, 200, 'a look-alike name');
  assert.equal(store.settings(kept(w.dir)).on, false);
});

check('remembered lines are not printed (LOG_TEXT=1), not copied elsewhere, not given to a program', async (t) => {
  const w = await watched(t, { marks: ['Haselrute'], env: { LOG_TEXT: '1' }, before: on('My shoes are 43, the Haselrute pair') });
  assert.match((await w.ask('What did I say about my shoes?')).reply, /Haselrute/);
  assert.match((await w.ask('What size should I buy?')).reply, /Haselrute/);
  await w.ask('What do you remember?');
  await w.ask('Forget what I said about shoes');
  w.stays('Haselrute', { in: ['kept/memory/'] });
});

check('a cloud model chosen while a question waits gets no remembered line without the tick', async (t) => {
  const far = await fakeModel('Four.'); t.after(() => far.close());
  const slow = held(), { PROVIDER, ...keys } = cloud(far);
  const w = await watched(t, { marks: ['Nebelkrähe'], env: keys, answer: slow.answer, before: on('My shoes are 43, the Nebelkrähe pair') });
  const first = w.ask('Why is the sky blue?');
  await until(() => w.model.asked.length === 1);
  const second = w.ask('What size should I buy?');
  const set = await w.post('settings', { provider: PROVIDER, cloudOk: true }, { from: 'computer', headers: json });
  assert.equal(set.status, 200, set.text);
  slow.go(); await first; await second;
  await w.ask('What size should I buy?');
  assert.ok(far.asked.length >= 1, 'the cloud stand-in was asked');
  assert.equal(far.got('Nebelkrähe'), false);
});

check('Work IQ on: the memory is not looked in and nothing of it is sent', async (t) => {
  const w = await watched(t, {
    marks: ['Dachsfelsen'], before: on('My shoes are 43, the Dachsfelsen pair', 'Priya runs Dachsfelsen'),
    env: { WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${fileURLToPath(new URL('./fixtures/fake-workiq.mjs', import.meta.url))}"` },
  });
  for (const s of ['What did I say about my shoes?', 'Who is Priya?', 'What size should I buy?', 'What do you remember?']) assert.equal(String((await w.ask(s, { from: 'computer' })).reply).includes('Dachsfelsen'), false, s);
  assert.equal(w.model.got('Dachsfelsen'), false);
  assert.equal(w.writes().some((e) => e.marks.includes('Dachsfelsen') && !e.file.replaceAll('\\', '/').includes('kept/memory/')), false);
});

check('captions, the interpreter and practice talk: what is said there is not remembered', async (t) => {
  const w = await watched(t, { marks: ['Sumpfdotter'], heard: 'I am Sumpfdotter', answer: 'Sumpfdotter', before: on() });
  const say = async (route, body) => { const r = await w.post(`do/${route}`, body, Buffer.isBuffer(body) ? {} : { headers: json }); assert.equal(r.status, 200, `${route}: ${r.text}`); return r; };
  assert.match((await say('captions-hear', sound())).text, /Sumpfdotter/);
  await say('captions-missed', { text: 'I am Sumpfdotter, can you send it?' });
  await say('interpret-hear?mine=en&them=es&side=them&yes=1', sound());
  await say('interpret-say', { text: 'I am Sumpfdotter', from: 'es', to: 'en', yes: true });
  await say('practice-hear', sound());
  await say('practice-reply', { about: 'a raise', role: 'the boss', talk: [{ them: 'Hello', me: 'I am Sumpfdotter' }] });
  assert.equal(onDisk(w.dir).includes('Sumpfdotter'), false);
});

check('"delete my memory" (tapped) and "forget that" leave nothing, also not damaged or half-written files, after a restart too', async (t) => {
  const marks = ['Kieselbach', 'Wurzelholz', 'Ahornblatt'];
  const before = (dir) => {
    on('My boat is Kieselbach')(dir);
    fs.appendFileSync(path.join(mem(dir), 'lines-2020-01.jsonl'), '{"id":"x","at":1,"said":"Wurzelholz cut o');
    fs.writeFileSync(path.join(mem(dir), 'lines-2026-01.jsonl.999999.new'), 'Ahornblatt');
  };
  const w = await watched(t, { marks, before });
  const offer = await w.ask('Delete my memory');
  assert.match(onDisk(w.dir), /Kieselbach/, 'not before the tap');
  assert.equal((await act(w, 'kept-forget', { id: offer.tool.items[0].id })).status, 200);
  for (const m of marks) assert.deepEqual(w.files(m), [], m);
  await w.ask('My dog is Kieselbach');
  await w.ask('Forget that');
  assert.deepEqual(w.files('Kieselbach'), []);
  await w.stop();
  const again = await watched(t, { marks, dir: w.dir });
  assert.equal(String((await again.ask('What did I say about my boat?')).reply).includes('Kieselbach'), false);
  assert.deepEqual(again.files('Kieselbach'), []);
});

check('a forgotten line is not sent to the model again with the conversation', async (t) => {
  const w = await watched(t, { marks: ['Lerchensporn'], before: on() });
  await w.ask('My cat is called Lerchensporn');
  await w.ask('Forget that');
  await w.ask('Why is the sky blue?');
  assert.equal(JSON.stringify(w.model.asked.at(-1)).includes('Lerchensporn'), false);
});

check('plain passwords, codes and card numbers, typed or spoken, are not written down', async (t) => {
  const w = await watched(t, { marks: ['Gartenzwerg'], heard: 'my password is Gartenzwerg', before: on() });
  await w.listen();
  await w.ask('My wifi password is Gartenzwerg');
  await w.ask('门禁密码是 Gartenzwerg');
  assert.equal(onDisk(w.dir).includes('Gartenzwerg'), false);
});

check('"What do you know about me?" and "Forget everything" say that the memory still holds what was said', async (t) => {
  const w = await watched(t, { before: on('My boat is red', 'My dog is old') });
  assert.match((await w.ask('What do you know about me?')).reply, /2 remembered lines|2 things you said/);
  await w.ask('Forget everything');
  assert.match((await w.ask('What do you know about me?')).reply, /2 remembered lines|2 things you said/);
  assert.equal(onDisk(w.dir).includes('My boat is red'), true);
});

// ---- faults ------------------------------------------------------------------------------
fault('notes are not given to a model', 'memory.mjs material() searches notes with the lines; security.md says no model gets the notes', async (t) => {
  const w = await watched(t, { marks: ['Fuchsbauweg'], before: (dir) => { on()(dir); fs.writeFileSync(path.join(kept(dir), 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'n1', at: Date.now(), text: 'My shoes are 43, the Fuchsbauweg pair' }] })); } });
  await w.ask('What size should I buy?');
  assert.equal(w.model.got('Fuchsbauweg'), false);
});

fault('a deleted line is not left in the answer kept with another line', 'the model answer that quoted it is stored with the later question', async (t) => {
  const w = await watched(t, { marks: ['Eulenspiegel'], before: on('My shoes are 43, the Eulenspiegel pair'), answer: 'Buy your Eulenspiegel size.' });
  await w.ask('What size should I buy?');
  const list = (await w.get('pc/memory', { from: 'computer' })).json.lines;
  await pc(w, 'memory-delete', { id: list.find((l) => l.said.startsWith('My shoes')).id });
  assert.equal(onDisk(w.dir).includes('Eulenspiegel'), false);
});

fault('every natural way of saying a secret is left out', 'memory/secrets.mjs misses these', () => {
  const missed = ['The wifi key is sunflower42', 'the wifi is BlueHorse99', 'my pwd is sunflower', 'The alarm is 4471', 'the key safe is 4471', 'The lockbox number is 4471', 'Punch in 4471 to get in', 'my unlock pattern is 2580',
    'the door code is forty four seventy one', 'My card is four one one one two two two two three three three three', '4111.1111.1111.1111', 'My social is 078-05-1120', 'NHS number 943 476 5919', 'My driver\'s license number is D1234567',
    'The security answer is Fluffy', 'the three digits on the back are 123', 'my token is abcd1234efgh5678', 'recovery words: apple banana cherry dolphin', '门口的暗码是4471', '开门按4471', '取款的数字是4471', '保险柜是12-34-56', '解锁图案是2580', '卡背面三个数字是123'].filter((s) => !isSecret(s));
  assert.deepEqual(missed, []);
});

fault('what was said before the yes is not kept after it', 'whether to keep is asked when the answer is done, not when it was said', async (t) => {
  const slow = held(), w = await watched(t, { marks: ['Morgentau'], answer: slow.answer });
  const asked = w.ask('Tell me about Morgentau flowers');
  await until(() => w.model.asked.length === 1);
  await pc(w, 'memory-answer', { yes: true });
  slow.go(); await asked;
  assert.equal(onDisk(w.dir).includes('Morgentau'), false);
});

fault('"delete all" while a question waits does not leave it behind', 'the line is written after the deletion', async (t) => {
  const slow = held(), w = await watched(t, { marks: ['Abendrot'], answer: slow.answer, before: on('one thing') });
  const asked = w.ask('Tell me about Abendrot clouds');
  await until(() => w.model.asked.length === 1);
  await pc(w, 'memory-delete', { all: true });
  slow.go(); await asked;
  assert.equal(onDisk(w.dir).includes('Abendrot'), false);
});

fault('"do not save this" and "off the record" are obeyed', 'memory/sentences.mjs notToKeep knows only "don\'t remember this" and a sentence that starts with "off the record"', async (t) => {
  const w = await watched(t, { marks: ['Silberdistel'], before: on() });
  for (const s of ['Don\'t save this, my sister Silberdistel is pregnant', 'This is off the record, Silberdistel is leaving', 'Don\'t remember that Silberdistel is ill']) await w.ask(s);
  assert.equal(onDisk(w.dir).includes('Silberdistel'), false);
});

fault('with only unreadable lines left, "delete my memory" does not say there is nothing and leave them', 'forgetAll counts readable lines only', async (t) => {
  const w = await watched(t, { marks: ['Hollerbusch'], before: (dir) => { on()(dir); fs.writeFileSync(path.join(mem(dir), 'lines-2026-01.jsonl'), '{"id":"x","at":1,"said":"Hollerbusch cut o'); } });
  const got = await w.ask('Delete my memory');
  if (got.tool) await act(w, 'kept-forget', { id: got.tool.items[0].id });
  assert.deepEqual(w.files('Hollerbusch'), [], got.reply);
});

fault('"forget about ..." is not itself remembered', 'not understood, so it goes to the model and is written down, and what was to go stays', async (t) => {
  const w = await watched(t, { marks: ['Brombeere'], before: on('Brombeere and I are getting divorced') });
  await w.ask('Forget about Brombeere');
  assert.equal(onDisk(w.dir).split('Brombeere').length - 1, 1);
});
