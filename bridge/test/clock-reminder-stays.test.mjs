// A reminder with a time of day that runs on the glasses is never made into a timer by a length somebody says: its time would be
// gone. Beside it a new timer still starts, and a timer that runs is still changed. The real program and the real glasses code.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { together } from './fixtures/together.mjs';

// the computer's clock says two in the afternoon, whatever the hour of the check
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-clock-')), file = path.join(dir, 'now');
fs.writeFileSync(file, String(new Date().setHours(14, 0, 0, 0)));
let g;
before(async () => { g = await together({ nodeArgs: ['--import', new URL('./fixtures/clock.mjs', import.meta.url).href], env: { FAKE_CLOCK_FILE: file } }); });
after(async () => { await g?.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const runs = () => g.tools.timers.map((t) => [t.label || '-', t.at ? 'at its time' : Math.round(t.left / 60)]);
async function flat(zh = false) {
  g.tools.forgetAll(); await g.say(zh ? '今天下午四点半提醒我看房子' : 'remind me at 4:30 pm to see the flat');
  assert.deepEqual(runs(), [[zh ? '看房子' : 'see the flat', 'at its time']], g.screen());
}

test('whatever length is said, the reminder keeps its time', async () => {
  for (const s of ["I've put the wash on, it's an hour and ten", "The bus is late, it's ten minutes", 'Priya called, it was an hour', "it's 70 minutes", 'make it an hour', "no, it's an hour and ten", 'sorry, it should be 25 minutes', 'set the timer to 30 minutes', 'move it back half an hour', 'make it fifteen']) {
    await flat(); const got = await g.say(s); assert.deepEqual(runs(), [['see the flat', 'at its time']], `${s}: ${got.reply}`);
  }
  for (const s of ['我把衣服洗上了，要一个小时', '公交车晚点了，要十分钟', '改成十五分钟', '应该是二十五分钟', '要三十分钟']) { await flat(true); const got = await g.say(s); assert.deepEqual(runs(), [['看房子', 'at its time']], `${s}: ${got.reply}`); }
});
test('a correction that is meant is answered with what to say', async () => {
  await flat(); assert.match((await g.say('make it an hour')).reply, /^Nothing was changed\. Say the whole reminder again/);
  await flat(true); assert.match((await g.say('改成十五分钟')).reply, /^什么都没改/);
});
test('beside it a new timer starts, and that one can be put right', async () => {
  await flat(); await g.say('Timer, twenty minutes, no, thirty minutes'); assert.deepEqual(runs().sort(), [['-', 30], ['see the flat', 'at its time']]);
  await flat(); await g.say('set a timer for 20 minutes'); await g.say('make it an hour'); assert.deepEqual(runs().sort(), [['-', 60], ['see the flat', 'at its time']]);
});
