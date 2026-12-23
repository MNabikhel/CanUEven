// Every take-back wording, in front, in the middle and at the end, with every joiner and with none: nothing of the
// sentence is remembered, and no line from before is deleted.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { rememberTurn } from '../memory/note.mjs';
import { all, setSettings } from '../memory/store.mjs';

const EN = ['forget that', 'forget this', 'forget it', 'delete that', 'erase that', 'scratch that', "don't remember that", 'do not save this', "don't keep that", 'don’t record it', 'off the record', 'between us', 'between you and me', 'never mind', 'keep that to yourself', "don't tell anyone", "I didn't say that", 'remember that the code is new', 'make a note', 'forget what I told you', 'cancel that', 'ignore that', 'disregard that', "you don't have to save this", "don't share that", "you didn't hear that from me", 'I take that back'];
const ZH = ['别记', '不要记', '別記', '忘了', '忘掉', '当我没说', '當我沒說', '算了', '删掉这句', '刪掉', '别告诉别人', '保密', '记住', '记一下', '别说出去', '不要外传', '取消', '撤销', '不用了'];
const JOIN_EN = [' ', ', ', '. ', '! ', '? ', '; ', ' - ', ' and ', ' but ', ' so ', ' plus ', ' then ', ' actually ', '... '];
const JOIN_ZH = ['', '，', '。', '！', '？', '、', '但是', '但', '所以', '然后', '再', '顺便', '还有', '另外', ' '];
const LOCAL = { llmUrl: 'http://127.0.0.1:1234', provider: { cloud: false, name: 'lmstudio' } };

function store(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unsaid-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  setSettings(dir, { on: true });
  return dir;
}
const tried = (words, joins, a, b) => words.flatMap((w) => joins.flatMap((j) => [`${w}${j}${a}`, `${a}${j}${w}`, `${a}${j}${w}${j}${b}`]));

test('a take-back anywhere in a sentence: nothing of it is remembered', (t) => {
  const dir = store(t);
  for (const said of [...tried(EN, JOIN_EN, 'my boss is Zorblat', 'the meeting moved'), ...tried(ZH, JOIN_ZH, '我老板叫Zorblat', '会议改了')]) {
    assert.equal(rememberTurn(dir, LOCAL, undefined, { said }), null, said);
  }
  assert.deepEqual(all(dir), []);
});

test('ordinary sentences are still remembered', (t) => {
  const dir = store(t);
  const said = ['My sister Anna lives in Quastelhof', "Don't forget your umbrella, she said", 'I deleted the old photos yesterday', 'The wall is blue but the door is red', 'So the train leaves at nine', '我妹妹住在上海', '我们明天去北京，然后回家'];
  for (const s of said) assert.ok(rememberTurn(dir, LOCAL, undefined, { said: s }), s);
});

const yes = (dir) => { fs.mkdirSync(path.join(dir, 'kept', 'memory'), { recursive: true }); fs.writeFileSync(path.join(dir, 'kept', 'memory', 'settings.json'), '{"on":true,"keep":"year"}\n'); };

test('through the bridge: what was said before is never deleted, and the taken-back words are not written', async (t) => {
  const w = await watched(t, { before: yes });
  const lines = async () => (await w.get('pc/memory', { from: 'computer' })).json.lines.map((l) => l.said);
  await w.ask('My sister Anna lives in Quastelhof');
  const said = [
    ...['forget that', 'delete that', 'scratch that', "don't remember that", 'never mind', 'off the record'].flatMap((o) => [', ', '. ', ' and ', ' but ', ' '].flatMap((j) => [`my boss Zorblat is late${j}${o}`, `${o}${j}my boss Zorblat is late`])),
    'set a timer for five minutes and forget that', 'forget that and set a timer for five minutes',
    ...['忘掉这个', '删掉这个', '算了', '当我没说'].flatMap((o) => ['，', '。', '但是', ''].flatMap((j) => [`我老板Zorblat迟到了${j}${o}`, `${o}${j}我老板Zorblat迟到了`])),
  ];
  for (const s of said) {
    const got = await w.ask(s);
    const now = await lines();
    assert.ok(now.some((l) => l.includes('Quastelhof')), `"${s}" deleted the line before it; answered: ${got.reply}`);
    assert.deepEqual(now.filter((l) => l.includes('Zorblat')), [], `"${s}" was remembered; answered: ${got.reply}`);
  }
});

test('"forget that" said alone right after takes the last thing out, also right after an order', async (t) => {
  const w = await watched(t, { before: yes });
  const lines = async () => (await w.get('pc/memory', { from: 'computer' })).json.lines.map((l) => l.said);
  await w.ask('My sister Anna lives in Quastelhof');
  for (const [said, off] of [['My boss Zorblat is late', 'forget that'], ['set a timer for five minutes', 'forget that'], ['add milk to my list', 'delete that'], ['我老板Zorblat迟到了', '忘掉这个'], ['定一个五分钟的计时器', '忘掉这个']]) {
    await w.ask(said);
    assert.ok((await lines()).includes(said), said);
    const got = await w.ask(off);
    assert.deepEqual(await lines(), ['My sister Anna lives in Quastelhof'], `${said} / ${off}: ${got.reply}`);
  }
});
