// The speech model mishears some short sentences ("ad vitamins", "add around", "no gold"; measured with synthetic
// voices, nobody real). The hints now use wordings it hears well, and while such an app is on the display the
// near misses are understood, as the whole sentence only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';
import { nextIdea, nearMiss } from '../builder/next.mjs';

const recipe = (kind, fields) => ({ kind, fields: { name: 'X', ...fields } });
const COUNT = recipe('count', { thing: 'push-ups', goal: 20 }), ROUNDS = recipe('rounds', { work: 40, rest: 20, rounds: 8 }),
  DAILY = recipe('daily', { items: ['yoga'] }), FOOD = recipe('picker', { choices: ['tacos', 'soup'] });

test('the hints use the wordings that are heard well', () => {
  assert.equal(nextIdea(COUNT, 'en'), 'Try saying: make the goal 30');
  assert.equal(nextIdea(COUNT, 'en', ['Try saying: make the goal 30']), 'Try saying: no target');
  assert.equal(nextIdea(ROUNDS, 'en'), 'Try saying: one more round');
  assert.equal(nextIdea(DAILY, 'en'), 'Try saying: also add stretching');
  assert.equal(nextIdea(FOOD, 'en'), 'Try saying: also add sushi');
});
test('a near miss is mended for its own kind of app and its own suggestions, and as a whole sentence only', () => {
  for (const [app, heard, want] of [[DAILY, 'Ad vitamins.', 'add vitamins'], [DAILY, 'advitamins', 'add vitamins'], [DAILY, 'ed reading', 'add reading'], [FOOD, 'ad pizza', 'add pizza'],
    [ROUNDS, 'add around', 'add a round'], [COUNT, 'no gold', 'no goal'], [COUNT, 'No golds.', 'no goal'], [COUNT, 'no targets', 'no goal']]) assert.equal(nearMiss(app, heard), want, heard);
  for (const [app, heard] of [[DAILY, 'ad nauseam'], [DAILY, 'ad pizza'], [DAILY, 'ed sheeran'], [DAILY, 'is that an ad for vitamins'], [FOOD, 'ad vitamins'], [ROUNDS, 'add around five'], [ROUNDS, 'no gold'],
    [COUNT, 'there is no gold left'], [COUNT, 'add around'], [{ kind: 'other', fields: {} }, 'no gold'], [undefined, 'no gold']]) assert.equal(nearMiss(app, heard), '', heard);
});
for (const [wish, open, said] of [
  ['Make me an app that counts my push-ups, goal twenty.', 'Push-Ups', [['make the goal 40', /of 40/], ['no gold', /^(?![^]* of \d)/]]],
  ['Make me an app with eight rounds of 40 seconds work and 20 seconds rest.', '', [['one more round', /9/], ['add around', /10/]]],
  ['Make me an app to tick off yoga every day.', '', [['also add reading', /of 2 done/], ['ad vitamins', /of 3 done/]]],
  ['Make me an app that picks one: tacos or soup.', '', [['ad pizza', /pizza/i]]],
]) {
  test(`at the glasses: ${said.map((x) => `"${x[0]}"`).join(', ')}`, { timeout: 90000 }, async (t) => {
    const g = await together();
    t.after(() => g.close());
    await g.say(wish);
    const made = (await g.call('pc/own-apps')).apps.filter((a) => !a.included).at(-1);
    for (const [text, shows] of said) {
      const r = await g.say(text);
      assert.match(String(r.reply), /is changed/, `${text}: ${r.reply}`);
      assert.match(r.screen, shows, text);
    }
    assert.equal(g.builds(), 0, 'no model was asked');
    // away from the app the same words are ordinary
    await g.doubleTap(); await g.say('why is the sky blue'); await g.doubleTap();
    for (const [text] of said.filter((x) => /^(?:ad|no gold|add around)/.test(x[0]))) assert.doesNotMatch(String((await g.say(text)).reply), /is changed/, `${text}, with no app (${made.name}) on the display`);

  });
}
