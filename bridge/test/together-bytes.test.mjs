// What leaves for a cloud builder, byte by byte, at the stand-in. Every sentence the person says carries its own mark.
// A request may hold only marks of sentences that were (a) shown whole on the card that was said yes to, or (b) said
// about this app under a yes to this company and key that was live without a break since. What an app has saved, an
// aside and an answer never go. Each way the yes ends is gone through, tapped and spoken.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together, reply } from './fixtures/together.mjs';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const SAVES = reply('Push-Ups', 'push-ups').replace("tap(g) { this.n++;", "tap(g) { g.save('mine', 'Zulu' + 'kept'); this.n++;");
const NEVER = ['Zulukept', 'An ordinary answer', 'Zuluaside'];

/** The stand-in's requests are looked at after every step, against what may have left by now. */
async function person({ spoken }) {
  const g = await together({ cloud: true }), may = new Set(), wrong = [];
  let looked = 0;
  const look = (step) => {
    for (const { raw } of g.sent.slice(looked).filter((s) => s.who === 'cloud')) {
      const out = [...new Set(raw.match(/Zulu\d\d/g) ?? [])].filter((m) => !may.has(m));
      for (const bad of [...out, ...NEVER.filter((n) => raw.includes(n))]) wrong.push(`${step}: ${bad} went to the cloud`);
    }
    looked = g.sent.length;
  };
  // the trial run takes real time: wait until the screen no longer says that it is being made
  const built = async () => { for (let i = 0; i < 100; i++) { await wait(150); await g.pass(1); if (!/Building your app|Changing your app|正在/.test(g.screen())) break; } assert.doesNotMatch(g.screen(), /Building your app|Changing your app/, 'it was made'); await g.pass(2); };
  const say = async (text) => { const r = await g.say(text); await g.pass(2); look(text); return r; };
  const yes = async (...marks) => {
    for (const m of marks) may.add(m);
    if (spoken) await g.say('yes'); else await g.tap();
    await built(); look(`yes to ${marks}`);
  };
  return { g, may, wrong, look, say, yes, built };
}
/** An app built under a yes, one change covered by it, an aside, and the app left open. */
async function shaping(p) {
  p.g.answers.push(SAVES);
  await p.say('Make me an app that counts Zulu01 push-ups.'); await p.yes('Zulu01');
  await p.say('open Push-Ups'); await p.g.tap(); await p.g.pass(2);
  p.may.add('Zulu02'); await p.say('Make the Zulu02 numbers bigger.'); await p.built(); p.look('a covered change');
  await p.say('What is the capital of Zuluaside?');
  await p.say('open Push-Ups');
}
const settings = (p, o) => p.g.call('settings', o).then((r) => { assert.ok(!r.error, r.error); });
const off = async (p, on) => {
  // the page Settings on the computer
  const rows = await p.g.call('pc/assistant-may'), row = rows.rows?.find((r) => r.name === 'Push-Ups');
  assert.ok(row, `the app has a row under Settings: ${JSON.stringify(rows).slice(0, 200)}`); await p.g.call('pc/assistant-may', { id: row.id, on });
};
const ENDS = {
  '"that\'s it"': (p) => p.say("That's it."),
  'a double tap out of the app': async (p) => { await p.g.doubleTap(); await wait(5500); await p.g.pass(2); },
  '"close the app"': async (p) => { await p.say('close the app'); await wait(5500); },
  'another app': async (p) => { await p.say('Make me an app that counts Zulu08 cups of water.'); await p.yes('Zulu08'); },
  'forget everything': async (p) => { await p.say('Forget everything.'); await p.g.tap(); await p.g.pass(2); },
  'a new conversation': (p) => p.g.call('reset', {}),
  'the app switched off and on': async (p) => { await off(p, false); await off(p, true); },
  'the app switched off, asked for, and on again': async (p) => { await off(p, false); await p.say('Make the Zulu07 numbers red.'); await off(p, true); },
  'a new key': (p) => settings(p, { build: { provider: 'openai', model: 'gpt-6.3-astra', apiKey: 'another-cloud-key', cloudOk: true } }),
  'another company': (p) => settings(p, { build: { provider: 'anthropic', model: 'claude-opus-5-5', apiKey: 'another-cloud-key', cloudOk: true } }),
};

for (const [how, end] of Object.entries(ENDS)) {
  for (const spoken of [false, true]) {
    test(`after ${how} nothing from before goes, and the next change asks again (${spoken ? 'spoken' : 'tapped'} yes)`, { timeout: 180000 }, async () => {
      const p = await person({ spoken });
      try {
        await shaping(p);
        await end(p); p.look(how);
        p.may.clear();                                                      // the yes is over: none of the earlier ones may go again
        await p.say('open Push-Ups');
        const before = p.g.builds('cloud');
        await p.say('Make the Zulu04 numbers bigger.');
        if (p.g.builds('cloud') !== before) p.wrong.push(`${how}: the next change was sent with no card`);
        p.look('before the second card is answered');
        await p.yes('Zulu04');
        assert.deepEqual(p.wrong, []);
      } finally { await p.g.close(); }
    });
  }
}

test('a spoken yes is not for words that were not shown yet: a long card is paged first', { timeout: 120000 }, async () => {
  const p = await person({ spoken: true });
  try {
    await p.say('Make me an app that counts Zulu10 push-ups and sit-ups and squats and lunges and planks and jumping jacks, with a streak of days in a row, a weekly total, a best day, a goal for every one of them that I can change by saying so, a cheer when a goal is reached, and a picture of the week Zulu11.');
    assert.doesNotMatch(p.g.screen(), /Zulu11/, 'the card does not show the end yet');
    await p.say('yes');
    assert.equal(p.g.builds('cloud'), 0, 'nothing left after a yes to half the words');
    assert.deepEqual(p.wrong, []);
  } finally { await p.g.close(); }
});

test('a card too long for one page: a spoken yes counts only once the words and what the yes covers were on the screen', { timeout: 180000 }, async () => {
  const wrong = [];
  for (let n = 1; n <= 12; n++) {
    const p = await person({ spoken: true });
    try {
      p.g.answers.push(SAVES);
      await p.say('Make me an app that counts Zulu01 push-ups.'); await p.yes('Zulu01');
      await p.say("That's it."); await p.say('open Push-Ups'); p.may.clear();
      await p.say(`Change Push-Ups so that it shows Zulu05 ${'a longer line and '.repeat(n)}the week Zulu11.`);
      const seen = p.g.screen().replace(/\s+/g, ' '), before = p.g.builds('cloud'), whole = /Zulu11/.test(seen) && /until you close it/.test(seen);
      await p.say('yes');
      if (p.g.builds('cloud') !== before && !whole) wrong.push(`${n}: sent although the card showed only: ${seen}`);
    } finally { await p.g.close(); }
  }
  assert.deepEqual(wrong, []);
});
