// The day on the first screen in the page itself (app.html): when it asks, what a lost connection leaves standing, what is
// old, and that every touch does what it did. The picture is checked in day.test.mjs; here the display shows its words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, html, mic, runPage } from './page.mjs';

// It is about noon where these checks run, whatever the hour: late in the evening "in two hours" is another day, and rightly not shown.
const west = new Date().getUTCHours() - 12; process.env.TZ = `Etc/GMT${west < 0 ? west : `+${west}`}`;

// It is about noon where these checks run, whatever the hour: late in the evening "in two hours" is another day, and rightly not shown.
const west = new Date().getUTCHours() - 12; process.env.TZ = `Etc/GMT${west < 0 ? west : `+${west}`}`;

const MIN = 60000, HEALTH = { ok: true, llm: { ok: true, model: 'x', cloud: false }, stt: { ok: true }, workIq: { on: false } };
const TIMER = { kind: 'timer', do: 'start', seconds: 1500, label: 'tea', lang: 'en' };
/** What the computer answers: a meeting that begins so many minutes from now, and what else is given. */
const day = (inMinutes, more = {}) => { const now = Date.now(), start = Math.floor(now / MIN) * MIN + inMinutes * MIN; return { pieces: [{ kind: 'meeting', title: 'Budget review', start, end: start + 30 * MIN, where: 'Room 4', from: 'work' }], calendars: [{ id: 'work', readAt: now }], now, missing: [], ...more }; };
const run = (steps, more = {}) => runPage({ health: [{ say: HEALTH }], beatMs: 100, recheckMs: 100, do: { day: day(40) }, steps, ...more });
const asks = (r) => r.fetches.filter((f) => f.route === 'do/day').length;

test('the page asks for the day once it is ready, and the first screen says what is next without a touch', async () => {
  const r = await run(async (page) => { await page.until('the day', () => /Budget review, Room 4/.test(page.last())); await page.wait(1300); });
  assert.match(drawn(r).at(-1), /^(?:40|39) min\n\d+:\d\d(?: [AP]M)? {2}Budget review, Room 4\n\nLocal AI ready\.\nTap to talk\.$/);
  assert.equal(asks(r), 1, 'not again within five minutes'); assert.deepEqual(mic(r), []);
  const none = await run(async (page) => { await page.until('ready', () => page.drawn().length > 0); await page.wait(1300); }, { do: { day: { pieces: [], calendars: [], now: 1, missing: [] } } });
  assert.deepEqual(drawn(none), ['Local AI ready.\nTap to talk.'], 'with nothing known it is as it was');
  const old = await run(async (page) => { await page.until('ready', () => page.drawn().length > 0); await page.wait(1300); }, { do: {} });
  assert.deepEqual(drawn(old), ['Local AI ready.\nTap to talk.'], 'and so with a computer that does not know the question');
});

test('it asks again after five minutes, on a new date, and when a reminder was set', async () => {
  const r = await run(async (page) => {
    const real = Date.now.bind(Date); let later = 0; Date.now = () => real() + later;
    await page.until('the day', () => /Budget/.test(page.last())); later = 4 * 60000; await page.wait(1200);
    if (page.sent('do/day') !== 1) throw new Error('too soon');
    later = 5.1 * 60000; await page.until('asked again', () => page.sent('do/day') === 2);
    await page.wait(1200); if (page.sent('do/day') !== 2) throw new Error('more than once');
    page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap();
    await page.until('the question', () => /Set this reminder/.test(page.last())); await page.wait(700); page.tap();
    await page.until('set', () => page.sent('do/reminders-yes') === 1); await page.until('asked once more', () => page.sent('do/day') === 3);
  }, { tool: { kind: 'reminders', do: 'set', id: 'a', text: 'Call Sam', lang: 'en' }, do: { day: day(40), 'reminders-yes': { ok: true } } });
  assert.equal(asks(r), 3);
});

const startTimer = "page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap(); await page.until('the timer', () => /^Tea/.test(page.last())); page.doubleTap();";
test('a reminder that was taken back by voice is gone from the first screen with the answer', async () => {
  await run(async (page) => {
    await page.until('the reminder', () => /Call Sam/.test(page.last()));
    page.opts.do.day = { pieces: [], calendars: [], now: Date.now(), missing: [] };           // the computer has taken it back, said in the answer
    page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap();
    await page.until('the answer', () => page.sent('do/day') === 2); await page.wait(600); page.doubleTap();
    await page.until('the first screen', () => /ready/.test(page.last())); if (/Call Sam/.test(page.last())) throw new Error(page.last());
  }, { do: { day: { pieces: [{ kind: 'reminder', title: 'Call Sam', start: Date.now() + 120 * MIN, from: 'reminders' }], calendars: [], now: Date.now(), missing: [] } } });
});

const SAM = (mark, inMinutes = 20) => ({ pieces: mark === 'none' ? [] : [{ kind: 'reminder', title: 'Call Sam', start: Math.floor(Date.now() / MIN) * MIN + inMinutes * MIN, from: 'reminders' }], calendars: [], now: Date.now(), missing: [], mark });
test('a reminder set or removed on the computer is there, or gone, at the next look for what is due, and nothing is asked for in vain', async () => {
  // the glasses' own part looks every ten seconds, by the real clock
  await Promise.all([['none', '1.5'], ['1.5', 'none']].map(([from, to]) => run(async (page) => {
    const { then, there } = page.opts, stands = () => /ready/.test(page.last()) && /Call Sam/.test(page.last());
    await page.until('the first screen', () => /ready/.test(page.last()) && stands() !== there); await page.until('a first look', () => page.sent('do/reminders-due') === 1); await page.wait(300);
    if (page.sent('do/day') !== 1) throw new Error('asked again though nothing changed');
    page.opts.do = then; await page.wait(9500); await page.until('what was changed', () => stands() === there);
    await page.wait(300); if (page.sent('do/day') !== 2) throw new Error('asked more than once');
  }, { do: { day: SAM(from), 'reminders-due': { due: [], mark: from } }, then: { day: SAM(to), 'reminders-due': { due: [], mark: to } }, there: to !== 'none' })));
});

test('CanUEven was started again: the page hears it at the next look for what is due, and leaves its copy of the timers again, once', async () => {
  await run(async (page) => {
    await page.until('a first look', () => page.sent('do/reminders-due') === 1); await page.until('the page is known', () => page.sent('do/carried-take') === 1);
    page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap(); await page.until('the timer', () => /^Tea/.test(page.last()));
    await page.wait(2500); const before = page.sent('do/carried'); if (!before) throw new Error('no copy was left');
    page.opts.do['reminders-due'] = { due: [], run: 'b' }; await page.wait(7500); await page.until('a second look', () => page.sent('do/reminders-due') === 2);
    await page.wait(2500); if (page.sent('do/carried') !== before + 1) throw new Error(`${page.sent('do/carried') - before} times`);
  }, { tool: TIMER, do: { day: day(40), 'reminders-due': { due: [], run: 'a' }, 'carried-take': { opened: 1, ago: 0, n: 0, kept: null }, carried: { ok: true, opened: 1 } } });
});

test('with a card taken along, a list leaves the next reminder on the first screen, and a swipe down opens the list', async () => {
  const cards = { mark: 'm1', lang: 'en', left: 3600000, cards: [{ id: 'c1', text: 'B2.14', asText: false, shown: true }] };
  await run(async (page) => {
    await page.until('the reminder and the card', () => /Call Sam/.test(page.last()) && /With you: 1/.test(page.last())); page.opts.sent = undefined;
    page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap(); await page.until('the list', () => /milk/i.test(page.last())); page.doubleTap();
    await page.until('the first screen', () => /ready/.test(page.last())); const text = page.last();
    if (!/Call Sam/.test(text) || !/List: 1 left/.test(text) || /With you/.test(text)) throw new Error(text);
    await page.wait(700); page.swipeDown(); await page.until('the list is open', () => /milk/i.test(page.last()) && !/Call Sam/.test(page.last()));
  }, { sent: { along: cards }, do: { day: SAM('1.5') }, tool: { kind: 'list', do: 'add', title: 'Shopping', items: ['Milk'], lang: 'en' } });
});

test('the connection is lost in the middle: the day and the timer stay, a swipe down opens the line, a tap records nothing', async () => {
  const r = await run(`async (page) => {
    await page.until('the day', () => /Budget/.test(page.last())); ${startTimer}
    await page.until('the line', () => /Tea: up at/.test(page.last()) && /ready/.test(page.last())); page.opts.health = [{ down: true }];
    await page.until('lost', () => /No connection to the computer/.test(page.last()));
    if (!/Budget review/.test(page.last()) || !/Tea: up at/.test(page.last()) || /ready|Tap to talk/.test(page.last())) throw new Error(page.last());
    if (page.screen().bottom !== 'Down: open') throw new Error(page.screen().bottom);
    const count = page.drawn().length; await page.wait(1500); if (page.drawn().length > count + 1) throw new Error('drawn again and again');
    page.swipeDown(); await page.until('the timer is open', () => /^Tea/.test(page.last()) && !/Budget/.test(page.last()));
    const left = page.last(); await page.wait(6000); if (page.last() === left) throw new Error('the timer stands still');
    page.doubleTap(); await page.until('back', () => /No connection to the computer/.test(page.last()));
    page.tap(); await page.until('nothing recorded', () => /reach the computer[^]*Nothing was recorded/.test(page.last())); page.doubleTap(); await page.until('back again', () => /No connection to the computer/.test(page.last()));
    page.opts.health = [{ say: ${JSON.stringify(HEALTH)} }]; await page.until('there again', () => /Local AI ready/.test(page.last()) && /Budget/.test(page.last())); await page.until('asked at once', () => page.sent('do/day') === 2);
    page.doubleTap(); await page.until('asked to leave', () => page.calls('shutDownPageContainer').length === 1); }`, { tool: TIMER });
  assert.equal(mic(r).filter(Boolean).length, 1, 'only for the timer');
});

test('no AI is chosen: the day, the timer and the cards stay with a word about the AI, a swipe down opens the line, a tap listens', async () => {
  const NONE = { ok: false, llm: { ok: false, code: 'no model', error: 'No AI is chosen yet. Open Home and choose where the answers come from.', none: { zh: '还没有选择 AI。请打开“主页”，选择由谁来回答。' } }, stt: { ok: true }, workIq: { on: false } };
  const cards = { mark: 'm1', lang: 'en', left: 3600000, cards: [{ id: 'c1', text: 'B2.14', asText: false, shown: true }] };
  const r = await run(`async (page) => { const noAi = /No AI yet\\. Choose one in CanUEven on the computer\\./;
    await page.until('the day', () => /Budget/.test(page.last()) && noAi.test(page.last())); if (/Not ready|Tap to talk/.test(page.last())) throw new Error(page.last()); ${startTimer}
    await page.until('the line', () => /Tea: up at/.test(page.last()) && noAi.test(page.last()));
    if (page.screen().bottom !== 'Tap: talk   Down: open') throw new Error(page.screen().bottom);
    const count = page.drawn().length; await page.wait(1500); if (page.drawn().length > count + 1) throw new Error('drawn again and again');
    page.swipeDown(); await page.until('the timer is open', () => /^Tea/.test(page.last()) && !/Budget/.test(page.last()));
    page.doubleTap(); await page.until('back', () => /Budget/.test(page.last()) && noAi.test(page.last()));
    page.opts.health = [{ down: true }]; await page.until('lost', () => /No connection to the computer/.test(page.last()) && !noAi.test(page.last()));
    page.opts.health = [{ say: ${JSON.stringify(NONE)} }]; await page.until('there again', () => noAi.test(page.last()));
    page.opts.health = [{ say: ${JSON.stringify(HEALTH)} }]; await page.until('chosen', () => /Local AI ready/.test(page.last()) && /Budget/.test(page.last()) && !noAi.test(page.last())); }`, { health: [{ say: NONE }], tool: TIMER });
  assert.ok(mic(r).includes(true));
  // only a card, and nothing of the day: it stands there too, and what it opens
  await run(async (page) => {
    await page.until('the card', () => /With you: 1/.test(page.last()) && /No AI yet/.test(page.last())); await page.wait(700); page.swipeDown();
    await page.until('the card is open', () => /B2\.14/.test(page.last())); page.doubleTap(); await page.until('back', () => /With you: 1/.test(page.last()) && /No AI yet/.test(page.last()));
  }, { health: [{ say: NONE }], sent: { along: cards }, do: {} });
  // nothing of its own: the word about the AI alone (more in no-ai-glasses.test.mjs); when nothing can be heard either, the reason
  const bare = await run(async (page) => { await page.until('no AI', () => /^No AI yet/.test(page.last())); await page.wait(1300); }, { health: [{ say: NONE }], do: {} });
  assert.deepEqual(drawn(bare), ['No AI yet. Choose one in CanUEven on the computer.']);
  const deaf = await run(async (page) => { await page.until('not ready', () => /^Not ready: /.test(page.last())); await page.wait(1300); }, { health: [{ say: { ...NONE, stt: { ok: false, error: 'Made up.' } } }] });
  assert.doesNotMatch(drawn(deaf).join('\n'), /Budget|No AI yet/);
});

test('with nothing worth keeping "Not ready" is what it was; the day stays when only the AI goes away, and a swipe down opens the apps', async () => {
  const gone = await run(async (page) => { await page.until('ready', () => page.drawn().length > 0); page.opts.health = [{ down: true }]; await page.until('not ready', () => /^Not ready: Can't reach the computer\./.test(page.last())); await page.wait(200); page.swipeDown(); await page.wait(200); if (!/^Not ready/.test(page.last())) throw new Error(page.last()); }, { do: {} });
  assert.doesNotMatch(drawn(gone).join('\n'), /No connection/);
  const bare = await run(async (page) => { await page.until('ready', () => page.drawn().length > 0); page.opts.health = [{ notRunning: true }]; await page.until('not ready', () => /^Not ready: LM Studio is not running\./.test(page.last())); await page.wait(1300); }, { do: {} });
  assert.match(drawn(bare).at(-1), /^Not ready: LM Studio/);
  const silent = { ...HEALTH, ok: false, llm: { ok: false, cloud: true, code: 'unreachable', error: 'Made up.' } };
  for (const [now, bottom] of [[{ notRunning: true }, 'Tap: talk   Down: apps'], [{ say: silent }, 'Down: apps']]) {
    const r = await run(async (page) => {
      await page.until('the day', () => /Budget/.test(page.last())); page.opts.health = [page.opts.now]; await page.until('the word about it', () => /Budget[^]*The AI is not ready\. CanUEven on the computer says why\.$/.test(page.last()));
      if (page.screen().bottom !== page.opts.bottom) throw new Error(page.screen().bottom); await page.wait(1300); page.swipeDown(); await page.until('asked for the apps', () => page.fetched('ask-text'));
    }, { now, bottom });
    assert.doesNotMatch(drawn(r).join('\n'), /Not ready/); assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask')).map((f) => JSON.parse(f.body).text), ['show my apps']);
  }
});

test('what is old is marked after a quarter of an hour and gone after an hour; a calendar that does not answer leaves what it said', async () => {
  await run(async (page) => {
    const real = Date.now.bind(Date); let later = 0; Date.now = () => real() + later;
    await page.until('the day', () => /Budget/.test(page.last())); page.opts.health = [{ down: true }]; await page.until('lost', () => /No connection/.test(page.last()));
    if (/as of/.test(page.last())) throw new Error('not old yet'); later = 16 * 60000; await page.until('marked', () => /as of \d+:\d\d/.test(page.last()) && /Budget/.test(page.last()));
    later = 61 * 60000; await page.until('gone', () => /^Not ready: Can't reach/.test(page.last()));
  }, { do: { day: day(130) } });
  await run(async (page) => {
    const real = Date.now.bind(Date); let later = 0; Date.now = () => real() + later;
    await page.until('the day', () => /Budget/.test(page.last())); page.opts.do.day = { pieces: [], calendars: [], now: 5, missing: ['work'] };
    later = 6 * 60000; await page.until('asked again', () => page.sent('do/day') === 2); await page.wait(1200); if (!/Budget/.test(page.last())) throw new Error(page.last());
    page.opts.do.day = { pieces: [], calendars: [], now: 5, missing: [] };                  // switched off: gone at once
    later = 12 * 60000; await page.until('hidden', () => page.last() === 'Local AI ready.\nTap to talk.');
  });
});

test('a calendar that is silent from the start is asked for again soon, and said; one that was taken away goes, though another is silent', async () => {
  await run(async (page) => {
    const real = Date.now.bind(Date); let later = 0; Date.now = () => real() + later;
    await page.until('said', () => page.last() === 'A calendar did not answer\n\nLocal AI ready.\nTap to talk.');
    for (const n of [2, 3, 4]) { later += 21000; await page.until('asked again soon', () => page.sent('do/day') === n); }
    later += 21000; await page.wait(1300); if (page.sent('do/day') !== 4) throw new Error('for ever'); later += 5 * 60000; await page.until('and then every five minutes', () => page.sent('do/day') === 5);
  }, { do: { day: { pieces: [], calendars: [], now: 1, missing: ['work'] } } });
  await run(async (page) => {
    const real = Date.now.bind(Date); let later = 0; Date.now = () => real() + later;
    await page.until('the day', () => /Budget/.test(page.last())); page.opts.do.day = { pieces: [], calendars: [], now: 1, missing: ['home'] }; later = 5.1 * 60000;
    await page.until('gone', () => !/Budget/.test(page.last()) && /did not answer/.test(page.last()));
  });
});

test('the picture goes to the glasses, and no other one follows within the same minute', async () => {
  const r = await run(async (page) => {
    const start = Math.floor(Date.now() / 60000) * 60000 + 5000, real = performance.now.bind(performance), from = real(); Date.now = () => start + real() - from;      // five seconds past a whole minute
    await page.until('a picture', () => page.calls('updateImageRawData').length > 0); await page.wait(1500);
    globalThis.count = page.calls('updateImageRawData').length; await page.wait(3000);
    if (page.calls('updateImageRawData').length !== globalThis.count) throw new Error('drawn again');
    if (!/Budget review/.test(document.getElementById('lens').textContent)) throw new Error(document.getElementById('lens').textContent);
  }, { paints: true, beatMs: 30000 });
  assert.equal(asks(r), 1);
});

test('the computer goes to sleep during a question: "still working" is not said of it, and is again once it answers', async () => {
  await run(`async (page) => {
    const foot = () => page.screen().bottom;
    await page.until('the day', () => /Budget/.test(page.last())); page.opts.ask = 'hang';
    page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap(); await page.until('thinking', () => /Thinking/.test(page.last()));
    await page.wait(1200);                                      // the page counts in seconds: the first one is over
    const real = performance.now.bind(performance); performance.now = () => real() + 9000;
    await page.until('it takes long', () => /^still working, \\d+ s {3}Tap: stop$/.test(foot()));
    page.opts.health = [{ down: true }]; await page.until('no connection', () => /^No connection to the computer\\. {3}Tap: stop$/.test(foot()));
    page.opts.health = [{ say: ${JSON.stringify(HEALTH)} }]; await page.until('there again', () => /^still working/.test(foot()));
    page.tap(); await page.until('stopped', () => /Stopped/.test(page.last()));
  }`);
});

test('a question that no computer answers: "No connection" within 20 seconds, whether packets vanish or are refused; the question waits on and is sent once', async () => {
  const [, there, look] = html.match(/THERE_MS = (\d+), LOOK_MS = (\d+);/).map(Number);
  assert.ok(there >= 10000 && there + look < 20000, `told after ${there + look} ms, and a computer that is only slow has ${there} ms to say that it is there`);
  for (const gone of ['silent', 'refuse']) {
    await run(`async (page) => {
      const foot = () => page.screen().bottom, model = () => document.getElementById('c-llm').textContent, looks = () => page.sent('do/seen');
      await page.until('the day', () => /Budget/.test(page.last()));
      page.opts.asks = [[[{ heard: 'why', lang: 'en', turn: 't1' }, 50], [{ done: true, heard: 'why', reply: 'Because of the air.', lang: 'en', turn: 't1' }, 5000]]];
      page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap(); await page.until('thinking', () => /Thinking/.test(page.last()));
      await page.wait(1200);
      const real = performance.now.bind(performance); performance.now = () => real() + 9000;
      await page.until('it takes long', () => /^still working, \\d+ s {3}Tap: stop$/.test(foot()));
      page.opts.gone = ${JSON.stringify(gone)}; const from = looks();
      await page.until('no connection', () => /^No connection to the computer\\. {3}Tap: stop$/.test(foot())); const n = looks() - from; if (n > 12) throw new Error('a storm of ' + n);
      if (!/^Can't reach the computer\\./.test(model())) throw new Error('the phone does not say why: ' + model());
      delete page.opts.gone; await page.until('there again', () => /^still working/.test(foot()));
      await page.until('the phone takes it back', () => model() === 'Model: x');
      await page.until('the answer by itself', () => page.screen().main === 'Because of the air.');
      if (page.asked().length !== 1) throw new Error('sent ' + page.asked().length + ' times');
      const after = looks(); await page.wait(500); if (looks() !== after) throw new Error('it goes on asking after the answer');
    }`, { lookMs: 100, thereMs: 300, beatMs: 30000 });
  }
});

test('a computer that is only slow to say that it is there is not said to be gone', async () => {
  await run(`async (page) => {
    await page.until('the day', () => /Budget/.test(page.last())); page.opts.ask = 'hang'; page.opts.seenDelayMs = 300;
    page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap(); await page.until('thinking', () => /Thinking/.test(page.last()));
    await page.wait(1200);
    const real = performance.now.bind(performance); performance.now = () => real() + 9000;
    await page.until('it takes long', () => /^still working/.test(page.screen().bottom)); const n = page.sent('do/seen');
    for (let i = 0; i < 25; i++) { await page.wait(100); if (!/^still working/.test(page.screen().bottom)) throw new Error(page.screen().bottom); }
    if (page.sent('do/seen') < n + 3) throw new Error('nobody looked');
    page.tap(); await page.until('stopped', () => /Stopped/.test(page.last()));
  }`, { lookMs: 100, thereMs: 900, beatMs: 30000 });
});

test('the glasses hear that the computer is gone when the look at it is over, not after a second one; also on a phone that knows no time limits', async () => {
  for (const old of [false, true]) await run(`async (page) => {
    await page.until('the day', () => /Budget/.test(page.last())); ${old ? 'AbortSignal.timeout = undefined;' : ''}
    page.opts.gone = 'silent'; page.opts.health = [{ silent: true }]; const since = performance.now();
    await page.until('no connection', () => /No connection/.test(JSON.stringify(page.screen()) + document.getElementById('lens').textContent));
    if (performance.now() - since > 2500) throw new Error('after ' + (performance.now() - since) + ' ms');
  }`, { healthMs: 300, thereMs: 4000, beatMs: 200 });
});

test('the next question after "No connection" does not begin with "still working"', async () => {
  await run(`async (page) => {
    const foot = () => page.screen().bottom, ask = async () => { page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap(); await page.until('thinking', () => /Thinking/.test(page.last())); await page.wait(1200); };
    const real = performance.now.bind(performance); let ahead = 0; performance.now = () => real() + ahead;
    await page.until('the day', () => /Budget/.test(page.last())); Object.assign(page.opts, { ask: 'hang', gone: 'silent' });
    await ask(); ahead += 9000; await page.until('no connection', () => /^No connection to the computer/.test(foot()));
    page.tap(); await page.until('stopped', () => /Stopped/.test(page.last())); await ask(); ahead += 9000;
    await page.until('a word about it', () => /^(?:still working|No connection)/.test(foot())); if (!/^No connection/.test(foot())) throw new Error(foot());
  }`, { lookMs: 100, thereMs: 3000, beatMs: 30000 });
});

test('the phone says the same as the glasses: out of reach when nothing comes back, "took too long" only of a computer that is there', async () => {
  const GONE = "Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi?", SLOW = 'The computer took too long to answer. It may still be loading the model.';
  for (const [gone, want] of [['silent', GONE], [undefined, SLOW]]) {
    const r = await run(`async (page) => {
      await page.until('the day', () => /Budget/.test(page.last())); page.opts.gone = ${JSON.stringify(gone)}; page.opts.health = [{ silent: true }];
      const line = () => document.getElementById('c-llm').textContent; await page.until('a reason', () => !/^Model: /.test(line())); await page.wait(700);
      const said = new Set(); for (let i = 0; i < 65; i++) { await page.wait(20); said.add(line()); } console.log('[app]', 'SAID ' + [...said].join(' | '));
    }`, { healthMs: 200, thereMs: 300, beatMs: 600 });
    assert.deepEqual(r.logs.filter((l) => /^SAID /.test(l[1])).map((l) => l[1].slice(5)), [want], 'and it stays the same with every look');
  }
  // the time for the question itself is over, and nothing had come from the computer for a while: before its first word, and after it had heard the question
  const heard = [[{ heard: 'why', lang: 'en', turn: 't1' }, 0], [{ done: true }, 60000]];
  for (const [more, want] of [[{ ask: 'hang', gone: 'silent' }, /^No connection\.\nTap to try again\.$/], [{ asks: [heard], gone: 'silent' }, /^Can't reach the computer\. It may have been done: look before you say it again\.\nTap to talk\.$/], [{ ask: 'hang' }, /^The computer took too long to answer\./]]) {
    const r = await run(async (page) => {
      await page.until('the day', () => /Budget/.test(page.last())); Object.assign(page.opts, page.opts.then);
      page.tap(); await page.until('listening', () => /Listening/.test(page.last())); page.audio([1]); page.tap();
      await page.until('the end', () => /Tap to (?:try again|talk)\.$/.test(page.last()) && !/Budget/.test(page.last()));
    }, { then: more, askMs: 1500, lookMs: 100, thereMs: 300, beatMs: 30000 });
    assert.match(drawn(r).at(-1), want);
  }
});
