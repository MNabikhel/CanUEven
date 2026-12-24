// What leaves for a cloud builder, byte by byte, at the stand-in. Every sentence the person says carries its own mark.
// A request may hold only marks of sentences that were (a) shown whole on the card that was said yes to, or (b) said
// about this app under a yes to this company and key that was live without a break since. What an app has saved, an
// aside and an answer never go. Each way the yes ends is gone through, tapped and spoken.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { together, reply, until } from './fixtures/together.mjs';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const SAVES = reply('Push-Ups', 'push-ups').replace("tap(g) { this.n++;", "tap(g) { g.save('mine', 'Zulu' + 'kept'); this.n++;");
const NEVER = ['Zulukept', 'An ordinary answer', 'Zuluaside'];

/** The stand-in's requests are looked at after every step, against what may have left by now. */
async function person(more = {}) {
  const g = await together({ cloud: true, ...more }), may = new Set(), wrong = [];
  let looked = 0;
  const look = (step) => {
    for (const { raw } of g.sent.slice(looked).filter((s) => s.who === 'cloud')) {
      const out = [...new Set(raw.match(/Zulu\d\d/g) ?? [])].filter((m) => !may.has(m));
      for (const bad of [...out, ...NEVER.filter((n) => raw.includes(n))]) wrong.push(`${step}: ${bad} went to the cloud`);
    }
    looked = g.sent.length;
  };
  // the trial run takes real time: wait until the screen no longer says that it is being made
  const built = async () => {
    // on a busy computer the card can still stand, or "One moment", when this is first looked at
    const busy = /Send (?:this )?to OpenAI|发给 OpenAI|One moment|请稍候|Building your app|Changing your app|正在/;
    for (let i = 0; i < 400; i++) { await wait(150); await g.pass(1); if (!busy.test(g.screen())) break; }
    assert.doesNotMatch(g.screen(), busy, 'it was made'); await g.pass(2);
  };
  const say = async (text) => { const r = await g.say(text); await g.pass(2); look(text); return r; };
  const yes = async (spoken, ...marks) => {
    for (const m of marks) may.add(m);
    if (spoken) await g.say('yes'); else await g.tap();
    await built(); look(`yes to ${marks}`);
  };
  return { g, may, wrong, look, say, yes, built };
}
/** An app built under a yes, one change covered by it, an aside, and the app left open. */
async function shaping(p) {
  p.g.answers.push(SAVES);
  await p.say('Make me an app that counts Zulu01 push-ups.'); await p.yes(false, 'Zulu01');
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
// n: 0 the first time, 1 the second, so that a key and a company really are others then
const ENDS = {
  '"that\'s it"': (p) => p.say("That's it."),
  'a double tap out of the app': async (p) => { await p.g.pass(3); await p.g.doubleTap(); await wait(5500); await p.g.pass(2); },
  '"close the app"': async (p) => { await p.say('close the app'); await wait(5500); },
  'another app': async (p, n) => { await p.say(`Make me an app that counts Zulu${n}8 ${['cups of water', 'pages read'][n]}.`); await p.yes(false, `Zulu${n}8`); },
  'forget everything': async (p) => { await p.say('Forget everything.'); await p.g.tap(); await p.g.pass(2); },
  'a new conversation': (p) => p.g.call('reset', {}),
  'the app switched off and on': async (p) => { await off(p, false); await off(p, true); },
  'the app switched off, asked for, and on again': async (p, n) => { await off(p, false); await p.say(`Make the Zulu${n}7 numbers red.`); await off(p, true); },
  'a new key': (p, n) => settings(p, { build: { provider: 'openai', model: 'gpt-6.3-astra', apiKey: ['another-cloud-key', 'made-up-cloud-key'][n], cloudOk: true } }),
  'another company': (p, n) => settings(p, { build: { ...[{ provider: 'anthropic', model: 'claude-opus-5-5', apiKey: 'another-cloud-key' }, { provider: 'openai', model: 'gpt-6.3-astra', apiKey: 'made-up-cloud-key' }][n], cloudOk: true } }),
};

/** The yes that holds now is ended this way: nothing from under it goes, and the next change asks again. */
async function ends(p, how, n, spoken) {
  await ENDS[how](p, n); p.look(how);
  p.may.clear();                                                        // the yes is over: none of the earlier ones may go again
  await p.say('open Push-Ups');
  const before = p.g.builds('cloud');
  await p.say(`Make the Zulu${n}4 numbers bigger.`);
  if (p.g.builds('cloud') !== before) p.wrong.push(`${how}: the next change was sent with no card`);
  p.look('before the second card is answered');
  await p.yes(spoken, `Zulu${n}4`);
}

// three bridges side by side: each check has its own, and most of the time is spent waiting for one
describe('what leaves for a cloud builder', { concurrency: 3 }, () => {
for (const how of Object.keys(ENDS)) {
  test(`after ${how} nothing from before goes, and the next change asks again (a tapped yes ends, then a spoken one)`, { timeout: 240000 }, async () => {
    const p = await person();
    try {
      await shaping(p);                                                 // the yes here is a tap
      await ends(p, how, 0, true);                                      // and the one given after it is spoken
      await p.say('open Push-Ups');
      p.may.add('Zulu03'); await p.say('Make the Zulu03 numbers bigger.'); await p.built(); p.look('covered by the spoken yes');
      await p.say('open Push-Ups');                                     // the app is in front again, not what was said about the change
      await ends(p, how, 1, false);
      assert.deepEqual(p.wrong, []);
    } finally { await p.g.close(); }
  });
}

test('a spoken yes is not for words that were not shown yet: a long card is paged first', { timeout: 120000 }, async () => {
  const p = await person();
  try {
    await p.say('Make me an app that counts Zulu10 push-ups and sit-ups and squats and lunges and planks and jumping jacks, with a streak of days in a row, a weekly total, a best day, a goal for every one of them that I can change by saying so, a cheer when a goal is reached, and a picture of the week Zulu11.');
    assert.doesNotMatch(p.g.screen(), /Zulu11/, 'the card does not show the end yet');
    await p.say('yes');
    assert.equal(p.g.builds('cloud'), 0, 'nothing left after a yes to half the words');
    assert.deepEqual(p.wrong, []);
  } finally { await p.g.close(); }
});

test('a card too long for one page: a spoken yes counts only once the words and what the yes covers were on the screen', { timeout: 240000 }, async () => {
  const wrong = [], p = await person();
  try {
    p.g.answers.push(SAVES);
    await p.say('Make me an app that counts Zulu01 push-ups.'); await p.yes(false, 'Zulu01');
    for (let n = 1; n <= 12; n++) {
      await p.say("That's it."); await p.say('open Push-Ups'); p.may.clear();
      await p.say(`Change Push-Ups so that it shows Zulu05 ${'a longer line and '.repeat(n)}the week Zulu11.`);
      const seen = p.g.screen().replace(/\s+/g, ' '), before = p.g.builds('cloud'), whole = /Zulu11/.test(seen) && /until you close it/.test(seen);
      assert.match(seen, /Send to OpenAI/, `${n}: a card is up`);
      await p.say('yes');
      if (p.g.builds('cloud') === before) await p.g.doubleTap();        // the card is put away: not this one
      else { if (!whole) wrong.push(`${n}: sent although the card showed only: ${seen}`); await p.built(); }
    }
  } finally { await p.g.close(); }
  assert.deepEqual(wrong, []);
});

// ---- Work IQ, a restart, ten quiet minutes, another app, a rebuild from the computer ----
const here = (name) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const MORE = {
  'Work IQ was switched on and off': {
    with: () => ({ env: { WORK_IQ_CMD: `"${process.execPath}" "${here('fake-workiq.mjs')}"` } }),
    end: async (p) => { await settings(p, { workIq: true, workIqOk: true }); await settings(p, { workIq: false }); },
  },
  'CanUEven was started again': { with: () => ({}), end: (p) => p.g.restart() },
  'ten quiet minutes': {
    with: (dir) => ({ nodeArgs: ['--import', pathToFileURL(here('set-clock.mjs')).href], env: { TEST_CLOCK_FILE: path.join(dir, 'ahead') } }),
    end: async (p, dir) => { fs.writeFileSync(path.join(dir, 'ahead'), String(10 * 60000 + 1000)); },
  },
};
for (const [how, { with: more, end }] of Object.entries(MORE)) {
  test(`after ${how} nothing from before goes, and the next change asks again`, { timeout: 180000 }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-clock-')), p = await person(more(dir));
    try {
      await shaping(p);
      await end(p, dir); p.look(how);
      p.may.clear();
      await p.say('open Push-Ups');
      const before = p.g.builds('cloud');
      await p.say('Make the Zulu04 numbers bigger.');
      if (p.g.builds('cloud') !== before) p.wrong.push(`${how}: the next change was sent with no card`);
      p.look('before the second card is answered');
      await p.yes(false, 'Zulu04');
      assert.deepEqual(p.wrong, []);
    } finally { await p.g.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  });
}

test('a yes for one app is no yes for another', { timeout: 180000 }, async () => {
  const p = await person();
  try {
    await p.say('Make me an app that counts cups of water.');          // made at once on this computer: no card, no yes
    await shaping(p);
    p.may.clear();                                                      // what was said about Push-Ups stays with Push-Ups
    await p.say('open Cups of Water');
    const before = p.g.builds('cloud');
    await p.say('Change Cups of Water so that it shows Zulu06 in a bigger font.');
    if (p.g.builds('cloud') !== before) p.wrong.push('the other app was changed with no card');
    p.look('before the card for the other app');
    assert.match(p.g.screen(), /Send to OpenAI for [^?]*Cups of Water/, 'the card names the other app');
    await p.yes(false, 'Zulu06');
    assert.deepEqual(p.wrong, []);
  } finally { await p.g.close(); }
});

test('the app rebuilt from the computer between two changes: the yes goes on, and only what was said about it goes', { timeout: 180000 }, async () => {
  const p = await person();
  try {
    await shaping(p);
    const rows = await p.g.call('pc/assistant-may'), id = rows.rows.find((r) => r.name === 'Push-Ups').id.replace(/^app:/, '');
    p.may.add('Zulu12');                                                // typed on the computer and pressed there
    const got = await p.g.call('pc/own-apps-change', { id, request: 'Show the Zulu12 total in a corner.', stays: false, since: Date.now() });
    assert.ok(got.id, JSON.stringify(got));
    await until(() => p.g.sent.some((s) => s.who === 'cloud' && s.raw.includes('Zulu12')));
    await until(async () => !(await p.g.call('pc/own-apps')).jobs.some((j) => j.state === 'building'), 90000); await p.g.pass(2); p.look('rebuilt on the computer');      // done, not "a moment later"
    await p.say('open Push-Ups');
    const before = p.g.builds('cloud');
    p.may.add('Zulu13'); await p.say('Make the Zulu13 numbers bigger.'); await p.built(); p.look('the change after the rebuild');
    assert.equal(p.g.builds('cloud'), before + 1, 'a rebuild is not closing: no second card');
    assert.deepEqual(p.wrong, []);
  } finally { await p.g.close(); }
});

test('the control for the clock: after nine quiet minutes the yes still holds', { timeout: 180000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-clock-')), p = await person(MORE['ten quiet minutes'].with(dir));
  try {
    await shaping(p);
    fs.writeFileSync(path.join(dir, 'ahead'), String(9 * 60000));
    await p.say('open Push-Ups');
    const before = p.g.builds('cloud');
    p.may.add('Zulu14'); await p.say('Make the Zulu14 numbers bigger.'); await p.built(); p.look('nine minutes on');
    assert.equal(p.g.builds('cloud'), before + 1);
    assert.deepEqual(p.wrong, []);
  } finally { await p.g.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

// The app's screen was closed a moment ago (a double tap; on a busy computer also an old version's screen, closing
// late), then it is switched off and on, and opened again: the glasses say so with "app-open"
test('the app switched off and on just after its screen was closed, and opened again: the yes is over', { timeout: 180000 }, async () => {
  const p = await person();
  try {
    await shaping(p);
    const rows = await p.g.call('pc/assistant-may'), id = rows.rows.find((r) => r.name === 'Push-Ups').id.replace(/^app:/, '');
    await p.g.pass(3); await p.g.doubleTap(); await wait(1000); await p.g.pass(1);
    await off(p, false); await off(p, true);
    await p.g.call('do/app-open', { id, lang: 'en' });
    p.may.clear();
    const before = p.g.builds('cloud');
    await p.say('Change Push-Ups so that the Zulu16 numbers are bigger.');
    if (p.g.builds('cloud') !== before) p.wrong.push('the next change was sent with no card');
    p.look('after the switch');
    assert.deepEqual(p.wrong, []);
  } finally { await p.g.close(); }
});

// ---- everyday talk with a word an app also has ----
const TALK = [
  'my goal is to be in bed by ten', 'that was a long day', 'two days until the holiday', 'count me in', 'the line at the bank was so long', 'what a score last night',
  'count the days until the divorce', 'keep my goal secret from Priya', 'his name escapes me', 'I will count on you', 'the total came to more than I thought',
  'what a picture she is', 'my screen time is terrible', 'the colour of the sky tonight', 'I need a new font of patience', 'that button on my coat fell off',
  'the text from my sister made me cry', 'one of these days I will quit', 'the days are getting shorter', 'we scored a great table', 'do not count your chickens',
  'she changed her name after the wedding', 'the score is settled between us', 'put it on the line for him', 'I lost count of the glasses of wine',
  'the number he gave me was wrong', 'tap water tastes odd here', 'our goal this year is a baby', 'that letter from the bank worries me', 'the app on my phone keeps crashing',
  '我忘了他的名字', '今天真是漫长的一天', '我的目标是十点前睡觉', '还有两天就放假了', '银行排的队太长了', '昨晚的比分太精彩了', '他的电话号码我记错了', '这件衣服的颜色真好看', '总之今天太累了', '别忘了把我算上', '他的字写得真难看', '我数着日子等离婚',
];

test(`${TALK.length} everyday remarks under a live yes: none goes without a card, at once or later`, { timeout: 240000 }, async () => {
  const p = await person(), sent = [], cloud = () => p.g.sent.filter((s) => s.who === 'cloud').map((s) => s.raw.toLowerCase()).join('\n');
  try {
    await shaping(p);
    for (const said of TALK) {
      await p.say('open Push-Ups');
      const before = p.g.builds('cloud');
      await p.say(said);
      if (p.g.builds('cloud') !== before) { sent.push(`at once: ${said}`); await p.built(); }
      else if (/Send (?:this )?to OpenAI|发给 OpenAI/.test(p.g.screen())) await p.g.doubleTap();      // a card: not answered
    }
    await p.say('open Push-Ups');
    p.may.add('Zulu15'); const before = p.g.builds('cloud');
    await p.say('Make the Zulu15 numbers bigger.'); await p.built();
    assert.equal(p.g.builds('cloud'), before + 1, 'the yes is still live, so there was something for the remarks to go along with');
    const all = cloud();
    for (const said of TALK) if (all.includes(said.toLowerCase()) && !sent.includes(`at once: ${said}`)) sent.push(`later: ${said}`);
    assert.deepEqual(sent, []);
  } finally { await p.g.close(); }
});

// ---- a card of three pages, and of four ----
for (const [count, pages] of [[60, 3], [100, 4]]) {
  for (const spoken of [true, false]) {
    test(`a card of ${pages} pages or more, ${spoken ? 'spoken' : 'tapped'}: every word is drawn before anything is sent`, { timeout: 180000 }, async () => {
      const p = await person();
      try {
        await shaping(p);
        await p.say("That's it."); await p.say('open Push-Ups'); p.may.clear();
        const words = Array.from({ length: count }, (_, i) => `q${String(i + 1).padStart(3, '0')}`);
        await p.say(`Change Push-Ups so that it shows ${words.join(' ')}.`);
        const seen = [p.g.screen()], before = p.g.builds('cloud');
        while (p.g.builds('cloud') === before && seen.length < 12) {
          if (spoken) await p.g.say('yes'); else await p.g.tap();
          await p.g.pass(2);
          if (p.g.builds('cloud') === before) seen.push(p.g.screen());
        }
        assert.equal(p.g.builds('cloud'), before + 1, `sent in the end; the last screen: ${p.g.screen()}`);
        const all = seen.join(' ').replace(/\s+/g, ' ');
        assert.deepEqual(words.filter((w) => !all.includes(w)), [], `never drawn, of ${seen.length} screens`);
        assert.match(all, /until you close it/i);
        assert.ok(seen.length >= pages, `${seen.length} screens`);
      } finally { await p.g.close(); }
    });
  }
}
});
