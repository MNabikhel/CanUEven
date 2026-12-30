// Typed at the foot of the computer's page with a model on this computer: a wish that the glasses ask about with a tap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

test('"make me a push-up counter" typed on the computer is made at once, and a wish that needs the AI has a button', async (t) => {
  const w = await watched(t, { answer: () => 'An ordinary answer.' });
  const o = { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } };
  const post = async (route, body) => JSON.parse((await w.post(route, body, o)).text.trim().split('\n').at(-1));
  const say = async (text) => (await post('chat/say', { text, language: /\p{Script=Han}/u.test(text) ? 'zh' : 'en', zone: 'UTC', hour12: true, at: { screen: 'home' } })).line;
  const mine = async () => { const { apps, jobs } = (await w.get('pc/own-apps', { from: 'computer' })).json; return [...apps.filter((a) => !a.included).map((a) => a.name), ...jobs.map((j) => `making: ${j.name ?? j.wish}`)]; };
  const made = await say('Make me a push-up counter');
  assert.match(made.text, /^"Push-Ups?" is ready\. It cost nothing/); assert.equal((await mine()).length, 1);
  assert.match((await say('make me a push-up counter')).text, /^You have this app already/); assert.equal((await mine()).length, 1);
  assert.match((await say('帮我做一个喝水计数器')).text, /做好了/); assert.equal((await mine()).length, 2);
  // this one needs the AI: nothing begins before the button
  const asked = await say('make me a habit tracker');
  assert.match(asked.text, /^Build this as an app\?/); assert.equal((await mine()).length, 2);
  assert.deepEqual(asked.choose, [{ label: 'Build this app', do: { action: 'apps.build', values: { wish: 'a habit tracker' } } }]);
  // the button builds it, with the model on this computer
  assert.equal((await post('chat/do', { action: 'apps.build', values: asked.choose[0].do.values, language: 'en' })).line?.work?.id !== undefined, true);
  await say('stop building the app');
  // what is no wish for an app makes none
  for (const no of ["don't make me a push-up counter", 'make me a coffee', 'how do I make a push-up counter?']) { await say(no); assert.equal((await mine()).length, 2, no); }
});
