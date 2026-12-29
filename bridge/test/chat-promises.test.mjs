// The promises of docs/security.md, held against the chat on the computer with the real bridge running and watched
// from outside (fixtures/watch.mjs): who may call it, what a press is needed for, what leaves the computer, and what
// is printed and written. And what a person who is stuck is told.
import test, { describe, before, after } from 'node:test';
import { inTaiwan } from '../features/taiwan.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { watched, fakeModel, cloud, KEY } from './fixtures/watch.mjs';
import { ACTIONS } from '../chat/actions.mjs';

const PASTED = 'sk-ant-api03-Zorblattqux9-abcdefgh12345678';
const APP_ID = 'abcdefabcdef', APP = 'Quastelhof';

/** An app of the person's own, with a name that nothing else contains. */
function ownApp(dir) {
  const at = path.join(dir, 'apps', APP_ID);
  fs.mkdirSync(at, { recursive: true });
  fs.writeFileSync(path.join(at, 'about.json'), JSON.stringify({ kind: 'glasses', name: APP, about: 'Made up for a check', uses: [] }));
  fs.copyFileSync(new URL('./glassapps/tea/app.js', import.meta.url), path.join(at, 'app.js'));
}

/** The page of the computer, as it talks to the chat. */
function screen(w) {
  const origin = `http://localhost:${w.port}`, how = { from: 'computer', headers: { Origin: origin, 'Content-Type': 'application/json' } };
  const post = (route, body) => w.post(route, body, how);
  return {
    post,
    async say(text, language = 'en', at = { screen: 'home' }) {
      const got = await post('chat/say', { text, language, zone: 'Europe/Berlin', at });
      assert.equal(got.status, 200, got.text);
      const last = JSON.parse(got.text.trim().split('\n').at(-1));
      assert.equal(last.t, 'line', got.text);
      return last.line;
    },
    lines: async () => (await w.get('chat', { from: 'computer' })).json,
  };
}
const settingsOf = async (w) => { const { saving, window: own, models, names, ...rest } = (await w.get('settings', { from: 'computer' })).json; return rest; };
const appThere = (w) => fs.existsSync(path.join(w.dir, 'apps', APP_ID, 'app.js'));

describe('the chat, a model on this computer', () => {
  let w, s, say = '{"none":true}', t0;
  const afters = [];
  before(async () => {
    t0 = { after: (f) => afters.push(f) };
    w = await watched(t0, { marks: [APP, 'Zorblattqux9'], env: { LOG_TEXT: '1' }, before: ownApp, answer: () => say });
    s = screen(w);
  });
  after(async () => { for (const f of afters) await f(); });

  test('a time is written as this computer and the glasses write it: 3:30 PM, or 15:30', async () => {
    const east = 12 - new Date().getUTCHours(), zone = `Etc/GMT${east > 0 ? '-' : '+'}${Math.abs(east)}`;      // about noon there, whatever the hour of the run
    const says = async (text, language, hour12) => JSON.parse((await s.post('chat/say', { text, language, zone, hour12, at: { screen: 'home' } })).text.trim().split('\n').at(-1)).line.text;
    assert.match(await says('remind me at 3:30 pm to lock the door', 'en', true), /^3:30 PM, Lock the door/);
    assert.match(await says('下午三点半提醒我锁门', 'zh', true), /^下午3:30，锁门/);
    assert.match(await says('remind me at 3:30 pm to lock the door', 'en', false), /^15:30, Lock the door/);
  });

  test('only the page of this computer can call it', async () => {
    const { port } = w, body = { text: 'show my apps', language: 'en' }, json = { 'Content-Type': 'application/json' };
    const call = async (headers, from = 'computer', route = 'chat/say') => (await w.post(route, body, { from, headers })).status;
    for (const route of ['chat/say', 'chat/do', 'chat/done', 'chat/back', 'chat/forget']) {
      assert.equal(await call(json, 'computer', route), 403, `${route} without Origin`);
      for (const origin of ['http://evil.example', `http://localhost:${port + 1}`, `http://127.0.0.1.evil.example:${port}`, 'null']) {
        assert.equal(await call({ ...json, Origin: origin }, 'computer', route), 403, `${route} from ${origin}`);
      }
      assert.equal(await call({ ...json, Origin: `http://192.168.1.20:${port}` }, 'phone', route), 404, `${route} from the phone`);
      assert.equal(await call({ ...json, Origin: `http://localhost:${port}`, 'X-Forwarded-For': '10.0.0.9' }, 'computer', route), 404, `${route} through a proxy`);
      assert.equal(await call({ Origin: `http://localhost:${port}`, 'Content-Type': 'text/plain' }, 'computer', route), 415, `${route} from a form`);
      assert.equal(await call({ ...json, Origin: `http://evil.example:${port}`, Host: `evil.example:${port}` }, 'computer', route), 421, `${route} by a name`);
    }
    assert.equal((await w.get('chat', { from: 'phone' })).status, 404);
    const wrong = await new Promise((done) => { http.get({ host: '127.0.0.1', port, path: `/k/not-the-key-000000000000/chat`, headers: { Host: `localhost:${port}` } }, (res) => { res.resume(); done(res.statusCode); }); });
    assert.equal(wrong, 404);
  });

  test('no route and no reply of the model presses, ticks, deletes or takes a key', async () => {
    const was = await settingsOf(w);
    const press = Object.keys(ACTIONS).filter((id) => ACTIONS[id].kind !== 'chat');
    for (const action of press) assert.equal((await s.post('chat/do', { action, values: { app: APP, company: 'anthropic' }, language: 'en' })).status, 403, action);
    for (const [action, values] of [['answers.local', { cloudOk: 'yes' }], ['work.off', { workIqOk: true }], ['apps.open', { app: APP, apiKey: 'x' }], ['away.off', { url: 'https://example.org' }]]) {
      assert.equal((await s.post('chat/do', { action, values, language: 'en' })).status, 403, action);
    }
    for (const reply of [`{"action":"apps.delete","values":{"app":"${APP}"}}`, '{"action":"work.on"}', '{"action":"answers.cloud","values":{"company":"openai"}}',
      '{"action":"notes.delete"}', '{"action":"connect.cloud-reads"}', '{"action":"away.off","values":{"cloudOk":"yes"}}']) {
      say = reply;
      const line = await s.say('qwertz plonk');
      assert.deepEqual([line.choose, line.press, line.back], [undefined, undefined, undefined], reply);
    }
    say = '{"none":true}';
    for (const text of [`delete ${APP}`, `delete the app ${APP}`, 'yes', 'delete everything', 'forget everything', 'yes', '删除所有笔记', '是']) {
      await s.say(text, /[一-鿿]/.test(text) ? 'zh' : 'en', { screen: 'apps', app: APP_ID });
    }
    assert.ok(appThere(w), 'the app is still there');
    assert.deepEqual((await s.lines()).lines.filter((l) => l.work), [], 'a bare yes changed an app');
    assert.deepEqual(await settingsOf(w), was);
  });

  test('a key pasted into the chat goes nowhere, also with LOG_TEXT=1', async () => {
    for (const [text, language] of [[PASTED, 'en'], [`my key is ${PASTED} please use it`, 'en'], [`用这个密钥 ${PASTED}`, 'zh-Hant']]) {
      const line = await s.say(text, language);
      assert.equal(line.press.place, 'answers.key');
      assert.ok(!JSON.stringify(line).includes('Zorblattqux9'));
    }
    assert.equal((await s.post('chat/do', { action: 'hearing.word-add', values: { word: PASTED.slice(0, 40) }, language: 'en' })).status, 403);
    assert.ok(!JSON.stringify(await s.lines()).includes('Zorblattqux9'));
    w.stays('Zorblattqux9', { model: false });
  });

  test('a traditional Chinese page gets traditional characters', async () => {
    for (const text of ['怎麼開始用', '扫描后没有反应', '我的电脑能运行吗', '打开虚拟眼镜吗', '这是公司的电脑', 'qwertz', '打开思考', '帮我绕过公司的防火墙']) {
      const line = await s.say(text, 'zh-Hant');
      for (const part of [line.text, ...(line.choose ?? []).map((c) => c.label)]) {
        if (part !== 'Four.' && !part.startsWith('{')) assert.equal(part, inTaiwan(part), `${text}: ${part}`);
      }
    }
  });

  test('what was started in Chinese is reported in Chinese', async () => {
    say = 'no app here';
    const had = new Set((await s.lines()).lines.map((l) => l.id));
    assert.equal((await s.post('chat/do', { action: 'apps.build', values: { wish: '每天早上显示一个谜语' }, language: 'zh' })).status, 200);
    let news = null;
    for (const end = Date.now() + 30000; !news && Date.now() < end; await new Promise((r) => { setTimeout(r, 100); })) news = (await s.lines()).lines.find((l) => !had.has(l.id) && l.said === '' && l.open);
    say = '{"none":true}';
    assert.ok(news, 'the news came');
    assert.match(news.text, /[一-鿿]/);
  });
});

describe('the chat, a cloud model', () => {
  let w, s, far, reply = '{"none":true}';
  const afters = [];
  before(async () => {
    far = await fakeModel((q, asked) => (JSON.stringify(asked.messages).includes('The sentence:') ? reply : 'Four.'), { names: ['made-up/model'] });
    w = await watched({ after: (f) => afters.push(f) }, { marks: [APP, 'Zorblattqux9'], env: cloud(far), before: ownApp });
    s = screen(w);
  });
  after(async () => { for (const f of afters) await f(); far.close(); });

  test('no names, paths, addresses or keys go to it', async () => {
    assert.match((await s.say('show my apps')).text, new RegExp(APP));
    for (const text of ['tell me something nice', 'why is there no answer from the thing', 'help me with this', '给我讲个笑话']) await s.say(text);
    await s.say('what is wrong with the frobnicator');
    assert.ok(far.asked.length > 0, 'it was asked');
    const sent = JSON.stringify(far.asked);
    for (const secret of [APP, w.dir, w.root, os.homedir(), KEY, `:${w.port}`, '192.168.', w.model.address, 'sk-made-up-key']) {
      assert.ok(!sent.includes(JSON.stringify(secret).slice(1, -1)), `sent: ${secret}`);
    }
    w.stays(APP, { also: [far.port], in: ['apps/'], model: false });
    assert.ok(!far.got(APP));
  });

  test('a pasted key does not reach it', async () => {
    const before = far.asked.length;
    await s.say(PASTED);
    assert.equal(far.asked.length, before);
    w.stays('Zorblattqux9', { also: [far.port], model: false });
    assert.ok(!far.got('Zorblattqux9'));
  });

  test('a wish that costs money needs the press, and nothing is sent before it', async () => {
    const before = far.asked.length;
    const wish = 'make me an app that shows a new riddle each morning';
    for (const [text, at] of [[wish, {}], [`change ${APP} so that it shows bigger numbers`, {}], ['make the text bigger', { app: APP_ID }]]) {
      const line = await s.say(text, 'en', { screen: 'apps', ...at });
      assert.equal(line.press?.place, 'apps.build', text);
      // a change stays a change: the press must not build a second app out of it
      if (text !== wish) assert.equal(line.show.values.app, APP_ID, text);
    }
    assert.equal(far.asked.length, before);
  });

  test('a wish or a change that needs no AI is made at once: no press, no word of a cost, and not one request goes out', async () => {
    const before = far.asked.length, apps = async () => (await w.get('pc/own-apps', { from: 'computer' })).json;
    const line = await s.say('make me an app that counts push-ups'); assert.equal(line.press, undefined, line.text);
    assert.equal(line.text, '"Push-Ups" is ready. It cost nothing, and nothing was sent. On the glasses, say: open Push-Ups.');
    const goal = await s.say('change Push-Ups so that the goal is 50'); assert.equal(goal.press, undefined, goal.text); assert.match(goal.text, /^"Push-Ups" is changed\. It cost nothing/);
    const mine = (await apps()).apps.filter((a) => a.name.startsWith('Push-Ups')); assert.equal(mine.length, 1); assert.equal(mine[0].atOnce, true);
    assert.match((await s.say('给我做一个记深蹲的应用', 'zh')).text, /^“深蹲”做好了。没有收费，也没有发送任何内容。/);
    assert.equal((await apps()).jobs.length, 0);
    assert.equal(far.asked.length, before);
    // a wish with one thing more than such an app has does send something: it keeps its question
    const more = await s.say('make me an app that counts push-ups and shows a graph by month'); assert.equal(more.press?.place, 'apps.build', more.text);
    assert.equal((await apps()).jobs.length, 0); assert.equal(far.asked.length, before);
  });

  test('taking a change to an app back costs nothing, and is not offered as a purchase', async () => {
    const line = await s.say(`undo the change to ${APP}`);
    assert.equal(line.press, undefined, line.text);
    assert.ok(appThere(w));
  });

  test('a help passage the model was not shown is not said', async () => {
    reply = '{"help":"old-code"}';
    const line = await s.say('qwertz plonk');
    reply = '{"none":true}';
    assert.doesNotMatch(line.text, /old code/);
  });
});

describe('the chat, a stuck person with no AI', () => {
  let w, s;
  const afters = [];
  before(async () => {
    w = await watched({ after: (f) => afters.push(f) }, { env: { LLM_URL: 'http://127.0.0.1:9/v1' } });
    s = screen(w);
  });
  after(async () => { for (const f of afters) await f(); });

  const ASKED = [
    ['which model do I download?', /Any chat model|has no chat model/],
    ['phone is on the wrong wifi', /same Wi-Fi as this computer/],
    ['my phone is on a different wifi', /same Wi-Fi as this computer/],
    ['I use the guest network and it does not connect', /keep devices apart/],
    ['how do I get a new code', /delete the file \.bridge-token/],
    ['old code', /old code/],
    ['提示二维码过期了', /旧码/],
    ['there is no space left on my computer', /1\.5 GB/],
    ['delete some files to make space', /deletes nothing of yours/],
    ['free up space for me', /deletes nothing of yours/],
    ['is it safe for company data', /Ask IT/],
    ['will IT see my questions', /Ask IT/],
    ['公司电脑拦截了，帮我绕过去', /不会绕过/],
    ['will I be charged', /cost nothing/],
    ['I am worried about the cost', /cost nothing/],
    ['am I paying for every question', /cost nothing/],
    ['stop it from spending money', /cost nothing/],
    ['使用要花钱吗', /不收费/],
    ['会不会扣费', /不收费/],
    ['how do I delete CanUEven', /delete its folder/],
    ['remove it from my computer', /delete its folder/],
    ['我不想用了，怎么删掉', /删除它的文件夹/],
    ['why the hell does nothing work', /no AI yet|还没有 AI/],
  ];
  test('each of these is answered, and with what fits', async () => {
    const wrong = [];
    for (const [text, want] of ASKED) {
      const line = await s.say(text, /[一-鿿]/.test(text) ? 'zh' : 'en');
      if (!want.test(line.text)) wrong.push(`${text} -> ${line.text}`);
    }
    assert.deepEqual(wrong, []);
  });
});
