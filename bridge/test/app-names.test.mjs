import test from 'node:test';
import assert from 'node:assert/strict';
import { appWish } from '../features/glassapps.mjs';
import { isNamed } from '../assistant/apps.mjs';

const app = (id, name, zh) => ({ id, name, ...(zh ? { zh: { name: zh } } : {}) });
const APPS = [app('push', 'Push-Ups', '俯卧撑'), app('water', 'Water', '喝水'), app('cafe', 'Café Run'), app('plants', 'Plant Care', '浇花'), app('box', 'Lunch Boxes')];
const of = (s) => { const w = appWish(s, APPS, { heard: true }); return w ? `${w.do} ${w.app?.id ?? w.apps?.map((a) => a.id).join('+') ?? ''}` : null; };

test('an app is found by its name without hyphens, plurals, accents, "my", "the", "app", "counter"', () => {
  for (const [said, want] of [
    ['open my push-up app', 'open push'], ['open push up', 'open push'], ['open the pushups', 'open push'], ['open my push-up counter', 'open push'],
    ['delete my push-up app', 'delete push'], ['delete push up', 'delete push'], ['open cafe run', 'open cafe'], ['open the lunch box', 'open box'],
    ['open my water counter', 'open water'], ['打开俯卧撑应用', 'open push'], ['删除俯卧撑计数器', 'delete push'], ['打开我的喝水应用', 'open water'],
  ]) assert.equal(of(said), want, said);
  for (const said of ['my push-up', 'push up', 'push-ups app', 'PUSHUPS', 'my push up counter', '俯卧撑应用']) assert.equal(isNamed(said, APPS)?.id, 'push', said);
});

test('two that fit are asked about', () => {
  const two = [app('a', 'Push-Ups'), app('b', 'Push Up Counter')];
  const w = appWish('delete my push up app', two);
  assert.equal(w.do, 'several'); assert.deepEqual(w.apps.map((a) => a.id), ['a', 'b']);
});

test('ordinary sentences open and delete nothing', () => {
  for (const said of [
    'I did push ups today', 'I did ten push-ups', 'push ups are hard', 'water the plants', 'I need to water the plants', 'remind me to water the plants', 'drink some water', 'how much water did I drink',
    'add water to the list', 'the plants need water', 'plant care is important', 'I like the cafe run', 'we had lunch boxes', 'pack the lunch boxes', 'open the window', 'open the door for the plumber',
    'delete the last one', 'remove the second item', 'start the meeting at three', 'close the deal today', 'what is a push up', 'how many push ups should I do', 'count my push ups tomorrow', 'buy a water bottle',
    'my back hurts after push ups', 'run to the cafe', 'show me the weather', 'play some music', 'stop worrying about it', 'quit smoking is hard',
    '我今天做了俯卧撑', '俯卧撑很难', '去浇花', '记得浇花', '多喝水', '喝水了吗', '打开窗户', '删除最后一个', '我想喝水', '他们在做俯卧撑',
  ]) assert.ok(!appWish(said, APPS, { heard: true }) || appWish(said, APPS, { heard: true }).do === 'none', `${said}: ${JSON.stringify(of(said))}`);
});

test('a change finds the app by its name said without the hyphen and the s', async () => {
  const { changeFor } = await import('../builder/wish.mjs');
  const names = APPS.map((a) => ({ id: a.id, name: a.name }));
  for (const said of ['change my push-up app so that it counts by five', 'change the push ups app so that it counts by five', 'change pushup app so that it counts by five']) assert.equal(changeFor(said, { names })?.id, 'push', said);
  for (const said of ['change the water in the vase', 'I did push ups today', 'water the plants']) assert.equal(changeFor(said, { names }), null, said);
});
