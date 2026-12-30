// "This conversation", ticked on the screen before the AI goes to a company (panel/leaving.js): the last question and answer
// go from the glasses and from under "Up: last answer" too, at that moment. The real bridge, the real page, a stand-in for LM Studio.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { runPage, drawn } from './page.mjs';
import { watched, KEY } from './fixtures/watch.mjs';
import { holdings } from '../panel/leaving.js';

/** LM Studio: an answer with a made-up word in it. A question with "slowly" gets its first half, and the rest when go() is called. */
async function slowModel() {
  const m = { asked: 0, stopped: 0, go() {} };
  const server = http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const json = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/api/v1/models') return json({ models: [{ type: 'llm', key: 'made-up/model', loaded_instances: [{ id: 'made-up/model' }] }] });
    if (req.method === 'GET') return json({ object: 'list', data: [{ id: 'made-up/model', object: 'model' }] });
    const asked = JSON.parse(raw || '{}');
    if (asked.response_format) { res.writeHead(400); return res.end('{"error":"no forms here"}'); }
    if (!asked.stream) return json({ choices: [{ message: { role: 'assistant', content: 'The Quastelhof is a farm.' }, finish_reason: 'stop' }] });
    const piece = (o) => res.write(`data: ${JSON.stringify({ choices: [o] })}\n\n`);
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    piece({ delta: { content: 'The Quastelhof ' } });
    if (/slowly/.test(asked.messages.at(-1).content)) await new Promise((r) => setTimeout(r, 700));      // the bridge passes on a few pieces a second
    piece({ delta: { content: 'is ' } });
    if (/slowly/.test(asked.messages.at(-1).content)) {
      let over = false; res.on('close', () => { if (!over) m.stopped++; });
      const rest = new Promise((r) => { m.go = r; }); m.asked++;
      await rest; over = true;
    }
    piece({ delta: { content: 'a farm.' } }); piece({ delta: {}, finish_reason: 'stop' }); res.end('data: [DONE]\n\n');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return Object.assign(m, { url: `http://127.0.0.1:${server.address().port}/v1`, close() { server.closeAllConnections(); server.close(); } });
}
const ends = [], model = await slowModel(), w = await watched({ after: (end) => ends.push(end) }, { env: { LLM_URL: model.url } });
after(async () => { for (const end of ends) await end(); model.close(); });

const computer = `http://127.0.0.1:${w.port}/k/${KEY}/`, onPc = { from: 'computer', headers: { 'Content-Type': 'application/json' } };
const until = async (what, ok) => { for (const end = Date.now() + 10000; ;) { if (await ok()) return; if (Date.now() > end) throw new Error(`not in time: ${what}`); await new Promise((r) => setTimeout(r, 25)); } };
/** What the button "Delete what I ticked" does for the line "This conversation". */
async function deleted() {
  const rows = await holdings({ get: async (route) => (await w.get(route, onPc)).json, post: async (route, body) => (await w.post(route, body, onPc)).json });
  await rows.find((r) => r.id === 'talk').wipe();
}
const START = `const ready = () => /Local AI ready/.test(page.last()), here = () => ['lens', 'say', 'lens-says'].some((id) => /Quastelhof/.test(document.getElementById(id).textContent)) || /Quastelhof/.test(JSON.stringify(page.screen()));
  const forget = () => reach('holding/forget', { from: 'localhost', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  const nothing = async () => { if (here()) throw new Error('still there: ' + JSON.stringify(page.screen())); if (/last answer/.test(page.screen().bottom)) throw new Error('offered: ' + page.screen().bottom);
    page.swipeUp(); await page.wait(400); if (here()) throw new Error('a swipe up brought it back'); };
  const answered = async () => { await page.until('ready', ready); await askText('What is the Quastelhof?'); await page.until('the answer', () => /is a farm/.test(page.last())); await page.until('it waits for news', () => page.sent('stage-wait')); };`;
const onPage = (steps) => runPage({ computer, pieces: true, steps: `async (page) => { ${START} ${steps} }` });

test('the answer on the display goes at once when "this conversation" is deleted on the computer', async () => {
  await onPage(`await answered(); await forget(); await page.until('the first screen', ready); await nothing();
    await askText('What is the Quastelhof?'); await page.until('the next one is answered', () => /is a farm/.test(page.last()));`);
});

test('an answer that is off the display goes from under "Up: last answer"', async () => {
  await onPage(`await answered(); page.doubleTap(); await page.until('offered', () => ready() && /last answer/.test(page.screen().bottom));
    await forget(); await page.until('no longer offered', () => !/last answer/.test(page.screen().bottom)); await nothing();`);
});

test('two phones: both let go of it', async () => {
  await w.post('holding/forget', {}, onPc);
  const pages = [1, 2].map(() => onPage(`await answered(); await page.until('the first screen', ready); await nothing();`));
  await until('both have asked', async () => (await w.get('holding', onPc)).json.questions === 2);
  await new Promise((r) => setTimeout(r, 1000));
  await deleted(); await Promise.all(pages);
});

test('a phone that slept meanwhile lets go of it as soon as it is looked at', async () => {
  await onPage(`await answered(); let wake; const asleep = new Promise((r) => { wake = r; }); page.after = (route) => (route.startsWith('do/stage-wait') || route === 'health' ? asleep : null);
    await forget(); await page.wait(500); page.after = null; page.foregroundEnter(); await page.until('the first screen', ready); wake(); await nothing();`);
});

test('an answer still on its way when it is deleted: the model stops, and nothing of it stays or comes back', async () => {
  for (const before of ['await page.until("ready", ready); await page.until("it waits for news", () => page.sent("stage-wait"));', 'await answered();']) {
    const was = model.stopped;
    const r = await onPage(`${before} askText('What is the Quastelhof, slowly?'); await page.until('its first words', () => /Quastelhof is$/.test(page.last().trim()) && document.getElementById('s').disabled);
      await forget(); await page.until('the first screen', ready); await page.until('it can be asked again', () => !document.getElementById('s').disabled); await nothing();`);
    await until('the model was stopped', () => model.stopped > was); model.go();
    assert.doesNotMatch(drawn(r).join(), /Cannot read|undefined|broke off/);
  }
  assert.equal((await w.get('holding', onPc)).json.questions, 0, 'and the computer keeps none of it');
});

test('a question asked after the deletion, before the phone heard of it, gets its answer, and only the older one is gone', async () => {
  const was = model.stopped, asked = model.asked;
  const page = onPage(`await answered(); let wake; const late = new Promise((r) => { wake = r; }); page.after = (route) => (route.startsWith('do/stage-wait') || route === 'health' ? late : null);
    await forget(); askText('What is the other farm, slowly?'); await page.until('its first words', () => /Quastelhof is$/.test(page.last().trim()) && document.getElementById('s').disabled);
    page.after = null; wake(); await page.wait(1500); await page.until('the whole answer', () => /is a farm/.test(page.last()) && !document.getElementById('s').disabled);
    page.doubleTap(); await page.until('offered', () => ready() && /last answer/.test(page.screen().bottom)); page.swipeUp(); await page.until('back', () => /other farm/.test(JSON.stringify(page.screen())));`);
  await until('it is being answered', () => model.asked > asked); await new Promise((r) => setTimeout(r, 2500)); model.go();
  await page; assert.equal(model.stopped, was);
});

test('while the microphone is on, the recording goes on, and the older answer does not come back after it', async () => {
  await onPage(`await answered(); page.tap(); await page.until('listening', () => /^Listening/.test(page.last())); await forget(); await page.wait(1000);
    if (!/^Listening/.test(page.last())) throw new Error(page.last()); page.doubleTap(); await page.until('the first screen', ready); await nothing();`);
});

// The glasses take a moment for a screen. "is a farm": the last screen of the answer is being drawn. "Thinking": it has all arrived behind that screen.
for (const [when, screen] of [['its last screen is being drawn', 'is a farm'], ['it has arrived behind "Thinking..."', 'Thinking']]) for (const before of ['await page.until("ready", ready); await page.until("it waits for news", () => page.sent("stage-wait"));', 'await answered();'])
  test(`deleted while ${when}${/answered/.test(before) ? ', with an older answer there' : ''}: the answer goes and is not offered again`, async () => {
    const r = await onPage(`${before} let go; const held = new Promise((r) => { go = r; }); let holds = false;
      page.draw = async (text) => { if (!holds && /${screen}/.test(text)) holds = true; if (holds) await held; return true; };
      askText('What is the Quastelhof, please?'); await page.until('the glasses are busy', () => holds); await page.wait(900); if (!document.getElementById('s').disabled) throw new Error('not under way any more');
      await forget(); await page.wait(400); go(); await page.until('the first screen', ready, 2000); await nothing();`);
    assert.doesNotMatch(drawn(r).join(), /Cannot read|undefined/);
  });

const HELD = `let go; const held = new Promise((r) => { go = r; }); let holds = false; page.draw = async (text) => { if (!holds && /Thinking/.test(text)) holds = true; if (holds) await held; return true; };`;
test('"forget everything" said here says that it is done, also when a check of the computer comes in between', async () => {
  await onPage(`await answered(); ${HELD} askText('forget everything'); await page.until('the glasses are busy', () => holds); await page.wait(900);
    page.foregroundEnter(); await page.wait(400); go(); await page.until('it is done', () => /Forgotten/.test(page.last()), 3000); await page.wait(800); if (!/Forgotten/.test(page.last())) throw new Error(page.last());`);
});

// The page has heard of the deletion once it asks for the day anew (heardWiped in app.html). Nothing the computer says about the question gets through in the first two.
const heardOfIt = `const days = page.sent('do/day'); await forget(); await page.until('the page heard of the deletion', () => page.sent('do/day') > days);`;
const SILENT = `await page.until("ready", ready); await page.until("it waits for news", () => page.sent("stage-wait")); page.after = (route) => (route.startsWith('ask') ? new Promise(() => {}) : null);`;
test('a question that was stopped at once, and then deleted: its words go too', async () => {
  await onPage(`${SILENT} ${HELD} askText('What is the Quastelhof?'); await page.until('the glasses are busy', () => holds); page.tap(); ${heardOfIt} go();
    await page.until('the first screen', ready); await nothing();`);
});

test('a question that was deleted, and then stopped before the computer said a word about it: its words go too', async () => {
  await onPage(`${SILENT} askText('What is the Quastelhof?'); await page.until('the question', here); ${heardOfIt} page.tap();
    await page.until('it can be asked again', () => !document.getElementById('s').disabled); await page.until('the first screen', ready); await nothing();`);
});

test('the first deletion this computer ever had: a question from before it goes too, and its answer does not come', async (t) => {
  const fresh = await watched(t, { answer: 'The Quastelhof is a farm.' });
  assert.equal((await fresh.get('health', onPc)).json.wiped, undefined, 'nothing was ever deleted there');
  await runPage({ computer: `http://127.0.0.1:${fresh.port}/k/${KEY}/`, pieces: true, steps: `async (page) => { ${START} await page.until("ready", ready); await page.until("it waits for news", () => page.sent("stage-wait"));
    let arrived = false, go; const held = new Promise((r) => { go = r; }); page.after = (route) => { if (!route.startsWith('ask')) return null; arrived = true; return held; };
    askText('What is the Quastelhof?'); await page.until('the computer has it', () => arrived); ${heardOfIt} go();
    await page.until('it can be asked again', () => !document.getElementById('s').disabled); await page.until('the first screen', ready); await nothing(); }` });
});

test('a check that was asked before the deletion and comes late takes nothing away that was asked after it', async () => {
  await onPage(`await answered(); let late; const slow = new Promise((r) => { late = r; }); let n = 0; page.after = (route) => (route === 'health' && !n++ ? slow : null);
    page.foregroundEnter(); await page.until('a check is on its way', () => n > 0); await forget(); await page.until('the first screen', ready);
    await askText('What is the other farm?'); await page.until('the answer', () => /is a farm/.test(page.last())); late(); await page.wait(800); if (!/is a farm/.test(page.last())) throw new Error(page.last());`);
});
