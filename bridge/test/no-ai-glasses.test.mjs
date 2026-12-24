// With no AI (none chosen, or LM Studio closed) the glasses still hear: what needs no AI is done, and what needs one gets
// one plain line with what to do and two things that work now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { runPage, mic } from './page.mjs';

const tools = () => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ about: null, has: ['app'], timers: [] })).toString('base64') } });
const NONE = { env: { LLM_URL: 'http://127.0.0.1:1/v1' } };

test('a question from the glasses with no AI: one plain line, and the two things it names work', async (t) => {
  const w = await watched(t, NONE);
  const last = async (text) => { const r = await w.post(`ask-text?stream=live&zone=UTC`, { text }, { headers: { 'Content-Type': 'application/json', ...tools().headers } }); return r.text.trim().split('\n').map((l) => JSON.parse(l)).at(-1); };
  for (const [asked, line, timer, list] of [
    ['why is the sky blue?', /That needs an AI, and none is chosen yet[\s\S]*Home[\s\S]*These work now/, 'set a timer for 5 minutes', 'what time is it'],
    ['天空为什么是蓝色的？', /这个问题要用 AI[\s\S]*主页[\s\S]*现在可以说/, '定一个5分钟的计时器', '现在几点'],
  ]) {
    const got = await last(asked);
    assert.equal(got.noAi, true, asked);
    assert.match(got.error, line);
    assert.ok(got.error.includes(timer) && got.error.includes(list), got.error);
    assert.equal((await last(timer)).tool?.kind, 'timer', timer);
    assert.match((await last(list)).reply, /\d/, list);                  // the second: the time, with no AI
  }
  // a list that the AI would write gets the same line
  assert.equal((await last('make a shopping list')).noAi, true);
  const typed = JSON.parse((await w.post('ask-text', { text: 'why is the sky blue?' }, { headers: { 'Content-Type': 'application/json' } })).text);
  assert.match(typed.error, /^No AI is chosen/);      // not the glasses: as before
});

test('glasses: with no AI a tap records, and the line stands under what was heard', async () => {
  const none = { ok: false, llm: { ok: false, code: 'unreachable', error: 'No AI is chosen yet.' }, stt: { ok: true }, workIq: { on: false } };
  const r = await runPage({ recheckMs: 60000, health: [{ say: none }], steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));
    page.doubleTap(); await page.wait(100);
  } });
  assert.ok(mic(r).includes(true));
  const deaf = await runPage({ recheckMs: 60000, health: [{ say: { ...none, stt: { ok: false, error: 'Made up.' } } }], steps: async (page) => {
    await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
    page.tap(); await page.until('told', () => page.drawn().at(-1).endsWith('Nothing was recorded.'));
  } });
  assert.ok(!mic(deaf).includes(true));
});

test('glasses: what is recorded while the AI does not work goes no further than this computer', async () => {
  const state = (llm) => ({ ok: false, llm: { ok: false, error: 'Made up.', code: 'token', ...llm }, stt: { ok: true }, workIq: { on: false } });
  for (const [llm, records] of [[{ at: 'here' }, true], [{ at: 'network' }, false], [{ at: 'internet' }, false], [{ cloud: true }, false], [{ cloud: true, code: 'unreachable' }, false]]) {
    const r = await runPage({ recheckMs: 60000, health: [{ say: state(llm) }, { say: state(llm) }, { say: state(llm) }], steps: async (page) => {
      await page.until('not ready', () => page.drawn().at(-1).startsWith('Not ready: '));
      page.tap(); await page.until('answered the tap', () => /^Listening|Nothing was recorded\.$/.test(page.drawn().at(-1)));
      page.doubleTap(); await page.wait(100);
    } });
    assert.equal(mic(r).includes(true), records, JSON.stringify(llm));
  }
});
