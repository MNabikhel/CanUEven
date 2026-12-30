// GitHub Copilot in the whole of CanUEven: chosen, saved, asked, builds an app, and taken off again. With stand-ins for
// GitHub, for its program (fixtures/copilot-part.mjs) and for LM Studio. Nothing here reaches GitHub.
import './fixtures/no-proxy.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, cleared, stopped } from './helpers.mjs';
import { copilotService, json, KEY, stream } from './fixtures/copilot-service.mjs';
import { wordsIn } from '../glasses/language.js';
import { ZH as SCREEN, FORMS as SCREEN_FORMS } from '../panel/screens.js';
import { ZH as SETTINGS, FORMS as SETTINGS_FORMS } from '../panel/settings-words.js';
import { failure } from '../glasses/phone.js';
import { programIn } from '../copilot-part.mjs';
import { privacyOf, ZH as PRIVACY } from '../glasses/privacy.js';
import { ZH as APPS } from '../panel/words.js';
import { COPILOT_ZH, TRAINS } from '../glasses/copilot-words.js';
import { ADVICE } from '../builder/model.mjs';
import { rulesFor } from '../chat/understand.mjs';
import { freePort } from './fixtures/port.mjs';
import { putPart, starts } from './fixtures/copilot-part.mjs';

const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const until = async (is, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 50))) if (await is()) return true; return is(); };
const allText = (dir) => fs.readdirSync(dir, { withFileTypes: true }).map((e) => (e.name === 'node_modules' ? '' : e.isDirectory() ? allText(path.join(dir, e.name)) : e.isFile() ? fs.readFileSync(path.join(dir, e.name), 'latin1') : '')).join('\n');

async function app(t, { part = true, ways = {}, env = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'copilot app ')), local = path.join(dir, '.local'), hub = await copilotService(ways), port = await freePort();
  // an LM Studio that is asked for nothing: what it gets is counted
  const lm = { asked: 0 }, lms = http.createServer((req, res) => { if (/chat/.test(req.url)) lm.asked += 1; json(res, { data: [{ id: 'made-up-model', type: 'llm', state: 'loaded' }] }); });
  await new Promise((r) => lms.listen(0, '127.0.0.1', r));
  fs.mkdirSync(local);
  if (part) putPart(local);
  const start = () => spawn(process.execPath, [path.join(bridge, 'server.mjs')], { env: { ...cleanEnv(), PORT: String(port), DATA_DIR: dir, BRIDGE_TOKEN: 'made-up-token-for-the-checks', START_LM_STUDIO: '0', OPEN_BROWSER: '0', STT_CMD: 'made-up', LLM_URL: `http://127.0.0.1:${lms.address().port}/v1`, COPILOT_TEST_URL: hub.url, NODE_OPTIONS: `--import=${new URL('./fixtures/new-enough-node.mjs', import.meta.url).href}`, ...env } });
  let log = '', child; const begin = () => { child = start(); for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { log += d; }); };
  begin();
  const at = `http://127.0.0.1:${port}/k/made-up-token-for-the-checks/`;
  const call = async (route, body, headers = {}) => { const r = await fetch(at + route, body === undefined ? { headers } : { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }); const text = await r.text(); let d; try { d = JSON.parse(text); } catch { d = { text }; } return { status: r.status, ...d }; };
  t.after(async () => { await stopped(child); await hub.close(); lms.closeAllConnections(); lms.close(); await cleared(dir); });   // the program for Copilot ends a moment after CanUEven: until then Windows keeps its folder
  const up = async () => assert.ok(await until(async () => { try { return (await call('health')).status === 200; } catch { return false; } }, 15000), log);
  await up();
  const saved = () => fs.readFileSync(path.join(dir, '.env'), 'utf8');
  return { dir, local, hub, lm, get child() { return child; }, again: async () => { begin(); await up(); }, call, saved, log: () => log, choose: (more = {}) => call('settings', { provider: 'copilot', apiKey: KEY, model: 'gpt-6.2-sol', cloudOk: true, ...more }) };
}

test('Copilot is off until somebody chooses it: no program, no download, nothing asked of GitHub', async (t) => {
  const a = await app(t, { part: false });
  const s = await a.call('settings');
  assert.equal(s.provider, 'lmstudio');
  assert.deepEqual([s.copilot.state, s.copilot.problem], ['none', '']);
  assert.deepEqual([a.hub.seen.length, fs.existsSync(path.join(a.local, 'copilot'))], [0, false]);
  const no = await a.choose();
  assert.equal(no.status, 400);
  assert.match(no.error, /program for Copilot is not on this computer yet/);
  assert.equal(a.hub.seen.length, 0, 'the key goes nowhere');
  assert.equal((await a.call('settings')).provider, 'lmstudio');
});

test('on a computer whose Node.js is too old for it: Settings says so, nothing is downloaded, and the key goes nowhere', async (t) => {
  const a = await app(t, { part: false, env: { SAY_NODE: '20.17.0' } }), old = /needs a newer Node\.js than the one on this computer \(20\.17\.0\)\. Get the version marked LTS at nodejs\.org/;
  assert.match((await a.call('copilot')).node, old);
  await a.call('copilot/get', {}); await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual([(await a.call('copilot')).state, fs.existsSync(path.join(a.local, 'copilot')), fs.existsSync(path.join(a.local, 'copilot-cache'))], ['none', false, false]);
  const no = await a.choose(); assert.equal(no.status, 400); assert.match(no.error, old);
  assert.equal(a.hub.seen.length, 0);
});

test('chosen: the key is tried, the yes is needed, a model is always saved, and both companies are named', async (t) => {
  const a = await app(t);
  const tried = await a.call('settings/models', { provider: 'copilot', apiKey: KEY });
  assert.deepEqual(tried.models.map((m) => m.id).sort(), ['claude-opus-5.5', 'gpt-6.2-sol']);
  assert.deepEqual([tried.first, tried.best, tried.left], ['gpt-6.2-sol', 'claude-opus-5.5', { kept: 2, off: 1, other: 1 }]);
  assert.equal(a.hub.asked().length, 0, 'trying a key asks no question');
  assert.match((await a.choose({ cloudOk: false })).error, /^Tick the box to confirm that questions may be sent to GitHub and the company that made the model\.$/);
  for (const [apiKey, form] of [['ghp_made0up0made0up0made0up0made0up0made', /classic GitHub key/], ['sk-ant-made-up-made-up', /begins with github_pat_/]]) {
    assert.match((await a.choose({ apiKey })).error, form);
    assert.match((await a.call('settings/models', { provider: 'copilot', apiKey })).error, form);
  }
  for (const model of ['claude-opus-5.6', 'mai-code-2', 'grok-4.7']) assert.equal((await a.choose({ model })).status, 400, model);
  assert.equal((await a.call('settings')).provider, 'lmstudio');
  const got = await a.choose({ model: '' });
  assert.deepEqual([got.status, got.provider, got.model], [200, 'copilot', 'gpt-6.2-sol']);
  assert.ok(!JSON.stringify(got).includes(KEY));
  assert.match(a.saved(), /LLM_MODEL=gpt-6\.2-sol/);
  assert.equal((await a.call('health')).llm.provider, 'GitHub and OpenAI');
  assert.equal((await a.call('settings', { ...{ provider: 'copilot', model: 'claude-opus-5.5' } })).status, 200);
  assert.equal((await a.call('health')).llm.provider, 'GitHub and Anthropic');
  assert.ok(!a.log().includes(KEY));
});

test('"stop using Copilot" is an order to CanUEven, not a question for Copilot', () => {
  for (const text of ['stop using Copilot', "don't use GitHub Copilot", 'no more copilot', 'stop using ChatGPT', '不要用Copilot', '停用 Copilot', '别用 GitHub Copilot', '别用ChatGPT']) assert.equal(rulesFor(text)?.action, 'answers.local', text);
});

test('CanUEven ends at once in the middle: the folder with the account\'s name goes at the next start', async (t) => {
  const a = await app(t), old = path.join(a.local, `copilot-run-${2 ** 22 + 12345}-1`), half = path.join(a.local, 'copilot-cache');
  await stopped(a.child);
  for (const d of [old, half]) { fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'x'), 'made-up-name'); }
  await a.again();
  assert.ok(await until(() => !fs.existsSync(old) && !fs.existsSync(half)));
});

test('a program that a security tool took away: said, and Settings offers to get it again', async (t) => {
  const a = await app(t);
  fs.rmSync(programIn(path.join(a.local, 'copilot', 'node_modules')));
  assert.match((await a.call('settings/models', { provider: 'copilot', apiKey: KEY })).error, /stopped or taken away/);
  const view = await a.call('copilot');
  assert.equal(view.state, 'none'); assert.match(view.problem, /stopped or taken away/);
  assert.match((await a.call('settings/models', { provider: 'copilot', apiKey: KEY })).error, /stopped or taken away/);
});

test('in Chinese the two companies are named in Chinese words, on the computer and on the glasses', () => {
  for (const by of ['OpenAI', 'Anthropic', 'Google', 'xAI']) {
    assert.equal(wordsIn('zh', { ...SCREEN, ...SETTINGS }, { ...SCREEN_FORMS, ...SETTINGS_FORMS })(`Questions go to GitHub and ${by}`), `问题会发送到 GitHub 和 ${by}`);
    const h = { llm: { ok: true, cloud: true, provider: `GitHub and ${by}`, at: 'cloud' }, stt: { ok: true, at: 'here' }, workIq: null }, zh = wordsIn('zh', PRIVACY);
    assert.doesNotMatch(JSON.stringify(privacyOf(h, '', zh)), /GitHub and/); assert.match(JSON.stringify(privacyOf(h, '', zh)), new RegExp(`GitHub 和 ${by}`));
    assert.match(wordsIn('zh', APPS)(' The wish is sent to {c}.', { c: `GitHub and ${by}` }), new RegExp(`GitHub 和 ${by}`));
    assert.doesNotMatch(failure('zh', `Can't reach GitHub and ${by}. Check this PC's internet connection.`), / and /);
  }
});

test('a question is answered by Copilot, once, and nothing of it is on the disk or in the log', async (t) => {
  const a = await app(t, { ways: { chat: (res) => stream(res, ['A SECRET-ANSWER.']) } });
  assert.equal((await a.choose()).status, 200);
  const r = await a.call('ask-text', { text: 'What is a SECRET-QUESTION?' });
  assert.match(r.reply ?? r.text ?? '', /SECRET-ANSWER/);
  const [body, ...more] = a.hub.asked();
  assert.equal(more.length, 0);
  assert.match(body.messages[0].content, /smart glasses/);
  assert.match(body.messages[1].content, /SECRET-QUESTION/);
  assert.equal(a.lm.asked, 0);
  await a.call('ask-text', { text: 'And its colour?' });
  assert.match(a.hub.asked()[1].messages[1].content, /The conversation so far:[^]*SECRET-QUESTION[^]*SECRET-ANSWER[^]*And its colour\?/);
  for (const text of [allText(a.dir), a.log()]) assert.doesNotMatch(text, /SECRET-/);
});

test('Work IQ stays with LM Studio: with it on, nothing goes to Copilot, and Copilot switches it off', async (t) => {
  const a = await app(t);
  assert.match((await a.choose({ workIq: true, workIqOk: true })).error, /never sent to a cloud service/);
  const b = await app(t, { env: { WORK_IQ: '1', PROVIDER: 'lmstudio', BUILD_PROVIDER: 'copilot', BUILD_MODEL: 'gpt-6.2-sol', COPILOT_REQUESTS_KEY: KEY } });
  const { builder } = await b.call('pc/own-apps');
  assert.equal(builder.cloud, false);
  assert.match(builder.problem, /Work IQ is on, so nothing is sent to GitHub/);
  assert.equal(b.hub.seen.length, 0);
});

test('"Send what my app holds" is not offered for Copilot, and pressing it from an old window does nothing', async (t) => {
  const a = await app(t);
  await a.choose();
  assert.equal((await a.call('pc/assistant-may')).cloud, undefined);
  const no = await a.call('pc/assistant-may', { appsSeen: true, company: 'GitHub and OpenAI' }, { origin: '' });
  assert.notEqual(no.status, 200);
});

test('it builds apps only after its own yes, with the model that was named, and says where the wish goes', async (t) => {
  const a = await app(t);
  assert.match((await a.call('settings', { build: { provider: 'copilot', model: '', apiKey: KEY } })).error, /descriptions of apps and their code may be sent to GitHub and the company that made the model/);
  assert.equal((await a.call('settings', { build: { provider: 'copilot', model: '', apiKey: KEY, cloudOk: true } })).status, 200);
  assert.match(a.saved(), /BUILD_MODEL=claude-opus-5\.5/);
  const { builder } = await a.call('pc/own-apps');
  assert.deepEqual([builder.cloud, builder.company, builder.name, builder.cost], [true, 'GitHub and Anthropic', 'Claude Opus 5.5', '']);
  assert.equal((await a.call('pc')).wishesTo, 'GitHub and Anthropic');
  assert.equal((await a.call('settings')).provider, 'lmstudio', 'questions stay where they were');
  assert.match((await a.call('settings', { removeKey: 'copilot' })).error, /builds your apps/);
});

test('back to Copilot: the model that was chosen before, so that no other company gets the words without a word', async (t) => {
  const a = await app(t);
  assert.equal((await a.call('settings')).copilotModel, '');
  await a.choose({ model: 'claude-opus-5.5' });
  assert.equal((await a.call('settings', { provider: 'lmstudio' })).status, 200);
  assert.equal((await a.call('settings')).copilotModel, 'claude-opus-5.5', 'the list on Settings begins with it');
  assert.equal((await a.call('settings')).names['claude-opus-5.5'], 'Claude Opus 5.5 (Anthropic)', 'with who gets the words');
  await a.choose({ model: '', apiKey: '' });
  assert.equal((await a.call('settings')).model, 'claude-opus-5.5');
  await a.call('settings', { provider: 'lmstudio' });
  await a.call('settings', { removeKey: 'copilot' });
  assert.equal((await a.call('settings')).copilotModel, '', 'forgotten with the key');
});

test('training: said on the screen before, in Settings, under Apps and in the documents, in both languages', () => {
  const read = (f) => fs.readFileSync(path.join(bridge, f), 'utf8'), flat = (s) => s.replace(/\s+/g, ' ');
  assert.match(TRAINS, /plan of your own.*train its AI, unless you switch that off.*Allow GitHub to use my data for AI model training.*company/s);
  assert.match(COPILOT_ZH[TRAINS], /训练.*Allow GitHub to use my data for AI model training.*公司/s);
  assert.equal(ADVICE.copilot.trains, TRAINS);
  for (const f of ['panel.js', 'panel/builder.js', 'panel/leaving.js']) assert.match(read(f), /TRAINS|\.trains\b/, f);
  for (const f of ['../docs/guide.md', '../docs/security.md']) assert.match(flat(read(f)), /may use .{0,80} to train its AI.{0,200}Allow GitHub to use my data for AI model training/, f);
});

test('removing the key takes the program away too, and CanUEven leaves none running when it ends', async (t) => {
  const a = await app(t);
  await a.choose(); await a.call('ask-text', { text: 'One?' });
  assert.ok(fs.readdirSync(a.local).some((n) => n.startsWith('copilot-run')));
  assert.match((await a.call('settings', { removeKey: 'copilot' })).error, /answers your questions now/);
  assert.equal((await a.call('copilot/remove', {})).status, 409);
  assert.equal((await a.call('settings', { provider: 'lmstudio' })).status, 200);
  assert.ok(await until(() => !fs.readdirSync(a.local).some((n) => n.startsWith('copilot-run'))), 'not in use any more: it ends by itself');
  const gone = await a.call('settings', { removeKey: 'copilot' });
  assert.deepEqual([gone.status, gone.keys.copilot, gone.copilot.state], [200, '', 'none']);
  assert.ok(!fs.existsSync(path.join(a.local, 'copilot')));
  assert.ok(!a.saved().includes('github_pat_'));
});

test('CanUEven is ended in the middle of an answer: GitHub\'s program ends with it', { skip: process.platform === 'win32' ? 'a signal there ends a program at once, with nothing to tidy up; the next start does' : false }, async (t) => {
  const a = await app(t, { ways: { chat: (res) => stream(res, ['Half '], false) } });
  await a.choose();
  a.call('ask-text', { text: 'One?' }).catch(() => {});
  assert.ok(await until(() => a.hub.asked().length === 1));
  assert.equal(starts(a.local).length >= 1, true);
  a.child.kill('SIGTERM');
  assert.ok(await until(() => a.child.exitCode !== null || a.child.signalCode !== null));
  assert.ok(await until(() => !fs.readdirSync(a.local).some((n) => n.startsWith('copilot-run'))));
});
