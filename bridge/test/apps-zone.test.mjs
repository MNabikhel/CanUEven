// The phone can be in another time zone than the computer. Apps keep to the computer's time of day,
// and say so in the calendar's words. The computer is put in London here, the phone in Tokyo.
process.env.TZ = 'Europe/London';

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import feature, { glassApps } from '../features/glassapps.mjs';

test('an app says whose clock it goes by when the phone is somewhere else', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apps-zone-'));
  const ctx = (more = {}) => {
    const made = { appsFolder: dir, folder: '', cfg: {}, script: async (x) => x, encrypted: true, mark: '', zone: '', zh: false, ...more };
    made.later = ({ text }) => ctx({ zh: /\p{Script=Han}/u.test(text) });
    return made;
  };
  const { store, runner } = glassApps(ctx());
  t.after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
  const words = store.save('', { name: 'Words', uses: [], stays: false }, "app({ start(g) { g.show('at nine'); } });");
  const open = async (lang, zone) => (await feature.phone['POST app-open'](ctx(), { body: { id: words, lang, zone } })).view.lines.join('\n');
  assert.match(await open('en', 'Asia/Tokyo'), /at nine\nTimes are the computer's \(Europe\/London\)\./);
  assert.match(await open('zh', 'Asia/Tokyo'), /时间按电脑的时区（Europe\/London）。/);
  for (const same of ['Europe/London', 'Europe/Lisbon', '', 'Nowhere/Atall']) assert.doesNotMatch(await open('en', same), /computer/, same);
});
