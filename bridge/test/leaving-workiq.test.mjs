// Work IQ is switched off while an answer is being written: what it had found leaves the glasses at that moment, the answer
// from before too. The real bridge and the real page, with stand-ins for LM Studio and for Microsoft's program.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { runPage, drawn } from './page.mjs';
import { watched, KEY } from './fixtures/watch.mjs';

/** LM Studio: it has a meeting looked up, and answers with what was found. With "slowly", or asked for more, it stops halfway until it is called off. */
const model = { held: 0 };
const server = http.createServer(async (req, res) => {
  let raw = ''; for await (const c of req) raw += c;
  const json = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (req.url === '/api/v1/models') return json({ models: [{ type: 'llm', key: 'made-up/model', loaded_instances: [{ id: 'made-up/model' }] }] });
  if (req.method === 'GET') return json({ object: 'list', data: [{ id: 'made-up/model', object: 'model' }] });
  const asked = JSON.parse(raw || '{}'), last = asked.messages?.at(-1) ?? {}, said = String(asked.messages?.findLast((m) => m.role === 'user')?.content ?? '');
  if (asked.response_format) { res.writeHead(400); return res.end('{"error":"no forms here"}'); }
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const piece = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({ choices: [{ delta, finish_reason }] })}\n\n`), over = () => res.end('data: [DONE]\n\n');
  if (last.role !== 'tool' && asked.tools && /meeting/.test(said)) { piece({ tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: asked.tools[0].function.name, arguments: JSON.stringify({ question: said }) } }] }); piece({}, 'tool_calls'); return over(); }
  if (/harbour/.test(said)) { piece({ content: 'Ships ' }); await new Promise((r) => setTimeout(r, 2500)); piece({ content: 'rest there.' }); piece({}, 'stop'); return over(); }
  const slow = /slowly/.test(said) || !/meeting/.test(said);
  if (!/silently/.test(said)) { piece({ content: 'Budget review ' }); if (slow) await new Promise((r) => setTimeout(r, 700)); piece({ content: 'with Dana' }); }
  if (slow) { model.held++; return; }
  piece({ content: ' at half past three.' }); piece({}, 'stop'); over();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ends = [], w = await watched({ after: (end) => ends.push(end) }, { env: { LLM_URL: `http://127.0.0.1:${server.address().port}/v1`, WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${fileURLToPath(new URL('./fixtures/fake-workiq.mjs', import.meta.url))}"` } });
after(async () => { for (const end of ends) await end(); server.closeAllConnections(); server.close(); });
const onPc = { from: 'computer', headers: { 'Content-Type': 'application/json' } };

// slow: the answer comes a second late to the phone, so that the page hears first that Work IQ is off
for (const slow of [false, true]) for (const [when, next, words] of [
  ['before the first word of the next answer', `askText('What sinks slowly and silently at the next meeting?')`, ''],
  ['halfway through the next answer', `askText('What is slowly said in the next meeting?')`, 'with Dana'],
  ['while more of it is being written', `page.swipeDown()`, 'more'],
]) test(`Work IQ switched off ${when}${slow ? ', on a slow connection' : ''}: nothing of it stays on the glasses or comes back`, async () => {
  assert.equal((await w.post('settings', { provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }, onPc)).status, 200);
  const r = await runPage({ computer: `http://127.0.0.1:${w.port}/k/${KEY}/`, from: 'localhost', pieces: true, slow, words, steps: `async (page) => {
    const ready = () => /Local AI (?:with Work IQ )?ready/.test(page.last()), busy = () => document.getElementById('s').disabled;
    const here = () => ['lens', 'say', 'lens-says'].some((id) => /Budget|Dana/.test(document.getElementById(id).textContent)) || /Budget|Dana/.test(JSON.stringify(page.screen()));
    if (page.opts.slow) { const real = globalThis.fetch; globalThis.fetch = async (route, init) => { const r = await real(route, init); if (!String(route).startsWith('ask')) return r;
      return new Response(r.body.pipeThrough(new TransformStream({ async transform(piece, c) { await page.wait(500); c.enqueue(piece); } })), { headers: r.headers }); }; }
    await page.until('ready', ready); await askText('When is my next meeting?'); await page.until('the answer', () => /half past three/.test(page.last())); await page.wait(1200);
    ${next}; await page.until('it is being written', busy); await page.wait(page.opts.slow ? 3000 : 1800); if (!busy()) throw new Error('not under way: ' + page.last());
    if (page.opts.words && !here()) throw new Error('its first words: ' + page.last());
    const off = await reach('settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'lmstudio', workIq: false }) }); if (!off.ok) throw new Error(await off.text());
    window.from = page.drawn().length; await page.until('it has ended', () => !busy()); await page.wait(1500);
    if (here()) throw new Error('still there: ' + JSON.stringify(page.screen()) + ' | read out: ' + document.getElementById('say').textContent);
    if (/last answer/.test(page.screen().bottom)) throw new Error('offered: ' + page.screen().bottom);
    page.swipeUp(); await page.wait(500); if (here()) throw new Error('a swipe up brought it back');
    window.late = page.drawn().slice(window.from).filter((s) => /Budget|Dana/.test(s)); if (window.late.length) throw new Error('drawn again after it was off: ' + window.late.join(' || ')); }` });
  assert.doesNotMatch(drawn(r).join(), /Cannot read|undefined/);
});

test('a question asked after Work IQ went off, before the page heard of it, gets its answer; the work answer is gone', async () => {
  assert.equal((await w.post('settings', { provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }, onPc)).status, 200);
  await runPage({ computer: `http://127.0.0.1:${w.port}/k/${KEY}/`, from: 'localhost', pieces: true, steps: async (page) => {
    await page.until('ready', () => /ready/.test(page.last())); await window.askText('When is my next meeting?'); await page.until('the answer', () => /half past three/.test(page.last()));
    await page.wait(1500);                                                  // the page has seen that Work IQ is on
    let wake; const late = new Promise((r) => { wake = r; }); page.after = (route) => (route.startsWith('do/stage-wait') || route === 'health' ? late : null);
    await window.reach('settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'lmstudio', workIq: false }) });
    const asked = window.askText('What is a harbour?'); await page.until('asked', () => /harbour/.test(JSON.stringify(page.screen()))); await page.wait(900); page.after = null; wake();
    await asked; await page.wait(1000);
    if (!/rest there/.test(page.last())) throw new Error(page.last());
    page.doubleTap(); await page.wait(300); page.swipeUp(); await page.wait(300); if (!/rest there/.test(page.last())) throw new Error(`not brought back: ${page.last()}`);
  } });
});

// The end of an answer: the glasses take a moment for a screen, and in that moment the page is still busy with the question.
// "written": the last screen of the answer is being drawn. "arrived": it has all arrived, and "Thinking..." is still being drawn.
for (const [when, first] of [['while its last screen is being drawn', 'written'], ['when it has arrived behind "Thinking..."', 'arrived']]) for (const earlier of [false, true])
  test(`Work IQ switched off ${when}${earlier ? ', with an older answer there' : ''}: the answer goes and is not offered again`, async () => {
    assert.equal((await w.post('settings', { provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }, onPc)).status, 200);
    const r = await runPage({ computer: `http://127.0.0.1:${w.port}/k/${KEY}/`, from: 'localhost', pieces: true, first, earlier, steps: `async (page) => {
      const ready = () => /Local AI (?:with Work IQ )?ready/.test(page.last()), busy = () => document.getElementById('s').disabled;
      const here = () => ['lens', 'say', 'lens-says'].some((id) => /Budget|Dana/.test(document.getElementById(id).textContent)) || /Budget|Dana/.test(JSON.stringify(page.screen()));
      await page.until('ready', ready);
      if (page.opts.earlier) { await askText('When is my next meeting?'); await page.until('the older answer', () => /half past three/.test(page.last())); }
      await page.wait(1500);
      let go; const held = new Promise((r) => { go = r; }); let holds = false;
      page.draw = async (text) => { if (!holds && (page.opts.first === 'written' ? /half past three/ : /Thinking/).test(text)) holds = true; if (holds) await held; return true; };
      askText('When is my next meeting, please?'); await page.until('the glasses are busy with a screen', () => holds); await page.wait(page.opts.first === 'written' ? 300 : 2500);
      if (!busy()) throw new Error('not under way any more');
      const off = await reach('settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'lmstudio', workIq: false }) }); if (!off.ok) throw new Error(await off.text());
      await page.wait(1200); go(); await page.until('it has ended', () => !busy()); await page.until('the first screen', ready, 2000);
      if (here()) throw new Error('still there: ' + JSON.stringify(page.screen()) + ' | read out: ' + document.getElementById('say').textContent);
      if (/last answer/.test(page.screen().bottom)) throw new Error('offered: ' + page.screen().bottom);
      page.swipeUp(); await page.wait(500); if (here()) throw new Error('a swipe up brought it back'); }` });
    assert.doesNotMatch(drawn(r).join(), /Cannot read|undefined/);
  });

test('"forget everything", and Work IQ switched off in the same moment: the timer goes too, and the glasses say that it is done', async () => {
  assert.equal((await w.post('settings', { provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }, onPc)).status, 200);
  await runPage({ computer: `http://127.0.0.1:${w.port}/k/${KEY}/`, from: 'localhost', pieces: true, steps: async (page) => {
    await page.until('ready', () => /ready/.test(page.last())); await window.askText('Set a timer for 10 minutes'); await page.until('the timer', () => /^Timer/.test(page.last())); await page.wait(1500);
    let go; const held = new Promise((r) => { go = r; }); let holds = false; page.draw = async (text) => { if (!holds && /Thinking/.test(text)) holds = true; if (holds) await held; return true; };
    window.askText('forget everything'); await page.until('the glasses are busy', () => holds); await page.wait(900);
    await window.reach('settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'lmstudio', workIq: false }) });
    await page.wait(600); go(); await page.until('it is done', () => /Forgotten/.test(page.last()), 3000); await page.wait(500);
    page.doubleTap(); await page.wait(500); if (/timer/i.test(JSON.stringify(page.screen()))) throw new Error('the timer is still there: ' + JSON.stringify(page.screen()));
    page.draw = null; await window.askText('How long is left on my timer?'); await page.wait(500); if (!/No timer/.test(page.last())) throw new Error(page.last());
  } });
});
