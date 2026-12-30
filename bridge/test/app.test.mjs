// The page the Even app shows on the phone, and that draws on the glasses (app.html), runs
// here with the real Even SDK and a stand-in for the Even app. Glasses and the Even app
// itself can't be used in these checks: what the stand-in answers is what the SDK expects
// from the Even app as of the SDK version installed. Each scenario runs in a process of its
// own, because the SDK replaces the timers of the page it runs in and the page keeps
// repeating ones going: the process is ended when the scenario is done.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { withSource } from '../workiq.mjs';
import { LIST, TALK, CAPTIONS, STARTING_LM, askLimits, dir, drawn, html, mic, pageScript, replaceOnce, runPage, screens, sdkFile } from './page.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

const START_IT = "Start LM Studio's server on the computer.";     // the first screen while it is off (no-ai-glasses.test.mjs)

test('every name the page takes from the SDK is in the installed SDK', async () => {
  const names = html.match(/import \{([^}]*)\} from '\.\/sdk\.js'/)?.[1].split(',').map((s) => s.trim()).filter(Boolean);
  assert.ok(names?.length, 'app.html imports from ./sdk.js');
  // the SDK expects a page around it, and keeps its own timers going: a process of its own
  const load = `globalThis.window = globalThis; globalThis.document = { readyState: 'complete', addEventListener() {} };
    window.addEventListener = () => {}; const log = console.log; console.log = () => {};
    const sdk = await import(${JSON.stringify(pathToFileURL(sdkFile).href)}); log(JSON.stringify(Object.keys(sdk))); process.exit(0);`;
  const exported = await new Promise((resolve, reject) => execFile(process.execPath, ['--input-type=module', '-e', load], { timeout: 15000 },
    (err, stdout, stderr) => (err ? reject(new Error(`the SDK did not load: ${stderr}`)) : resolve(JSON.parse(stdout)))));
  for (const name of names) assert.ok(exported.includes(name), `the installed SDK no longer has ${name}, which app.html uses`);
});

test('glasses: the page starts and says it is ready', async () => {
  const r = await runPage();
  assert.equal(r.calls[0]?.method, 'createStartUpPageContainer', 'the page is put on the glasses first');
  assert.deepEqual(drawn(r), ['Local AI ready.\nTap to talk.']);
  assert.equal(r.elements['c-glasses'].textContent, 'Glasses: connected');
  assert.notEqual(r.elements['talk-row']?.hidden, true, 'the Talk button stays');
});

test('glasses: a tap before the computer has first answered is not covered by the start-up text', async () => {
  const r = await runPage({
    holdHealth: true, whileStarting: true,
    steps: async (page) => {
      await page.until('the page on the glasses', () => page.calls('createStartUpPageContainer').length > 0);
      await page.wait(30);
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.releaseHealth();                                 // only now does the first answer from the computer come
      await page.until('the first answer from the computer', () => document.getElementById('st').textContent === 'Ready.');
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.deepEqual(drawn(r), ['Listening...\nTap to send.', 'Thinking...', 'Q: what is two plus two\n\nFour.'], 'no "Tap to talk" while listening');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the second tap sends');
  assert.deepEqual(mic(r), [true, false]);
  assert.equal(r.elements.st.textContent, 'Answered.');
});

test('glasses: when the computer is not ready, the page says so', async () => {
  const r = await runPage({ healthBroken: true });
  assert.deepEqual(drawn(r), ['Not ready: LM Studio is not running.']);
  // the phone's status line and a screen reader say the reason in plain words; the console keeps its note
  assert.equal(r.elements.st.textContent, 'LM Studio is not running.');
  assert.equal(r.elements.say.textContent, 'LM Studio is not running.');
  assert.ok(r.logs.some((l) => l[0] === '[app]' && l[1] === 'not ready: LM Studio is not running.'));
});

test('phone: a start-up problem is not read out over a question already under way', async () => {
  const r = await runPage({
    healthBroken: true, holdHealth: true, whileStarting: true,
    steps: async (page) => {
      await page.until('the page on the glasses', () => page.calls('createStartUpPageContainer').length > 0);
      await page.wait(30);
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.releaseHealth();                                 // only now does the first answer from the computer come
      await page.until('the first answer from the computer', () => document.getElementById('st').textContent === 'LM Studio is not running.');
      const said = document.getElementById('say').textContent;
      if (said !== '') throw new Error('read out while listening: ' + said);
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.elements.say.textContent, 'Q: what is two plus two\n\nFour.');
});

test('glasses: while LM Studio is starting, the glasses say so, and say "ready" by themselves once it is on', async () => {
  const r = await runPage({
    healthStartingFor: 2, recheckMs: 20,
    steps: async (page) => {
      await page.until('ready', () => page.drawn().includes('Local AI ready.\nTap to talk.'));
      await page.wait(150);                                 // several more turns of the re-check
    },
  });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, 'Local AI ready.\nTap to talk.'], 'drawn once each, nothing drawn again');
  assert.equal(r.elements.st.textContent, 'Ready.');
  assert.equal(r.elements.say.textContent, 'Local AI ready.');
  assert.equal(r.elements['c-llm'].textContent, 'Model: stand-in');
  assert.equal(r.fetches.filter((f) => f.route === 'health').length, 3, 'once ready, the page stops asking');
});

test('phone without the glasses: while LM Studio is starting, the answer box says so, and says "ready" by itself once it is on', async () => {
  const r = await runPage({
    refuse: 'page', healthStartingFor: 1, recheckMs: 20,   // the glasses took no page: quicker than waiting for no Even app
    steps: async (page) => { await page.until('ready', () => document.getElementById('st').textContent === 'Ready.'); await page.wait(100); },
  });
  assert.equal(r.elements.lens.textContent, 'Local AI ready.');
  assert.equal(r.elements.say.textContent, 'Local AI ready.');
  assert.equal(r.elements['c-llm'].textContent, 'Model: stand-in');
  assert.equal(r.fetches.filter((f) => f.route === 'health').length, 2);
});

test('glasses: when LM Studio comes on while the microphone is on, "ready" is not drawn over it', async () => {
  const r = await runPage({
    healthStartingFor: 1, recheckMs: 20,
    steps: async (page) => {
      await page.until('not ready', () => page.drawn().length === 1);
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      await page.until('the computer is ready', () => document.getElementById('c-llm').textContent === 'Model: stand-in');
      await page.wait(60);
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, 'Listening...\nTap to send.', 'Thinking...', 'Q: what is two plus two\n\nFour.']);
  assert.equal(r.elements.st.textContent, 'Answered.');
});

test('glasses: while a question is on its way, the page does not ask whether the computer is ready', async () => {
  const r = await runPage({
    healthStartingFor: 1000, recheckMs: 20, askDelayMs: 200,
    steps: async (page) => {
      await page.until('not ready', () => page.drawn().length === 1);
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      await page.wait(60);                                  // the page asks again while it listens
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  const routes = r.fetches.map((f) => (f.route.startsWith('ask-audio') ? 'ask' : f.route));
  assert.ok(routes.filter((f) => f === 'health').length > 1, 'it asked again before the question');
  // the answer took 200 ms, ten turns of the re-check: at most the one under way at the end follows
  assert.ok(routes.slice(routes.indexOf('ask')).filter((f) => f === 'health').length <= 1, routes.join(' '));
  assert.ok(drawn(r).at(-1).includes('Four.'), 'the answer stays in view');
});

test('glasses: when LM Studio could not be started after all, the glasses say the new reason once, not "starting" for good', async () => {
  const press = "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen.";
  const r = await runPage({
    healthStartingFor: 2, recheckMs: 20,
    healthAfterStarting: { ok: false, llm: { ok: false, at: 'here', code: 'unreachable', error: press }, stt: { ok: true }, workIq: { on: false } },
    steps: async (page) => {
      await page.until('the new reason', () => page.drawn().some((t) => t.startsWith("Start LM Studio's server")));
      await page.wait(150);                                 // several more turns of the re-check
    },
  });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, START_IT], 'drawn once each, nothing drawn again');
  assert.equal(r.elements.st.textContent, `Not ready: ${press}`, 'the phone names the button');
  assert.equal(r.elements.say.textContent, START_IT);
});

test('phone without the glasses: a press of Talk while LM Studio is starting does not keep "Not ready" in the answer box once it is on', async () => {
  const r = await runPage({
    refuse: 'page', healthStartingFor: 1, recheckMs: 20,
    steps: async (page) => {
      await page.until('not ready', () => document.getElementById('lens').textContent.startsWith('Not ready: '));
      window.toggleMic();                                   // without glasses this only says to type instead
      await page.until('ready', () => document.getElementById('lens').textContent === 'Local AI ready.');
    },
  });
  assert.equal(r.elements.st.textContent, 'Ready.');
  assert.equal(r.elements.say.textContent, 'Local AI ready.');
});

test('glasses: when LM Studio comes on and Work IQ turns this connection away, the glasses say to scan again, not "ready"', async () => {
  const r = await runPage({
    healthStartingFor: 1, recheckMs: 20,
    healthAfterStarting: { ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: true, needsEncryption: true } },
    steps: async (page) => { await page.until('scan again', () => page.drawn().some((t) => t.includes('scan the code again'))); await page.wait(100); },
  });
  const why = 'Work IQ is on, and this connection is not encrypted. In CanUEven on the computer, open Home and scan the code again.';
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, why]);
  assert.equal(r.elements.st.textContent, why);
  assert.equal(r.fetches.filter((f) => f.route === 'health').length, 2, 'it stops asking once the computer answers');
});

const askedTooSoon = 'LM Studio is starting its server on the computer. This can take a minute. Ask again in a moment.';
test('the stand-in computer says what the real one says while LM Studio is starting, and the page knows the answer to a question by its start', () => {
  const server = fs.readFileSync(path.join(here, '..', 'server.mjs'), 'utf8');
  assert.ok(server.includes(`const LM_STARTING = '${STARTING_LM}';`), 'server.mjs no longer holds this sentence as LM_STARTING: update test/app.test.mjs');
  assert.ok(server.includes(`const LM_STARTING_ASKED = '${askedTooSoon}';`), 'server.mjs no longer holds this sentence as LM_STARTING_ASKED: update test/app.test.mjs');
  const known = html.match(/\/(\^LM Studio [^/]+)\/\.test\(was\) && !health\?\.llm\?\.starting/);
  assert.ok(known && new RegExp(known[1]).test(askedTooSoon), 'app.html should know the answer to a question asked too soon by how it starts');
  // the glasses put "Tap to try again." under it: it must not also say that there is nothing to press
  assert.doesNotMatch(askedTooSoon, /nothing to press/);
});
const askWhileStarting = async (page) => {
  await page.until('not ready', () => page.drawn().length === 1);
  page.tap();
  await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
  page.audio([1, 2, 3]);
  page.tap();
  await page.until('the problem', () => page.drawn().some((t) => t.endsWith('Tap to try again.')));
  await page.wait(150);                                     // several more turns of the re-check
};

test('glasses: a question asked while LM Studio is starting says so, and "ready" takes its place by itself once LM Studio is on', async () => {
  const r = await runPage({ startingUntilAsked: true, recheckMs: 20, askError: askedTooSoon, steps: askWhileStarting });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, 'Listening...\nTap to send.', 'Thinking...', `${askedTooSoon}\nTap to try again.`,
    'Local AI ready.\nTap to talk.'], 'drawn once each, nothing drawn again');
  assert.equal(r.elements.st.textContent, 'Ready.');
});

test('glasses: the re-check leaves any other problem from a question in view, and draws nothing over "starting" while LM Studio is still starting', async () => {
  const other = await runPage({ startingUntilAsked: true, recheckMs: 20, askError: 'The model server stopped in the middle of its reply.', steps: askWhileStarting });
  assert.equal(drawn(other).at(-1), 'The model server stopped in the middle of its reply.\nTap to try again.');
  const still = await runPage({ healthStartingFor: 1000, recheckMs: 20, askError: askedTooSoon, steps: askWhileStarting });
  assert.equal(drawn(still).at(-1), `${askedTooSoon}\nTap to try again.`);
  assert.equal(drawn(still).length, 4, 'nothing drawn again');
});

test('glasses: a question asked while LM Studio is starting, and the start then fails: the glasses say what to press, not "ask again in a moment"', async () => {
  const press = "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen.";
  const r = await runPage({
    startingUntilAsked: true, recheckMs: 20, askError: askedTooSoon, steps: askWhileStarting,
    healthAfterStarting: { ok: false, llm: { ok: false, at: 'here', code: 'unreachable', error: press }, stt: { ok: true }, workIq: { on: false } },
  });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, 'Listening...\nTap to send.', 'Thinking...', `${askedTooSoon}\nTap to try again.`,
    START_IT], 'drawn once each, nothing drawn again');
  assert.equal(r.elements.st.textContent, `Not ready: ${press}`, 'the phone names the button');
  assert.equal(r.elements.say.textContent, START_IT);
});

test('glasses: tap, speak, tap sends what was heard once and shows the answer, with the microphone on and then off', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3, 4]);
      page.audio([5, 6, 7, 8, 9, 10]);
      await page.wait(20);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  const asked = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.equal(asked.length, 1, 'one question');
  assert.equal(asked[0].method, 'POST');
  assert.deepEqual(asked[0].body, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'the sound as it came from the glasses');
  assert.deepEqual(mic(r), [true, false]);
  assert.deepEqual(drawn(r).slice(1), ['Listening...\nTap to send.', 'Thinking...', 'Q: what is two plus two\n\nFour.']);
});

test('glasses: an event of a type the page does not know is not taken for a tap', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.event('sysEvent', { eventType: 11 });            // newer than the SDK installed
      page.event('sysEvent', { eventType: 'CONTEXT_MENU_EVENT' });
      page.event('textEvent', { containerID: 1, eventType: 12 });
      await page.wait(100);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(100);
    },
  });
  const asked = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.equal(asked.length, 1, 'one question');
  assert.deepEqual(asked[0].body, [1, 2, 3]);
  assert.deepEqual(mic(r), [true, false], 'the microphone is not turned on again');
  assert.equal(drawn(r).at(-1), 'Q: what is two plus two\n\nFour.');
});

test('glasses: a tap still counts when the Even app sends its type as text or empty', async () => {
  for (const jsonData of [{ eventType: '0' }, { eventType: 0 }, { eventType: '' }, { Event_Type: 'CLICK_EVENT' }]) {
    // the steps run in the page's own process, so the event is written into them
    const steps = `async (page) => {
      page.event('sysEvent', ${JSON.stringify(jsonData)});
      await page.until('listening', () => page.drawn().includes('Listening...\\nTap to send.'));
    }`;
    const r = await runPage({ steps });
    assert.deepEqual(mic(r), [true], `a tap sent as ${JSON.stringify(jsonData)}`);
  }
});

test('glasses: questions and answers are not written to the console on the phone, only in the simulator', async () => {
  const steps = async (page) => {
    page.tap();
    await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3]);
    page.tap();
    await page.until('the answer', () => page.drawn().some((t) => t.startsWith('Q: ')));
    await page.wait(50);
  };
  const phone = await runPage({ reply: 'The secret answer.', steps });
  const said = phone.logs.flat().join('\n');
  assert.ok(phone.logs.some((l) => l[0] === '[app] display <-' && /^\d+ chars$/.test(l[1])), 'the length is logged');
  assert.ok(!said.includes('two plus two') && !said.includes('secret answer'), `logged: ${said}`);

  const simulator = await runPage({ simulator: true, steps });
  assert.ok(simulator.logs.some((l) => l[0] === '[app] display <-' && l[1].startsWith('"Q: what is two plus two')), 'the simulator test reads the text');

  // a question that fails with a reason that repeats it, or what Work IQ found
  const askError = 'Work IQ could not answer "what is the secret plan": timed out.';
  const failing = async (page) => {
    page.tap();
    await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3]);
    page.tap();
    await page.until('the error', () => page.drawn().some((t) => t.startsWith('Work IQ could not')) && !document.getElementById('s').disabled);
    window.askText('what is the secret plan');
    await page.until('the second error', () => document.getElementById('st').textContent.startsWith('Work IQ could not') && !document.getElementById('s').disabled);
  };
  const phoneError = await runPage({ askError, steps: failing });
  const phoneNotes = phoneError.logs.flat().join('\n');
  assert.ok(!phoneNotes.includes('secret plan'), `logged: ${phoneNotes}`);
  assert.equal(phoneError.logs.filter((l) => l[0] === '[app]' && l[1] === `error: ${askError.length} chars`).length, 2, 'both ways of asking log the length');
  assert.equal(phoneError.elements.st.textContent, askError, 'the phone page still shows the reason');
  assert.ok(drawn(phoneError).some((t) => t === `${askError}\nTap to try again.`), 'the glasses still show the reason');
  const simulatorError = await runPage({ simulator: true, askError, steps: failing });
  assert.equal(simulatorError.logs.filter((l) => l[0] === '[app]' && l[1] === `error: ${askError}`).length, 2, 'the simulator test reads the reason');

  // the page's own messages hold no question, and stay word for word on a phone
  const typed = async (page) => {
    window.askText('what is the secret plan');
    await page.until('the error', () => !document.getElementById('s').disabled && document.getElementById('st').textContent !== 'Asking the model...');
  };
  for (const [opts, message, looks] of [
    [{ ask: 'refuse' }, "Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi? If so, scan the code again.", 2],
    [{ askError: '' }, 'Something went wrong on the computer (500). Try again.', 2],
  ]) {
    const own = await runPage({ ...opts, steps: typed });
    assert.ok(own.logs.some((l) => l[0] === '[app]' && l[1] === `error: ${message}`), `logged: ${own.logs.flat().join('\n')}`);
    // after a failure the computer is asked how it is, so that the page does not go on saying that all is well
    assert.equal(own.fetches.filter((f) => f.route === 'health').length, looks, message);
  }
});

test('the page still writes the log lines the simulator test waits for', () => {
  // test/run-simulator-test.sh runs rarely and only where the simulator is installed, so a
  // reworded line here would otherwise go unnoticed until that script times out.
  const why = 'test/run-simulator-test.sh waits for this; change both together';
  assert.match(html, /const st = \([^)]*\) => \{[^}]*console\.log\('\[app\]', tag\)/, why);
  for (const tag of ['ready', 'listening', 'answered', 'closed']) assert.match(html, new RegExp(`st\\('[^']*', '${tag}'\\)`), `${why} (${tag})`);
  assert.match(html, /console\.log\('\[app\] display <-', inSimulator \? JSON\.stringify\(content\)/, why);
  for (const text of ['Closed with a double tap.', 'Tap to talk.', 'Q: ${', 'Thinking...']) assert.ok(html.includes(text), `${why} (${text})`);
});

test('glasses: the microphone goes off and the question is sent by itself when the time is up', async () => {
  const r = await runPage({
    listenMs: 150,
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      await page.until('the answer, without a second tap', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
  assert.deepEqual(mic(r), [true, false]);
});

// docs/security.md promises that recordings stop after 30 seconds: the timer above is checked
// with a shorter time, so the 30 seconds themselves, and the cap on the sound kept, are checked here.
test('glasses: the microphone stays on 30 seconds at most, and no more than 30 seconds of sound is sent', async () => {
  assert.match(html, /const MAX_LISTEN_MS\s*=\s*30000\s*;/, 'the microphone goes off by itself after 30 seconds');
  const second = 32000;                                     // 16 kHz, 16-bit, mono
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      for (let i = 0; i < 32; i++) page.audio(new Array(32000).fill(i % 256));   // the glasses send 32 seconds
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  const asked = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.equal(asked.length, 1);
  assert.equal(asked[0].body.length, 30 * second, 'the sound past 30 seconds is not kept');
  assert.equal(asked[0].body.at(-1), 29, 'what is kept is the first 30 seconds');
});

test('glasses: a question sent with a tap before the time is up is not sent again when the time is up', async () => {
  const r = await runPage({
    listenMs: 1000,
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(1300);                                // past the time the microphone may stay on
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'one question');
  assert.deepEqual(mic(r), [true, false], 'the microphone is not turned on again by itself');
});

test('glasses: taps while the microphone is starting are ignored, and it never turns on by itself later', async () => {
  const r = await runPage({
    holdMic: true, listenMs: 300,
    steps: async (page) => {
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      page.tap();                                           // while the microphone is still starting
      page.releaseMic();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(600);                                 // well past the time the microphone may stay on
    },
  });
  assert.deepEqual(mic(r), [true, false], 'the microphone was turned on once, and not again without a tap');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'one question');
});

test('phone: a typed question is not sent while the microphone is starting or on, Ask is greyed out, and the text stays in the box', async () => {
  const r = await runPage({
    holdMic: true,
    steps: async (page) => {
      const q = document.getElementById('q'), s = document.getElementById('s');
      const tryTyped = (when, expected) => {
        q.value = 'what is the capital of France';
        q.onkeydown({ key: 'Enter' });
        s.onclick();
        if (page.asked().length || q.value !== 'what is the capital of France') throw new Error(`${when}: the typed question went out or the box was emptied`);
        if (s.disabled !== true) throw new Error(`${when}: Ask can still be pressed`);
        if (!document.getElementById('st').textContent.startsWith(expected)) throw new Error(`${when}: the status line does not say why`);
      };
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      tryTyped('while the microphone is starting', 'The microphone is starting.');
      page.releaseMic();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      tryTyped('while the microphone is on', 'The microphone is on. Press "Tap to send"');
      // the sentence names the button by what it really says now
      if (!document.getElementById('st').textContent.includes(`"${document.getElementById('b').textContent}"`)) throw new Error('the status line names a button that is not there');
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 0, 'no typed question was sent');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the spoken question was sent once');
  assert.equal(r.elements.q.value, 'what is the capital of France', 'the typed text is still there to send next');
  assert.equal(r.elements.s.disabled, false, 'Ask comes back after the answer');
});

// docs/security.md promises the microphone is on 30 seconds at most, whatever else the page is doing.
test('glasses: a typed question tried just before the time is up does not keep the microphone on', async () => {
  const r = await runPage({
    listenMs: 200, askDelayMs: 400,                         // the answer comes after the time is up
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      const q = document.getElementById('q');
      q.value = 'what is two plus two';
      q.onkeydown({ key: 'Enter' });
      await page.until('the microphone off by itself', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(200);                                 // anything sent late
    },
  });
  assert.deepEqual(mic(r), [true, false], 'the microphone went off once, at the time limit');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the spoken question was sent once');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 0, 'the typed one was not');
  assert.equal(r.elements.b.attributes['data-on'], 'false', 'Talk no longer says it is listening');
  assert.equal(r.elements.s.disabled, false, 'Ask comes back after the answer');
});

test('glasses: when the page is busy at the time limit, the microphone goes off all the same and what it heard is not sent', async () => {
  // A page in which a typed question can still go out while the microphone is on, as an
  // earlier version allowed: the time limit must hold by itself, not only because of that rule.
  const file = path.join(dir, 'page-busy-while-listening.mjs');
  fs.writeFileSync(file, replaceOnce(pageScript(), 'if (micWanted()) {', 'if (false) {'));
  const r = await runPage({
    pageUrl: pathToFileURL(file).href,
    listenMs: 200, askDelayMs: 500,                         // still busy with the typed question when the time is up
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      window.askText('what is two plus two');
      await page.until('the microphone off by itself', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      if (!page.drawn().every((t) => !t.includes('Four.'))) throw new Error('the microphone went off only after the answer');
      await page.until('the typed answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(200);                                 // anything sent late
    },
  });
  assert.deepEqual(mic(r), [true, false], 'the microphone went off once');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0, 'what it heard was not sent, not even late');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 1);
  assert.equal(r.elements.b.attributes['data-on'], 'false', 'Talk no longer says it is listening');
  assert.equal(r.elements.s.disabled, false, 'Ask comes back after the answer');
});

test('glasses: a double tap while the microphone is starting leaves it off', async () => {
  const r = await runPage({
    holdMic: true,
    steps: async (page) => {
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      const before = page.drawn().length;
      page.doubleTap();
      await page.until('called off', () => page.drawn().length > before && page.drawn().at(-1) === 'Local AI ready.\nTap to talk.' || document.getElementById('st').textContent === 'Recording stopped. Nothing was sent.');
      page.releaseMic();                                    // the start answers only after the double tap
      await page.until('the microphone turned off once more after its start', () => page.calls('audioControl').filter((c) => !c.data.isOpen).length >= 2);
      await page.wait(50);                                  // anything the page would still draw
    },
  });
  assert.equal(mic(r)[0], true);
  assert.equal(r.calls.filter((c) => c.method === 'shutDownPageContainer').length, 0, 'it does not leave the app');
  assert.equal(mic(r).at(-1), false, 'the microphone ends off');
  assert.ok(!drawn(r).some((t) => t.startsWith('Listening')), 'the glasses never say they are listening');
});

test('glasses: after a double tap while the microphone is starting, a typed question goes out even if the start never answers', async () => {
  const r = await runPage({
    holdMic: 'first', listenMs: 300,                        // the start never answers; the page gives up on it at the limit
    steps: async (page) => {
      const status = () => document.getElementById('st').textContent;
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      window.askText('what is the capital of France');      // refused: the microphone is starting
      if (!status().startsWith('The microphone is starting.')) throw new Error('the typed question was not refused while the microphone was starting');
      const before = page.drawn().length;
      page.doubleTap();
      await page.until('called off', () => page.drawn().length > before && page.drawn().at(-1) === 'Local AI ready.\nTap to talk.' || document.getElementById('st').textContent === 'Recording stopped. Nothing was sent.');
      if (status().startsWith('The microphone is')) throw new Error(`the status line still says: ${status()}`);
      if (document.getElementById('s').disabled) throw new Error('Ask is still greyed out');
      window.askText('what is two plus two');
      await page.until('the typed answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(400);                                 // past the time the page gives up on the start
    },
  });
  assert.deepEqual(mic(r), [true, false], 'the microphone was turned on once, and is off');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 1, 'the typed question went out');
  assert.equal(r.elements.st.textContent, 'Answered.', 'no sentence about the microphone is left on the phone');
});

// The microphone may already be on before the Even app says so: the time limit counts from the ask.
test('glasses: the time limit counts from when the microphone was asked for, not from when it said it was on', async () => {
  const r = await runPage({
    listenMs: 1200, micDelayMs: 700,                        // the start is confirmed 700 ms after it was asked for
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      const confirmed = Date.now();
      await page.until('the microphone off by itself', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      const offAfterMs = Date.now() - confirmed;
      // about 500 ms when the limit counts from the ask, 1200 ms when it counts from the answer
      if (offAfterMs > 850) throw new Error(`the microphone went off ${offAfterMs} ms after it said it was on`);
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: a clock set back while the microphone starts does not stretch the time limit', async () => {
  const r = await runPage({
    holdMic: true, listenMs: 1000,
    steps: async (page) => {
      const clock = Date.now;
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      Date.now = () => clock() - 60000;                     // the phone's clock is put back a minute
      await page.wait(600);                                 // and the start takes most of the time limit
      page.releaseMic();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      Date.now = clock;
      const on = performance.now();
      // About 400 ms are left of the second. A page that believed the clock would keep the microphone on a
      // minute longer; one that only refused to count backwards would give it a whole second from here.
      await page.until('the microphone off by itself', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      const offAfterMs = performance.now() - on;
      if (offAfterMs > 800) throw new Error(`the microphone went off ${Math.round(offAfterMs)} ms after it said it was on: the time its start took was not counted`);
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: a start that never answers is called off at the time limit; a typed question and a new tap then work', async () => {
  const r = await runPage({
    holdMic: 'first', listenMs: 600,                        // the first start never answers, a later one at once
    steps: async (page) => {
      const off = () => page.calls('audioControl').filter((c) => !c.data.isOpen).length;
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      await page.until('the start called off', () => off() === 1);
      await page.wait(50);
      if (document.getElementById('s').disabled) throw new Error('Ask is still greyed out');
      if (!document.getElementById('st').textContent.startsWith("The microphone didn't start.")) throw new Error('the status line does not say the microphone did not start');
      if (document.getElementById('b').attributes['data-on'] === 'true') throw new Error('Talk says it is listening');
      window.askText('what is two plus two');
      await page.until('the typed answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(450);                                 // a tap sooner than that is taken for a late "stop"
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.releaseMic();                                    // the first start answers now, late
      await page.wait(100);
      if (off() !== 1) throw new Error('the late answer turned off the new recording');
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the spoken answer', () => page.asked().length === 1 && page.drawn().filter((t) => t.includes('Four.')).length === 2);
      await page.wait(100);                                 // anything sent late
    },
  });
  assert.deepEqual(mic(r), [true, false, true, false], 'off once at the limit, then the new recording on and off');
  assert.ok(drawn(r).includes("The microphone didn't start.\nCheck the microphone permission in the Even app, then tap to try again."));
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 1, 'the typed question went out');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the new recording was sent once');
  assert.deepEqual(r.fetches.find((f) => f.route.startsWith('ask-audio')).body, [1, 2, 3]);
});

test('glasses: a start that answers after it was called off leaves the microphone off', async () => {
  const r = await runPage({
    holdMic: true, listenMs: 300,
    steps: async (page) => {
      page.tap();
      await page.until('the start called off', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      page.releaseMic();                                    // the start answers now, late
      await page.until('the microphone off again', () => page.calls('audioControl').filter((c) => !c.data.isOpen).length === 2);
      await page.wait(50);
    },
  });
  assert.deepEqual(mic(r), [true, false, false], 'the microphone ends off');
  assert.ok(!drawn(r).some((t) => t.startsWith('Listening')), 'the glasses never say they are listening');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

// The Even app can answer two starts out of order: the first one, given up on at the time limit, says yes
// only while the second is under way. That yes is kept until the second has answered.
test('glasses: an old start that says yes while a new one is under way: when the new one is refused, the microphone is switched off', async () => {
  const r = await runPage({
    listenMs: 600, micStarts: [{ hold: true }, { hold: true, answer: false }],
    steps: async (page) => {
      const sent = (open) => page.calls('audioControl').filter((c) => c.data.isOpen === open).length;
      page.tap();
      await page.until('the first start called off', () => sent(false) === 1);
      await page.until('told that it did not start', () => document.getElementById('st').textContent.startsWith("The microphone didn't start."));
      page.tap();
      await page.until('the second start asked for', () => sent(true) === 2);
      page.releaseStart(0);                                 // the first start says yes now, late
      await page.wait(120);
      if (sent(false) !== 1) throw new Error('the late yes cut off the start that is under way');
      page.releaseStart(1);                                 // the second start says no
      await page.until('the microphone switched off', () => sent(false) === 2);
      page.audio([1, 2, 3]);                                // sound that still comes in is not kept
      await page.wait(150);
      if (document.getElementById('s').disabled) throw new Error('Ask is still greyed out');
      if (document.getElementById('b').attributes['data-on'] === 'true') throw new Error('Talk says it is listening');
    },
  });
  assert.deepEqual(mic(r), [true, false, true, false], 'the last thing the Even app is asked is to switch the microphone off');
  assert.ok(!drawn(r).some((t) => t.startsWith('Listening')), 'the glasses never say they are listening');
  assert.ok(r.elements.st.textContent.startsWith("The microphone didn't start."), r.elements.st.textContent);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0, 'nothing was sent as a question');
});

test('glasses: an old start that says yes while a new one is under way: when the new one is accepted, it records for its own time and is sent once', async () => {
  const r = await runPage({
    listenMs: 600, micStarts: [{ hold: true }, { hold: true }],
    steps: async (page) => {
      const sent = (open) => page.calls('audioControl').filter((c) => c.data.isOpen === open).length;
      page.tap();
      await page.until('the first start called off', () => sent(false) === 1);
      await page.until('told that it did not start', () => document.getElementById('st').textContent.startsWith("The microphone didn't start."));
      const asked = performance.now();
      page.tap();
      await page.until('the second start asked for', () => sent(true) === 2);
      page.releaseStart(0);                                 // the first start says yes now, late
      await page.wait(120);
      page.releaseStart(1);                                 // the second start says yes
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      await page.wait(100);
      if (sent(false) !== 1) throw new Error('the recording was cut off before its time was up');
      await page.until('the microphone off by itself', () => sent(false) === 2);
      const offAfterMs = performance.now() - asked;
      // "Its own 600 ms", less a few. The page takes the time gone from whichever of two clocks says
      // more, and one of them counts whole milliseconds; a timer waits whole milliseconds too,
      // counted from the last full one. Together that can end the time up to 3 ms early on the fine
      // clock used here, and in about one run in four it does, by a millisecond or so. A recording
      // cut short by an older start's time would be off far sooner than the 590 asked for here.
      if (offAfterMs < 590) throw new Error('the microphone went off ' + Math.round(offAfterMs) + ' ms after the second tap: before its own 600 ms were over');
      await page.until('the answer', () => page.asked().length === 1 && page.drawn().some((t) => t.includes('Four.')));
      await page.wait(100);                                 // anything sent late
    },
  });
  assert.deepEqual(mic(r), [true, false, true, false], 'off at the first limit, then the new recording on and off');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the recording was sent once');
  assert.deepEqual(r.fetches.find((f) => f.route.startsWith('ask-audio')).body, [1, 2, 3]);
});

test('glasses: an old start that says yes after a double tap stopped the new one: the microphone is switched off at once, and once more only if the stopped start then says yes', async () => {
  const listenMs = 1500;
  const run = (second) => runPage({
    listenMs, micStarts: [{ hold: true }, { hold: true, answer: second === 'yes' }], second,
    steps: async (page) => {
      const sent = (open) => page.calls('audioControl').filter((c) => c.data.isOpen === open).length;
      page.tap();
      await page.until('the first start called off', () => sent(false) === 1);
      await page.until('told that it did not start', () => document.getElementById('st').textContent.startsWith("The microphone didn't start."));
      page.tap();
      const tapped = Date.now();
      await page.until('the second start asked for', () => sent(true) === 2);
      page.doubleTap();                                     // the second start is called off while it is under way
      await page.until('the microphone switched off for the double tap', () => sent(false) === 2);
      page.releaseStart(0);                                 // only now does the first start say yes
      await page.until('the microphone switched off after the late yes', () => sent(false) === 3);
      // the second start has not answered and its time is not up: nothing but the late yes can have sent this
      if (Date.now() - tapped >= page.opts.listenMs - 100) throw new Error('the microphone stayed on until the time of the stopped start was up');
      if (page.opts.second === 'never') {                   // its time runs out: nothing is left to switch off
        await page.wait(page.opts.listenMs - (Date.now() - tapped) + 250);
        return;
      }
      page.releaseStart(1);                                 // the stopped start answers after all
      if (page.opts.second === 'yes') await page.until('the microphone switched off after the stopped start said yes', () => sent(false) === 4);
      await page.wait(150);
    },
  });
  const [no, yes, never] = await Promise.all([run('no'), run('yes'), run('never')]);
  assert.deepEqual(mic(no), [true, false, true, false, false], 'the stopped start said no: nothing more to switch off');
  assert.deepEqual(mic(yes), [true, false, true, false, false, false], 'the stopped start said yes: switched off once more');
  assert.deepEqual(mic(never), [true, false, true, false, false], 'the stopped start never answered: nothing more to switch off');
  for (const r of [no, yes, never]) {
    assert.ok(!drawn(r).some((t) => t.startsWith('Listening')), 'the glasses never say they are listening');
    assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
  }
});

test('glasses: while nothing can be heard, a tap records nothing and says so, and a double tap goes on as before', async () => {
  const deaf = { ok: false, llm: { ok: false, error: 'LM Studio is not running.' }, stt: { ok: false, error: 'Made up.' }, workIq: { on: false } };
  const r = await runPage({ health: [{ say: deaf }, { say: deaf }, { say: deaf }], recheckMs: 60000, steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
    page.tap(); await page.until('told', () => page.drawn().at(-1).endsWith('Nothing was recorded.'));
    page.doubleTap(); await page.until('the first screen', () => page.drawn().at(-1) === 'Not ready: LM Studio is not running.');
    if (page.calls('shutDownPageContainer').length) throw new Error('it left the app');
    page.doubleTap(); await page.until('asked to close', () => page.calls('shutDownPageContainer').length === 1);
  } });
  assert.ok(!mic(r).includes(true), 'the microphone never came on');
  assert.ok(!drawn(r).some((t) => /AI ready/.test(t)));
});

test('glasses: a model that is loading is said on the first screen, a tap records all the same, and "ready" comes by itself', async () => {
  const loading = { ok: true, llm: { ok: true, model: 'stand-in', loading: true }, stt: { ok: true }, workIq: { on: false } };
  const r = await runPage({ recheckMs: 20, health: [{ say: loading }, { say: loading }, {}], steps: async (page) => {
    await page.until('loading', () => page.drawn().at(-1).startsWith('The model is loading.'));
    await page.until('ready', () => page.drawn().at(-1).includes('Local AI ready.'));
  } });
  assert.equal(drawn(r).filter((t) => t.startsWith('The model is loading.')).length, 1);
});
test('phone: with a cloud service a line stands in place of the picture button, and it says why', async () => {
  const cloud = { ok: true, llm: { ok: true, model: 'stand-in', cloud: true, provider: 'OpenAI' }, stt: { ok: true }, workIq: { on: false } }, look = async (more) => (await runPage({ refuse: 'page', ...more, steps: async (page) => { await page.until('ready', () => document.getElementById('st').textContent === 'Ready.'); } })).elements;
  const far = await look({ healthAfterStarting: cloud }), here = await look({}); assert.deepEqual([far['photo-take'].hidden, far['photo-off'].hidden], [true, false]); assert.deepEqual([here['photo-take'].hidden, here['photo-off'].hidden], [false, true]);
  assert.match(html, /id="photo-off" class="small soft" hidden>Pictures work only with LM Studio on your computer\.</);
});
test('glasses: a list that is closed while the model is not ready goes back to a first screen that says so', async () => {
  const r = await runPage({ healthBroken: true, tool: { kind: 'list', do: 'start', title: 'Shopping', items: ['Milk', 'Eggs'], lang: 'en' }, steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
    await askText('make a shopping list'); await page.until('the list', () => page.drawn().at(-1).includes('Milk')); await page.wait(450);
    page.doubleTap(); await page.until('the first screen, with the list', () => page.drawn().at(-1) === 'Shopping: 2 left\n\nThe AI is not ready. CanUEven on the computer says why.');
  } });
  assert.ok(!drawn(r).some((t) => /AI ready/.test(t))); assert.match(r.elements.st.textContent, /LM Studio is not running\./); assert.doesNotMatch(r.elements.lens.textContent, /AI ready/);
});
test('glasses: only a double tap on the first screen asks the system to close the app; over the microphone it cancels, straight back to the first screen', async () => {
  const r = await runPage({
    steps: async (page) => {
      const asked = () => page.calls('shutDownPageContainer').length;
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      if (page.screen().bottom !== 'Double tap: cancel') throw new Error('it does not say how to cancel');
      page.audio([1, 2, 3]);
      page.doubleTap();
      await page.until('cancelled', () => page.drawn().at(-1) === 'Local AI ready.\nTap to talk.');
      await page.wait(50); if (page.drawn().some((t) => t.startsWith('Recording stopped'))) throw new Error('it says what the person did');
      if (asked()) throw new Error('it left the app');
      page.tap();                                           // a new recording
      await page.until('listening again', () => page.drawn().filter((t) => t.startsWith('Listening')).length === 2);
      page.audio([7, 8]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.until('free', () => document.getElementById('st').textContent === 'Answered.');
      page.doubleTap();                                     // from an answer to the first screen
      await page.until('the first screen', () => page.drawn().at(-1) === 'Local AI ready.\nTap to talk.');
      if (asked()) throw new Error('it left the app from an answer');
      page.doubleTap();
      await page.until('asked to close', () => asked() === 1);
    },
  });
  const shut = r.calls.filter((c) => c.method === 'shutDownPageContainer');
  assert.equal(shut[0].data.exitMode, 1, "the system's own question whether to leave");
  const sent = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.deepEqual(sent.map((f) => f.body), [[7, 8]], 'only the new recording is sent');
  assert.equal(mic(r).at(-1), false);
});

test('glasses: a double tap while an answer is on its way stops it and goes back: to the answer before it, or to a list the question was asked over', async () => {
  await runPage({
    steps: async (page) => {
      const lens = () => document.getElementById('lens').textContent;
      await page.until('ready', () => page.drawn().length > 0);
      await askText('what is two plus two');
      await page.until('the answer', () => lens().includes('Four.'));
      page.opts.askDelayMs = 3000;
      askText('what is three plus three'); await page.until('thinking', () => lens().includes('Thinking...'));
      page.doubleTap(); await page.until('the answer before it', () => lens() === 'Q: what is two plus two\n\nFour.');
      await page.wait(50); page.opts.askDelayMs = 0;
      page.opts.tool = { kind: 'list', do: 'start', title: 'Shopping list', items: ['milk', 'eggs'], lang: 'en' };
      await askText('make a list'); await page.until('the list', () => lens().startsWith('Shopping list'));
      page.opts.tool = null; page.opts.askDelayMs = 3000;
      page.hold(); await page.until('listening', () => lens().startsWith('Listening')); page.doubleTap();
      await page.until('the list again', () => lens().startsWith('Shopping list')); await page.wait(50);
      askText('why is milk white'); await page.until('thinking', () => lens().includes('Thinking...'));
      page.doubleTap(); await page.until('the list once more', () => lens().startsWith('Shopping list'));
      if (page.calls('shutDownPageContainer').length) throw new Error('it left the app');
    },
  });
});

test('simulator: opened again while the model is not ready, the first screen says so, not "ready"', async () => {
  const r = await runPage({ simulator: true, healthBroken: true, steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1)?.startsWith('Not ready: '));
    page.doubleTap(); await page.until('closed', () => page.drawn().at(-1).startsWith('Closed with a double tap')); await page.wait(400);
    page.tap(); await page.until('open again', () => page.drawn().at(-1) === 'Not ready: LM Studio is not running.');
  } });
  assert.ok(!drawn(r).some((t) => /AI ready/.test(t)));
});
test('simulator: the "closed" screen stays while something else goes on, and a tap opens the app again', async () => {
  const r = await runPage({
    simulator: true,
    steps: async (page) => {
      await page.until('ready', () => page.drawn().length > 0);
      page.doubleTap();
      await page.until('closed', () => page.drawn().some((t) => t.startsWith('Closed with a double tap')));
      await page.wait(400);
      page.tap();
      await page.until('open again', () => page.drawn().at(-1) === 'Local AI ready.\nTap to talk.');
      page.tap();
      await page.until('listening again', () => page.drawn().filter((t) => t.startsWith('Listening')).length === 1);
    },
  });
  const shown = drawn(r);
  const closedAt = shown.findIndex((t) => t.startsWith('Closed with a double tap'));
  assert.deepEqual(shown.slice(closedAt + 1), ['Local AI ready.\nTap to talk.', 'Listening...\nTap to send.']);
});

test('glasses: what is read stands still when it is swiped: the box that takes the touches is a blank one behind it', async () => {
  const r = await runPage({ steps: async (page) => {
    await page.until('ready', () => page.drawn().length > 0);
    await askText('what is two plus two'); await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
  } });
  const pages = r.calls.filter((c) => ['createStartUpPageContainer', 'rebuildPageContainer'].includes(c.method)).map((c) => c.data);
  for (const p of pages) {
    const takes = p.textObject.filter((t) => t.isEventCapture === 1);
    assert.equal(takes.length, 1, 'the glasses want exactly one'); assert.equal(takes[0].content, ' '); assert.deepEqual([takes[0].width, takes[0].height], [576, 288]);
    assert.equal(p.containerTotalNum, p.textObject.length + (p.imageObject?.length ?? 0));
  }
});

test('glasses: when the system closes the app, the microphone is turned off', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.systemExit();
      await page.until('microphone off', () => page.calls('audioControl').length === 2);
    },
  });
  assert.deepEqual(mic(r), [true, false]);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

test('glasses: leaving the app stops the recording and throws it away; coming back says what the next tap does', async () => {
  const r = await runPage({
    listenMs: 200,
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.foregroundExit();
      page.audio([4, 5, 6]);                                // heard in the background
      await page.wait(400);                                 // past the time the microphone may stay on
      page.foregroundEnter();
      await page.until('back', () => page.drawn().length === 4);
      page.tap();
      await page.until('listening again', () => page.drawn().filter((t) => t.startsWith('Listening')).length === 2);
    },
  });
  assert.deepEqual(mic(r), [true, false, true]);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0, 'nothing is sent');
  // said when the app goes, for a timer that rings meanwhile, and again on coming back
  assert.deepEqual(drawn(r).slice(1), ['Listening...\nTap to send.', 'Recording stopped.\nTap to talk.', 'Recording stopped.\nTap to talk.', 'Listening...\nTap to send.']);
});

test('glasses: leaving and coming back with no recording on changes nothing', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.foregroundExit();
      page.foregroundEnter();
      await page.wait(100);
    },
  });
  assert.deepEqual(drawn(r), ['Local AI ready.\nTap to talk.']);
  assert.deepEqual(mic(r), []);
});

// A typed question, as from the box on the phone; the steps run in the page's own process.
const typed = (question) => `async (page) => {
  window.askText(${JSON.stringify(question)});
  await page.until('the answer', () => document.getElementById('st').textContent === 'Answered.');
}`;

// Turns every page, and gives back what stood on each.
const everyPage = (question) => `async (page) => {
  window.askText(${JSON.stringify(question)});
  await page.until('the answer', () => document.getElementById('st').textContent === 'Answered.' && !document.getElementById('s').disabled);
  const count = Number(page.screen().bottom.match(/^1\\/(\\d+)/)?.[1] ?? 1);
  for (let n = 2; n <= count; n++) { page.swipeDown(); await page.until('page ' + n, () => page.screen().bottom.startsWith(n + '/')); }
}`;
const pagesSeen = (r) => { const all = screens(r.calls).filter((s) => s.top && s.main !== 'Thinking...'); return all.filter((s, i) => s.main !== all[i - 1]?.main); };

test('glasses: a long answer is turned page by page, and nothing of it is cut off', async () => {
  const many = (n, one) => Array.from({ length: n }, (_, i) => one(i)).join('');
  for (const reply of [many(400, (i) => `é${i}`), many(40, (i) => `The meeting went over plan ${i} for the third quarter. `).trim(), many(40, (i) => `会议讨论了第${i}季度的路线图。`)]) {
    const r = await runPage({ reply, steps: everyPage('what is two plus two') });
    const pages = pagesSeen(r), bare = (t) => t.replace(/\s+/g, '');
    assert.ok(pages.length >= 3, `${pages.length} pages`);
    assert.equal(bare(pages.map((p) => p.main).join('')), bare(reply), 'the pages together are the whole answer');
    for (const p of pages) { assert.ok(Buffer.byteLength(p.main) <= 999); assert.equal(p.top, 'what is two plus two'); }
    assert.equal(r.elements.lens.textContent, `Q: what is two plus two\n\n${reply}`, 'the phone shows all of it');
  }
});

test('glasses: every page of a Work IQ answer says whether it came from Work IQ', async () => {
  const chinese = withSource('会议讨论了第三季度的路线图。'.repeat(25), { used: ['ask'] }, true);
  const english = withSource('The meeting went over the plan for the third quarter. '.repeat(20), { used: [] }, true);
  // With Traditional characters chosen in Settings, the bridge turns the whole reply, its last line included, into Traditional.
  const traditional = chinese.replace('（来自 Work IQ）', '（來自 Work IQ）').replace(/会议讨论了第三季度的路线图。/g, '會議討論了第三季度的路線圖。');
  for (const [reply, mark] of [[chinese, '（来自 Work IQ）'], [english, '(not from Work IQ)'], [traditional, '（來自 Work IQ）'], ['At three.\n(from Work IQ)', '(from Work IQ)']]) {
    const r = await runPage({ reply, steps: everyPage('what did the meeting decide') });
    const pages = pagesSeen(r);
    for (const p of pages) { assert.ok(p.bottom.includes(mark), `the bottom line says ${mark}: ${p.bottom}`); assert.ok(!p.main.includes('Work IQ'), 'once is enough'); }
    assert.equal(r.elements.lens.textContent, `Q: what did the meeting decide\n\n${reply}`, 'the phone shows all of it');
  }
});

test('glasses: with Work IQ on, an answer says that its source is open while it is written and after a stop', async () => {
  const r = await runPage({ asks: [[[{ ...Q1, source: 'open' }, 0], [{ answer: 'The moon is' }, 50], [done('never'), 5000]], [[{ ...Q1, source: 'open' }, 0], [{ answer: 'A rock.' }, 50], [done('A rock.\n(from Work IQ)'), 600]]],
    steps: steps(`${speak} await page.until('some words', () => page.screen().main === 'The moon is' && page.screen().bottom.includes('(source not known yet)'));
      page.tap(); await page.until('stopped', () => page.screen().bottom.includes('Stopped')); if (!page.screen().bottom.includes('(source not known')) throw new Error(page.screen().bottom);
      await page.until('free', idle); await page.wait(450); ${speak} await page.until('the source', () => page.screen().bottom.includes('(from Work IQ)') && !page.screen().bottom.includes('not known'));`) });
  assert.match(r.elements.lens.textContent, /A rock\.\n\(from Work IQ\)$/);
});

test('glasses: a long typed question is cut to one line, so that the answer still shows', async () => {
  const question = 'x'.repeat(1200);
  const r = await runPage({ reply: 'Paris.', steps: typed(question) });
  assert.match(drawn(r).at(-1), /^Q: x{40,60}\.\.\.\n\nParis\.$/);
  assert.equal(r.elements.lens.textContent, `Q: ${question}\n\nParis.`, 'the phone shows the whole question');
});

test('phone: a screen reader reads out the answer once it is complete, and the status line is in plain words', async () => {
  const say = html.match(/<p id="say"[^>]*>/)?.[0] ?? '';
  assert.match(say, /role="status"/);
  assert.match(say, /aria-live="polite"/);
  const r = await runPage({ reply: 'Paris.', steps: typed('what is the capital of France') });
  assert.equal(r.elements.say.textContent, 'Paris.');
  assert.equal(r.elements.st.textContent, 'Answered.');
  assert.equal(r.elements.lens.attributes['aria-busy'], undefined, 'the answer box is no longer busy');
  // the console keeps the short notes the simulator test reads, and no question or answer
  const notes = r.logs.filter((l) => l[0] === '[app]').map((l) => l[1]);
  assert.deepEqual(notes, ['ready', 'asking', 'answered']);
});

test('phone: while an answer streams in, the answer box is busy and nothing is read out; then the problem is', async () => {
  const r = await runPage({
    ask: 'stall', askMs: 300,
    steps: async (page) => {
      const lens = document.getElementById('lens'), say = document.getElementById('say');
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the first line', () => page.drawn().includes('Q: what is two plus two\n\nThinking...'));
      if (lens.attributes['aria-busy'] !== 'true') throw new Error('the answer box is not marked busy');
      if (say.textContent !== 'Local AI ready.') throw new Error('read out while streaming: ' + say.textContent);
      await page.until('an error', () => page.drawn().at(-1).endsWith('Tap to try again.'));
    },
  });
  assert.equal(r.elements.say.textContent, TOO_SLOW);
  assert.equal(r.elements.st.textContent, TOO_SLOW);
  assert.equal(r.elements.lens.attributes['aria-busy'], undefined);
});

test('phone: the question box has a name for a screen reader and a Send key on the phone keyboard', () => {
  const box = html.match(/<input [^>]*id="q"[^>]*>/)?.[0] ?? '';
  assert.match(box, /aria-label="Your question"/);
  assert.match(box, /enterkeyhint="send"/);
  assert.match(box, /placeholder="Type a question"/, 'the hint in the box stays');
  assert.match(html.match(/<button id="b"[^>]*>/)?.[0] ?? '', /data-on="false"/, 'the Talk button starts as not listening');
  assert.doesNotMatch(html.match(/<button id="b"[^>]*>/)?.[0] ?? '', /aria-pressed/, 'its name already says which it is: not "Tap to send, pressed"');
});

test('phone: the Talk button says when it is listening, and stops saying so however the listening ends', async () => {
  const r = await runPage({
    steps: async (page) => {
      const b = document.getElementById('b');
      const expect = (pressed, text, when) => {
        if (b.attributes['data-on'] !== pressed || b.textContent !== text) throw new Error(`${when}: ${b.attributes['data-on']} ${JSON.stringify(b.textContent)}`);
      };
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      expect('true', 'Tap to send', 'listening');
      page.audio([1, 2, 3]);
      page.tap();                                           // sent
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      expect('false', 'Talk', 'after sending');
      await page.wait(450);                                 // a tap sooner than that is taken for a late "stop"
      page.tap();
      await page.until('listening again', () => page.drawn().filter((t) => t.startsWith('Listening')).length === 2);
      expect('true', 'Tap to send', 'listening again');
      page.doubleTap();                                     // thrown away
      await page.until('the answer again', () => page.drawn().at(-1).includes('Four.'));
      expect('false', 'Talk', 'after a double tap');
    },
  });
  assert.equal(r.elements.b.attributes['data-on'], 'false');
});

test('phone: the Ask button is greyed out while a question is on its way, and comes back after an answer or a problem', async () => {
  const whileAsking = `async (page) => {
    const s = document.getElementById('s');
    window.askText('what is two plus two');
    await page.wait(50);
    if (s.disabled !== true) throw new Error('Ask can still be pressed while the question is on its way');
    await page.until('the end', () => !document.getElementById('st').textContent.startsWith('Asking'));
  }`;
  // The three pages do not depend on each other: they run side by side, to keep this file quick.
  // The typed questions go through the Even app stand-in: the Ask button is the same on the
  // phone with or without glasses, and an ordinary browser costs three seconds of waiting.
  const [answered, failed, spoken] = await Promise.all([
    runPage({ askDelayMs: 300, steps: whileAsking }),
    runPage({ ask: 'hang', askMs: 300, steps: whileAsking }),
    // a spoken question greys it out too
    runPage({
      askDelayMs: 300,
      steps: async (page) => {
        page.tap();
        await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
        page.tap();
        await page.until('thinking', () => page.drawn().includes('Thinking...'));
        if (document.getElementById('s').disabled !== true) throw new Error('Ask can still be pressed while a spoken question is on its way');
        await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      },
    }),
  ]);
  assert.equal(answered.elements.st.textContent, 'Answered.');
  assert.equal(answered.elements.s.disabled, false);
  assert.equal(failed.elements.st.textContent, TOO_SLOW);
  assert.equal(failed.elements.s.disabled, false);
  assert.equal(spoken.elements.s.disabled, false);
});

test('phone: the Enter that picks Chinese characters sends nothing, and the next Enter sends the finished question once', async () => {
  const r = await runPage({
    steps: async (page) => {
      const q = document.getElementById('q');
      q.value = '中国的';
      q.onkeydown({ key: 'Enter', isComposing: true });                 // picks characters: the browser marks it composing
      if (document.getElementById('st').textContent.startsWith('Asking')) throw new Error('a composing Enter sent the question');
      q.value = '中国的首都';
      q.onkeydown({ key: 'Enter', isComposing: false, keyCode: 229 });  // Safari sends it like this just after
      await page.wait(50);
      if (document.getElementById('st').textContent.startsWith('Asking')) throw new Error('a question went out while characters were being picked');
      q.value = '中国的首都是哪里';
      q.onkeydown({ key: 'Enter', isComposing: false, keyCode: 13 });
      await page.until('the answer', () => document.getElementById('st').textContent === 'Answered.');
    },
  });
  const asked = r.fetches.filter((f) => f.route.startsWith('ask-text'));
  assert.equal(asked.length, 1, 'one question');
  assert.deepEqual(JSON.parse(asked[0].body), { text: '中国的首都是哪里' }, 'the finished text');
});

test('phone: an answer mostly in Chinese is marked as Chinese, so a screen reader reads it with a Chinese voice', async () => {
  const lang = (r) => [r.elements.lens.attributes.lang, r.elements.say.attributes.lang];
  // The four pages do not depend on each other: they run side by side, to keep this file quick.
  // They go through the Even app stand-in: the answer box on the phone is marked the same with
  // or without glasses, and an ordinary browser costs three seconds of waiting.
  const [chinese, english, japanese, after] = await Promise.all([
    runPage({ reply: '北京是中国的首都。', steps: typed('中国的首都是哪里') }),
    // an English answer that names one Chinese place stays English
    runPage({ reply: 'Beijing (北京) is the capital.', steps: typed('what is the capital of China') }),
    // Japanese shares the characters, but is not Chinese
    runPage({ reply: '東京は日本の首都です。', steps: typed('日本の首都は') }),
    // an English answer after a Chinese one is no longer marked
    runPage({
      steps: `async (page) => {
        await window.askText('中国的首都是哪里');
        if (document.getElementById('lens').attributes.lang !== 'zh') throw new Error('not marked as Chinese');
        await window.askText('what is two plus two');
      }`,
    }),
  ]);
  assert.deepEqual(lang(chinese), ['zh', 'zh']);
  assert.deepEqual(lang(english), [undefined, undefined]);
  assert.deepEqual(lang(japanese), [undefined, undefined]);
  assert.equal(after.elements.lens.textContent, 'Q: what is two plus two\n\nFour.');
  assert.deepEqual(lang(after), [undefined, undefined]);
});

const TOO_SLOW = 'The computer took too long to answer. It may still be loading the model.';
const CANT_REACH = "Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi? If so, scan the code again.";
const voiceQuestion = async (page) => {
  page.tap();
  await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
  page.audio([1, 2, 3]);
  page.tap();
  await page.until('an error', () => /Tap to (?:try again|talk)\.$/.test(page.drawn().at(-1)));
};

test('the page waits for an answer longer than the computer itself may take (speech 60 s, then Work IQ 240 s)', () => {
  pageScript();
  assert.equal(askLimits.length, 2);
  for (const ms of askLimits) assert.ok(ms > 300000, `call() or callAsk() gives up after ${ms} ms`);
});

test('glasses: an answer that takes too long is reported as slow, not as a Wi-Fi problem', async () => {
  const r = await runPage({ ask: 'hang', askMs: 200, steps: voiceQuestion });
  assert.equal(drawn(r).at(-1), `${TOO_SLOW}\nTap to try again.`);
});

test('glasses: when "show thinking" is on and the answer stops coming in time, it is reported as slow', async () => {
  const r = await runPage({ ask: 'stall', askMs: 300, steps: voiceQuestion });
  assert.ok(drawn(r).includes('Q: what is two plus two\n\nThinking...'), 'the first line arrived');
  assert.equal(drawn(r).at(-1), `${TOO_SLOW}\nTap to try again.`);
});

test('glasses: a plain reply that stops coming in time is reported as slow', async () => {
  const r = await runPage({ ask: 'stall-plain', askMs: 300, steps: voiceQuestion });
  assert.equal(drawn(r).at(-1), `${TOO_SLOW}\nTap to try again.`);
});

const LOST_TEXT = "Can't reach the computer. It may have been done: look before you say it again.";
test('glasses: a connection that breaks while the answer comes in is reported as lost, and nobody is told to say it again unseen', async () => {
  const r = await runPage({ ask: 'drop-order', steps: voiceQuestion });
  assert.equal(drawn(r).at(-1), `${LOST_TEXT}\nTap to talk.`);
  // nothing is done for a plain question, so that one may be asked again
  assert.equal(drawn(await runPage({ ask: 'drop', steps: voiceQuestion })).at(-1), 'The connection to the computer was lost.\nTap to try again.');
});

test('a computer that cannot be reached at all is still reported as that', async () => {
  const r = await runPage({
    // through the Even app stand-in: a typed question is reported the same on the phone with or
    // without glasses, and an ordinary browser costs three seconds of waiting
    ask: 'refuse',
    steps: async (page) => {
      window.askText('what is two plus two');
      await page.until('an error', () => document.getElementById('st').textContent.startsWith("Can't reach"));
    },
  });
  assert.equal(r.elements.lens.textContent, 'No connection.\nTap to try again.', 'short on the glasses');
  assert.equal(r.elements.st.textContent, CANT_REACH, 'and why that can be, on the phone');
  // a screen reader says the problem, in the same words, without "error:" in front
  assert.equal(r.elements.say.textContent, CANT_REACH);
  assert.equal(r.elements.lens.attributes['aria-busy'], undefined, 'the answer box is no longer busy');
  assert.ok(r.logs.some((l) => l[0] === '[app]' && l[1] === `error: ${CANT_REACH}`), 'the console keeps its note');
});

test('an ordinary browser (no Even app): no Talk button, and the answer box says it shows what the glasses would', async () => {
  const r = await runPage({ evenApp: false });
  assert.equal(r.elements['talk-row'].hidden, true);
  assert.equal(r.elements.hint.textContent, 'The answer appears here, as it would on the glasses:');
  assert.equal(r.elements.lens.textContent, 'Local AI ready.');
  assert.ok(r.elements['c-glasses'].textContent.includes('Glasses: not connected.'));
  assert.equal(r.calls.length, 0);
});

test("the way on to the Even app is shown in a phone's own browser, and nowhere else", async () => {
  const ready = { ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: false } };
  const hidden = async (opts) => (await runPage(opts)).elements.next.hidden;
  const [phone, noModel, here, simulator, glasses, refused, workIq] = await Promise.all([
    { evenApp: false }, { evenApp: false, healthBroken: true }, { evenApp: false, host: 'localhost' }, { evenApp: false, simulator: true }, {}, { refuse: 'page' },
    { evenApp: false, healthAfterStarting: { ...ready, workIq: { on: true, needsEncryption: true } } },
  ].map(hidden));
  assert.deepEqual({ phone, noModel, here, simulator, glasses, refused, workIq }, { phone: false, noModel: false, here: true, simulator: true, glasses: true, refused: true, workIq: true });
  // it stands in the page, over nothing, and the site it leads to is not told the address with the key
  assert.match(html, /<main id="middle" tabindex="-1">\s*<!--[^>]*-->\s*<section id="next"[^>]* hidden>/); assert.doesNotMatch(html.match(/#next \{[^}]*\}/)[0], /position|z-index/);
  assert.match(html, /<a href="https:\/\/hub\.evenrealities\.com" target="_blank" rel="noopener noreferrer">/);
});

test('glasses that refuse the page: the phone says so, and does not call the Even app an ordinary browser', async () => {
  const r = await runPage({ refuse: 'page' });
  const line = r.elements['c-glasses'];
  assert.equal(line.textContent, 'Glasses: not showing CanUEven. Check in the Even app that they are connected, then scan the code again.');
  assert.equal(line.className, 'bad');
  assert.equal(r.elements['talk-row'].hidden, true);
  assert.equal(r.elements.lens.textContent, 'Local AI ready.');
  assert.deepEqual(drawn(r), [], 'nothing is drawn on glasses that did not take the page');
});

test('glasses after a reload: a refused new page is rebuilt, and the glasses are connected', async () => {
  const r = await runPage({ refuse: 'create' });
  assert.equal(r.elements['c-glasses'].textContent, 'Glasses: connected');
  assert.deepEqual(drawn(r), ['Local AI ready.\nTap to talk.']);
});

test("glasses: when the Even app's side of the bridge appears a moment late, the page still reaches the glasses", async () => {
  const r = await runPage({ evenAppLateMs: 1000 });
  assert.equal(r.elements['c-glasses'].textContent, 'Glasses: connected');
  assert.deepEqual(drawn(r), ['Local AI ready.\nTap to talk.']);
});


test('glasses: an answer that is a tool opens it; taps and swipes go to the tool, a double tap closes it and does not leave the app', async () => {
  const r = await runPage({ tool: LIST, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('Shopping list: milk, eggs, bread');
    await page.until('the list', () => page.drawn().at(-1).startsWith('Shopping list  0/3'));
    page.tap(); await page.until('a tick', () => page.drawn().at(-1).includes('1/3'));
    page.swipeDown(); await page.until('the last line', () => page.drawn().at(-1).includes('> [  ] bread'));
    page.swipeUp(); await page.until('the line above', () => page.drawn().at(-1).includes('> [  ] eggs'));
    page.doubleTap(); await page.until('the first screen', () => page.drawn().at(-1).endsWith('Tap to talk.'));
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));
  } });
  assert.equal(r.calls.filter((c) => c.method === 'shutDownPageContainer').length, 0);
  assert.deepEqual(mic(r), [true], 'the microphone came on only after the list was closed');
  assert.ok(r.logs.every((l) => !l.join(' ').includes('milk')), 'what is on the list is not written to the console on the phone');
});

test('glasses: under a long answer and under a message of a tool the lowest line says that a tap talks', async () => {
  const { newCard, cardScreen } = await import('../glasses/card.js');
  assert.match(cardScreen(newCard('q', { parts: ['A sentence of a long answer. '.repeat(60)], writing: false })).bottom, /^1\/\d+ {3}Tap: talk {3}Swipe: move$/);
  const r = await runPage({ tool: { kind: 'timer', do: 'stop', all: true, lang: 'en' }, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('cancel all timers');
    await page.until('the message with its lowest line', () => page.drawn().some((t) => t.startsWith('No timer is running.') && t.endsWith('Tap: talk   Double tap: close')));
  } });
  assert.equal(r.failed, null);
});

test('glasses: the lowest line under a message is told what a tap and a double tap will really do', async () => {
  const { makeTools } = await import('../glasses/index.js'), kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
  const tools = makeTools({ draw() {}, kinds, post: async () => ({}) }), stop = { kind: 'timer', do: 'stop', all: true, lang: 'en' };
  tools.take(stop);
  assert.deepEqual(tools.onMessage, { back: false, forgets: false });
  tools.close(); tools.take(LIST); tools.away(); tools.take(stop);             // asked over the list, and no timer runs
  assert.deepEqual(tools.onMessage, { back: true, forgets: false });
  tools.tap(); assert.equal(tools.open, 'list', 'the tap brings the list back');
});

test('glasses: a message said over a list names the way back while its question is only just ending, and the tap takes it', async () => {
  const r = await runPage({ tool: LIST, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('show my list'); await page.until('the list', () => page.drawn().at(-1).includes('eggs'));
    page.opts.tool = { kind: 'timer', do: 'stop', all: true, lang: 'en' }; await askText('cancel all timers');
    await page.until('the message', () => page.drawn().at(-1).startsWith('No timer is running.')); await page.wait(700);
    if (!/Tap: back {3}Double tap: back$/.test(page.drawn().at(-1))) throw new Error(page.drawn().at(-1));
    page.tap(); await page.until('the list again', () => page.drawn().at(-1).includes('eggs')); await page.wait(200);
    if (page.calls('audioControl').length) throw new Error('the microphone came on');
  } });
  assert.equal(r.failed, null);
});

test('glasses: on the first screen a swipe up changes nothing, a swipe down asks for the apps, and a double tap leaves the app', async () => {
  const r = await runPage({ steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    if (page.screen().bottom !== 'Down: apps') throw new Error(page.screen().bottom);
    const before = page.drawn().length;
    page.swipeUp(); await page.wait(100); if (page.drawn().length !== before) throw new Error('a swipe drew something');
    page.swipeDown(); await page.until('the apps', () => page.drawn().at(-1).includes('Four.')); await page.wait(450);
    page.doubleTap(); await page.until('home', () => page.drawn().at(-1) === 'Local AI ready.\nTap to talk.'); await page.wait(50);
    page.doubleTap(); await page.until('the question to leave', () => page.calls('shutDownPageContainer').length === 1);
  } });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask')).map((f) => JSON.parse(f.body).text), ['show my apps']);
  assert.deepEqual(mic(r).filter(Boolean), []);
});

test('glasses: a swipe down asks for nothing while the screen says "Not ready", while the microphone is on, and before the first question', async () => {
  const none = async (options, before) => { const r = await runPage({ ...options, steps: `async (page) => { await page.until('started', () => page.drawn().length > 0); ${before} const n = page.drawn().length; page.swipeDown(); await page.wait(150); if (page.drawn().length !== n) throw new Error('it drew ' + page.drawn().at(-1)); }` }); assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask')), []); };
  await none({ healthBroken: true }, "await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));");
  await none({}, "page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));");
  await none({ store: '' }, '');
});

test('glasses: a timer that is up does not draw over the microphone, and gives back the answer it covered', async () => {
  await runPage({ tool: { kind: 'timer', do: 'start', seconds: 2, label: 'tea', lang: 'en' }, steps: async (page) => {
    const lens = () => document.getElementById('lens').textContent;       // the words of what is on the display
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('set a timer for two seconds');
    await page.until('the timer', () => /^Tea[\s\S]*█/.test(lens()));
    page.doubleTap(); await page.until('the timer runs on', () => lens().startsWith('Tea: up at '));
    page.tap(); await page.until('listening', () => lens().startsWith('Listening'));
    await page.wait(2500);
    if (!lens().startsWith('Listening')) throw new Error('the timer drew over the microphone');
    page.doubleTap();                                       // stops the recording: the display is free
    await page.until('the timer rings', () => lens().includes("Time's up"));
    await new Promise((done) => setTimeout(done, 700));      // a person takes a moment to see the ring
    page.tap(); await page.until('what was there before', () => lens() === 'Local AI ready.\nTap to talk.');
  } });
});

test('glasses: a timer is drawn in large digits, only what changes is sent again, and the first screen comes back after it', async () => {
  const r = await runPage({ paints: true, tool: { kind: 'timer', do: 'start', seconds: 50, label: 'tea', lang: 'en' }, steps: async (page) => {
    const timer = () => { const all = page.calls('rebuildPageContainer'); return all.find((c) => c.data.textObject.some((t) => t.content.startsWith('Tap: pause'))); };
    const sent = () => page.all.slice(page.all.indexOf(timer())).filter((c) => c.method === 'updateImageRawData').length;
    await page.until('ready', () => page.calls('updateImageRawData').length >= 4);
    await askText('set a timer for fifty seconds');
    await page.until('its page', () => timer()); await page.until('the pictures', () => sent() >= 4);
    await page.until('the next second', () => sent() >= 5);
    if (document.getElementById('lens-drawn').hidden) throw new Error('the phone does not show the picture');
    page.doubleTap(); await page.until('the first screen', () => page.calls('rebuildPageContainer').at(-1).data.textObject.some((t) => t.content.startsWith('Tap: talk   Down: open')));
    page.tap(); await page.until('listening', () => document.getElementById('lens').textContent.startsWith('Listening'));
    if (!document.getElementById('lens-drawn').hidden) throw new Error('the picture stayed on the phone');
  } });
  const n = r.calls.findIndex((c) => c.method === 'rebuildPageContainer' && c.data.textObject.some((t) => t.content.startsWith('Tap: pause'))), picture = r.calls[n].data;
  assert.equal(picture.imageObject.length, 4);
  assert.equal(picture.textObject.filter((t) => t.isEventCapture === 1).length, 1);
  assert.equal(picture.textObject.find((t) => t.isEventCapture === 1).content, ' ', 'the taps and swipes still arrive');
  const sent = r.calls.slice(n).filter((c) => c.method === 'updateImageRawData').map((c) => c.data.containerName);
  assert.deepEqual(sent.slice(0, 4), ['image1', 'image2', 'image3', 'image4'], 'all of it once');
});

test('glasses: what a tool still wanted to draw never covers "Listening"', async () => {
  await runPage({ paints: true, pictureMs: 150, tool: { kind: 'timer', do: 'start', seconds: 50, label: 'tea', lang: 'en' }, steps: async (page) => {
    const lens = () => document.getElementById('lens').textContent;
    await page.until('ready', () => page.calls('updateImageRawData').length >= 1);
    await askText('set a timer for fifty seconds');
    await page.until('the timer', () => page.calls('rebuildPageContainer').some((c) => c.data.textObject.some((t) => t.content.startsWith('Tap: pause'))));
    page.doubleTap(); await page.wait(30); page.tap();
    await page.until('listening', () => page.calls('audioControl').some((c) => c.data.isOpen));
    await page.wait(900);
    if (!lens().startsWith('Listening')) throw new Error('over the microphone: ' + lens());
  } });
});

test('glasses that do not take pictures show the same thing in words', async () => {
  const r = await runPage({ noPictures: true, tool: { kind: 'timer', do: 'start', seconds: 300, label: 'tea', lang: 'en' }, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('set a timer for five minutes');
    await page.until('the words', () => page.drawn().at(-1).startsWith('Tea'));
  } });
  assert.match(r.calls.filter((c) => c.method === 'rebuildPageContainer').at(-1).data.textObject.find((t) => t.containerName === 'main').content, /^Tea[\s\S]*█/);
});

test('glasses: a timer that rang over the first screen gives back one that is true now', async () => {
  await runPage({ tool: { kind: 'timer', do: 'start', seconds: 2, label: 'tea', lang: 'en' }, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('set a timer for two seconds');
    await page.until('the timer', () => /█/.test(document.getElementById('lens').textContent));
    page.doubleTap(); await page.until('the timer runs on', () => page.drawn().at(-1).startsWith('Tea: up at '));
    await page.until('the timer rings', () => page.drawn().at(-1).includes("Time's up"));
    await new Promise((done) => setTimeout(done, 700));      // a person takes a moment to see the ring
    page.tap(); await page.until('the first screen', () => page.drawn().at(-1).includes('Tap to talk'));
    if (page.drawn().at(-1).includes('Tea')) throw new Error('it still says that the timer runs');
  } });
});

test('an app that draws: when the glasses take no picture, the same screen comes in words', async () => {
  const view = { id: 's', n: 1, lines: ['Ring', '', '17 minutes left', '', 'Tap: pause'], asks: false, hear: '', reminders: [], picture: { shapes: [{ circle: [1, 2, 3] }], bottom: 'Tap: pause', words: '17 minutes left' } };
  const r = await runPage({ tool: { kind: 'app', do: 'run', app: { id: 'a', name: 'Ring' }, lang: 'en', view }, steps: async (page) => { 
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('Open Ring');
    await page.until('the words', () => page.drawn().at(-1).includes('17 minutes left'));
  } });
  const pages = r.calls.filter((c) => c.method === 'rebuildPageContainer');
  assert.ok(pages.some((c) => c.data.imageObject?.length === 4 && c.data.textObject.find((t) => t.isEventCapture).content === ' ' && c.data.textObject.some((t) => !t.isEventCapture && t.content === 'Tap: pause')), 'the page with four pictures is asked for');
  assert.equal(pages.at(-1).data.imageObject, undefined); assert.match(pages.at(-1).data.textObject.find((t) => t.containerName === 'main').content, /17 minutes left/);
});

test('with an app in use, an answer that never comes back says that it may have been done', async () => {
  const view = { id: 's', n: 1, lines: ['Score 1 : 0'], asks: false, hear: '', reminders: [] };
  const r = await runPage({ tool: { kind: 'app', do: 'run', app: { id: 'a', name: 'Score' }, lang: 'en', view }, steps: async (page) => {
    window.askText('open score');
    await page.until('the board', () => page.drawn().at(-1).includes('Score 1 : 0'));
    page.opts.ask = 'refuse';
    window.askText('our point');
    await page.until('the doubt', () => document.getElementById('st').textContent.includes('It may have been done'));
  } });
  assert.ok(drawn(r).some((t) => t.includes('It may have been done: look before you say it again.')), drawn(r).join(' | '));
});

test('with an app in use, an answer that breaks off after it arrived says that it may have been done', async () => {
  const view = { id: 's', n: 1, lines: ['Score 1 : 0'], asks: false, hear: '', reminders: [] };
  const r = await runPage({ tool: { kind: 'app', do: 'run', app: { id: 'a', name: 'Score' }, lang: 'en', view }, steps: async (page) => {
    window.askText('open score');
    await page.until('the board', () => page.drawn().at(-1).includes('Score 1 : 0'));
    page.opts.ask = 'drop-order';
    window.askText('our point');
    await page.until('the doubt', () => document.getElementById('st').textContent.includes('It may have been done'));
  } });
  assert.ok(drawn(r).some((t) => t.includes('It may have been done: look before you say it again.')), drawn(r).join(' | '));
});

test('phone: an app that listens can be answered in the box, and what is half typed stays there', async () => {
  const view = { id: 's', n: 1, lines: ['Money'], asks: false, hear: '', reminders: [] };
  const hears = { ...view, n: 2, hear: 'h1', voice: { on: true, text: 'Say the amount', bottom: 'Tap: done' } };
  const r = await runPage({ tool: { kind: 'app', do: 'run', app: { id: 'a', name: 'Money' }, lang: 'en', view }, do: { 'app-touch': hears, 'app-sound': { ...view, n: 3, lines: ['Noted'] } }, steps: async (page) => {
    const q = document.getElementById('q');
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('open Money');
    await page.until('the app', () => page.drawn().at(-1).includes('Money'));
    q.value = 'twel';                                        // begun before the box was the app's
    page.tap();
    await page.until('the box is the app\'s', () => q.placeholder === 'Type what you would say');
    if (q.value !== 'twel') throw new Error('what was half typed is gone');
    q.value = 'twelve'; q.oninput();
    q.onkeydown({ key: 'Enter' });
    await page.until('the app went on', () => page.drawn().at(-1).includes('Noted'));
  } });
  assert.deepEqual(mic(r), [true, false]);
  const sent = r.fetches.filter((f) => f.route.startsWith('do/app-sound')).map((f) => JSON.parse(f.body));
  assert.equal(sent.at(-1).words, 'twelve'); assert.equal(sent.some((b) => b.sound), false, 'no sound is sent');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 1, 'the typed words were not asked as a question');
});

// a tool that listens: a talk (glasses/stage.js), with the stand-in's answer to a piece of its sound
const MY_TALK = { kind: 'stage', do: 'open', lang: 'en', talk: { id: 'aaaaaaaaaaaa', title: 'Update', kind: 'points', minutes: 0, text: 'Welcome everyone\nNext steps' } };
const openTalk = `await page.until('ready', () => page.drawn().length > 0);
  window.askText('open my talk'); await page.until('the talk', () => page.drawn().at(-1).startsWith('Update'));`;
const withTalk = (body) => `async (page) => { ${openTalk} ${body} }`;

test('glasses: a talk listens only after a tap, its sound goes to the computer as it is, and the background ends the listening', async () => {
  const r = await runPage({ tool: MY_TALK, steps: withTalk(`
    if (page.calls('audioControl').length) throw new Error('the microphone was on before the tap');
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Mic on'));
    const loud = Array.from({ length: 48000 }, (_, i) => (i % 4 === 1 ? 20 : i % 4 === 3 ? 236 : 0));
    page.audio(new Array(9600).fill(0)); page.audio(loud); page.audio(new Array(16000).fill(0));
    await page.until('the sound at the computer', () => page.drawn().at(-1).includes('no computer'));
    page.foregroundExit(); await page.until('paused', () => page.drawn().at(-1).startsWith('Paused'));
    const n = page.drawn().length; page.foregroundEnter(); await page.until('drawn again', () => page.drawn().length > n);
    if (!page.drawn().at(-1).startsWith('Paused')) throw new Error('the talk is gone');`) });
  assert.deepEqual(mic(r), [true, false]);
  const sent = r.fetches.find((f) => f.route.startsWith('do/stage-hear')); assert.equal(sent.method, 'POST'); assert.ok(sent.body.length > 48000 && sent.body.length < 96000, String(sent.body.length));
  assert.equal(r.fetches.some((f) => f.route.startsWith('ask-audio')), false, 'a talk is never sent as a question');
});

test('glasses: a text sent before the page is ready opens after the start-up text, and is not drawn over', async () => {
  const r = await runPage({ holdHealth: true, whileStarting: true, sent: { id: 'x1', tool: { kind: 'stage', do: 'text', title: 'Note', text: 'Read this', lang: 'en' } }, steps: async (page) => {
    await page.wait(2500);
    if (page.drawn().some((t) => t.startsWith('Note'))) throw new Error('drawn before the page had started');
    page.releaseHealth(); await page.until('the start-up text', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await page.wait(7000);
  } });
  assert.match(drawn(r).at(-1), /^Note/);
});

test('glasses: Even\'s menu over a talk switches the microphone off, and the talk is still there', async () => {
  const r = await runPage({ tool: MY_TALK, steps: withTalk(`
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Mic on'));
    await page.wait(1600); page.hold(); await page.wait(50); if (!page.drawn().at(-1).includes('Mic on')) throw new Error('a resting finger ended the talk');
    page.foregroundEnter(); await page.until('paused', () => page.drawn().at(-1).startsWith('Paused'));
    page.foregroundExit(); await page.wait(50); page.foregroundEnter(); await page.wait(50);
    if (!page.drawn().at(-1).startsWith('Paused')) throw new Error('the talk is gone');`) });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: a talk paused while its microphone is starting leaves the microphone off, however late the yes comes', async () => {
  const r = await runPage({ tool: MY_TALK, holdMic: true, steps: withTalk(`
    page.tap(); await page.until('starting', () => page.drawn().at(-1).includes('Mic starting'));
    page.doubleTap(); await page.until('paused', () => page.drawn().at(-1).startsWith('Paused'));
    const off = page.calls('audioControl').filter((c) => !c.data.isOpen).length;
    page.releaseMic(); await page.until('off once more', () => page.calls('audioControl').filter((c) => !c.data.isOpen).length > off);
    await page.wait(50); if (/^[^\\n]*Mic on/.test(page.drawn().at(-1))) throw new Error('it says it listens');`) });
  assert.equal(mic(r).at(-1), false); assert.equal(r.calls.some((c) => c.method === 'shutDownPageContainer'), false, 'and the app stays open');
});

const PRACTICE = { kind: 'practice', about: 'Asking for a raise', who: 'Your boss', role: 'the boss', opener: 'You wanted to see me?', turns: 5, cloud: '', mark: '', lang: 'en' };
const ROLE = { tool: PRACTICE, do: { 'practice-hear': { heard: 'I want a raise' }, 'practice-reply': { reply: 'Why now?' } } };
test('glasses: a practice has the microphone from tap to tap, and sends the recording as it is', async () => {
  const r = await runPage({ ...ROLE, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('let me practise asking for a raise');
    await page.until('the boss', () => page.drawn().at(-1).includes('You wanted to see me?'));
    if (page.calls('audioControl').length) throw new Error('the microphone came on by itself');
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Listening'));
    page.audio([1, 2, 3, 4]); page.tap(); await page.until('the answer', () => page.drawn().at(-1).includes('Why now?'));
    await askText('Because I earned it'); await page.wait(50);
  } });
  assert.deepEqual(mic(r).slice(0, 2), [true, false]);
  assert.deepEqual(r.fetches.find((f) => f.route === 'do/practice-hear').body, [1, 2, 3, 4]);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-')).length, 1, 'a typed line goes to the practice, not to the model as a question');
  assert.deepEqual(JSON.parse(r.fetches.filter((f) => f.route === 'do/practice-reply').at(-1).body).talk.map((t) => t.me), ['I want a raise', 'Because I earned it']);
  assert.ok(r.logs.every((l) => !/raise|Why now/.test(l.join(' '))), 'nothing of it is written to the console on the phone');
});
test('glasses: in the background a practice loses the microphone and stays open; a timer does not ring over it while it listens', async () => {
  const r = await runPage({ ...ROLE, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    page.opts.tool = { kind: 'timer', do: 'start', seconds: 1, label: 'tea', lang: 'en' };
    const scene = { kind: 'practice', about: 'x', who: 'Your boss', role: 'the boss', opener: 'You wanted to see me?', turns: 5, cloud: '', mark: '', lang: 'en' };
    await askText('set a timer for one second'); page.opts.tool = scene; await askText('let me practise asking for a raise');
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Listening'));
    await page.wait(2200); if (!page.drawn().at(-1).includes('Listening')) throw new Error('the timer drew over the microphone');
    page.foregroundExit(); await page.until('stopped', () => page.drawn().some((t) => t.includes('Recording stopped')));
    await page.until('the timer', () => document.getElementById('lens').textContent.includes("Time's up"));   // drawn as a picture
    await new Promise((done) => setTimeout(done, 700));      // a person takes a moment to see the ring
    page.tap(); await page.until('the practice again', () => page.drawn().at(-1).includes('You wanted to see me?') || page.drawn().at(-1).includes('Recording stopped'));
  } });
  assert.deepEqual(mic(r)[0], true); assert.equal(mic(r).at(-1), false);
  assert.equal(r.fetches.filter((f) => f.route === 'do/practice-hear').length, 0, 'what it heard was thrown away');
});

test('glasses: a tool whose microphone answers late or not at all never leaves it on', async () => {
  const open = async (page) => { await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk'))); await askText('let me practise asking for a raise'); };
  // the first start says yes after the second was asked for, and the second says no
  const two = await runPage({ ...ROLE, micStarts: [{ hold: true }, { hold: true, answer: false }], open: open.toString(), steps: async (page) => {
    await (0, eval)(`(${page.opts.open})`)(page);
    page.tap(); await page.until('one start', () => page.calls('audioControl').length === 1);
    page.foregroundExit(); page.foregroundEnter(); page.tap(); await page.until('two starts', () => page.calls('audioControl').filter((c) => c.data.isOpen).length === 2);
    page.releaseStart(0); await page.wait(50); page.releaseStart(1); await page.until('said', () => page.drawn().at(-1).includes('did not start')); await page.wait(50);
  } });
  assert.equal(mic(two).at(-1), false);
  // the system closes the app: the recording is thrown away, and not sent when its time is up
  const shut = await runPage({ ...ROLE, open: open.toString(), steps: async (page) => {
    await (0, eval)(`(${page.opts.open})`)(page);
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Listening')); page.audio([1, 2]);
    page.systemExit(); await page.until('the microphone is off', () => page.calls('audioControl').at(-1).data.isOpen === false); await page.wait(50);
  } });
  assert.equal(mic(shut).at(-1), false); assert.equal(shut.fetches.filter((f) => f.route.startsWith('do/practice')).length, 0);
});


test('glasses: the interpreter opens the microphone with a tap, and it goes off when the app is closed', async () => {
  const r = await runPage({ tool: TALK, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('interpret Spanish');
    await page.until('the interpreter', () => /Spanish/.test(page.drawn().at(-1)));
    if (page.calls('audioControl').length) throw new Error('it listens before a tap');
    page.tap(); await page.until('the microphone', () => page.calls('audioControl').length === 1 && /Listening/.test(page.drawn().at(-1)));
    page.systemExit(); await page.until('the microphone is off', () => page.calls('audioControl').at(-1).data.isOpen === false);
    await page.wait(1300);
    if (!document.getElementById('tool-row').hidden) throw new Error('the interpreter is still open');
  } });
  assert.equal(mic(r)[0], true); assert.ok(mic(r).slice(1).every((on) => !on), 'it is not switched on again');
  assert.ok(r.fetches.every((f) => !f.route.includes('interpret-hear')), 'nothing that was being said is sent');
});

test('glasses: a start of the interpreter that was called off and says yes late does not leave the microphone on', async () => {
  const r = await runPage({ tool: TALK, micStarts: [{ hold: true, answer: true }, { hold: true, answer: false }], steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    const open = async () => { await askText('interpret Spanish'); await page.until('the interpreter', () => /Spanish/.test(page.drawn().at(-1))); page.tap(); };
    await open(); await page.until('the first start', () => page.calls('audioControl').filter((c) => c.data.isOpen).length === 1);
    page.doubleTap(); await open(); await page.until('the second start', () => page.calls('audioControl').filter((c) => c.data.isOpen).length === 2);
    page.releaseStart(0); await page.wait(50); page.releaseStart(1); await page.wait(200);
  } });
  assert.equal(mic(r).at(-1), false, 'the last word to the microphone is off');
  assert.ok(mic(r).lastIndexOf(false) > mic(r).lastIndexOf(true));
});

test('phone without the glasses: a tool is shown with buttons, and they are gone when it is closed', async () => {
  const r = await runPage({ evenApp: false, tool: LIST, steps: async (page) => {
    const $ = (id) => document.getElementById(id);
    await page.until('ready', () => $('st').textContent === 'Ready.');
    await askText('Shopping list: milk, eggs, bread');
    if ($('tool-row').hidden) throw new Error('no buttons');
    $('t-tap').onclick(); await page.until('a tick', () => $('lens').textContent.includes('1/3'));
    $('t-close').onclick(); await page.until('closed', () => $('lens').textContent .endsWith('Local AI ready.'));
    if (!$('tool-row').hidden) throw new Error('the buttons stayed');
  } });
  assert.equal(r.elements['tool-row'].hidden, true);
});

// ---- the words while they are spoken --------------------------------------------------------
test('listening along: the words show while they are spoken, and the tap sends only what the computer does not have', async () => {
  const r = await runPage({ hear: [{ text: 'what is' }], again: false, steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3, 4]);
    await page.until('the words', () => page.drawn().includes('Listening...\nTap to send.\n\nwhat is'));
    page.audio([5, 6]); page.tap();
    await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
  } });
  const [asked] = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.match(asked.route, /\?id=[0-9a-f]{24}&from=4&stream=live/); assert.deepEqual(asked.body, [5, 6]);
  assert.ok(drawn(r).includes('Q: what is\n\nThinking...'));
});
test('listening along: a computer that has lost the sound gets all of it once more', async () => {
  const r = await runPage({ hear: [{ text: 'what is' }], again: true, steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3, 4]); await page.until('the words', () => page.drawn().some((t) => t.includes('what is')));
    page.tap(); await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
  } });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-audio')).map((f) => f.body), [[], [1, 2, 3, 4]]);
});
test('sending after a pause: the display says so, the question goes out by itself, and a tap that comes too late does not start another', async () => {
  const r = await runPage({ lateTaps: true, hear: [{ text: 'what is', auto: true }, { text: 'what is two', auto: true, done: true }], steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2]); await page.until('the promise', () => page.drawn().includes('Listening...\nPause to send, or tap.\n\nwhat is'));
    page.audio([3, 4]); await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    await page.wait(20); page.tap(); await page.wait(200);
  } });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
  assert.deepEqual(mic(r), [true, false], 'the microphone did not come on again');
  assert.match(drawn(r).at(-1), /Four\./);
});
test('sending after a pause: when the computer stops listening along, the display stops promising it', async () => {
  const r = await runPage({ hear: [{ text: 'what is', auto: true }, { off: true }], steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2]); await page.until('the promise', () => page.drawn().some((t) => t.includes('Pause to send')));
    page.audio([3, 4]); await page.until('no promise', () => page.drawn().at(-1) === 'Listening...\nTap to send.\n\nwhat is');
  } });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});
test('listening along: a recording that is called off is forgotten on the computer', async () => {
  const r = await runPage({ hear: [{ text: 'what is' }], steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2]); await page.until('the words', () => page.drawn().some((t) => t.includes('what is')));
    page.foregroundExit(); await page.until('forgotten', () => page.fetched('hear/forget'));
  } });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

// ---- the microphone of a tool that listens while it is open (hear and deaf in app.html) ----------

/** Runs the steps with captions opened by a question and waiting for the tap that starts the microphone. */
const withCaptions = (steps, more = {}) => runPage({
  tool: CAPTIONS, ...more, then: steps.toString(),
  steps: async (page) => {
    page.voice = () => { const v = new Int16Array(1600); for (let i = 0; i < v.length; i++) v[i] = i % 1300 < 1000 ? 8000 * Math.sin(i / 5) : 0; return [...new Uint8Array(v.buffer)]; };
    page.mics = (open) => page.calls('audioControl').filter((c) => c.data.isOpen === open).length;
    page.shows = (text) => page.until(text, () => page.drawn().at(-1)?.includes(text));
    window.askText('start captions');
    await page.shows('Tap: start');
    if (page.mics(true)) throw new Error('the microphone is on before the tap');
    await (0, eval)(`(${page.opts.then})`)(page);
  },
});
const heardBy = (r, route) => r.fetches.filter((f) => f.route.startsWith(route));

test("tools: after another app had the glasses, the phone's own buttons start the microphone again", async () => {
  const r = await withCaptions(async (page) => {
    page.foregroundExit(); page.foregroundEnter(); await page.wait(100);
    document.getElementById('t-tap').onclick();
    await page.shows('MIC ON');
  });
  assert.deepEqual(mic(r), [true]);
});

test('tools: captions switch the microphone on with a tap, send the sound as it is, and closing switches it off', async () => {
  const r = await withCaptions(async (page) => {
    page.tap(); await page.shows('MIC ON');
    for (let i = 0; i < 20; i++) page.audio(page.voice());
    await page.shows('They said this');
    page.doubleTap(); await page.until('off', () => page.mics(false) === 1);
    const sent = page.sent(); for (let i = 0; i < 20; i++) page.audio(page.voice());
    await page.wait(100); if (page.sent() !== sent) throw new Error('sound was sent after closing');
  });
  assert.deepEqual(mic(r), [true, false]);
  const [first] = heardBy(r, 'do/captions-hear');
  assert.equal(first.method, 'POST'); assert.ok(Array.isArray(first.body) && first.body.length > 32000, 'bytes, not JSON');
  assert.equal(r.calls.filter((c) => c.method === 'shutDownPageContainer').length, 0, 'a double tap closes the captions, not the app');
  assert.ok(!heardBy(r, 'ask-audio').length);
});
test('tools: when the app goes to the background, the microphone goes off and the display says so, also after coming back', async () => {
  const r = await withCaptions(async (page) => {
    page.tap(); await page.shows('MIC ON');
    page.foregroundExit(); await page.shows('Microphone off');
    const n = page.drawn().length; page.foregroundEnter(); await page.until('drawn again', () => page.drawn().length > n);
    page.tap(); await page.shows('MIC ON');
  });
  assert.deepEqual(mic(r), [true, false, true]);
  assert.deepEqual(drawn(r).slice(-4).map((t) => t.split('\n')[0]), ['Microphone off', 'Microphone off', 'Captions', '● MIC ON   Captions']);
  const out = await withCaptions(async (page) => { page.tap(); await page.shows('MIC ON'); page.systemExit(); await page.shows('Tap to talk'); });
  assert.equal(mic(out).at(-1), false); assert.doesNotMatch(out.elements.lens.textContent, /MIC ON/);
});
test('tools: a start that is slow, refused, late or never answered leaves the microphone off', async () => {
  const closed = withCaptions(async (page) => {
    page.tap(); await page.shows('Starting the microphone'); page.tap(); page.doubleTap(); await page.until('off', () => page.mics(false) === 1);
    page.releaseStart(0); await page.until('off once more, after the late yes', () => page.mics(false) === 2);
  }, { micStarts: [{ hold: true }] });
  const refused = withCaptions(async (page) => { page.tap(); await page.shows('The microphone did not start'); }, { micStarts: [{ answer: false }] });
  const never = withCaptions(async (page) => {
    page.tap(); await page.shows('The microphone did not start'); page.releaseStart(0); await page.until('off after the late yes', () => page.mics(false) === 2);
  }, { micStarts: [{ hold: true }], hearMs: 200 });
  for (const [r, says] of [[await closed, 'closed'], [await refused, 'refused'], [await never, 'never']]) {
    assert.equal(mic(r).filter(Boolean).length, 1, says); assert.equal(mic(r).at(-1), false, `${says}: off at the end`); assert.ok(!drawn(r).some((t) => t.includes('MIC ON')), says);
  }
});
test('tools: Talk or a typed question ends the captions; the sound after that belongs to the question', async () => {
  const talk = await withCaptions(async (page) => {
    page.tap(); await page.shows('MIC ON'); page.opts.tool = undefined;
    window.toggleMic(); await page.shows('Listening...'); page.audio([1, 2]); window.toggleMic(); await page.shows('Four.');
  });
  assert.deepEqual(mic(talk), [true, false, true, false]); assert.deepEqual(heardBy(talk, 'ask-audio')[0].body, [1, 2]); assert.equal(heardBy(talk, 'do/captions-hear').length, 0);
  const typed = await withCaptions(async (page) => { page.tap(); await page.shows('MIC ON'); page.opts.tool = undefined; window.askText('two plus two'); await page.shows('Four.'); });
  assert.deepEqual(mic(typed), [true, false]);
});
test('tools: Talk while the captions are still starting: a late yes never leaves the microphone on when the question did not start', async () => {
  const r = await withCaptions(async (page) => {
    page.tap(); await page.shows('Starting the microphone'); window.toggleMic(); await page.until('the second start', () => page.mics(true) === 2);
    page.releaseStart(0); await page.wait(50); page.releaseStart(1); await page.until("told that it didn't start", () => page.drawn().at(-1).startsWith("The microphone didn't start")); await page.wait(50);
  }, { micStarts: [{ hold: true }, { hold: true, answer: false }] });
  assert.equal(mic(r).at(-1), false, JSON.stringify(mic(r)));
});
test('tools: a screen the glasses did not take is drawn again; when "MIC ON" cannot be shown, the microphone goes off', async () => {
  const once = await withCaptions(async (page) => {
    let lose = 1; page.draw = async (c) => !(c.includes('MIC ON') && lose-- > 0);
    page.tap(); await page.until('shown', () => page.arrived?.at(-1).includes('MIC ON')); if (page.mics(false)) throw new Error('one lost update ended it');
  });
  assert.deepEqual(mic(once), [true]);
  for (const how of ['refused', 'never answered']) {
    const r = await withCaptions(async (page) => {
      page.draw = async (c) => (c.includes('MIC ON') ? (page.opts.how === 'refused' ? false : new Promise(() => {})) : true);
      page.tap(); await page.until('off', () => page.mics(false) === 1); await page.until('said', () => page.arrived.at(-1).startsWith('Microphone off'));
    }, { how, drawMs: 100 });
    assert.deepEqual(mic(r), [true, false], how);
  }
  const off = await withCaptions(async (page) => { page.tap(); await page.shows('MIC ON'); let lose = 2; page.draw = async (c) => !(c.startsWith('Local AI') && lose-- > 0); page.doubleTap(); await page.until('home', () => page.arrived?.at(-1).startsWith('Local AI')); });
  assert.deepEqual(mic(off), [true, false]);
});
test('tools: a caption still waiting to be drawn never covers what the page shows after it', async () => {
  for (const how of ['typed', 'talk']) {
    const r = await withCaptions(async (page) => {
      page.draw = async () => { await page.wait(120); return true; };
      page.tap(); await page.shows('MIC ON'); for (let i = 0; i < 20; i++) page.audio(page.voice()); await page.shows('They said this');
      page.swipeUp(); page.tap(); page.opts.tool = undefined; page.opts.askDelayMs = 1200;
      if (page.opts.how === 'typed') window.askText('two plus two'); else window.toggleMic();
      await page.wait(900);
      const shown = page.arrived.at(-1); if (shown.includes('MIC ON') || document.getElementById('lens').textContent.includes('MIC ON')) throw new Error('still says: ' + shown);
    }, { how });
    assert.match(drawn(r).at(-1), how === 'typed' ? /Thinking\.\.\.$/ : /^Listening/);
  }
});
test('tools: sound that comes when nobody wants it switches the microphone off again', async () => {
  const r = await withCaptions(async (page) => {
    page.tap(); await page.shows('MIC ON'); page.refuseOff = true; page.doubleTap();
    const from = performance.now();
    while (performance.now() - from < 1300) { page.audio(page.voice()); await page.wait(50); }
    // told once and then once a second at most: a slow computer may take longer over this and tell it a third time
    const offs = page.mics(false), most = 1 + Math.floor((performance.now() - from) / 1000);
    if (offs < 2 || offs > most) throw new Error(`told ${offs} times, not once more for each second (${most} at most)`);
  });
  assert.ok(mic(r).filter((on) => !on).length >= 2);
});
test('tools: the late yes of an old question does not switch the microphone of the captions off', async () => {
  const r = await withCaptions(async (page) => {
    page.doubleTap(); page.tap(); await page.shows("The microphone didn't start"); window.askText('start captions'); await page.shows('Tap: start'); page.tap(); await page.shows('MIC ON');
    page.releaseStart(0); await page.wait(100);
  }, { micStarts: [{ hold: true }, {}], listenMs: 200 });
  assert.equal(mic(r).at(-1), true);
});
test('tools: taking the glasses off while captions listen switches the microphone off, and the display says so', async () => {
  const r = await withCaptions(async (page) => {
    page.glassesAre({ isWearing: true }); page.tap(); await page.shows('MIC ON'); page.glassesAre({ isWearing: false }); await page.shows('The glasses were taken off.');
  });
  assert.deepEqual(mic(r), [true, false]); assert.match(drawn(r).at(-1), /^Microphone off/);
});
// ---- the answer: written as it comes, stopped, turned, changed ------------------------------
const noZone = (route) => route.replace(/&zone=[^&]*$/, '');
const Q1 = { heard: 'what is the moon', turn: 't1', lang: 'en' };
const done = (reply, more = {}) => ({ done: true, ...Q1, reply, ...more });
const LONG = Array.from({ length: 60 }, (_, i) => `Fact number ${i} about the moon.`).join(' ');
const idle = "() => !document.getElementById('s').disabled && document.getElementById('st').textContent !== 'Asking the model...'";
const speak = `page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2, 3]); page.tap();`;
const steps = (body) => `async (page) => { await page.until('ready', () => page.drawn().at(-1).endsWith('Tap to talk.')); const idle = ${idle}; ${body} }`;

test('glasses: the question shows before the answer, the answer writes itself, and the bottom line says that a tap stops it', async () => {
  const r = await runPage({ asks: [[[Q1, 50], [{ answer: 'The moon' }, 600], [{ answer: 'The moon is a rock' }, 600], [done('The moon is a rock.'), 600]]],
    steps: steps(`${speak}
      await page.until('the question', () => page.screen().top === 'what is the moon' && page.screen().main === 'Thinking...');
      await page.until('the first words', () => page.screen().main === 'The moon');
      if (page.screen().bottom !== 'Tap: stop') throw new Error('bottom: ' + page.screen().bottom);
      await page.until('the end', () => page.screen().main === 'The moon is a rock.' && page.screen().bottom === 'Tap: talk   Down: tell me more');`) });
  assert.ok(r.fetches.some((f) => /^ask-audio\?stream=live&zone=./.test(f.route)), 'with the time zone, for "what time is it"');
});

test('glasses: a tap stops the answer; what was written stays, and the microphone stays off', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [{ answer: 'The moon is' }, 50], [done('never'), 5000]]],
    steps: steps(`${speak} await page.until('some words', () => page.screen().main === 'The moon is'); page.tap();
      await page.until('stopped', () => page.screen().bottom.startsWith('Stopped'));`) });
  assert.deepEqual(r.stopped.map(noZone), ['ask-audio?stream=live'], 'the computer is told');
  assert.equal(drawn(r).at(-1), 'Q: what is the moon\n\nThe moon is');
  assert.deepEqual(mic(r), [true, false]);
  assert.equal(r.elements.st.textContent, 'Stopped.');
});

test('glasses: a tap while nothing has come yet stops too, and the next tap talks', async () => {
  const r = await runPage({ asks: [[[Q1, 5000]]], steps: steps(`${speak} await page.until('thinking', () => page.drawn().at(-1) === 'Thinking...'); page.tap();
    await page.until('stopped', () => page.drawn().at(-1) === 'Stopped.\\nTap to talk.'); await page.until('free', idle);
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));`) });
  assert.deepEqual(mic(r), [true, false, true]);
});

test('glasses: a tap just after the last word does not start the microphone', async () => {
  const r = await runPage({ lateTaps: true, asks: [[[Q1, 0], [{ answer: 'The moon is a rock.' }, 50], [done('The moon is a rock.'), 700]]],
    steps: steps(`${speak} await page.until('the end', () => page.screen().bottom === 'Tap: talk   Down: tell me more'); page.tap(); await page.wait(150);`) });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: when the connection breaks, the part of the answer that arrived can still be read', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [{ answer: 'The moon is' }, 50], ['drop', 600]]],
    steps: steps(`${speak} await page.until('cut off', () => page.screen().bottom.startsWith('Cut off'));`) });
  assert.equal(drawn(r).at(-1), 'Q: what is the moon\n\nThe moon is');
  assert.equal(r.elements.st.textContent, 'The connection to the computer was lost. Try again.', 'words of an answer had come: nothing can have been done');
});

// ---- the first words of an answer do not wait for "Thinking" ----
test('glasses: the first words are drawn at once, and what stands at the end is the newest', async () => {
  // the whole answer follows sooner than the pause between two changes of an answer that grows
  const r = await runPage({ drawDelayMs: 40, asks: [[[Q1, 0], [{ answer: 'The moon' }, 150], [done('The moon is a rock.'), 250]]],
    steps: steps(`${speak} await page.until('the whole answer', () => page.screen().bottom.startsWith('Tap: talk')); await page.wait(700);`) });
  const all = drawn(r);
  assert.ok(all.includes('Q: what is the moon\n\nThe moon'), `the first words waited: ${JSON.stringify(all)}`);
  assert.equal(all.at(-1), 'Q: what is the moon\n\nThe moon is a rock.');
  assert.deepEqual(r.overtook, [], 'one screen at a time, in order');
});

test('glasses: the first word of an answer does not stand there alone for long, and the changes after it keep their pause', async () => {
  // as the computer sends them: the first word at once, then what has come since, every 300 ms
  const r = await runPage({ drawDelayMs: 40, asks: [[[Q1, 0], [{ answer: 'The' }, 150], [{ answer: 'The moon is a rock.' }, 300], [{ answer: 'The moon is a rock. It is' }, 200], [done('The moon is a rock. It is far.'), 200]]],
    steps: steps(`${speak} await page.until('the whole answer', () => page.screen().bottom.startsWith('Tap: talk')); await page.wait(100);`) });
  const all = drawn(r).map((t) => t.split('\n\n').at(-1)).filter((t) => t.startsWith('The'));
  assert.deepEqual([...new Set(all)], ['The', 'The moon is a rock.', 'The moon is a rock. It is far.'], 'the sentence is there before the end is; what comes straight behind it waits');
  assert.deepEqual(r.overtook, [], 'one screen at a time, in order');
});

test('glasses: a "Thinking" sign that is not yet sent when the first words arrive is not sent at all', async () => {
  const r = await runPage({ paints: true, asks: [[[Q1, 0], [{ answer: 'The moon' }, 200], [done('The moon is a rock.'), 800]]], steps: async (page) => {
    await page.until('ready', () => page.drawn().length > 0); await page.wait(200);
    // the glasses are slow to take the page under the sign: the first words arrive meanwhile
    page.draw = async (c) => { if (c.includes('what is the moon') && !c.includes('rock')) await page.wait(500); return true; };
    page.opts.from = page.calls().length; askText('what is the moon');
    await page.until('the whole answer', () => (page.arrived ?? []).at(-1) === 'The moon is a rock.'); await page.wait(200);
  } });
  const under = r.calls.findIndex((c) => c.method === 'rebuildPageContainer' && c.data.textObject.some((t) => t.content.startsWith('what is the moon')) && c.data.imageObject);
  assert.ok(under >= 0, 'the page for the sign was asked for');
  assert.equal(r.calls.slice(under).filter((c) => c.method === 'updateImageRawData').length, 0, 'the sign went after its time');
});

test('glasses: a tool that is known at once draws no question text first', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [done('A list.', { tool: LIST }), 0]]], steps: steps(`${speak} await page.until('the list', () => /milk/i.test(page.last() ?? '')); await page.wait(700);`) });
  assert.ok(!drawn(r).some((t) => t.includes('what is the moon')), JSON.stringify(drawn(r)));
});

test('glasses: "Listening..." stays while the microphone is on, also when it is switched on right after an answer', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [{ answer: 'The moon' }, 50], [done('The moon is a rock.'), 50]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main === 'The moon is a rock.'); await page.until('free', idle);
      page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); await page.wait(1200);`) });
  const from = r.calls.findLastIndex((c) => c.method === 'audioControl' && c.data.isOpen), shown = screens(r.calls), before = screens(r.calls.slice(0, from)).length;
  assert.ok(from > 0 && shown.length > before, 'the screen that says so came after the microphone');
  for (const s of shown.slice(before)) assert.match(s.main, /^Listening/, 'nothing else covers it');
});

test('glasses: pages can be turned while the answer is still being written, and the page being read stays put', async () => {
  await runPage({ asks: [[[Q1, 0], [{ answer: LONG.slice(0, 900) }, 50], [{ answer: LONG.slice(0, 1500) }, 700], [done(LONG), 700]]],
    steps: steps(`${speak} await page.until('page 1', () => page.screen().bottom.startsWith('1/')); const first = page.screen().main;
      page.swipeDown(); await page.until('page 2', () => page.screen().bottom.startsWith('2/')); const second = page.screen().main;
      await page.until('the end', idle); await page.wait(50);
      if (!page.screen().bottom.startsWith('2/')) throw new Error('moved: ' + page.screen().bottom);
      if (!page.screen().main.startsWith(second.slice(0, 100)) || second === first) throw new Error('the page changed');`) });
});

test('glasses: only a swipe past the end asks for more; it comes on a new page, and once there is no more, no swipe asks again', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [done('The moon is a rock.'), 0]],
    [[{ ...Q1, again: 'more' }, 0], [{ answer: 'It has' }, 50], [done('It has craters.', { again: 'more' }), 600]],
    [[{ ...Q1, again: 'more' }, 0], [done('That is all.', { again: 'more', nothing: true }), 50]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().bottom === 'Tap: talk   Down: tell me more'); await page.until('free', idle);
      page.swipeUp(); await page.wait(50); if (page.calls('audioControl').length !== 2) throw new Error('mic');
      page.swipeDown(); await page.until('more', () => page.screen().main === 'It has craters.' && page.screen().bottom.startsWith('2/2')); await page.until('free', idle);
      page.swipeUp(); await page.until('back', () => page.screen().main === 'The moon is a rock.');
      page.swipeDown(); page.swipeDown(); await page.wait(100);
      if (page.screen().bottom.includes('That is all')) throw new Error('two quick swipes asked for more');
      await page.wait(650); page.swipeDown(); await page.until('nothing more', () => page.screen().bottom.includes('That is all.')); await page.until('free', idle);
      await page.wait(650); page.swipeDown(); await page.wait(100);`) });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-again')).map((f) => JSON.parse(f.body)), [{ how: 'more', turn: 't1' }, { how: 'more', turn: 't1' }]);
  // the phone's display goes to where the newest part begins (glasses/phone.js)
  assert.match(r.elements.lens.textContent.slice(Number(r.elements.lens.attributes['data-from'])), /^It has craters\./);
});

test('glasses: the menu changes the answer; a change that fails or is stopped leaves the answer as it was', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [done('The moon is a big rock far away.'), 0]],
    [[{ ...Q1, again: 'shorter' }, 0], [done('A rock.', { again: 'shorter' }), 0]],
    [[{ ...Q1, again: 'simply' }, 0], [{ error: 'The model fell over.' }, 0]],
    [[{ ...Q1, again: 'simply' }, 0], [{ answer: 'Think of' }, 50], [done('never'), 5000]],
    [[{ ...Q1, again: 'mandarin' }, 0], [done('一块石头。', { again: 'mandarin' }), 0]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main.startsWith('The moon')); await page.until('free', idle);
      page.menu(1); await page.until('shorter', () => page.screen().main === 'A rock.'); await page.until('free', idle);
      page.menu(2); await page.until('the problem', () => page.screen().main === 'The model fell over.'); await page.until('free', idle);
      page.swipeUp(); await page.until('the answer again', () => page.screen().main === 'A rock.' && page.screen().top === 'what is the moon');
      page.menu(2); await page.until('some words', () => page.screen().main === 'Think of'); page.tap(); await page.until('as it was', () => page.screen().main === 'A rock.'); await page.until('free', idle);
      page.menu(3); await page.until('Mandarin', () => page.screen().main === '一块石头。');`) });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-again')).map((f) => JSON.parse(f.body).how), ['shorter', 'simply', 'simply', 'mandarin']);
  const menus = r.calls.filter((c) => c.data?.menuObject).map((c) => c.data.menuObject.menuItems.map((i) => i.itemName));
  assert.deepEqual(menus[0], ['My apps', 'New conversation', 'Help'], 'nothing about an answer while there is none');
  assert.deepEqual(menus[1], ['Shorter', 'Explain simply', 'In Mandarin', "That's not what I said", 'New conversation', 'Help']);
  assert.equal(menus.at(-1)[2], 'In English', 'an answer in Mandarin offers English');
  assert.equal(menus.length, 3, 'the page is rebuilt only when the menu changes');
});

test("glasses: \"That's not what I said\" listens again, survives the menu closing, and the next question replaces the misheard one", async () => {
  const r = await runPage({ asks: [[[Q1, 0], [done('A rock.'), 0]], [[{ heard: 'what is a balloon', turn: 't2', lang: 'en' }, 0], [{ done: true, heard: 'what is a balloon', turn: 't2', lang: 'en', reply: 'A bag of air.' }, 0]], [[Q1, 0], [done('A rock.'), 0]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); await page.until('free', idle);
      page.foregroundEnter(); page.menu(4); await page.wait(200); page.foregroundExit();
      await page.until('listening', () => page.screen().main === 'Listening...\\nSay it again.\\nTap to send.'); page.audio([4]); page.tap();
      await page.until('the new answer', () => page.screen().main === 'A bag of air.'); await page.until('free', idle); await page.wait(450);
      ${speak} await page.until('the third answer', () => page.screen().main === 'A rock.'); await page.until('free', idle);`) });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-audio')).map((f) => noZone(f.route)), ['ask-audio?stream=live', 'ask-audio?instead=t1&stream=live', 'ask-audio?stream=live']);
});

test('glasses: opening the menu over a recording switches the microphone off', async () => {
  const r = await runPage({ steps: steps(`page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.foregroundEnter();
    await page.until('stopped', () => page.drawn().at(-1) === 'Recording stopped.\\nTap to talk.');`) });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: an answer covered by a recording that was thrown away comes back with a swipe up', async () => {
  await runPage({ asks: [[[Q1, 0], [done('A rock.'), 0]]], steps: steps(`${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); await page.until('free', idle); await page.wait(450);
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.foregroundEnter();
    await page.until('stopped', () => page.screen().main.startsWith('Recording stopped')); if (page.screen().bottom !== 'Up: last answer') throw new Error(page.screen().bottom);
    page.swipeUp(); await page.until('the answer again', () => page.screen().main === 'A rock.' && page.screen().top === 'what is the moon');`) });
});

test('glasses: "New conversation" makes the computer and the page forget; Help asks "help"', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [done('A rock.'), 0]], [[{ ...Q1, heard: 'help' }, 0], [done('You can ask me things.'), 0]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); await page.until('free', idle);
      page.menu(5); await page.until('new', () => page.screen().main === 'New conversation.\\nTap to talk.'); await page.until('free', idle);
      page.swipeUp(); await page.wait(50); if (page.screen().main === 'A rock.') throw new Error('it was not forgotten');
      page.menu(1); await page.until('nothing there', () => page.screen().main.startsWith('No answer yet'));
      page.menu(6); await page.until('help', () => page.screen().main === 'You can ask me things.');`) });
  assert.ok(r.fetches.some((f) => f.route === 'reset' && f.method === 'POST'));
  assert.equal(JSON.parse(r.fetches.find((f) => f.route.startsWith('ask-text')).body).text, 'help');
});

test('phone without the glasses: buttons change the answer, and a misheard question comes back into the box', async () => {
  const r = await runPage({ evenApp: false, asks: [[[Q1, 0], [done('A big rock.'), 0]], [[{ ...Q1, again: 'shorter' }, 0], [done('A rock.', { again: 'shorter' }), 0]], [[Q1, 0], [done('Air.'), 0]]],
    steps: `async (page) => { const $ = (id) => document.getElementById(id), idle = ${idle};
      await page.until('ready', () => $('st').textContent === 'Ready.');
      if (!$('answer-row').hidden) throw new Error('buttons without an answer');
      await askText('what is the moon'); if ($('answer-row').hidden) throw new Error('no buttons');
      await $('a-shorter').onclick(); if ($('lens').textContent !== 'Q: what is the moon\\n\\nA rock.') throw new Error($('lens').textContent);
      await $('a-wrong').onclick(); if ($('q').value !== 'what is the moon') throw new Error('the question is not in the box');
      await askText('what is a balloon'); }` });
  assert.equal(noZone(r.fetches.filter((f) => f.route.startsWith('ask-text')).at(-1).route), 'ask-text?instead=t1&stream=live');
});

test('phone without the glasses: a Stop button is there while the answer is written, and "More" with nothing to add says so', async () => {
  const r = await runPage({ evenApp: false, asks: [[[Q1, 0], [{ answer: 'A big' }, 50], [done('never'), 5000]], [[{ ...Q1, again: 'more' }, 0], [done('That is all.', { again: 'more', nothing: true }), 0]], [[{ ...Q1, turn: 't2' }, 0], [done('一块石头。', { turn: 't2' }), 0]], [[{ ...Q1, turn: 't3' }, 0], [{ answer: 'A big' }, 50], [done('never'), 5000]]],
    steps: `async (page) => { const $ = (id) => document.getElementById(id);
      await page.until('ready', () => $('st').textContent === 'Ready.');
      const asked = askText('what is the moon'); await page.until('some words', () => $('lens').textContent.endsWith('A big'));
      if ($('talk-row').hidden || $('b').textContent !== 'Stop') throw new Error('no way to stop');
      $('b').onclick(); await asked;
      if (!$('talk-row').hidden) throw new Error('a Talk button without a microphone');
      if ($('st').textContent !== 'Stopped.') throw new Error($('st').textContent);
      await $('a-more').onclick(); if ($('st').textContent !== 'That is all.') throw new Error($('st').textContent);
      await askText('what is the moon'); if ($('a-other').textContent !== 'In English') throw new Error('the answer is Chinese');
      const again = askText('what is the moon'); await page.until('some words', () => $('lens').textContent.endsWith('A big')); $('b').onclick(); await again;
      if ($('a-other').textContent !== 'In Mandarin') throw new Error('the stopped answer is English');
      await $('a-new').onclick(); }` });
  assert.equal(r.elements.lens.textContent, 'New conversation.', 'no "Tap to talk" where nothing can be tapped');
});

// ---- found by a reviewer --------------------------------------------------------------------
const Q2 = { heard: 'what is a baboon', turn: 't2', lang: 'en' };
const answered1 = `${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); await page.until('free', idle); await page.wait(450);`;
const FIRST_ASK = [[Q1, 0], [done('A rock.'), 0]];
const notWhatISaid = `page.menu(4); page.foregroundExit(); await page.until('listening', () => page.screen().main.startsWith('Listening...\\nSay it again')); page.audio([4]); page.tap();`;
const askedAs = (r) => r.fetches.filter((f) => f.route.startsWith('ask-')).map((f) => noZone(f.route).replace(/[?&]stream=live/, ''));

test("glasses: \"That's not what I said\" replaces the misheard question, not the good one before it, also when that one was stopped or opened a tool", async () => {
  const stopped = await runPage({ asks: [FIRST_ASK, [[Q2, 0], [done('never'), 5000]], [[{ ...Q2, heard: 'what is a balloon', turn: 't3' }, 0], [done('Air.', { turn: 't3' }), 0]]],
    steps: steps(`${answered1} ${speak} await page.until('the question', () => page.screen().top === 'what is a baboon'); page.tap();
      await page.until('stopped', () => page.screen().main === 'Stopped.\\nTap to talk.'); await page.until('free', idle);
      if (page.screen().top !== 'what is a baboon' || page.screen().bottom !== 'Up: last answer') throw new Error(JSON.stringify(page.screen()));
      ${notWhatISaid} await page.until('the new answer', () => page.screen().main === 'Air.');`) });
  assert.deepEqual(askedAs(stopped), ['ask-audio', 'ask-audio', 'ask-audio?instead=t2']);
  const tool = await runPage({ asks: [FIRST_ASK, [[Q2, 0], [{ done: true, heard: 'set a timer', reply: 'Timer', tool: { kind: 'timer', do: 'start', seconds: 600, label: '', lang: 'en' } }, 0]], [[Q1, 0], [done('Air.'), 0]]],
    steps: steps(`${answered1} ${speak} await page.until('the tool', () => !document.getElementById('tool-row').hidden); await page.until('free', idle);
      ${notWhatISaid} await page.until('the new answer', () => page.screen().main === 'Air.');`) });
  assert.deepEqual(askedAs(tool), ['ask-audio', 'ask-audio', 'ask-audio?instead=t2']);
});

test('glasses: the timer of a misheard sentence goes, also when the right one is a question', async () => {
  const instead = [{ seconds: 600, label: '' }];
  await runPage({ asks: [[[Q2, 0], [{ done: true, heard: 'set a timer', reply: 'Timer', tool: { kind: 'timer', do: 'start', seconds: 600, label: '', lang: 'en' } }, 0]], [[{ ...Q1, wrong: instead }, 0], [done('Air.'), 0]],
    [[{ ...Q1, heard: 'that is not what I said' }, 0], [{ done: true, heard: 'that is not what I said', reply: 'Sorry.', forget: true, lang: 'en', tool: { kind: 'timer', do: 'stop', instead, lang: 'en' } }, 0]]],
    steps: steps(`${speak} await page.until('the tool', () => !document.getElementById('tool-row').hidden); await page.until('free', idle);
      ${notWhatISaid} await page.until('the new answer', () => page.screen().main === 'Air.'); await page.until('free', idle); await askText('that is not what I said');
      await page.until('nothing left to take away', () => page.screen().main === 'Sorry.\\nTap to talk.');`) });
});

test('glasses: "that is not what I said" after a timer shows that the timer is taken away', async () => {
  await runPage({ asks: [[[Q2, 0], [{ done: true, heard: 'set a timer', reply: 'Timer', tool: { kind: 'timer', do: 'start', seconds: 600, label: '', lang: 'en' } }, 0]],
    [[{ ...Q1, heard: 'that is not what I said' }, 0], [{ done: true, heard: 'that is not what I said', reply: 'Sorry. Please say it again.', forget: true, lang: 'en', tool: { kind: 'timer', do: 'stop', instead: [{ seconds: 600, label: '' }], lang: 'en' } }, 0]]],
    steps: steps(`${speak} await page.until('the tool', () => !document.getElementById('tool-row').hidden); await page.until('free', idle); await askText('that is not what I said');
      await page.until('what is gone', () => page.screen().main === 'Sorry. Please say it again.\\nThe timer is taken away.\\nTap to talk.');`) });
});

test('glasses: leaving the app right after choosing "That\'s not what I said" does not start the microphone', async () => {
  for (const leave of ['systemExit', 'doubleTap']) {
    const r = await runPage({ asks: [FIRST_ASK], steps: steps(`${answered1} page.menu(4); await page.wait(100); page.${leave}(); await page.wait(900);`) });
    assert.equal(mic(r).filter(Boolean).length, 1, leave);
  }
});

test('the misheard question is still replaced when the second try heard nothing, and left alone when something else is chosen', async () => {
  const silent = await runPage({ asks: [FIRST_ASK, [[{ done: true, heard: '', reply: "I didn't hear anything." }, 0]], [[Q2, 0], [done('Air.', Q2), 0]]],
    steps: steps(`${answered1} ${notWhatISaid} await page.until('nothing heard', () => page.screen().main.startsWith('I heard nothing')); await page.until('free', idle); await page.wait(450);
      ${speak} await page.until('the new answer', () => page.screen().main === 'Air.');`) });
  assert.deepEqual(askedAs(silent), ['ask-audio', 'ask-audio?instead=t1', 'ask-audio?instead=t1']);
  const other = await runPage({ evenApp: false, asks: [FIRST_ASK, [[{ ...Q1, again: 'shorter' }, 0], [done('Rock.', { again: 'shorter' }), 0]], [[Q2, 0], [done('Big.', Q2), 0]]],
    steps: `async (page) => { const $ = (id) => document.getElementById(id); await page.until('ready', () => $('st').textContent === 'Ready.');
      await askText('what is the moon'); await $('a-wrong').onclick(); await $('a-shorter').onclick(); await askText('how big is it'); }` });
  assert.deepEqual(askedAs(other), ['ask-text', 'ask-again', 'ask-text']);
});

test('glasses: "shorter" after a reload with nothing to shorten says so, and does not go on "Thinking..."', async () => {
  const r = await runPage({ asks: [[[{ ...Q1, again: 'shorter' }, 0], [done('It is already short.', { again: 'shorter', nothing: true }), 0]]],
    steps: steps(`${speak} await page.until('answered', () => document.getElementById('st').textContent === 'It is already short.');`) });
  assert.equal(drawn(r).at(-1), 'It is already short.');
});

test('glasses: a refusal is a message, not the answer; "more" that breaks off can still be shortened', async () => {
  const r = await runPage({ asks: [FIRST_ASK, [[{ done: true, heard: '', reply: 'Work IQ needs an encrypted connection.' }, 0]], [[{ ...Q1, again: 'more' }, 0], [{ answer: 'It has' }, 50], [{ error: 'The model fell over.' }, 600]], [[{ ...Q1, again: 'shorter' }, 0], [done('Rock.', { again: 'shorter' }), 0]]],
    steps: steps(`${answered1} page.menu(1); await page.until('the refusal', () => page.screen().main === 'Work IQ needs an encrypted connection.'); await page.until('free', idle);
      if (page.screen().top || page.screen().bottom !== 'Up: last answer') throw new Error(JSON.stringify(page.screen()));
      page.swipeUp(); await page.until('the answer', () => page.screen().main === 'A rock.'); await page.wait(650);
      page.swipeDown(); await page.until('broken off', () => page.screen().bottom.includes('Cut off')); await page.until('free', idle);
      page.menu(1); await page.until('shorter', () => page.screen().main === 'Rock.');`) });
  assert.equal(askedAs(r).length, 4);
});

test('glasses: "shorter" after an answer that broke off says that it was cut off, not that it was forgotten', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [{ answer: 'The moon is' }, 50], [{ error: 'The model fell over.' }, 600]]],
    steps: steps(`${speak} await page.until('cut off', () => page.screen().bottom.startsWith('Cut off')); await page.until('free', idle);
      page.menu(1); await page.until('why', () => page.drawn().at(-1).includes('Ask the question again.'));`) });
  assert.equal(drawn(r).at(-1), 'That answer was cut off. Ask the question again.');
});

test('glasses: a double tap right after a failure that lasts does not say "ready"', async () => {
  const why = 'The Anthropic account is out of credit. Add credit at Anthropic, or choose LM Studio in Settings.';
  const ready = { say: { ok: true, llm: { ok: true, model: 'stand-in', cloud: true, provider: 'anthropic' }, stt: { ok: true }, workIq: { on: false } } };
  const out = { say: { ok: false, llm: { ok: false, code: 'no credit', error: why, cloud: true, provider: 'anthropic' }, stt: { ok: true }, workIq: { on: false } } };
  const r = await runPage({ health: [ready, out], askError: why,
    steps: async (page) => {
      page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));
      page.audio([1, 2, 3]); page.tap();
      await page.until('the problem', () => page.drawn().at(-1).includes('out of credit'));
      await page.wait(200); page.doubleTap(); await page.wait(200);
    } });
  assert.equal(drawn(r).at(-1), `Not ready: ${why}`);
});

test('glasses: a late tap after an answer that came in one piece does not start the microphone either', async () => {
  const r = await runPage({ lateTaps: true, asks: [FIRST_ASK], steps: steps(`${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); page.tap(); await page.wait(150);`) });
  assert.deepEqual(mic(r), [true, false]);
});

// ---- found by wearing it --------------------------------------------------------------------
test('glasses: "Shorter" chosen while the answer is on its way waits for it, and a tap calls both off', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [{ answer: 'The moon is' }, 400], [done('The moon is a big rock.'), 400]], [[{ ...Q1, again: 'shorter' }, 100], [done('A rock.', { again: 'shorter' }), 100]], [[Q2, 0], [done('never'), 5000]]],
    steps: steps(`${speak} await page.until('the question', () => page.screen().top === 'what is the moon'); page.menu(1);
      await page.until('it says what comes next', () => page.screen().main === 'The moon is' && page.screen().bottom.includes('Shorter'));
      await page.until('shorter', () => page.screen().main === 'A rock.'); await page.until('free', idle); await page.wait(450);
      ${speak} await page.until('the second', () => page.screen().top === 'what is a baboon'); page.menu(1); await page.wait(50); page.tap(); await page.until('stopped', () => page.screen().main.startsWith('Stopped')); await page.wait(200);`) });
  assert.deepEqual(askedAs(r), ['ask-audio', 'ask-again', 'ask-audio']);
});

test('glasses: when "more" has nothing to add, the page being read stays', async () => {
  await runPage({ asks: [[[Q1, 0], [done(LONG), 0]], [[{ ...Q1, again: 'more' }, 0], [{ answer: 'Something' }, 100], [done('That is all.', { again: 'more', nothing: true }), 1500]]],
    steps: steps(`${speak} await page.until('page 1', () => page.screen().bottom.startsWith('1/')); await page.until('free', idle); const first = page.screen().main;
      let n = 1; while (!page.screen().bottom.includes('more')) { page.swipeDown(); n++; await page.until('next', () => page.screen().bottom.startsWith(n + '/')); }
      await page.wait(650); page.swipeDown(); await page.until('more', () => page.screen().main === 'Something');
      while (n >= 1) { page.swipeUp(); n--; await page.wait(30); } await page.until('page 1 again', () => page.screen().main === first);
      await page.until('the end', () => document.getElementById('st').textContent === 'That is all.'); await page.wait(100);
      if (page.screen().main !== first || !page.screen().bottom.startsWith('1/')) throw new Error('the page moved: ' + page.screen().bottom);`) });
});

test('glasses: the very first screen is in the language of the phone, before the settings are known', async () => {
  for (const [phoneLang, words] of [['en-GB', 'Starting...'], ['zh-CN', '正在启动……'], ['zh-TW', '正在啟動……']]) {
    const { calls } = await runPage({ phoneLang });
    assert.ok(calls.find((c) => c.method === 'createStartUpPageContainer').data.textObject.some((t) => t.content === `CanUEven\n${words}`), phoneLang);
  }
});
test('glasses: a tool has its line with the touches dim at the lower edge, always at the same place', async () => {
  const { calls } = await runPage({ tool: { kind: 'list', do: 'start', title: 'Shopping', items: ['Milk', 'Eggs'], lang: 'en' }, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('make a shopping list');
    await page.until('the list', () => page.drawn().at(-1).includes('Milk'));
    page.tap(); await page.until('ticked', () => page.drawn().at(-1).includes('[x]'));
  } });
  const page = calls.findLast((c) => c.method === 'rebuildPageContainer').data, at = (name) => page.textObject.find((t) => t.containerName === name);
  assert.deepEqual(page.textObject.map((t) => t.containerName), ['touch', 'main', 'bottom']);
  assert.match(at('bottom').content, /^Tap: tick {3}Hold: talk {3}Swipe: move/); assert.ok(at('bottom').textColor < at('main').textColor); assert.equal(at('bottom').yPosition, 256);
  assert.doesNotMatch(at('main').content, /Swipe/);
  const after = calls.slice(calls.findLastIndex((c) => c.method === 'rebuildPageContainer') + 1).filter((c) => c.method === 'textContainerUpgrade');
  assert.deepEqual(after.map((c) => c.data.containerName), ['main'], 'a tick changes the list, not the line below');
});
test('glasses: in a Chinese conversation, silence is answered in Chinese', async () => {
  const r = await runPage({ asks: [[[{ ...Q1, heard: '月亮是什么', lang: 'zh' }, 0], [done('一块石头。', { heard: '月亮是什么', lang: 'zh' }), 0]], [[{ done: true, heard: '', silent: true, reply: "I didn't hear anything." }, 0]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main === '一块石头。'); await page.until('free', idle); await page.wait(450); page.tap(); await page.until('listening', () => page.screen().main === '正在听……\\n轻点发送。' && page.screen().bottom === '点两下：取消'); page.audio([1]); page.tap(); await page.until('nothing heard', () => page.screen().main === '没有听到声音。\\n轻点再试一次。');`) });
  assert.equal(askedAs(r).length, 2); assert.ok(drawn(r).includes('正在想……'), 'and the wait is in Chinese');
});

test('glasses: the tip for someone new stands on the last page only, is not read out, and goes when the answer is changed', async () => {
  const r = await runPage({ store: '', asks: [[[Q1, 0], [done('A rock.'), 0]], [[{ ...Q1, again: 'shorter' }, 0], [done('Rock.', { again: 'shorter' }), 0]], [[{ ...Q1, turn: 't2' }, 0], [done(LONG, { turn: 't2' }), 0]]],
    steps: `async (page) => { const idle = ${idle}; await page.until('the guide', () => page.drawn().some((t) => t.includes('Your first question')));
      ${speak} await page.until('the answer', () => page.screen().main === 'A rock.' && page.screen().tip === 'Tip: hold to speak, let go to send.'); await page.until('free', idle);
      if (/Tip/.test(document.getElementById('say').textContent)) throw new Error('read out');
      page.menu(1); await page.until('shorter, without the tip', () => page.screen().main === 'Rock.' && !page.screen().tip.trim()); await page.until('free', idle); await page.wait(450);
      ${speak} await page.until('the long answer', () => page.screen().bottom.startsWith('1/')); await page.until('free', idle);
      if (page.screen().tip.trim()) throw new Error('a tip on the first page'); }` });
  assert.equal(askedAs(r).length, 3);
});

test('glasses: a new conversation, said out loud, leaves no old answer to swipe back to; a refused question leaves the answer', async () => {
  const fresh = { done: true, heard: 'new conversation', reply: 'New conversation.', tool: { kind: 'touch', do: 'new', lang: 'en', lines: ['Your last question and its answer are gone.'] } };
  await runPage({ asks: [FIRST_ASK, [[fresh, 0]]], steps: steps(`${answered1} ${speak} await page.until('the tool', () => !document.getElementById('tool-row').hidden); await page.until('free', idle);
    page.doubleTap(); await page.until('home', () => page.drawn().at(-1).endsWith('Tap to talk.')); page.swipeUp(); await page.wait(100);
    if (page.drawn().at(-1).includes('A rock.')) throw new Error('the old answer came back');`) });
  await runPage({ asks: [FIRST_ASK, [[{ done: true, heard: '', reply: 'Only encrypted.', refused: true }, 0]]], steps: steps(`${answered1} ${speak} await page.until('refused', () => page.screen().main.startsWith('Only encrypted.')); await page.until('free', idle);
    page.swipeUp(); await page.until('the answer is back', () => page.screen().main === 'A rock.');`) });
});

test('glasses: with a paused talk behind it, swipes turn the pages of an answer, and on the first screen they bring the talk back', async () => {
  await runPage({ asks: [[[{ done: true, heard: 'open my talk', reply: 'Update', tool: MY_TALK }, 0]], [[Q1, 0], [done(LONG), 0]]],
    steps: steps(`${speak} await page.until('the talk', () => page.drawn().at(-1).startsWith('Update')); await page.until('free', idle); await page.wait(450);
      for (let i = 0; i < 6 && !/Welcome everyone/.test(page.drawn().at(-1)); i++) { page.tap(); await page.wait(60); }
      page.doubleTap(); await page.until('paused', () => page.drawn().at(-1).includes('Paused'));
      for (let i = 0; i < 6 && !page.drawn().at(-1).includes('> Leave it for now'); i++) { page.swipeDown(); await page.wait(60); }
      page.tap(); await page.until('home', () => page.drawn().at(-1).includes('Talk paused')); await page.wait(60);
      page.swipeDown(); await page.until('the talk is back', () => page.drawn().at(-1).startsWith('Paused')); await page.wait(60);
      for (let i = 0; i < 6 && !page.drawn().at(-1).includes('> Leave it for now'); i++) { page.swipeDown(); await page.wait(60); }
      page.tap(); await page.until('home', () => page.drawn().at(-1).includes('Talk paused')); await page.wait(60);
      ${speak} await page.until('the answer', () => page.screen().bottom.startsWith('1/')); await page.until('free', idle);
      page.swipeDown(); await page.until('page 2', () => page.screen().bottom.startsWith('2/'));
      page.swipeUp(); await page.until('page 1', () => page.screen().bottom.startsWith('1/'));`) });
});

// ---- holding the touchpad, taking the glasses off, and the first steps ---------------------
const HELD = 'Listening...\nLet go to send.';
test('glasses: holding the touchpad talks and letting go sends, once, also when a tap comes with letting go', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.hold(); await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.'));
      page.audio([1, 2, 3]); await page.wait(450); page.letGo(); page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.'))); await page.wait(50); page.tap(); await page.wait(50);
    },
  });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-audio')).map((f) => f.body), [[1, 2, 3]]);
  assert.deepEqual(mic(r), [true, false]);
  assert.deepEqual(drawn(r).slice(1), [HELD, 'Thinking...', 'Q: what is two plus two\n\nFour.']);
});

test('glasses: letting go before the microphone is on sends nothing, leaves it off, and says how to do it', async () => {
  const r = await runPage({
    holdMic: true,
    steps: async (page) => {
      page.hold(); await page.until('the start', () => page.calls('audioControl').length > 0);
      page.letGo(); await page.wait(30); page.releaseMic(); await page.wait(80);
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 0);
  assert.equal(mic(r).at(-1), false); assert.equal(drawn(r).at(-1), 'Hold, speak, then let go.\nTap to try again.');
});

test('glasses: a hold during a recording that a tap began does not end it, and leaving during a hold sends nothing', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.')); await page.wait(1600);
      page.hold(); page.letGo(); await page.wait(60);
      if (page.calls('audioControl').length !== 1) throw new Error('the hold touched the microphone');
      page.foregroundExit(); await page.wait(30); page.foregroundEnter();
      page.hold(); await page.until('listening again', () => page.drawn().includes('Listening...\nLet go to send.'));
      page.foregroundExit(); await page.wait(30); page.letGo(); await page.wait(60);
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 0); assert.deepEqual(mic(r), [true, false, true, false]);
});

test('glasses: a hold longer than the time for speaking is sent at the limit, and letting go afterwards does nothing', async () => {
  const r = await runPage({
    listenMs: 200,
    steps: async (page) => {
      page.hold(); await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      page.letGo(); await page.wait(80);
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1); assert.deepEqual(mic(r), [true, false]);
});

for (const [how, status] of [['taken off', { isWearing: false }], ['put in the case', { isWearing: true, isInCase: true }], ['out of reach', { isWearing: true, connectType: 'disconnected' }]]) {
  test(`glasses: ${how}, a recording is stopped and thrown away`, async () => {
    const steps = `async (page) => {
      page.glassesAre({ isWearing: true }); page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\\nTap to send.'));
      page.audio([1, 2, 3]); page.glassesAre(${JSON.stringify(status)}); await page.until('stopped', () => page.drawn().at(-1) === 'Recording stopped.\\nTap to talk.'); await page.wait(50);
    }`;
    const r = await runPage({ steps });
    assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 0); assert.deepEqual(mic(r), [true, false]);
  });
}

test('glasses that do not tell whether they are worn never stop a recording by that', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.glassesAre({ batteryLevel: 50 }); page.glassesAre({ isWearing: false, batteryLevel: 49 }); page.glassesAre({ sn: 'ring', connectType: 'disconnected' }); page.audio([1]); await page.wait(50); page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
});

test('glasses: the first start guides a first question, remembers only that, and tells the computer how far it got', async () => {
  const steps = async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1]); page.tap();
    await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.'))); await page.wait(50);
  };
  const answer = () => [[[{ ...Q1, heard: 'what is two plus two' }, 0], [done('Four.', { heard: 'what is two plus two' }), 0]]];
  const r = await runPage({ store: '', asks: answer(), steps });
  assert.match(drawn(r)[0], /^Local AI ready\.\nYour first question:/); assert.match(drawn(r).at(-1), /Four\.$/); assert.equal(screens(r.calls).at(-1).tip, 'Tip: hold to speak, let go to send.');
  const saved = r.calls.filter((c) => c.method === 'setLocalStorage').map((c) => JSON.stringify(c.data)).join();
  assert.match(saved, /asked/); assert.doesNotMatch(saved, /two plus two|Four/);
  assert.equal(r.elements.say.textContent, 'Q: what is two plus two\n\nFour.', 'the tip is not read out');
  assert.deepEqual(r.fetches.filter((f) => f.route === 'do/seen').map((f) => { const { page, ...rest } = JSON.parse(f.body); assert.match(page, /^[a-z0-9]{4,16}$/); return rest; }), [{ glasses: 'glasses', asked: '' }, { glasses: 'glasses', asked: 'answered' }]);
  const again = await runPage({ store: '{"asked":true,"tips":{}}', asks: answer(), steps });
  assert.equal(drawn(again)[0], 'Local AI ready.\nTap to talk.'); assert.match(screens(again.calls).at(-1).tip, /^Tip: hold to speak/);
});

test('glasses: a second hold straight after one let go too soon still ends when it is let go', async () => {
  const r = await runPage({
    micStarts: [{ hold: true }, { hold: true }], offDelayMs: 60,
    steps: async (page) => {
      page.hold(); await page.until('the start', () => page.calls('audioControl').length > 0);
      page.letGo(); await page.wait(120); page.releaseStart(0); await page.wait(10); page.hold(); await page.wait(150); page.releaseStart(1); await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.'));
      page.audio([1, 2]); await page.wait(450); page.letGo(); await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(mic(r).at(-1), false); assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
});

test("glasses: tap, then hold is Even's menu: that hold never starts the microphone, and the menu stops a recording", async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.hold(); await page.until('stopped', () => page.drawn().at(-1) === 'Recording stopped.\nTap to talk.');
      page.letGo(); await page.wait(1600);
      page.hold(); await page.until('listening', () => page.drawn().at(-1) === 'Listening...\nLet go to send.');
      page.foregroundEnter(); await page.until('stopped', () => page.drawn().at(-1) === 'Recording stopped.\nTap to talk.'); page.letGo(); await page.wait(450);
      page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.tap(); await page.until('the answer', () => page.drawn().at(-1).includes('Four.'));
      page.hold(); await page.wait(80); page.letGo(); await page.wait(50);
    },
  });
  assert.deepEqual(mic(r), [true, false, true, false, true, false]); assert.match(drawn(r).at(-1), /Four\./);
});

test('glasses: a status that does not say whether they are worn, or that is about the ring, stops nothing', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.glassesAre({ isWearing: true }); page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.')); page.audio([1]);
      page.glassesAre({ batteryLevel: 49 }); page.glassesAre({ connectType: undefined, batteryLevel: 48 }); page.glassesAre({ sn: 'ring', isWearing: false, connectType: 'disconnected' }); await page.wait(80); page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
});

test('glasses that are off do not listen at the first touch, only when it is repeated', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false }); page.hold(); await page.wait(60); page.letGo(); await page.wait(450);
      if (page.calls('audioControl').length) throw new Error('it listened');
      if (!/not being worn/.test(page.drawn().at(-1))) throw new Error('nothing was said: ' + page.drawn().at(-1));
      page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.')); page.foregroundExit(); await page.wait(50);
    },
  });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: a question the computer refused is not "nothing heard", and one that never arrived is not reported as arrived', async () => {
  const steps = async (page) => {
    for (let i = 0; i < 2; i++) { const n = page.drawn().length; page.tap(); await page.until('listening', () => page.drawn().slice(n).some((t) => t.startsWith('Listening'))); page.audio([1]); page.tap(); await page.until('the end', () => /Tap to try again/.test(page.drawn().at(-1))); await page.wait(20); }
  };
  const asked = (r) => r.fetches.filter((f) => f.route === 'do/seen').map((f) => JSON.parse(f.body).asked);
  const refused = await runPage({ store: '', answer: { heard: '', reply: 'It needs an encrypted connection.', refused: true }, steps });
  assert.deepEqual(asked(refused), ['']); assert.equal(drawn(refused).at(-1), 'It needs an encrypted connection.\nTap to try again.');
  assert.deepEqual(asked(await runPage({ ask: 'refuse', steps })), ['']);
});

test('glasses: a hold let go straight after "Listening..." is not sent as silence: it says that it was too short', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.hold(); await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.')); page.audio([1]); page.letGo(); await page.wait(100);
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 0); assert.deepEqual(mic(r), [true, false]); assert.match(drawn(r).at(-1), /^Hold, speak, then let go/);
});

test('glasses: a hold in which nothing was heard says so in one line', async () => {
  const r = await runPage({
    answer: { heard: '', reply: "I didn't hear anything." },
    steps: async (page) => {
      page.hold(); await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.')); page.audio([1]); await page.wait(450); page.letGo();
      await page.until('the answer', () => page.drawn().at(-1).startsWith('I heard nothing'));
    },
  });
  assert.equal(drawn(r).at(-1), 'I heard nothing.\nTap to try again.');
});

test('sending after a pause: while the touchpad is held, only letting go sends', async () => {
  const r = await runPage({ hear: [{ text: 'what is two', auto: true, done: true }], steps: async (page) => {
    page.hold();
    await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.'));
    page.audio([1, 2]); await page.until('the words', () => page.drawn().includes('Listening...\nLet go to send.\n\nwhat is two'));
    await page.wait(500);
  } });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

test('listening along: with the standard speech model no sound leaves the page before the question is sent', async () => {
  const r = await runPage({ hear: [{ off: true }], steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3, 4]); await page.wait(700);
    page.foregroundExit(); await page.wait(50);
  } });
  assert.deepEqual(r.fetches.filter((f) => /^(hear|ask-audio)/.test(f.route)).map((f) => f.body), [[]], 'asked once, without any sound');
});

test('tools: a timer that is up while captions run leaves the microphone and its sign on, and rings when they are closed', async () => {
  const r = await withCaptions(async (page) => {
    const says = (part) => page.until(part, () => document.getElementById('lens').textContent.includes(part));     // the timer is a picture on the glasses
    const captions = page.opts.tool; page.opts.tool = { kind: 'timer', do: 'start', seconds: 2, label: '', lang: 'en' }; window.askText('timer'); await says('Tap: pause');
    page.opts.tool = captions; window.askText('start captions'); await page.shows('Tap: start'); page.tap(); await page.shows('MIC ON');
    for (const end = Date.now() + 4000; Date.now() < end && !/Time is up/.test(page.drawn().at(-1));) { page.audio(new Array(3200).fill(0)); await page.wait(100); }
    if (!/^● MIC ON {3}Time is up: /.test(page.drawn().at(-1))) throw new Error(page.drawn().at(-1));
    page.doubleTap(); await says("Time's up");
  });
  assert.deepEqual(mic(r), [true, false]);
});

test('sending after a pause: a tap that comes just after it was meant to send, and does not stop the answer', async () => {
  const r = await runPage({ lateTaps: true, hear: [{ text: 'what is', auto: true, done: true }], asks: [[[Q1, 50], [{ answer: 'The moon' }, 600], [done('The moon is a rock.'), 900]]], steps: `async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2]);
    await page.until('sent', () => page.asked().length); page.tap();
    await page.until('the end', () => page.screen().main === 'The moon is a rock.');
  }` });
  assert.deepEqual(r.stopped ?? [], []); assert.deepEqual(mic(r), [true, false]);
});

test('listening along: many words show their end, and the display keeps its three parts', async () => {
  const long = [Array.from({ length: 80 }, (_, i) => `wonderful${i}`).join(' '), '明天早上的会议改到下午'.repeat(20) + '三点'];
  const r = await runPage({ hear: long.map((text) => ({ text })), steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));
    const rebuilt = page.calls('rebuildPageContainer').length;
    page.audio([1, 2]); await page.until('the end of it', () => page.screen().main.endsWith('wonderful79'));
    page.audio([3, 4]); await page.until('the end of the Chinese', () => page.screen().main.endsWith('三点'));
    if (page.calls('rebuildPageContainer').length !== rebuilt) throw new Error('the layout changed');
  } });
  assert.match(drawn(r).at(-1), /^Listening\.\.\.\nTap to send\.\n\n\.\.\./);
});

test('phone: a recording that ends without being sent is read out: cancelled, glasses gone, let go too soon', async () => {
  const said = (then, expected) => runPage({ steps: `async (page) => {
    await page.until('ready', () => page.drawn().length > 0);
    ${then}
    await page.until('read out', () => document.getElementById('say').textContent === ${JSON.stringify(expected)});
  }` });
  const listening = "page.tap(); await page.until('listening', () => page.drawn().some((t) => t.startsWith('Listening')));";
  await Promise.all([
    said(`${listening} page.doubleTap();`, 'Recording stopped. Nothing was sent.'),
    said(`page.glassesAre({ isWearing: true }); ${listening} page.glassesAre({ isWearing: false });`, 'The glasses were taken off, so the recording was stopped and thrown away.'),
    said(`page.hold(); await page.until('listening', () => page.drawn().some((t) => t.startsWith('Listening'))); page.letGo();`, 'That was too short. Hold the touchpad, speak, then let go.'),
    said(`${listening} page.foregroundExit();`, 'Recording stopped. Tap to talk.'),
  ]);
});

test('phone: a download that goes on is read out once, not again for every percent', async () => {
  const r = await runPage({
    download: true, recheckMs: 60,
    steps: async (page) => {
      const say = document.getElementById('say');
      await page.until('read out', () => /done/.test(say.textContent));
      const first = say.textContent;
      await page.until('the glasses showing more of it', () => page.sent('health') > 5 && !page.drawn().at(-1).includes(' 1% done'));
      if (say.textContent !== first) throw new Error('read out again: ' + say.textContent);
    },
  });
  assert.match(r.elements.say.textContent, / 1% done/);
});

test('phone: digits drawn as blocks are read to a screen reader as the time in words', async () => {
  const r = await runPage({
    tool: { kind: 'timer', do: 'start', seconds: 300, lang: 'en' },
    steps: async (page) => {
      await page.until('ready', () => page.drawn().length > 0);
      await window.askText('set a timer for five minutes');
      await page.until('the timer', () => /[▁-█]/.test(document.getElementById('lens').textContent));
      await page.wait(50);
      const lens = document.getElementById('lens');
      if (lens.attributes['aria-hidden'] !== 'true') throw new Error('the blocks are read out');
      if (!/timer: (5:00|4:5\d)/i.test(document.getElementById('lens-says').textContent)) throw new Error('no time in words: ' + document.getElementById('lens-says').textContent);
      page.doubleTap();
      await page.until('closed', () => !/[▁-█]/.test(document.getElementById('lens').textContent));
    },
  });
  assert.equal(r.elements.lens.attributes['aria-hidden'], undefined);
  assert.equal(r.elements['lens-says'].textContent, '');
});

test('phone: a checklist is read out as the item, whether it is ticked, and where it is', async () => {
  const r = await runPage({
    tool: LIST,
    steps: async (page) => {
      const say = document.getElementById('say');
      const reads = (text) => page.until(text + ' (read: ' + say.textContent + ')', () => say.textContent === text);
      await page.until('ready', () => page.drawn().length > 0);
      await window.askText('make a shopping list');
      await reads('Shopping list. milk, not ticked, 1 of 3');
      await page.wait(450);
      page.swipeDown(); await reads('eggs, not ticked, 2 of 3');
      page.tap(); await reads('eggs, ticked. bread, not ticked, 3 of 3');
    },
  });
  assert.equal(r.elements.say.textContent, 'eggs, ticked. bread, not ticked, 3 of 3');
});

test('phone: a press on Talk just after the recording was sent by itself does not stop the answer', async () => {
  const r = await runPage({
    lateTaps: true, listenMs: 200, askDelayMs: 600,
    steps: async (page) => {
      const b = document.getElementById('b');
      await page.until('ready', () => page.drawn().length > 0);
      page.tap();
      await page.until('listening', () => page.drawn().some((t) => t.startsWith('Listening')));
      page.audio([1, 2, 3]);
      await page.until('sent when the time was up', () => page.asked().length === 1);
      await page.wait(150);
      b.onclick();                                          // the finger was on its way to "Tap to send"; it reads "Stop" now
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.elements.st.textContent, 'Answered.');
});

// ---- the computer goes and comes back; the glasses go and come back ----------------------
test('glasses: "not ready" is taken away also when the 30-second sign of life is the check that finds the computer again', async () => {
  const r = await runPage({ beatMs: 150, recheckMs: 60000, health: [{}, { down: true }, {}], steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready'));
    await page.until('ready again', () => !page.drawn().at(-1).startsWith('Not ready'));
    await page.wait(400);
  } });
  assert.match(drawn(r).at(-1), /Local AI ready/);
  assert.equal(drawn(r).filter((s) => s.startsWith('Not ready')).length, 1, 'drawn once, not with every check');
});

test('after a look at the computer that failed, a question still names the AI the page shows', async () => {
  const r = await runPage({ beatMs: 60000, recheckMs: 50, health: [{ notRunning: true }, { down: true }], steps: async (page) => {
    await page.until('a look that failed', () => page.sent('health') > 2); await window.askText('hello');
  } });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-text')).map((f) => f.shown), ['here']);
});

test('the page says who answers as soon as the computer has news', async () => {
  const cloud = { say: { ok: true, llm: { ok: true, model: 'far', cloud: true, provider: 'OpenAI' }, stt: { ok: true, mode: 'built-in', at: 'here' }, workIq: { on: false } } };
  const r = await runPage({ beatMs: 60000, recheckMs: 60000, health: [{}, cloud], sent: { settings: true }, steps: async (page) => {
    await page.until('the cloud is named', () => document.title === 'CanUEven (cloud AI)');
    await window.askText('hello');
  } });
  assert.match(r.elements.cloud.textContent, /go to OpenAI/);
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-text')).map((f) => f.shown), ['OpenAI']);
});

test('glasses: the name changes in the middle of a question: it goes out under the name it was begun with, the next one under the new', async () => {
  const r = await runPage({ beatMs: 400, recheckMs: 400, health: [{}], steps: async (page) => {
    const cloud = { say: { ok: true, llm: { ok: true, model: 'far', cloud: true, provider: 'OpenAI' }, stt: { ok: true, mode: 'built-in', at: 'here' }, workIq: { on: false } } };
    await page.until('ready', () => /ready/.test(page.last())); page.tap(); await page.until('listening', () => /Listening/.test(page.last()));
    page.opts.health = [cloud]; await page.until('the cloud is named', () => document.title === 'CanUEven (cloud AI)');
    page.audio([1, 2, 3]); page.tap(); await page.until('sent', () => page.asked().length);
    const looks = page.sent('health'); await page.until('a look after it', () => page.sent('health') > looks + 1); await window.askText('hello');
  } });
  assert.deepEqual(r.fetches.filter((f) => /^ask-/.test(f.route)).map((f) => f.shown), ['here', 'OpenAI']);
});

test('glasses: a first screen that still names the AI from before: a tap shows the right one first, and only the next tap listens', async () => {
  await runPage({ beatMs: 400, recheckMs: 400, health: [{}], steps: async (page) => {
    const cloud = { say: { ok: true, llm: { ok: true, model: 'far', cloud: true, provider: 'OpenAI' }, stt: { ok: true, mode: 'built-in', at: 'here' }, workIq: { on: false } } };
    await page.until('ready', () => page.last().startsWith('Local AI ready.'));
    page.doubleTap(); await page.wait(200);                       // "leave?", and the person stays: nothing is drawn until they touch
    page.opts.health = [cloud]; await page.until('the cloud is named on the phone', () => document.title === 'CanUEven (cloud AI)');
    if (!page.last().startsWith('Local AI ready.')) throw new Error('drawn over the question: ' + page.last());
    page.tap(); await page.until('the cloud is named on the glasses', () => page.last().startsWith('Cloud AI ready.'));
    await page.wait(1400); if (page.drawn().some((t) => t.startsWith('Listening'))) throw new Error('the first tap listened');
    page.tap(); await page.until('listening', () => page.last().startsWith('Listening'));
  } });
});

test('another AI chosen in the middle of a turn: what was begun goes out under the name it was begun with, also in a second request; the next one under the new', async () => {
  const say = (more, name) => ({ say: { ok: true, llm: { ok: true, model: 'far', ...(name ? { cloud: true, provider: name } : {}) }, stt: { ok: true, mode: 'built-in', at: 'here' }, workIq: { on: false }, ...more } });
  const HELP = { kind: 'touch', do: 'help', lang: 'en', groups: [{ id: 'apps', icon: 'spark', title: 'Your apps', about: 'a', items: [{ say: 'Show my apps', about: 'b' }, { say: 'Make me an app that ...', start: 'Make me an app that ...', like: 'counts my push-ups', about: 'c' }] }] };
  const speak = `page.tap(); await page.until('listening', () => /^Listening/.test(page.last())); page.audio([1, 2, 3, 4]); if (page.opts.hear) await page.until('the words', () => /why/.test(page.last())); page.opts.askDelayMs = 1200; page.tap();`;
  const switched = `page.opts.health = [page.opts.far]; await page.until('the cloud is named', () => document.title === 'CanUEven (cloud AI)');`, ends = `await page.until('the end', () => !document.getElementById('s').disabled); page.opts.askDelayMs = 0; await window.askText('and now');`;
  for (const [way, more, steps, want] of [
    // the end of a sentence of Help is heard first, and then asked
    ['help', { tool: HELP, do: { 'touch-hear': { heard: 'counts my push-ups' } } }, `await askText('help'); await page.until('help', () => page.last().includes('> Your apps')); await page.wait(50); page.tap(); await page.until('the group', () => page.last().includes('> Show my apps')); page.swipeDown();
      await page.until('the line', () => page.last().includes('> Make me an app')); page.opts.tool = null; ${speak} await page.until('it is being heard', () => page.sent('touch-hear')); ${switched} ${ends}`, ['here', 'here', 'here', 'OpenAI']],
    // the computer lost the pieces it had of the recording (saving the settings does that), and wants all of it
    ['resend', { again: true, hear: [{ text: 'why', done: false }] }, `${speak} await page.until('sent', () => page.asked().length); ${switched} ${ends}`, ['here', 'here', 'OpenAI']],
    // typed after a time with Work IQ: the page looks first which AI answers
    ['typed', { near: say({ workIqAt: 1 }) }, `page.opts.health = [page.opts.far]; document.getElementById('q').value = 'why is the sky blue'; await document.getElementById('s').onclick(); ${ends}`, ['here', 'OpenAI']],
  ]) {
    const near = more.near ?? say({}), r = await runPage({ beatMs: way === 'typed' ? 60000 : 150, recheckMs: 60000, health: [near], far: say(near.say.workIqAt ? { workIqAt: 1 } : {}, 'OpenAI'), ...more, steps: `async (page) => { await page.until('ready', () => /ready/.test(page.last())); ${steps} }` });
    assert.equal(r.failed, null, way);
    assert.deepEqual(r.fetches.filter((f) => /^(?:ask-|do\/touch-hear)/.test(f.route)).map((f) => f.shown), want, way);
  }
});

test('glasses that still say "Local AI ready.": a tap or a hold sends nothing to the company chosen since; they name it first', async () => {
  const far = { say: { ok: true, llm: { ok: true, model: 'far', cloud: true, provider: 'OpenAI' }, stt: { ok: true, mode: 'built-in', at: 'here' }, workIq: { on: false } } };
  const chosen = `page.opts.health = [page.opts.far]; await page.until('the cloud is named on the phone', () => document.title === 'CanUEven (cloud AI)');`;
  for (const [way, before, meant] of [
    ['the glasses asked "leave?", and draw nothing meanwhile', 'page.doubleTap(); await page.wait(50);', 'await page.wait(1500);'],
    ['a tap before the first screen is drawn again', '', ''],
    ['the new screen is still on its way to the glasses', `const slow = Promise.withResolvers?.() ?? (() => { const o = {}; o.promise = new Promise((r) => { o.resolve = r; }); return o; })(); page.draw = async (text) => { if (/Cloud AI/.test(text)) await slow.promise; return true; };`, `await page.until('being drawn', () => document.getElementById('lens').textContent.includes('Cloud AI ready.')); await page.wait(1500); page.after9 = slow.resolve;`],
  ]) for (const touch of ['tap', 'hold']) {
    const r = await runPage({ beatMs: 150, recheckMs: 60000, lateTaps: true, health: [{}], far, steps: `async (page) => { const lens = () => document.getElementById('lens').textContent; await page.until('ready', () => /Local AI ready/.test(lens())); await page.wait(50);
      ${before} ${chosen} ${meant} page.${touch}(); await page.wait(300); if (page.calls('audioControl').some((c) => c.data.isOpen)) throw new Error('the microphone went on: ${way.replaceAll('"', '')}, ${touch}'); ${touch === 'hold' ? 'page.letGo();' : ''} page.after9?.();
      await page.until('the glasses name it', () => lens().includes('Cloud AI ready.')); await page.wait(1400); page.tap(); await page.until('listening', () => /^Listening/.test(lens())); page.audio([1, 2, 3]); page.tap(); await page.until('sent', () => page.asked().length); }` });
    assert.equal(r.failed, null, `${way}, ${touch}`); assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-audio')).map((f) => f.shown), ['OpenAI'], way);
  }
});

test('glasses that lost the screen with the new name once: soon after they have it, a tap listens', async () => {
  const far = { say: { ok: true, llm: { ok: true, model: 'far', cloud: true, provider: 'OpenAI' }, stt: { ok: true, mode: 'built-in', at: 'here' }, workIq: { on: false } } };
  await runPage({ beatMs: 150, recheckMs: 60000, lateTaps: true, health: [{}], far, steps: async (page) => {
    const lens = () => document.getElementById('lens').textContent; let lost = 0, there = 0;
    await page.until('ready', () => /Local AI ready/.test(lens())); await page.wait(50);
    page.draw = async (text) => { if (!/Cloud AI/.test(text)) return true; if (!lost++) return false; there ||= performance.now(); return true; };
    page.opts.health = [page.opts.far];
    await page.until('the glasses have it', () => there); page.tap(); await page.wait(200);
    if (/^Listening/.test(lens())) throw new Error('that tap was meant for the screen before');
    await page.wait(1300); page.tap(); await page.until('listening', () => /^Listening/.test(lens()));
    if (performance.now() - there > 3000) throw new Error('the glasses did nothing for ' + (performance.now() - there) + ' ms');
  } });
});

test('glasses: a company, then this computer, then that company again while somebody speaks: what the page calls local goes to no company', async () => {
  const say = (name) => ({ say: { ok: true, llm: { ok: true, model: 'any', ...(name ? { cloud: true, provider: name } : {}) }, stt: { ok: true, mode: 'built-in', at: 'here' }, workIq: { on: false } } });
  const r = await runPage({ beatMs: 150, recheckMs: 60000, health: [say('OpenAI')], near: say(), steps: async (page) => {
    await page.until('ready', () => /Cloud AI ready/.test(page.last())); page.tap(); await page.until('listening', () => /^Listening/.test(page.last()));
    page.opts.health = [page.opts.near]; await page.until('the page says local', () => document.title === 'CanUEven (local AI)');
    page.audio([1, 2, 3]); page.tap(); await page.until('sent', () => page.asked().length);
  } });
  // the computer sends what comes with "here" to no company (server.mjs, cameInWith)
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-audio')).map((f) => f.shown), ['here']);
});

test('glasses: another AI chosen while somebody speaks: the words go out as said to the one the page named', async () => {
  const cloud = { say: { ok: true, llm: { ok: true, model: 'far', cloud: true, provider: 'OpenAI' }, stt: { ok: true, mode: 'built-in', at: 'here' }, workIq: { on: false } } };
  const r = await runPage({ beatMs: 60000, recheckMs: 60000, health: [{}, cloud], sent: {}, steps: async (page) => {
    await page.until('ready', () => /ready/.test(page.last())); page.tap(); await page.until('listening', () => /Listening/.test(page.last()));
    page.opts.sent = { settings: true }; await page.wait(1500); page.audio([1, 2, 3]); page.tap();
    await page.until('sent', () => page.asked().length); await page.until('the cloud is named after it', () => document.title === 'CanUEven (cloud AI)');
  } });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-audio')).map((f) => f.shown), ['here']);
});

test('glasses: a code that has ended is called old there too: when the page opens, after a tap, and on a page nobody touches', async () => {
  const OLD = "Not ready: This code is old. Scan the one on CanUEven's Home screen.";
  const opened = await runPage({ health: [{ oldCode: true }], recheckMs: 60000, steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready'));
    page.tap(); await page.until('told', () => page.drawn().at(-1).endsWith('Nothing was recorded.'));
  } });
  assert.deepEqual(drawn(opened), [OLD, `${OLD}\nNothing was recorded.`]);
  assert.equal(opened.elements.st.textContent, OLD.replace('Not ready: ', ''));
  const left = await runPage({ beatMs: 150, recheckMs: 60000, health: [{}, { oldCode: true }, { oldCode: true }, { down: true }, {}], steps: async (page) => {
    await page.until('the code has ended', () => page.drawn().at(-1).startsWith('Not ready: This code is old.'));
    await page.until('the computer is away', () => page.drawn().at(-1) === "Not ready: Can't reach the computer.");
    await page.until('ready again', () => page.drawn().at(-1).includes('Local AI ready.'));
  } });
  assert.equal(drawn(left).filter((s) => s === OLD).length, 1, 'drawn once, not with every check');
});

test('phone: a code from before that will stop working is said on the page, also over an encrypted connection', async () => {
  const say = (more) => ({ health: [{ say: { ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: false }, ...more } }], steps: async (page) => { await page.until('ready', () => page.drawn().at(-1).includes('ready')); } });
  const WILL = 'This code is old and will stop working. Scan the one on Home.', OPEN = /This connection is not encrypted/;
  const far = await runPage(say({ oldCode: true })), near = await runPage(say({ open: true })), now = await runPage(say({}));
  assert.ok(far.elements.cloud.textContent.includes(WILL)); assert.doesNotMatch(far.elements.cloud.textContent, OPEN);
  assert.match(near.elements.cloud.textContent, OPEN); assert.ok(!near.elements.cloud.textContent.includes(WILL), 'told once to scan');
  assert.ok(!now.elements.cloud.textContent.includes(WILL));
});

test('glasses: a check that was lost on the way does not say "not ready" after a newer one said all is well', async () => {
  const r = await runPage({ beatMs: 150, health: [{}, { after: 700, down: true }, {}], steps: async (page) => { await page.wait(1400); } });
  assert.deepEqual(drawn(r).filter((s) => s.startsWith('Not ready')), []);
});

test('glasses: an answer the display never took is drawn when the app is in front again', async () => {
  const r = await runPage({ giveUp: 3, askDelayMs: 200, steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2]);
    page.tap(); await page.until('sent', () => page.asked().length);
    page.draw = async () => false; page.foregroundExit();
    await page.wait(2500);
    page.draw = async () => true; page.foregroundEnter();
    await page.until('the answer arrives', () => page.arrived?.includes('Four.'));
  } });
  assert.ok(mic(r).at(-1) === false);
});

test('glasses: a new page that was confirmed too late is not taken for the old one', async () => {
  // a timer rings over an answer, and the glasses take its page but say so only after the page has stopped waiting
  const r = await runPage({ drawMs: 200, asks: [[[Q1, 0], [done('Set.', { tool: { kind: 'timer', do: 'start', seconds: 3, label: 'tea', lang: 'en' } }), 50]], [[Q1, 0], [done('Paris.'), 50]]], steps: `async (page) => {
    const ask = async () => { page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2]); page.tap(); };
    await ask(); await page.wait(600); page.doubleTap(); await page.wait(400);
    await ask(); await page.until('the answer', () => page.screen().main === 'Paris.');
    page.draw = async (main) => { if (main.includes("Time's up")) await page.wait(600); return true; };
    await page.until('the timer rings', () => page.drawn().some((s) => s.includes("Time's up")));
    await page.wait(1500); page.tap(); await page.wait(900);
  }` });
  const last = r.calls.filter((c) => c.method === 'rebuildPageContainer' || c.method === 'textContainerUpgrade').at(-1);
  assert.equal(last.method, 'rebuildPageContainer', 'the answer is not written into the timer\'s page');
  assert.ok(last.data.textObject.some((o) => o.content === 'what is the moon'), 'with its question above it');
});

test('glasses: an answer the display never took is drawn when the glasses are connected again, not while they still say "connecting"', async () => {
  const r = await runPage({ giveUp: 3, askDelayMs: 200, steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2]);
    page.tap(); await page.until('sent', () => page.asked().length);
    page.draw = async () => false; page.glassesAre({ connectType: 'disconnected' });
    await page.wait(2500);
    page.glassesAre({ connectType: 'connecting' }); await page.wait(2500);
    page.draw = async () => true; page.glassesAre({ connectType: 'connected' });
    await page.until('the answer arrives', () => page.arrived?.includes('Four.'));
  } });
  assert.ok(mic(r).at(-1) === false);
});

test('glasses: with the computer out of reach a tap records nothing and says so', async () => {
  const r = await runPage({ health: [{ down: true }], steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
    page.tap(); await page.until('told', () => page.drawn().at(-1).endsWith('Nothing was recorded.'));
  } });
  assert.ok(!mic(r).includes(true));
});

test('glasses: after a load that failed, and with no credit, a tap records: the question is what tries again', async () => {
  for (const code of ['not loaded', 'no credit']) {
    const say = { ok: false, llm: { ok: false, code, error: 'Made up.' }, stt: { ok: true }, workIq: { on: false } };
    const r = await runPage({ health: [{ say }], recheckMs: 60000, steps: async (page) => {
      await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
      page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));
      page.doubleTap(); await page.wait(100);
    } });
    assert.ok(mic(r).includes(true), code);
  }
});

test('glasses: a swipe down opens the apps also while the model is loading', async () => {
  const say = { ok: true, llm: { ok: true, model: 'stand-in', loading: true }, stt: { ok: true }, workIq: { on: false } };
  const r = await runPage({ health: [{ say }], recheckMs: 60000, steps: async (page) => {
    await page.until('loading', () => page.drawn().at(-1).startsWith('The model is loading.'));
    const before = page.drawn().length; page.swipeDown();
    await page.until('the apps', () => page.drawn().length > before && !page.drawn().at(-1).startsWith('The model is loading.'));
  } });
  assert.ok(drawn(r).length > 1);
});

test('glasses: after a work answer, Work IQ going off takes the answer from a swipe back within seconds', async () => {
  const at = Date.now(), say = (workIq, more = {}) => ({ say: { ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: workIq }, ...more } });
  // the page's first look is from before Work IQ was on; then on (after the answer); then off again
  const r = await runPage({ health: [say(false), say(true), say(false, { workIqAt: at })], asks: [[[Q1, 0], [done('Budget review with Dana (from Work IQ)', { workIq: true }), 100]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main.includes('Budget')); await page.wait(4500); page.swipeUp(); await page.wait(300);`) });
  assert.doesNotMatch(drawn(r).at(-1), /Budget/, 'not brought back');
});

test('glasses: a swipe back at a work answer asks first whether Work IQ has been switched off', async () => {
  const at = Date.now(), say = (workIq, more = {}) => ({ say: { ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: workIq }, ...more } });
  // switched off right after the answer: the look every few seconds has not come round yet
  const r = await runPage({ health: [say(false), say(true), say(false, { workIqAt: at })], asks: [[[Q1, 0], [done('Budget review with Dana (from Work IQ)', { workIq: true }), 100]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main.includes('Budget')); await page.wait(600); page.doubleTap(); await page.wait(400); window.sinceOff = page.drawn().length; page.swipeUp(); await page.wait(500); page.swipeDown(); await page.wait(300); if (page.drawn().slice(window.sinceOff).some((f) => String(f).includes('Budget'))) throw new Error('brought back');`) });
  assert.doesNotMatch(drawn(r).at(-1), /Budget/);
});
