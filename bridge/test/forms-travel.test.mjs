// What leaves this computer with a sentence that was not understood says nothing of what is kept or running here: a
// cloud service, and an LM Studio on another computer, get the same request with a timer and a list as without. Which of
// the lines that come back may be offered is decided here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched, cloud, fakeModel } from './fixtures/watch.mjs';

const page = (says) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify(says)).toString('base64') } });
const NOTHING = { has: [], timers: [] }, ALL = { has: ['timer', 'list'], timers: [{ seconds: 600, label: 'pasta', left: 500, paused: false }] };
const TOLD = [
  'can you get rid of the pasta one', 'I want the milk off my shopping', 'the batteries are in my bag now', 'please give the soup two more minutes',
  'could you stop the thing I was timing', 'we need to have oat milk instead of milk', '把面条那个停掉吧', '电池已经在包里了',
];
// [where the model is, the settings, why not on this system]. 0.0.0.0 leads to this computer but is not one of its names;
// Windows does not connect to it
const AWAY_FROM_HERE = [
  ['a cloud service', (m) => cloud(m), false],
  ['LM Studio on another computer', (m) => ({ LLM_URL: `${m.url.replace('127.0.0.1', '0.0.0.0')}`, ALLOW_REMOTE: '1' }), process.platform === 'win32' && 'no address here stands for another computer'],
];

for (const [where, env, skip] of AWAY_FROM_HERE) {
  test(`${where}: the same request with a timer and a list as without`, { skip }, async (t) => {
    const far = await fakeModel('[question] Fine words.'); t.after(() => far.close());
    const w = await watched(t, { env: env(far) });
    let worded = 0;
    for (const text of TOLD) {
      const sent = [];
      for (const says of [NOTHING, ALL]) {
        await w.post('reset', {});
        far.asked.length = 0;
        const got = (await w.post('ask-text', { text }, page(says))).json;
        assert.ok(far.asked.length, `${text} did not reach the stand-in: ${JSON.stringify(got)}`);
        sent.push(JSON.stringify(far.asked));
      }
      if (sent[1] !== sent[0]) { let i = 0; while (sent[0][i] === sent[1][i]) i += 1; assert.fail(`${text}\nwithout: ${sent[0].slice(i - 100, i + 200)}\nwith:    ${sent[1].slice(i - 100, i + 200)}`); }
      if (sent[0].includes('[order]')) worded += 1;
    }
    assert.ok(worded >= 5, `only ${worded} of these got the words: the check proves too little`);
  });

  test(`${where}: a line for a timer or a list that is not there is not offered; one that fits is`, { skip }, async (t) => {
    let line = '';
    const far = await fakeModel(() => line); t.after(() => far.close());
    const w = await watched(t, { env: env(far) });
    for (const [text, wrote] of [['can you get rid of the pasta one', 'cancel the pasta timer'], ['the batteries are in my bag now', 'tick off batteries on my shopping list']]) {
      line = `[order] ${wrote}`;
      await w.post('reset', {});
      const none = (await w.post('ask-text', { text }, page(NOTHING))).json;
      assert.equal(none.tool?.offers, undefined, `${text}: ${none.reply}`);
      assert.doesNotMatch(none.reply, /\[order\]/);
      await w.post('reset', {});
      const there = (await w.post('ask-text', { text }, page(ALL))).json;
      assert.deepEqual(there.tool?.offers?.map((o) => o.say), [wrote], `${text}: ${there.reply}`);
    }
  });
}

test('the model on this computer is still given the narrower choice', async (t) => {
  const w = await watched(t, { answer: '[question] Fine words.' });
  const sent = [];
  for (const says of [NOTHING, ALL]) {
    await w.post('reset', {});
    w.model.asked.length = 0;
    await w.post('ask-text', { text: 'can you get rid of the pasta one' }, page(says));
    sent.push(JSON.stringify(w.model.asked));
  }
  assert.notEqual(sent[1], sent[0]);
});
