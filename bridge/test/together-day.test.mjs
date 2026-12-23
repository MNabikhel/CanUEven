// The minute of film in docs/lanes/build-with-me.md, said sentence by sentence, with the model on this computer
// and with a cloud one. Every step is tried, so one run names all that is not there yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together, reply } from './fixtures/together.mjs';

async function story(cloud) {
  const g = await together({ cloud }), wrong = [];
  const see = (step, ok, screen = g.screen()) => { if (!ok) wrong.push(`${step}\n    ${String(screen).replace(/\n+/g, ' | ').slice(0, 220)}`); };
  const flat = (s) => String(s).replace(/\s*\n\s*/g, ' ');
  let r = await g.say('Let\'s make an app together.');
  // (waited for by their words: a slow machine answers later than a fixed moment)
  see('1 the opener asks what the app should do', await g.shows(/What should the app do\?|What should\s+the app do\?/));
  r = await g.say('Count my push-ups, goal twenty.');
  see('2 the app is there at once', await g.shows(/0 of 20 today/));
  // without the opener the rest is still tried: the wish is said in full
  if (!/0 of 20 today/.test(flat(g.screen()))) { await g.say('Make me an app that counts my push-ups, goal twenty.'); await g.shows(/0 of 20 today/); }
  see('2 nothing was sent to build it', g.builds() === 0, `builds: ${g.builds()}`);
  await g.tap(); await g.tap();
  see('3 two taps count two', /2 of 20 today/.test(flat(g.screen())));
  r = await g.say('Goal thirty.');
  see('4 goal thirty at once', /2 of 30 today/.test(flat(r.screen)), r.screen);
  r = await g.say('Can you show how many days in a row?');
  const card = flat(r.screen);
  if (cloud) {
    see('5 the card names the company before anything leaves', /Send to OpenAI/.test(card) && /days in a row/.test(card) && /until you close it/i.test(card), r.screen);
    see('5 nothing has left before the tap', g.builds('cloud') === 0, `cloud builds: ${g.builds('cloud')}`);
  } else see('5 a card asks, with the app\'s name', /For your app Push-Ups\?/.test(card) && /Double tap: just answer/.test(card), r.screen);
  g.answers.push(reply('Push-Ups', 'days in a row', 'cheer at the goal'));
  await g.tap();
  see('6 the screen says it is being changed', await g.shows(/Changing your app|is changed/));
  see('6 ready, with the idea', await g.shows(/Idea: cheer at the goal/) && /Down: try the idea/.test(flat(g.screen())));
  await g.tap();
  const before = g.builds();
  g.answers.push('SAY: It could show your best day, or count sit-ups too.\nNEXT: show my best day');
  r = await g.say('What else could it do?');
  // on this computer a card asks; with a company the yes that was given covers a question that speaks of the app
  if (!cloud) {
    see('7 a card asks', /For your app Push-Ups\?/.test(flat(r.screen)), r.screen);
    see('7 nothing has left before the tap', g.builds() === before, `builds: ${g.builds()} after ${before}`);
    await g.tap();
  } else see('7 the one tap covers it: no second card', !/Send to OpenAI for/.test(flat(r.screen)), r.screen);
  see('7 words come back, not a new version', await g.shows(/best day, or count sit-ups/) && /Idea: show my best day/.test(flat(g.screen())));
  see('7 one request, after the yes', g.builds() === before + 1, `builds: ${g.builds()} after ${before}`);
  // as in the film: said with the words still on the display
  r = await g.say('Undo that.');
  see('8 undone, with the way back', /as it was before the last change/.test(flat(`${r.reply} ${r.screen}`)) && /redo that/.test(flat(`${r.reply} ${r.screen}`)), r.screen);
  r = await g.say('Redo that.');
  see('8 put back', /has the change again/.test(flat(`${r.reply} ${r.screen}`)), r.screen);
  if (cloud) {
    const n = g.builds('cloud');
    g.answers.push(reply('Push-Ups', 'best day'));
    r = await g.say('Show my best day on the screen with a bigger number.');
    see('the one tap covers a change that speaks of the app: no second card', !/Send to OpenAI/.test(flat(r.screen)), r.screen);
    see('and it is built', await g.shows(/is ready|is changed|Idea:|best day/) && g.builds('cloud') === n + 1, `cloud builds: ${g.builds('cloud')} after ${n}`);
    await g.shows(/is ready|is changed|best day/);
  }
  r = await g.say('That\'s it.');
  see('9 kept, with how to open it', /Kept\./.test(flat(r.screen)) && /open Push-Ups/.test(flat(r.screen)), r.screen);
  if (cloud) {
    const n = g.builds('cloud');
    r = await g.say('Make the numbers bigger.');
    see('after "that\'s it" the next change asks again, and sends nothing', /Send to OpenAI/.test(flat(r.screen)) && g.builds('cloud') === n, r.screen);
  }
  await g.close();
  return wrong;
}

test('the story, with the model on this computer', { timeout: 120000 }, async () => {
  assert.deepEqual(await story(false), []);
});
test('the story, with a cloud model: a named card before anything leaves', { timeout: 120000 }, async () => {
  assert.deepEqual(await story(true), []);
});
