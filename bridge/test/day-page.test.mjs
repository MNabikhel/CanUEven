// The day on the first screen in the page itself (app.html): when it asks, what a lost connection leaves standing, what is
// old, and that every touch does what it did. The picture is checked in day.test.mjs; here the display shows its words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, mic, runPage } from './page.mjs';
import { ZH } from '../glasses/phone.js';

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

test('with nothing worth keeping, and for every other reason, "Not ready" is what it was', async () => {
  const gone = await run(async (page) => { await page.until('ready', () => page.drawn().length > 0); page.opts.health = [{ down: true }]; await page.until('not ready', () => /^Not ready: Can't reach the computer\./.test(page.last())); await page.wait(200); page.swipeDown(); await page.wait(200); if (!/^Not ready/.test(page.last())) throw new Error(page.last()); }, { do: {} });
  assert.doesNotMatch(drawn(gone).join('\n'), /No connection/);
  const model = await run(async (page) => { await page.until('the day', () => /Budget/.test(page.last())); page.opts.health = [{ notRunning: true }]; await page.until('not ready', () => /^Not ready: LM Studio is not running\./.test(page.last())); await page.wait(1300); if (/Budget/.test(page.last())) throw new Error(page.last()); });
  assert.match(drawn(model).at(-1), /^Not ready: LM Studio/);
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

// ---- a computer that sleeps answers nothing at all, and one that is busy still answers the page's own small request (look, app.html) ----
const ASLEEP = 'The computer does not answer. It may be asleep: wake it up. If an answer still comes, it is shown here.';
/** The page with a computer that a step can put to sleep: page.opts.asleep, then no request gets an answer until it is awake. lateMs: how long the small request takes. */
const sleeper = (steps, more = {}) => run(`async (page) => {
  const real = globalThis.fetch, foot = () => page.screen().bottom, status = () => document.getElementById('st').textContent;
  const aborted = (init) => new Promise((_, no) => init?.signal?.addEventListener('abort', () => no(new DOMException('This operation was aborted', 'AbortError'))));
  globalThis.fetch = async (route, init) => {
    if (page.opts.asleep || (String(route) === 'health' && page.opts.slowHealth)) await Promise.race([aborted(init), (async () => { while (page.opts.asleep || page.opts.slowHealth) await page.wait(100); })()]);
    if (String(route) === 'do/seen' && page.opts.lateMs) await Promise.race([aborted(init), page.wait(page.opts.lateMs)]);
    if (String(route) !== 'do/seen') return real(route, init);
    page.all.push({ method: 'looked', data: {} }); return new Response('{}');
  };
  const watch = async (seconds) => { for (let i = 0; i < seconds * 4; i++) { await page.wait(250); for (const said of [foot(), status()]) if (/asleep|No connection|睡眠/.test(said)) return { at: i / 4, foot: foot(), status: status() }; } return null; };
  const speak = async () => { page.tap(); await page.until('listening', () => /Listening|正在听/.test(page.last())); page.audio([1]); page.tap(); await page.until('thinking', () => /Thinking|正在想/.test(page.last())); };
  await page.until('the day', () => /Budget/.test(page.last()));
  await (${steps})({ page, foot, status, watch, speak });
}`, { beatMs: 30000, ...more });

test('a computer that fell asleep: glasses and phone say so within a quarter of a minute, take it back when it wakes, and the answer is shown', async () => {
  const r = await sleeper(async ({ page, foot, status, watch, speak }) => {
    page.opts.asleep = true; await speak();
    const said = await watch(60);
    if (!said || said.at < 8 || said.at > 15) throw new Error(JSON.stringify(said));
    await page.until('the glasses', () => foot() === 'No answer. Is the computer asleep?   Tap: stop');
    if (!/^The computer does not answer\. It may be asleep/.test(status())) throw new Error(status());
    await page.wait(30000); if (!/asleep/.test(foot()) || !/asleep/.test(status())) throw new Error('it stays while it is so: ' + foot());
    if (page.sent('ask-audio') !== 0) throw new Error('the question has not arrived yet');
    page.opts.askDelayMs = 9000; page.opts.asleep = false;
    await page.wait(7500); if (!/^still working/.test(foot()) || status() !== 'Sending your question...') throw new Error(foot() + ' | ' + status());
    await page.until('the answer', () => /Four\./.test(page.last()));
    if (page.sent('ask-audio') !== 1) throw new Error('asked once');
  });
  assert.equal(r.elements.st.textContent, 'Answered.');
});

test('a computer that is awake is never called asleep: a model that loads for minutes, pauses in an answer, a slow reply to the small request', async () => {
  for (const [name, more] of Object.entries({
    'a silent model, and a health check that hangs with it': { then: { ask: 'hang', slowHealth: true } },
    'busy with the speech for seconds': { then: { ask: 'hang', lateMs: 4500 } },
    'pauses between the pieces': { asks: [[[{ heard: 'why is the sky blue' }, 20000], [{ thinking: 'Light' }, 30000], [{ answer: 'It is' }, 40000], [{ answer: 'It is the light.' }, 40000], [{ done: true, heard: 'why is the sky blue', reply: 'It is the light.' }, 40000]]] },
  })) {
    const r = await sleeper(async ({ page, foot, watch, speak }) => { Object.assign(page.opts, page.opts.then); await speak(); const said = await watch(170); if (said) throw new Error(JSON.stringify(said)); if (page.opts.ask && !/^still working/.test(foot())) throw new Error(foot()); }, more);
    assert.ok(r.calls.filter((c) => c.method === 'looked').length > 5, `${name}: it was looked at`);
    assert.equal(r.stopped, undefined, name);
  }
});

test('asleep in the middle of an answer, with Chinese words, and without glasses', async () => {
  await sleeper(async ({ page, foot, status, watch, speak }) => {
    await speak(); await page.until('the words', () => /It is/.test(page.last())); page.opts.asleep = true;
    const said = await watch(30); if (!said || said.at < 8) throw new Error(JSON.stringify(said));
    await page.until('the glasses', () => foot() === 'No answer. Is the computer asleep?   Tap: stop'); if (!/It is/.test(page.last())) throw new Error('what came stays');
    page.opts.asleep = false; await page.until('taken back', () => !/asleep/.test(foot() + status())); await page.wait(15000); await page.until('the end', () => /the light/.test(page.last())); if (/asleep/.test(foot())) throw new Error(foot());
  }, { asks: [[[{ heard: 'why is the sky blue' }, 0], [{ answer: 'It is' }, 100], [{ done: true, heard: 'why is the sky blue', reply: 'It is the light.' }, 26000]]] });
  await sleeper(async ({ page, foot, watch, speak }) => { page.opts.asleep = true; await speak(); await watch(30); await page.until('the glasses', () => foot() === '没有回应。电脑睡眠了吗？   轻点：停止'); },
    { health: [{ say: { ...HEALTH, stt: { ok: true, languages: ['zh'], chinese: 'simplified' } } }] });
  const r = await runPage({ evenApp: false, askMs: 60000, steps: async (page) => {
    const status = () => document.getElementById('st').textContent; await page.wait(500);
    globalThis.fetch = (route, init) => new Promise((_, no) => init?.signal?.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError'))));
    const asked = window.askText('set a timer for ten minutes'); await page.wait(15000); if (!/asleep/.test(status())) throw new Error(status());
    await asked; if (!/^Can't reach the computer/.test(status()) || document.getElementById('lens').textContent !== 'No connection.') throw new Error('not the model: ' + status());
  } });
  assert.deepEqual(r.errors, []);
  assert.ok(ASLEEP in ZH, 'the phone says it in Chinese too');
});
