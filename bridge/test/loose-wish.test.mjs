// Loose wishes for an app ("make me a little thing that counts the glasses of water i drink"): an order to make
// something that counts, tracks, keeps score or reminds is offered with a card, and "help me keep track of my push
// ups" the same. A sandwich, a list, a plan, a poem or keeping calm starts nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wishFor, offerFor } from '../builder/wish.mjs';
import { recipeFor } from '../builder/recipes.mjs';

const WANTED = [
  'make me a little thing that counts the glasses of water i drink', 'can you make me something to keep score for cards', 'help me keep track of my push ups',
  'Help me keep track of my pushups.', 'help me keep track of my water', 'help me to keep track of my squats today', 'can you help me keep track of my reps?',
  'could you help me keep count of my laps', 'help me keep score for cards', 'help me keep score', 'help me count my sit ups', 'help me track my calories',
  'help me keep a tally of my coffees', 'please help me keep track of my medication', 'help me log my workouts', 'help me keep track of my spending this week',
  'make me a little thing that tracks my mood', 'make me a small thing that reminds me to stretch', 'make me a thing to keep score', 'make me a little thing to count my steps',
  'can you make me a little thing that keeps track of my reading', 'could you build me something that keeps score for tennis', 'make me something to keep a tally of birds i see',
  'make something that logs my runs', 'build me a simple thing that counts laps', 'make me a quick little gadget that counts my coffees', 'make me a little widget to track my habits',
  'can you make me something that keeps count of the dogs i see', 'will you make me something to score our darts game', 'make me a thing for counting reps',
  'make me something for keeping score', 'make me something for tracking my water',
  '给我做个记喝水的小东西', '帮我做一个数俯卧撑的小玩意儿', '给我做个打牌记分的小东西', '做个记录跑步的小工具', '帮我弄个统计喝咖啡的东西', '请给我做一个提醒我喝水的小东西',
  '帮我数俯卧撑', '帮我记录我的喝水', '帮我统计一下俯卧撑', '帮我计一下分数', '帮我跟踪我的体重', '给我做个记步数的小东西', '幫我做個記喝水的小東西', '幫我數深蹲',
];
const NEVER = [
  'make me a sandwich', 'make me a list', 'make me a plan', 'make me a table', 'make me something to say to my boss', 'help me keep calm', 'make me a little poem',
  'make me a little song', 'make me something to eat', 'make me a thing to show my boss', 'make me something that counts as dinner', 'make me something to keep me awake',
  'make me something to keep my drink cold', 'make me something that reminds me of home', 'make me a little thing for my mom', 'can you make me something to drink',
  'make me laugh', 'make me a coffee', 'make me a shopping list', 'make me a meal plan', 'help me keep my cool', 'help me keep a secret', 'help me keep my job',
  'help me stay calm', 'help me keep track of what she is saying', 'help me keep track of the conversation', 'help me keep track of my thoughts', 'help me count to ten',
  'help me keep track of my temper', 'help me track my package', 'help me keep in touch with my friends', 'help me keep up with the news', 'help me keep focused',
  'can you help me keep track of this meeting', 'how do i keep track of my push ups', 'did you keep track of my push ups', 'i keep track of my push ups',
  'she said help me keep track of my water', 'help me keep my password 4821 safe', 'make something that counts for my grade',
  '给我做个三明治', '帮我做个清单', '帮我做个计划', '给我做个表格', '帮我做一句跟老板说的话', '帮我保持冷静', '给我写首小诗', '给我做个记者的采访提纲', '帮我做个数学题', '帮我记一下明天开会',
  '帮我记住她说的话', '帮我数一下这句话有几个字', '帮我跟踪这个快递', '怎么记录喝水', '你帮我记录喝水了吗', '做一个记忆力训练计划', '给我做个好吃的东西',
];

test(`${WANTED.length} loose wishes are built or offered`, () => {
  assert.ok(WANTED.length >= 45);
  assert.deepEqual(WANTED.filter((s) => !wishFor(s) && !offerFor(s)), []);
});

test(`${NEVER.length} near ones start nothing`, () => {
  assert.ok(NEVER.length >= 55);
  assert.deepEqual(NEVER.filter((s) => wishFor(s) || offerFor(s)), []);
});

test('the four from the evenings: a card, not a build that nobody was asked about', () => {
  for (const said of ['help me keep track of my push ups', 'make me a little thing that counts the glasses of water i drink', 'can you make me something to keep score for cards', '给我做个记喝水的小东西']) {
    assert.ok(offerFor(said) || wishFor(said), said);
  }
  assert.equal(wishFor('help me keep track of my push ups'), null);
});

test('what a count app fits is built at once after the tap', () => {
  for (const said of ['help me keep track of my push ups', 'make me a little thing that counts the glasses of water i drink', '给我做个记喝水的小东西']) {
    const words = offerFor(said) || wishFor(said).wish;
    assert.ok(recipeFor(words, /\p{Script=Han}/u.test(said) ? 'zh' : 'en', new Date()), `${said} -> ${words}`);
  }
});
