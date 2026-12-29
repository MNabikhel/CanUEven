// A warning, a refusal, why something failed and what to do next: what the text screen says of these, the DISPLAY has to
// say too. Each check here looks at what is handed to the display (the shapes as they are painted, the texts of a drawn
// screen that no picture covers, or else the lines), never at screen().
import test from 'node:test';
import assert from 'node:assert/strict';

// A canvas that measures as pick.js guesses without one, and keeps the words that are painted.
let painted = [];
const context = new Proxy({ font: '10px x', canvas: null }, {
  get(it, key) {
    if (key in it) return it[key];
    if (key === 'measureText') return (s) => ({ width: (pixelsOf(s) * Number(/([\d.]+)px/.exec(it.font)[1])) / 17 });
    if (key === 'fillText') return (s) => painted.push(String(s));
    if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (key === 'getTransform') return () => ({ b: 0, e: 0 });
    return () => {};
  },
});
globalThis.Path2D = class { constructor() { return new Proxy(this, { get: () => () => {} }); } };
globalThis.document = { createElement: () => ({ getContext: () => context }) };

const { pixelsOf } = await import('../glasses/text.js');
const { paint } = await import('../glasses/paint.js');
const { makeTools } = await import('../glasses/index.js');
const { bandsEn } = await import('../features/sure/bands.mjs');

const NOW = Date.UTC(2026, 11, 21, 15, 24);

/** The tools of a page, and what the display got last, as one string of words. */
function page() {
  let got = null;
  const tools = makeTools({ now: () => NOW, draw: (text, full, picture, drawn) => { got = { text, picture, drawn }; } });
  const display = () => {
    painted = [];
    if (got.picture) { paint(context, got.picture.shapes); painted.push(got.picture.bottom); }
    else if (got.drawn) {
      painted.push(...got.drawn.texts.filter((t) => !t.under).map((t) => t.text));
      for (const p of got.drawn.pictures) { try { paint(context, JSON.parse(p.key)); } catch { /* bars and the like have no words */ } }
    } else painted.push(got.text);
    return painted.join(' ').replace(/\s+/g, '');
  };
  return { tools, display };
}
/** Every one of these is on the display, whole. */
function says(display, ...notices) {
  const shown = display();
  for (const notice of notices) assert.ok(shown.includes(notice.replace(/\s+/g, '')), `not on the display: "${notice}"\nit has: ${shown}`);
}

const NOTES = ['Sam did not answer, so check first.', 'Not all of your calendar could be read.', 'As of yesterday 9:00.', 'Only two weeks were looked at.', 'Four hours is the most it looks for.', 'Only your own calendar was looked at.'];

test('free times: why there are none and what to check stay whole', () => {
  const { tools, display } = page();
  tools.take({ kind: 'slots', slots: [], big: 'No free hour this week', under: 'Longest gap: 30 minutes, Thu 3:00 pm', notes: NOTES.join(' ') });
  says(display, 'No free hour this week', ...NOTES);
});

test('a brief: what did not answer stays whole', () => {
  const notes = 'To-do list did not answer. Notes and papers need the encrypted way. Not all of your calendar could be read. Sample: this is made up.';
  const { tools, display } = page();
  tools.take({ kind: 'brief', id: 'b', done: true, title: 'Priya', big: 'Connect your calendar, or say: remember that ...', under: '', notes, sub: '', live: '', on: '', items: [], rows: [], more: '' });
  says(display, 'Connect your calendar', 'To-do list did not answer.', 'the encrypted way.', 'could be read.', 'this is made up.');
});

test('a brief: what to do on the computer is not cut off either', () => {
  const big = 'Your calendar is switched off for questions. On the computer, switch it on under "What the assistant may use".';
  const { tools, display } = page();
  tools.take({ kind: 'brief', id: 'c', done: true, title: 'Next', big, under: '', notes: '', sub: '', live: '', on: '', items: [], rows: [], more: '' });
  says(display, 'On the computer, switch it on under', '"What the assistant may use".');
});

test('not connected: what to press on the computer stays whole, also for a long name', () => {
  const { tools, display } = page();
  const name = 'Atlassian Jira and Confluence for the whole company';
  tools.take({ kind: 'plug', ticket: 't', what: 'other', name, question: '' });
  says(display, `On the computer: Connectors, then ${name}, Connect.`);
});

test('a list: a line that was not there is named whole, beside the mark', () => {
  const { tools, display } = page();
  tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['milk', 'eggs'], mark: '(not from Work IQ)' });
  tools.take({ kind: 'list', do: 'change', off: ['chocolate biscuits'] });
  says(display, 'There is no chocolate biscuits on this list.', '(not from Work IQ)');
});

test('a quiz: why there are no new questions is said whole', async () => {
  let got = null;
  const why = 'LM Studio is taking a long time to start its server, and may still be starting. Wait a minute. If it does not start, open LM Studio, go to the Developer tab and switch the server on.';
  const tools = makeTools({ now: () => NOW, draw: (text, full, picture, drawn) => { got = { text, drawn }; }, post: async () => { throw new Error(why); } });
  tools.take({ kind: 'quiz', lang: 'en', title: 'Planets', about: 'planets', questions: [{ ask: 'Which is largest?', choices: ['Mars', 'Jupiter'], right: 1 }] });
  const quiz = () => got;
  const shown = () => [quiz().drawn ? [...quiz().drawn.texts.filter((t) => !t.under).map((t) => t.text), ...quiz().drawn.pictures.flatMap((p) => { painted = []; paint(context, JSON.parse(p.key)); return painted; })].join(' ') : quiz().text].join('').replace(/\s+/g, '');
  tools.down(); tools.tap(); tools.tap(); tools.tap();                                // answered, on to the menu, "New questions"
  await new Promise((r) => { setTimeout(r, 20); });
  says(shown, ...why.split(/(?<=\.) /));
});

/** The computer's own answer about clocks. */
const clocks = (asked) => ({ ...bandsEn(asked, { now: NOW, zone: 'Europe/London' }).zones, now: NOW, lang: 'en' });

test('clocks: "not now" is on the display', () => {
  const { tools, display } = page();
  tools.take(clocks('can I call Tokyo now'));
  says(display, 'Not now: Tokyo 12:24 am');
});

test('clocks: names that are not shown, and what to say instead', () => {
  const { tools, display } = page();
  tools.take(clocks('what time is it in Tokyo, Springfield and Australia'));
  says(display, 'Springfield can be many places: say which', 'Australia has several clocks: say a city');
});

test('clocks: that no hour suits is said, with what was looked for', () => {
  const { tools, display } = page();
  tools.take(clocks('when can I call London, Tokyo and Los Angeles'));
  says(display, 'No hour suits you and London, Tokyo and Los Angeles', '(8 am to 9 pm on every clock)');
});

test('the bands are still drawn where one line says all of it', () => {
  let got = null;
  const tools = makeTools({ now: () => NOW, draw: (text, full, picture, drawn) => { got = drawn; } });
  tools.take(clocks('what time is it in London, New York, Tokyo and Paris'));
  assert.ok(got?.pictures.length, 'one name left out fits on the top line');
  assert.ok(got.texts.some((t) => t.text === 'Three cities at most: left out Paris'));
});

test('where all fits, free times stay a picture', () => {
  let got = null;
  const tools = makeTools({ now: () => NOW, draw: (text, full, picture) => { got = picture; } });
  tools.take({ kind: 'slots', slots: [], big: 'No free hour this week', under: '', notes: 'Only your own calendar was looked at.' });
  assert.ok(got?.shapes.length);
});
