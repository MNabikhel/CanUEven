// Off means off: an app switched off under "What the assistant may use" while it is being built or changed is stopped,
// and so is a cloud build when Work IQ is switched on. No further request goes out, the old version stays, and the
// glasses say why in one line. The real bridge and glasses screens; the builder's reply is held until the switch was pressed.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { together, until, reply } from './fixtures/together.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const workIq = { WORK_IQ_CMD: `"${process.execPath}" "${path.join(here, 'fixtures', 'fake-workiq.mjs')}"` };
const BROKEN = 'NAME: Push-Ups\nABOUT: broken\n```js\napp({ start() { nothing(); } });\n```';
const held = (g) => { let release; g.answers.push(new Promise((r) => { release = r; })); return release; };
const apps = async (g) => (await g.call('pc/own-apps')).apps;
const rows = async (g) => (await g.call('pc/assistant-may')).rows;
const off = async (g, id) => { const r = await g.call('pc/assistant-may', { id, on: false }); assert.ok(!r.error, r.error); };
const words = (g) => g.screen().replace(/\s+/g, ' ');

// an app that is there, built by the cloud stand-in; then a change of it that hangs
async function changing(g) {
  await g.say('Build me an app where a dragon grows each time I practise.'); await g.tap();
  assert.ok(await g.shows(/is ready/), g.screen());
  const app = (await apps(g)).find((a) => a.name === 'Push-Ups'), release = held(g), before = g.builds('cloud');
  await g.say('open Push-Ups');
  await g.say('Change Push-Ups so that the dragon breathes fire.'); await g.tap();
  await until(() => g.builds('cloud') === before + 1);
  return { app, release, sent: g.builds('cloud') };
}

async function stops(g, { app, release, sent }, line) {
  assert.ok(await g.shows(line), `the screen says why: ${g.screen()}`);
  release(BROKEN);                                                        // a fault: without the stop a correction would be asked for
  await new Promise((r) => setTimeout(r, 2500)); await g.pass(3);
  assert.equal(g.builds('cloud'), sent, 'no further request went out');
  assert.match(words(g), line);
  assert.equal((await apps(g)).find((a) => a.id === app.id).updated, app.updated, 'the old version stays');
}

for (const [how, press] of [['the app', (g, app) => off(g, `app:${app.id}`)], ['all own apps', (g) => off(g, 'own:apps')]]) {
  test(`${how} switched off while a change is made: it stops`, { timeout: 120000 }, async () => {
    const g = await together({ cloud: true });
    try {
      const c = await changing(g);
      await press(g, c.app);
      await stops(g, c, /Stopped:\s+this\s+app\s+is\s+switched\s+off\s+for\s+the\s+assistant\./);
      assert.match(words(g), /The app is as it was\./);
    } finally { await g.close(); }
  });
}

test('another app switched off: the change goes on', { timeout: 120000 }, async () => {
  const g = await together({ cloud: true });
  try {
    await g.say('Make me an app that counts glasses of water.'); await g.doubleTap(); await g.pass(3);      // made at once
    const c = await changing(g), other = (await rows(g)).find((r) => r.kind === 'app' && r.id !== `app:${c.app.id}`);
    await off(g, other.id);
    c.release(reply('Push-Ups', 'all of them'));
    assert.ok(await g.shows(/changed/i), g.screen());
  } finally { await g.close(); }
});

test('Work IQ switched on while a cloud service changes an app: it stops', { timeout: 120000 }, async () => {
  const g = await together({ cloud: true, env: workIq });
  try {
    const c = await changing(g);
    const r = await g.call('settings', { workIq: true, workIqOk: true }); assert.ok(!r.error, r.error);
    await stops(g, c, /Stopped:\s+Work\s+IQ\s+was\s+switched\s+on,\s+so\s+nothing\s+more\s+goes\s+to\s+OpenAI\./);
  } finally { await g.close(); }
});

const STOPPED = /Stopped:\s+this\s+app\s+is\s+switched\s+off\s+for\s+the\s+assistant\./;
for (const [how, say, line] of [['in English', 'Build me an app where a dragon grows each time I practise.', STOPPED], ['in Chinese', '帮我做一个应用，我每练一次小龙就长大一点。', /已停止：这个应用对助手已\s*关闭。/]]) {
  test(`all own apps switched off while a new app is built, ${how}: it stops`, { timeout: 120000 }, async () => {
    const g = await together({ cloud: true });
    try {
      const release = held(g);
      await g.say(say); await g.tap();
      await until(() => g.builds('cloud') === 1);
      await off(g, 'own:apps');
      assert.ok(await g.shows(line), `the screen says why: ${g.screen()}`);
      release(BROKEN);
      await new Promise((r) => setTimeout(r, 2500)); await g.pass(3);
      assert.equal(g.builds('cloud'), 1, 'no further request went out');
      assert.deepEqual((await apps(g)).filter((a) => !a.included), [], 'nothing was saved');
    } finally { await g.close(); }
  });
}

for (const [how, env, press, line] of [['all own apps switched off', {}, (g) => off(g, 'own:apps'), STOPPED],
  ['Work IQ switched on', workIq, (g) => g.call('settings', { workIq: true, workIqOk: true }), /Stopped:\s+Work\s+IQ\s+was\s+switched\s+on/]]) {
  test(`${how} while a build waits for its question: it stops, and an answer goes nowhere`, { timeout: 120000 }, async () => {
    const g = await together({ cloud: true, env });
    try {
      g.answers.push('QUESTION: Days or times?');
      await g.say('Build me an app where a dragon grows each time I practise.'); await g.tap();
      assert.ok(await g.shows(/Days or times\?/), g.screen());
      await press(g);
      assert.ok(await g.shows(line), `the screen says why: ${g.screen()}`);
      await g.say('Count the days please.'); await g.pass(5);
      assert.equal(g.builds('cloud'), 1, `no further request went out: ${g.screen()}`);
    } finally { await g.close(); }
  });
}
