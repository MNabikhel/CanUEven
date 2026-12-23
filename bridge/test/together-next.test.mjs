// The next idea for an app that needs no model: every one that can reach the screen is a sentence that changes that
// app without a model, and the changed app opens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextIdea } from '../builder/next.mjs';
import { recipeFor, changedRecipe, appOf } from '../builder/recipes.mjs';
import { tryApp } from '../glassapps/trial.mjs';

const NOW = new Date(2026, 11, 23, 10);
const LANGS = ['en', 'zh', 'zh-Hant'];
const START = { en: 'Try saying: ', zh: '试试说：', 'zh-Hant': '試試說：' };
const made = (kind, name, fields) => ({ kind, name, fields: { name, ...fields } });
/** Apps of each kind, the plain ones and those at the edges. */
const APPS = {
  count: [['Push-Ups', { thing: 'push-ups', goal: 20 }], ['Push-Ups', { thing: 'push-ups', goal: 0 }], ['Squats', { thing: 'squats', goal: 9999 }], ['俯卧撑', { thing: '俯卧撑', goal: 30 }]],
  rounds: [['Interval Timer', { work: 40, rest: 20, rounds: 8 }], ['Interval Timer', { work: 90, rest: 0, rounds: 5 }], ['Boxing Timer', { work: 3600, rest: 3600, rounds: 30 }]],
  daily: [['Daily Checklist', { items: ['reading', 'yoga'] }], ['Daily Checklist', { items: ['stretching', 'read a book', 'take vitamins'] }], ['每日清单', { items: ['拉伸', '看书'] }],
    ['Daily Checklist', { items: ['floss', 'yoga', 'gym', 'run', 'swim', 'walk', 'meditate', 'journal'] }]],
  countdown: [['Trip to Rome', { year: 2027, month: 6, day: 5, yearly: false }], ['Christmas', { year: 2026, month: 12, day: 25, yearly: true }], ['生日', { year: 2027, month: 6, day: 5, yearly: true }]],
  picker: [['Pick One', { choices: ['pizza', 'sushi'] }], ['Pick One', { choices: ['park', 'zoo'] }], ['Pick One', { choices: ['Tom', 'Anna'] }], ['抽签', { choices: ['火锅', '寿司'] }],
    ['Pick One', { choices: ['pizza', 'pasta', 'tacos', 'burger', 'salad', 'soup', 'ramen', 'curry', 'noodles', 'rice', 'steak', 'fish'] }]],
};
/** Every idea an app is ever given, one after the other. */
function all(app, lang) {
  const shown = [];
  for (let i = 0; i < 9; i++) {
    const idea = nextIdea(app, lang, shown);
    if (!idea) return shown;
    assert.ok(!shown.includes(idea), `shown twice: ${idea}`);
    shown.push(idea);
  }
  assert.fail('there is no end to the ideas');
}

for (const [kind, apps] of Object.entries(APPS)) {
  for (const lang of LANGS) {
    test(`${kind}, ${lang}: each idea is a change that needs no model, and the changed app opens`, async () => {
      for (const [name, fields] of apps) {
        const app = made(kind, name, fields), ideas = all(app, lang), about = `${name} ${JSON.stringify(fields)}`;
        assert.ok(ideas.length >= 1 && ideas.length <= 2, `${about}: ${ideas.length} ideas`);
        for (const idea of ideas) {
          assert.ok(idea.startsWith(START[lang]) && !idea.includes('\n') && [...idea].length <= 40, `${about}: ${idea}`);
          const next = changedRecipe(app, idea.slice(START[lang].length), lang, NOW, { alreadySo: true });
          assert.ok(next && !next.same, `${about}: ${idea} changes nothing`);
          const { about: its, code } = appOf(next, lang), seen = await tryApp({ code, about: its, lang, steps: [] });
          assert.ok(seen.ok && seen.screens[0]?.shapes, `${about}: ${idea}: ${seen.error}`);
        }
      }
    });
  }
}

test('nothing the app already has, in either language', () => {
  for (const lang of LANGS) {
    const after = (app) => all(app, lang).map((i) => i.slice(START[lang].length));
    assert.doesNotMatch(after(made('daily', 'Daily Checklist', { items: ['stretching', 'read a book'] })).join(), /stretch|reading|拉伸|阅读|閱讀/);
    assert.doesNotMatch(after(made('daily', '每日清单', { items: ['拉筋', '读书'] })).join(), /stretch|reading|拉伸|阅读|閱讀/);
    assert.doesNotMatch(after(made('picker', '抽签', { choices: ['寿司', '火锅'] })).join(), /sushi|寿司|壽司/);
  }
});

test('the example of the design, apps as they are made from a wish, and no idea for what is not such an app', () => {
  assert.equal(nextIdea(made('count', 'Push-Ups', { thing: 'push-ups', goal: 20 }), 'en', []), 'Try saying: make the goal 30');
  for (const [wish, lang] of [['counts my push-ups', 'en'], ['8 rounds of 40 seconds work and 20 seconds rest', 'en'], ['Christmas countdown', 'en'], ['俯卧撑计数器，目标一百二', 'zh']]) {
    assert.ok(nextIdea(recipeFor(wish, lang, NOW), lang, []), wish);
  }
  for (const not of [null, undefined, {}, { kind: 'other', fields: {} }, { kind: 'count' }, { kind: 'daily', fields: { name: 'x' } }]) assert.equal(nextIdea(not, 'en', []), '');
});
