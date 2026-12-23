// "Build it with me" (docs/lanes/build-with-me.md, piece 5): ways to start that are not "make me an app that
// ...", and an answering model that knows apps can be made. Openers ask what the app should do, which is a
// question on this computer: nothing is sent to anybody.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wishFor, offerFor } from '../builder/wish.mjs';
import { DEFAULT_SYSTEM } from '../settings.mjs';

const OPENERS = [
  "Let's make an app", "Let's make an app together.", "let's build an app together", 'okay, let us make an app', 'Help me make an app', 'help me to build a little app',
  'I want to make an app', "I'd like to build an app", 'I want to create an app together', 'Can we make an app?', 'Can we make an app together?', 'Could we build an app for my glasses?',
  'Can you help me make an app?', 'Can we make something for my plants?', "let's make something for my garden", 'Shall we make an app together',
  '我们一起做个应用吧', '一起做一个应用', '我们做个应用吧', '我想做一个应用', '咱们一起做个小程序吧', '能不能一起做个应用', '我们给我的植物做点什么吧',
];
const OFFERS = { 'I want something for my plants': /my plants/, "I'd like something for my workouts.": /my workouts/, 'I need something for my reading': /my reading/, '我想要一个管植物的东西': /植物/ };
const NEITHER = [
  'How do I make an app?', 'how do you make an app', "let's make dinner", "Let's make a plan", 'help me make a decision', 'I want to make a cake', 'can we make something for dinner?',
  "can we make something for my mom's birthday?", "let's make something for my kids' lunch", 'I want something for my headache', 'I need something for my cough', 'I want something to eat',
  'I want to make an appointment', 'Can we make an appointment?', 'I want to make an app store account', "let's make an application for the visa", 'help me make an apple pie',
  'did you make an app?', 'we should make an app someday', "my brother wants to make an app", '怎么做应用？', '做一个应用难吗', '我想做一个蛋糕', '我们一起做饭吧', '我想要一个治头疼的东西',
];

test('every opener asks what the app should do', () => {
  for (const said of OPENERS) assert.deepEqual([wishFor(said)?.where, wishFor(said)?.unclear], ['glasses', true], said);
});

test('"I want something for my plants" is offered, not built', () => {
  for (const [said, holds] of Object.entries(OFFERS)) { assert.equal(wishFor(said), null, said); assert.match(offerFor(said), holds, said); }
});

test('talk about dinner, a headache or making apps in general starts nothing', () => {
  for (const said of NEITHER) { assert.equal(wishFor(said), null, said); assert.equal(offerFor(said), '', said); }
});

test('the answering model can tell how an app is made, and still never claims it did', () => {
  assert.match(DEFAULT_SYSTEM, /make me an app that/);
  assert.match(DEFAULT_SYSTEM, /never say that you set/);
});
