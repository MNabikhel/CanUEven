// People talk, they do not say commands: what the rules in talk/ and the other sentence rules make of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextTime } from '../features/hours.mjs';
import { clockAnswer, timerRequest } from '../features/timers.mjs';
import { wishFor } from '../builder/wish.mjs';

test('"at three", said in the evening, is never taken for the middle of the night without a word', () => {
  const now = (iso) => Date.parse(iso), next = (h, iso, half = '') => nextTime({ h, m: 0, half }, { zone: 'UTC', now: now(iso) });
  assert.equal(next(3, '2026-12-22T20:00:00Z').at, undefined);
  assert.equal(next(5, '2026-12-22T18:30:00Z').at, undefined);
  assert.equal(new Date(next(3, '2026-12-22T20:00:00Z', 'am').at).toISOString().slice(11, 16), '03:00', 'said, it is the night');
  assert.equal(new Date(next(3, '2026-12-22T01:00:00Z').at).toISOString().slice(11, 16), '03:00', 'at one at night it is the night');
  assert.equal(new Date(next(3, '2026-12-22T11:00:00Z').at).toISOString().slice(11, 16), '15:00');
  assert.equal(new Date(next(7, '2026-12-22T22:00:00Z').at).toISOString().slice(11, 16), '07:00', 'seven, said at ten, is the morning');
  const say = (text, zh, hour12 = !zh) => clockAnswer(timerRequest(text), { zone: 'UTC', zh, hour12, cfg: { workIq: true } }, now('2026-12-22T20:00:00Z'));
  assert.equal(say('remind me at three to call home').tool, undefined);
  assert.match(say('remind me at three to call home').reply, /3:00 PM.*too far.*\n.*3:00 AM/s);
  assert.match(say('三点提醒我打电话回家', true).reply, /15:00.*\n.*凌晨3点/s);
  assert.match(say('remind me at 3 am to call home').reply, /3:00 AM/);
  assert.equal(say('remind me at 3 am to call home').tool.do, 'start');
});

test('asking what an app costs or takes is no wish for one', () => {
  for (const q of ['开发一个手机应用大概要花多少钱', '做一个应用需要多久', '制作一个小程序难吗', '写一个应用要学什么', '做一個應用要多少錢']) assert.equal(wishFor(q), null, q);
  for (const w of ['做一个应用，告诉我还剩多少天', '做一个应用显示我接下来的两个会议', '帮我做一个小程序，记我喝了多少水']) assert.ok(wishFor(w), w);
});
