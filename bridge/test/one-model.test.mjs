// The model in LM Studio that answers: chosen once, it is always that one, whatever else is loaded. The real server, a
// stand-in for LM Studio with as much memory as a check gives it, and Home in a real browser where there is one.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { together, until } from './fixtures/together.mjs';
import { firstPick, modelLabel, modelLine, suggestedIn } from '../panel/model.js';

/** models: [{ key, name, gb, in: is it in memory, says, refuses }]. */
async function studio(t, models, { roomGb = 999 } = {}) {
  const s = { models, roomGb, asked: [], loads: [], unloads: [], held: null };
  for (const m of models) m.at = m.in ? [m.key] : [];
  const find = (id) => models.find((m) => m.key === id || m.at.includes(id));
  const server = http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : {}, send = (o, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/api/v1/models') return send({ models: models.map((m) => ({ type: m.type ?? 'llm', key: m.key, display_name: m.name, size_bytes: m.gb * 1e9, max_context_length: 32768, loaded_instances: m.at.map((id) => ({ id, config: { context_length: 16384 } })) })) });
    if (req.url.startsWith('/v1/models')) return send({ data: models.map((m) => ({ id: m.key })) });
    if (req.url === '/api/v1/models/unload') { s.unloads.push(body.instance_id); const m = find(body.instance_id); if (m) m.at = m.at.filter((id) => id !== body.instance_id); return send({}); }
    const m = find(body.model);
    if (!m) return send({ error: { message: 'not found' } }, 404);
    if (!m.at.length) {
      s.loads.push(m.key); await s.held;
      if (models.reduce((n, x) => n + x.gb * x.at.length, m.gb) > s.roomGb) return send({ error: { message: 'Model loading was stopped due to insufficient system resources.' } }, 500);
      m.at = [m.key];
    }
    if (req.url === '/api/v1/chat') return send({ output: [] });
    s.asked.push(m.key); s.history = JSON.stringify(body.messages);
    if (m.refuses) return send({ error: { message: m.refuses } }, 400);
    const text = m.says ?? `From ${m.name}.`;
    if (!body.stream) return send({ choices: [{ message: { content: text }, finish_reason: 'stop' }] });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
  });
  server.keepAliveTimeout = 120000;
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  s.url = `http://127.0.0.1:${server.address().port}/v1`;
  return s;
}
const OCR = (more) => ({ key: 'x/a-ocr', name: 'A OCR', gb: 2, ...more }), GOOD = (more) => ({ key: 'x/good', name: 'Good', gb: 6, ...more }), EMBED = { type: 'embedding', key: 'embed', name: 'Embed', gb: 1, in: true };
async function bridge(t, s, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-one-')), file = path.join(dir, 'settings.env');
  const g = await together({ env: { LLM_URL: s.url, OPENAI_BASE_URL: s.url, SETTINGS_FILE: file, ...env } });
  t.after(async () => { await g.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  g.saved = () => fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  g.llm = async () => (await g.call('health')).llm;
  g.choose = async (model) => { const r = await g.call('settings', { model }); assert.equal(r.error, undefined); return r; };
  return g;
}
const Q = 'Why is the sky blue?';

describe('one model, always', { concurrency: 3 }, () => {
test('the chosen model answers, whatever is loaded and wherever it stands in the list, also when it was put away', async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD()]), g = await bridge(t, s);
  assert.equal((await g.say(Q)).reply, 'From A OCR.'); assert.deepEqual([(await g.llm()).how, (await g.llm()).name], ['several', 'A OCR']);
  assert.doesNotMatch(g.saved(), /LLM_MODEL/, 'nothing is chosen for anybody');
  await g.choose('x/good');
  await until(async () => (await g.llm()).loaded);
  assert.equal((await g.say(Q)).reply, 'From Good.'); assert.deepEqual([(await g.llm()).how, (await g.llm()).name], ['chosen', 'Good']);
  // both put away: the first in the list is not taken
  for (const m of s.models) m.at = [];
  assert.equal((await g.say(Q)).reply, 'From Good.'); assert.deepEqual(s.models.map((m) => m.at.length), [0, 1]);
  s.models[0].at = ['x/a-ocr']; assert.equal((await g.say(Q)).reply, 'From Good.');
  assert.deepEqual(s.unloads, [], 'nothing a person loaded was put away'); assert.match(g.saved(), /LLM_MODEL=x\/good/);
});

test('it is still the chosen one after a time with a cloud service; "Whichever is loaded" is a choice too', async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD()]), g = await bridge(t, s);
  await g.choose('x/good');
  const cloud = { provider: 'openai', model: 'gpt-made-up', apiKey: 'made-up-cloud-key', cloudOk: true };
  s.models.push({ key: 'gpt-made-up', name: 'gpt', gb: 0, type: 'llm', in: true, at: ['gpt-made-up'] });
  const there = async () => { const r = await g.call('settings', cloud); assert.equal(r.provider, 'openai', r.error); return r; };
  assert.equal((await there()).localModel, 'x/good', 'Settings can show it meanwhile');
  assert.equal((await g.call('settings', { provider: 'lmstudio' })).model, 'x/good');
  await there();
  assert.equal((await g.call('settings', { provider: 'lmstudio', model: '' })).model, '');
  await there(); assert.equal((await g.call('settings', { provider: 'lmstudio' })).model, '', 'and that is kept as well');
});

test('no room beside another model: both are named, and only the button puts that one away', async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD(), EMBED, { key: 'x/late', name: 'Late', gb: 0.1 }], { roomGb: 8 }), g = await bridge(t, s);
  s.models[0].at.push('x/a-ocr:2'); s.models[0].gb = 1;          // in memory twice
  await g.choose('x/good');
  await until(async () => (await g.llm()).code === 'not loaded');
  const said = "Good did not load. A OCR may be taking the memory. See CanUEven's Home screen on the computer.";
  assert.equal((await g.llm()).error, said); assert.equal((await g.say(Q)).error, said);
  const lm = await g.call('lmstudio');
  assert.deepEqual(lm.model.inWay, [{ id: 'x/a-ocr', name: 'A OCR' }], 'not the one that is no chat model'); assert.equal(lm.failed, said);
  assert.deepEqual(s.unloads, [], 'not without the press');
  // it stays although there is no room: Try again puts nothing away either
  assert.equal((await g.call('lmstudio/reload', { unload: [] })).error, said); assert.deepEqual(s.unloads, []);
  // the one named goes, whole. One that came meanwhile, the chosen one and one that is no chat model stay, also when a page names them
  s.models[3].at = ['x/late'];
  assert.equal((await g.call('lmstudio/reload', { unload: ['x/a-ocr', 'x/good', 'embed'] })).ok, true);
  assert.deepEqual(s.unloads, ['x/a-ocr', 'x/a-ocr:2']); assert.deepEqual(s.models.map((m) => m.at.length), [0, 1, 1, 1]);
  assert.equal((await g.say(Q)).reply, 'From Good.');
  // an old page presses once more: the one that answers is never put away
  await g.call('lmstudio/reload', { unload: ['x/good'] }); assert.equal(s.unloads.length, 2);
});

test('the chat says why the chosen model does not answer, as Home does, and never that there is none to be downloaded', async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD()], { roomGb: 7 }), g = await bridge(t, s);
  const chat = async (text, language = 'en') => { await g.call('chat/say', { text, language }, { Origin: g.base }); return (await g.call('chat', undefined, { Origin: g.base })).lines.at(-1); };
  const all = async (en, zh, ...more) => {
    for (const [text, language, says] of [['why does it not answer', 'en', en], ['it does not answer', 'en', en], ['what is wrong?', 'en', en], ['为什么没有回答', 'zh', zh], ['為什麼沒有回答', 'zh-Hant', /good/i], ...more]) {
      const line = await chat(text, language); assert.match(line.text, says, `${language}: ${text}`); assert.doesNotMatch(line.text, /4 (?:to|到) 8 GB|no AI|还没有|還沒有/i, `${language}: ${text}`);
    }
  };
  await g.choose('x/good'); await until(async () => (await g.llm()).code === 'not loaded');
  await all(/^Good did not load\. A OCR may be taking the memory\./, /^没能加载 Good。/);
  s.models.pop(); await until(async () => (await g.llm()).code === 'model gone', 30000);
  await all(/^LM Studio no longer has good\. Choose another model on CanUEven's Home screen/, /^LM Studio 里已经没有 good。/, ['为什么不回答', 'zh', /^LM Studio 里已经没有 good。/]);
  // any other question: the same reason, and a button that leads to the list
  const line = await chat('what is the capital of France'); assert.match(line.text, /^LM Studio no longer has good\./); assert.deepEqual([line.choose[0].label, line.choose[0].do.values.id], ['Choose another model', 'home.model']);
  // also where the display is
  await g.call('chat/say', { text: 'who wrote Hamlet', language: 'en', at: { screen: 'home', trying: true } }, { Origin: g.base }); assert.match((await g.call('chat', undefined, { Origin: g.base })).lines.at(-1).text, /^LM Studio no longer has good\./);
  assert.match((await chat('法国的首都是哪里', 'zh')).text, /^LM Studio 里已经没有 good。/);
});

test('a question in the computer\'s chat that LM Studio refuses, or cannot load the model for, gets plain words and none of LM Studio\'s', async (t) => {
  const s = await studio(t, [OCR(), GOOD({ in: true, refuses: 'Error rendering prompt for "a made-up secret"' })], { roomGb: 7 }), g = await bridge(t, s), own = { Origin: g.base };
  const says = async (language) => (await g.call('chat/say', { text: language === 'en' ? 'who wrote Hamlet?' : '谁写了哈姆雷特', language }, own)).error;
  assert.equal(await says('en'), "Good could not answer this. Ask again. If it happens again, choose another model on CanUEven's Home screen on this computer.");
  assert.match(await says('zh'), /Good 没能回答这个问题/); assert.doesNotMatch(g.log(), /made-up secret|Hamlet|哈姆雷特/);
  s.models[0].at = ['x/a-ocr']; s.models[1].at = []; await g.choose('x/good'); await until(async () => (await g.llm()).code === 'not loaded');
  assert.match(await says('en'), /^Good did not load\. A OCR may be taking the memory\./); assert.match(await says('zh'), /没能加载 Good/);
});

test('a model that is too large by itself: nothing is said to be in its way', async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD({ gb: 4000 })], { roomGb: 8 }), g = await bridge(t, s);
  assert.equal((await g.call('settings')).models[1].tooBig, true); assert.equal((await g.call('settings')).models[0].tooBig, undefined);
  await g.choose('x/good'); await until(async () => (await g.llm()).code === 'not loaded');
  assert.equal((await g.llm()).error, "Good did not load. Close some programs, or choose a smaller model on CanUEven's Home screen on the computer.");
});

test('questions that come while the chosen model loads wait for that one load', async (t) => {
  const s = await studio(t, [GOOD()]), g = await bridge(t, s); let go; s.held = new Promise((r) => { go = r; });
  const got = [g.call('settings', { model: 'x/good' }), g.call('chat', { text: Q }), g.call('chat', { text: 'And at night?' })];
  await until(() => s.loads.length); await new Promise((r) => setTimeout(r, 300)); assert.equal(s.loads.length, 1); go(); await Promise.all(got);
  assert.equal(s.loads.length, 1);
});

test('making the model that answers the chosen one keeps the conversation; another model begins a new one', async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD({ in: true })]), g = await bridge(t, s), before = () => s.history.includes(Q);
  await g.say(Q);
  await g.choose('x/a-ocr'); await g.say('And at night?'); assert.equal(before(), true);
  await g.choose('x/good'); await g.say('And on Mars?'); assert.equal(before(), false);
});

test('an old page cannot undo a newer choice', async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD()]), g = await bridge(t, s), { mark } = await g.call('settings');
  await g.choose('x/good');
  assert.match((await g.call('settings', { mark, model: 'x/a-ocr' })).error, /./); assert.equal((await g.call('settings')).model, 'x/good');
});

test('a model that says nothing, refuses or falls over is named, with the way to another one; LM Studio\'s own words stay in the window', async (t) => {
  const s = await studio(t, [OCR({ in: true, says: '' })]), g = await bridge(t, s);
  assert.equal((await g.say(Q)).reply, "(A OCR gave no answer. Ask again, or choose another model on CanUEven's Home screen on the computer.)");
  s.models[0].refuses = 'Error rendering prompt with jinja template: "System role not supported".';
  assert.equal((await g.say(Q)).error, "A OCR could not answer this. Ask again. If it happens again, choose another model on CanUEven's Home screen on the computer.");
  s.models[0].refuses = 'The model has crashed without additional information. (Exit code: 5)';
  assert.equal((await g.say(Q)).error, "A OCR stopped working. Try again. If it happens again, choose another model on CanUEven's Home screen on the computer.");
});

test('the builder "On this computer" uses the chosen model, also while a cloud service answers', async () => {
  const { makeBuilder } = await import('../builder/model.mjs');
  const t = { after: (f) => done.push(f) }, done = [];
  try {
    const s = await studio(t, [OCR({ in: true }), GOOD({ in: true })]);
    for (const [env, is] of [[{ LLM_MODEL: 'x/good' }, 'x/good'], [{}, 'x/a-ocr'], [{ LLM_MODEL: 'x/good', BUILD_MODEL: 'x/a-ocr' }, 'x/a-ocr'],
      [{ PROVIDER: 'openai', OPENAI_API_KEY: 'made-up', LLM_MODEL: 'gpt-made-up', LMSTUDIO_LAST_MODEL: 'x/good' }, 'x/good'],
      [{ PROVIDER: 'openai', OPENAI_API_KEY: 'made-up', LMSTUDIO_LAST_MODEL: 'x/deleted' }, 'x/a-ocr']]) {
      const { provider } = makeBuilder({ PROVIDER: 'lmstudio', LLM_URL: s.url, BUILD_PROVIDER: 'lmstudio', ...env }, { cloud: true });
      assert.equal((await provider.model()).id, is, JSON.stringify(env));
    }
  } finally { done.forEach((f) => f()); }
});
});

test('Home says which model answers where it is known, and what a list says about each', () => {
  const at = (llm, state, lm) => modelLine({ health: { llm: { name: 'Good', at: 'here', ...llm } }, lm, state });
  assert.deepEqual([at({ how: 'chosen' }, 'daily').says, at({ how: 'chosen' }, 'daily').button, at({ how: 'chosen' }, 'first').hidden], ['Your model: Good', 'Change', true]);
  for (const state of ['first', 'away', 'glasses', 'question', 'daily']) assert.equal(at({ how: 'several', loaded: true }, state).says, 'Good answers, because it is loaded in LM Studio.', state);
  assert.equal(at({ how: 'several', loaded: false }, 'daily').says, 'No model is loaded. Good would answer.');
  for (const loaded of [true, false]) assert.equal(modelLine({ health: { llm: { name: 'Good', how: 'several', loaded } }, state: 'first', code: true }).says, 'Answers come from Good.', 'one short line beside the code');
  assert.deepEqual(['chosen', 'only', 'several'].map((how) => modelLine({ health: { llm: { name: 'Good', how, loading: true } }, state: 'loading' }).button), ['Choose another model', '', 'Always use one model']);
  for (const llm of [{ how: 'several', cloud: true }, { name: '' }, {}]) assert.equal(at(llm, 'daily').hidden, true, 'another kind of server, or none');
  assert.deepEqual(at({ how: 'chosen' }, 'not loaded', { model: { inWay: [{ id: 'o', name: 'O' }] } }).room, [{ id: 'o', name: 'O' }]); assert.equal(at({}, 'model gone').gone, true);
  const a = { id: 'a', name: 'A', gb: 2, loaded: true }, b = { id: 'b', name: 'B', gb: 6.3 }, big = { id: 'c', name: 'C', gb: 42, tooBig: true };
  assert.deepEqual([a, b, big].map((m) => modelLabel(m, 'b')), ['A, 2 GB, loaded now', 'B, 6.3 GB, suggested', 'C, 42 GB, may be too large for this computer']);
  assert.equal(firstPick({ models: [big, { ...a, answers: true }, b], suggested: 'b' }), 'a', 'a press without a look changes nothing');
  assert.equal(firstPick({ models: [big, a, b], suggested: 'b' }), 'b'); assert.equal(firstPick({ models: [big, b] }), 'b'); assert.equal(firstPick({ models: [] }), '');
  assert.deepEqual([firstPick({ models: [a, b], suggested: 'b' }, true), firstPick({ models: [a] }, true), firstPick({ models: [a, b] }, true)], ['b', 'a', '?'], 'the chosen one is gone: the loaded one is not put forward as the next');
  assert.equal(suggestedIn({ model: 'a', models: [{ ...a, answers: true }], suggested: 'b' }), ''); assert.equal(suggestedIn({ model: 'gone', models: [a], suggested: 'b' }), 'b');
});

// ---- Home, in a browser
let browser = null, why = false;
try { browser = await createRequire(import.meta.url)('playwright').chromium.launch(); } catch (e) { why = `NOT CHECKED: no browser is here (${e.message.split('\n')[0]})`; }
test.after(() => browser?.close());
/** Home on a day like any other: a phone and glasses are there, which no stand-in of this file is. phone: false for before that: the code stands there, for the Wi-Fi. */
async function home(t, g, { phone = true, ...as } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, ...as }); t.after(() => page.close());
  page.setDefaultTimeout(15000); page.faults = []; page.on('pageerror', (e) => page.faults.push(e.message));
  if (phone) await page.route(/\/pc(\/setup)?$/, async (r) => {
    try {
      const got = await r.fetch(), json = await got.json();
      await r.fulfill({ response: got, json: r.request().url().endsWith('setup') ? { ...json, glasses: 'glasses', asked: 'answered' } : { ...json, localOnly: false, phoneSeenAt: Date.now(), phoneWay: 'sealed', targets: [{ kind: 'wifi', label: 'Wi-Fi: 192.0.2.1', url: 'http://192.0.2.1' }] } });
    } catch { await r.abort().catch(() => {}); }
  });
  if (!phone) await page.route(/\/pc$/, async (r) => { try { const got = await r.fetch(), json = await got.json(); await r.fulfill({ response: got, json: { ...json, targets: json.targets.map((x) => ({ ...x, kind: 'wifi', step: 'Put the phone on the same Wi-Fi as this computer.' })) } }); } catch { await r.abort().catch(() => {}); } });
  await page.goto(`${g.base}/k/${g.key}/panel`);
  page.is = async (what, id = 'headline') => { let now; await until(async () => (now = await page.locator(`#${id}`).innerText()) === what, 15000).catch(() => assert.equal(now, what)); };
  return page;
}
const blue = (page) => page.locator('.btn.next:visible').allTextContents(), focus = (page) => page.evaluate(() => document.activeElement?.id);

describe('Home', { concurrency: 2 }, () => {
test('the model is chosen on Home with the keyboard alone, and what was changed in Settings stays', { skip: why }, async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD()]), g = await bridge(t, s, { STT_URL: s.url }), page = await home(t, g);
  await page.is('A OCR answers, because it is loaded in LM Studio.', 'model-says');
  await page.evaluate(() => { location.hash = '#settings'; }); await until(() => page.evaluate(() => !document.getElementById('remote').closest('form').inert)); await until(async () => await page.locator('#model-pick option').count() === 3); await page.locator('#remote').evaluate((e) => { e.value = 'https://made-up.example'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => { location.hash = '#home'; });
  await page.locator('#model-change').focus(); await page.keyboard.press('Enter');
  await page.locator('#home-model-pick').waitFor(); await until(async () => await focus(page) === 'home-model-pick');
  assert.deepEqual(await blue(page), []); assert.equal(await page.locator('#home-model-pick').inputValue(), 'x/a-ocr');
  await page.keyboard.press('Escape'); assert.equal(await page.locator('#model-choice').isVisible(), false); assert.equal(await focus(page), 'model-change'); assert.doesNotMatch(g.saved(), /LLM_MODEL/);
  await page.keyboard.press('Enter'); await page.locator('#home-model-pick').selectOption('x/good'); await page.locator('#model-use').press('Enter');
  await page.is('Your model: Good', 'model-says'); assert.match(g.saved(), /LLM_MODEL=x\/good/); assert.equal(await page.locator('#model-choice').isVisible(), false);
  assert.equal(await page.locator('#remote').inputValue(), 'https://made-up.example'); assert.equal(await page.locator('#model-pick').inputValue(), 'x/good', 'Save in Settings does not put the old one back');
  assert.deepEqual(page.faults, []);
});

test('LM Studio is slow when the list opens again: the keyboard stays where the person went, and the press counts', { skip: why }, async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD()]), g = await bridge(t, s, { STT_URL: s.url }), page = await home(t, g); let held = null, go;
  await page.route(/\/settings$/, async (r) => { if (r.request().method() === 'GET') await held; await r.continue().catch(() => {}); });
  const list = async () => { await page.locator('#model-change').focus(); await page.keyboard.press('Enter'); };
  /** The list opens, its answer comes 300 ms later, and meanwhile the person does what the screen lets them do. */
  const slowly = async (person) => {
    held = new Promise((r) => { go = r; }); const answer = page.waitForResponse((r) => /\/settings$/.test(r.url()) && r.request().method() === 'GET');
    await list(); const did = person(); await new Promise((r) => setTimeout(r, 300)); go(); await did; await (await answer).finished(); await page.evaluate(() => new Promise((r) => { setTimeout(r, 100); }));
  };
  const pick = (id) => async () => { await page.locator('#home-model-pick').selectOption(id); await page.locator('#model-use').focus(); };
  await page.is('A OCR answers, because it is loaded in LM Studio.', 'model-says');
  await list(); await until(async () => await focus(page) === 'home-model-pick'); await page.keyboard.press('Escape');
  await slowly(pick('x/good')); assert.equal(await focus(page), 'model-use', 'the late answer does not take the keyboard'); await page.keyboard.press('Enter');
  await page.is('Your model: Good', 'model-says'); await until(async () => !await page.locator('#model-choice').isVisible());
  // the list from before that choice does not count any more: there "Whichever is loaded" was the choice already, and the press did nothing
  await slowly(async () => { await pick('')(); await page.keyboard.press('Enter'); });
  await until(() => !/LLM_MODEL=x/.test(g.saved()), 15000).catch(() => assert.fail('the press on "Use this model" did nothing')); await page.is('A OCR answers, because it is loaded in LM Studio.', 'model-says');
  // who went on to something else meanwhile stays there
  await until(async () => !await page.locator('#model-choice').isVisible()); await slowly(() => page.locator('.rail [data-go="home"]').focus()); await page.locator('#home-model-pick').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.go), 'home'); assert.deepEqual(page.faults, []);
});

test('the chosen model is gone: the list stands open, and a model is picked and used; the loaded one is not put forward', { skip: why }, async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD()]), g = await bridge(t, s, { STT_URL: s.url, LLM_MODEL: 'x/deleted' }), page = await home(t, g);
  await page.is('Choose another model'); assert.equal(await page.locator('#lead').innerText(), 'LM Studio no longer has deleted.');
  await page.locator('#home-model-pick').waitFor(); assert.deepEqual(await blue(page), ['Use this model']);
  assert.equal(await page.locator('#home-model-pick option:checked').innerText(), 'Choose a model');
  await page.locator('#model-use').click(); await page.is('Choose a model in the list first.', 'model-note'); assert.equal(await focus(page), 'home-model-pick'); assert.match(g.saved(), /^(?!.*LLM_MODEL)/s);
  await page.locator('#home-model-pick').selectOption('x/a-ocr'); await page.locator('#model-use').click(); await page.is('Ready'); await page.is('Your model: A OCR', 'model-says'); assert.deepEqual(page.faults, []);
});

test('it did not load: the one blue button unloads the other model and loads it', { skip: why }, async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD()], { roomGb: 7 }), g = await bridge(t, s, { STT_URL: s.url, LLM_MODEL: 'x/good' });
  await g.say(Q); const page = await home(t, g);
  await page.is('Good did not load'); assert.deepEqual(await blue(page), ['Unload the other model']); assert.deepEqual(s.unloads, []); assert.equal(await page.locator('#model-own').isVisible(), false);
  let go; s.held = new Promise((r) => { go = r; });
  await page.locator('#model-again').click(); await page.is('Almost ready'); assert.match(await page.locator('#lead').innerText(), /^Good is loading\./); assert.deepEqual(await blue(page), []);
  assert.equal(await focus(page), 'headline'); go();
  await page.is('Ready'); assert.deepEqual(s.unloads, ['x/a-ocr']); assert.deepEqual(page.faults, []);
});

test('with one model there is nothing to choose, and Home says how another one gets here', { skip: why }, async (t) => {
  const s = await studio(t, [OCR({ in: true })]), g = await bridge(t, s, { STT_URL: s.url }), page = await home(t, g);
  await page.is('Your model: A OCR', 'model-says'); await page.locator('#model-change').click();
  await page.locator('#model-only').waitFor(); assert.match(await page.locator('#model-only').innerText(), /^This is the only chat model in LM Studio\./); assert.equal(await page.locator('#model-use').isVisible(), false);
});

test('while the phone\'s code is on Home, choosing a model takes no height from it: the whole code is in sight, and so is the line', { skip: why }, async (t) => {
  // the black squares, every corner and edge of them: is anything over it, the chat at the foot for example?
  const whole = (page) => page.evaluate(() => { const r = document.querySelector('.code').getBoundingClientRect(), at = [0.02, 0.5, 0.98]; return r.height > 200 && at.every((x) => at.every((y) => document.elementFromPoint(r.left + x * r.width, r.top + y * r.height)?.closest('.code'))); });
  const open = (page, id) => page.locator(id).evaluate((e) => { const r = e.getBoundingClientRect(); return [1, r.height / 2, r.height - 1].every((y) => e.contains(document.elementFromPoint(r.left + 8, r.top + y))); });
  const top = (page) => page.locator('#qr').evaluate((e) => e.getBoundingClientRect().top + scrollY);
  const s = await studio(t, [OCR({ in: true, name: 'DeepSeek OCR' }), GOOD()]), g = await bridge(t, s, { STT_URL: s.url, REMOTE_URL: 'https://pc.example.test' }), one = await studio(t, [OCR({ in: true })]), h = await bridge(t, one, { STT_URL: one.url, REMOTE_URL: 'https://pc.example.test' });
  const plain = await home(t, h, { phone: false }); await plain.locator('#home[data-state="first"]').waitFor(); await plain.locator('#connect').waitFor(); assert.equal(await plain.locator('#home-model').isVisible(), false);
  for (const [state, as] of [['first', {}], ['away', {}], ['first', { colorScheme: 'dark' }], ['first', { locale: 'zh-CN' }]]) {
    const page = await home(t, g, { phone: false, ...as }), said = `${state} ${JSON.stringify(as)}`;
    if (state === 'away') { await page.evaluate(() => localStorage.setItem('canueven-asked', '1')); await page.reload(); }
    await page.locator(`#home[data-state="${state}"]`).waitFor(); await page.locator('#model-change').waitFor(); await until(() => page.evaluate(() => document.getElementById('qr').naturalWidth > 0));
    await until(() => whole(page), 5000).catch(() => assert.fail(`${said}: the code is covered`));
    if (!as.colorScheme && state === 'first') assert.equal(await top(page), await top(plain), `${said}: it stands where it stands with one model`);
    for (const id of ['#model-says', '#model-change']) assert.ok(await open(page, id), `${said}: ${id} is in sight`);
    const before = await top(page); await page.locator('#model-change').click(); await until(async () => await focus(page) === 'home-model-pick');
    assert.ok(await open(page, '#model-use'), `${said}: the list opens in sight`); assert.equal(await top(page), before, `${said}: the code stays`);
    assert.deepEqual(page.faults, []);
  }
  // one column: the line comes after the code
  const small = await home(t, g, { phone: false, viewport: { width: 390, height: 800 } }); await small.locator('#model-change').waitFor();
  assert.ok(await small.evaluate(() => { const code = document.querySelector('.code').getBoundingClientRect(), line = document.getElementById('home-model').getBoundingClientRect(); return code.bottom < line.top && Math.abs(code.left - line.left) < 2; }));
  // chosen there: the code does not move while the model loads, nor when it is loaded
  const page = await home(t, g, { phone: false }); let go; s.held = new Promise((r) => { go = r; });
  await page.locator('#model-change').click(); await until(async () => await focus(page) === 'home-model-pick'); await page.locator('#home-model-pick').selectOption('x/good'); await page.locator('#model-use').click();
  await page.locator('#home[data-state="loading"]').waitFor(); assert.equal(await top(page), await top(plain)); go();
  await page.locator('#home[data-state="first"]').waitFor(); assert.equal(await top(page), await top(plain)); assert.deepEqual(page.faults, []);
});

test('the phone comes while the list is open beside the code: it stays under the hands, then stands under the title', { skip: why }, async (t) => {
  const s = await studio(t, [OCR({ in: true }), GOOD()]), g = await bridge(t, s, { STT_URL: s.url, REMOTE_URL: 'https://pc.example.test' }), page = await home(t, g, { phone: false }), beside = () => page.locator('#connect #home-model').count();
  await page.locator('#home[data-state="first"] #model-change').click(); await until(async () => await focus(page) === 'home-model-pick'); await page.locator('#home-model-pick').selectOption('x/good');
  await page.route(/\/pc(\/setup)?$/, async (r) => { try { const got = await r.fetch(), json = await got.json(); await r.fulfill({ response: got, json: r.request().url().endsWith('setup') ? { ...json, glasses: 'glasses', asked: 'answered' } : { ...json, phoneSeenAt: Date.now(), phoneWay: 'sealed' } }); } catch { await r.abort().catch(() => {}); } });
  await page.locator('#home[data-state="daily"]').waitFor(); assert.equal(await focus(page), 'home-model-pick'); assert.equal(await beside(), 1);
  await page.locator('#model-use').focus(); await until(async () => await beside() === 0);
  assert.equal(await focus(page), 'model-use'); assert.equal(await page.locator('#home-model-pick').inputValue(), 'x/good'); assert.equal(await page.locator('#connect').isVisible(), false);
  await page.keyboard.press('Enter'); await page.is('Your model: Good', 'model-says'); assert.deepEqual(page.faults, []);
});
});
