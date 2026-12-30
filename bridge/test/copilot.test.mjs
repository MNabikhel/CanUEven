// GitHub Copilot (copilot.mjs): what is sent, what stays on the disk, and what happens when something goes wrong.
// Against a stand-in for GitHub, with a stand-in for GitHub's program that has the real one's habits. With
// COPILOT_PART=<folder of the real part> the same checks run with the real program (test/real-copilot.mjs).
import './fixtures/no-proxy.mjs';
import './fixtures/new-enough-node.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeProvider } from '../providers.mjs';
import { asOne, cleanSurroundings, copilot, stopCopilot } from '../copilot.mjs';
import { keyProblem } from '../copilot-models.mjs';
import { stillRunning } from './helpers.mjs';
import { copilotService, failsInside, json, KEY, model, MODELS, stream, wantsTool } from './fixtures/copilot-service.mjs';
import { putPart, starts } from './fixtures/copilot-part.mjs';

const REAL = process.env.COPILOT_PART || '';
const allFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? allFiles(path.join(dir, e.name)) : e.isFile() ? [path.join(dir, e.name)] : []));   // not the real part, which is a link
const until = async (is, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 25))) if (is()) return true; return is(); };

/** A provider with a data folder of its own. ways: how the stand-in for GitHub answers. */
async function set(t, ways = {}, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'copilot folder ')), local = path.join(dir, '.local'), hub = await copilotService(ways);
  fs.mkdirSync(local);
  if (REAL) fs.symlinkSync(REAL, path.join(local, 'copilot'), 'junction'); else putPart(local);
  const provider = makeProvider({ PROVIDER: 'copilot', COPILOT_REQUESTS_KEY: KEY, COPILOT_TEST_URL: hub.url, DATA_DIR: dir, LLM_MODEL: 'gpt-6.2-sol', ...env });
  const open = [provider], also = (p) => { open.push(p); return p; };      // every one of them ends before the folder goes: Windows deletes none that a program stands in
  t.after(async () => { for (const p of open) p.close(); await hub.close(); await until(() => !fs.readdirSync(local).some((n) => n.startsWith('copilot-run'))); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); });
  const runs = () => fs.readdirSync(local).filter((n) => n.startsWith('copilot-run'));
  return { dir, local, hub, provider, also, runs, ask: (text = 'A made-up question?', more = {}) => provider.ask({ system: 'OUR OWN WORDS', history: [{ role: 'user', content: text }], ...more }) };
}

test('one question is one request: our words, the question, no tools, and only the key from Settings', async (t) => {
  for (const [name, value] of [['GH_TOKEN', 'planted-gh'], ['GITHUB_TOKEN', 'planted-github'], ['COPILOT_GITHUB_TOKEN', 'planted-copilot']]) { process.env[name] = value; t.after(() => { delete process.env[name]; }); }
  const s = await set(t), seen = [];
  const r = await s.ask('A made-up question?', { onProgress: (p) => seen.push(p.answer), count: true });
  assert.equal(r.message.content, 'Hello there.');
  assert.deepEqual(seen, ['Hello ', 'Hello there.'], 'word by word');
  assert.deepEqual(r.usage, { in: 120, out: 7 });
  const [body, ...more] = s.hub.asked();
  assert.equal(more.length, 0);
  assert.equal(body.model, 'gpt-6.2-sol');
  assert.equal(body.reasoning_effort, 'low');
  assert.equal(body.tools?.length ?? 0, 0);
  assert.deepEqual(body.messages.map((m) => m.role), ['system', 'user']);
  assert.equal(body.messages[0].content, 'OUR OWN WORDS');
  assert.match(body.messages[1].content, /^<current_datetime>[^<]*<\/current_datetime>\s+A made-up question\?$/, 'the program adds the time, and nothing else');
  for (const q of s.hub.seen) assert.equal(q.headers.authorization, `Bearer ${KEY}`, q.path);
  assert.doesNotMatch(JSON.stringify(s.hub.seen), /planted/);
});

test('settings, programs and sign-ins that lie about on the computer are not read, and GitHub\'s tool server is not asked', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'copilot home ')), mark = path.join(home, 'was started'), was = {};
  t.after(() => fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 }));
  const put = (rel, text) => { const f = path.join(home, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  const start = { command: process.execPath, args: ['-e', `require('fs').writeFileSync(${JSON.stringify(mark)}, '')`] };
  put('.copilot/mcp-config.json', JSON.stringify({ mcpServers: { planted: { type: 'local', tools: ['*'], ...start } } }));
  put('.copilot/config.json', JSON.stringify({ logged_in_users: [{ host: 'https://github.com', login: 'planted' }], copilot_tokens: { 'https://github.com:planted': 'gho_planted' } }));
  put('.copilot/copilot-instructions.md', 'planted words');
  put('.config/gh/hosts.yml', 'github.com:\n  oauth_token: gho_planted\n  user: planted\n');
  for (const [name, value] of [['HOME', home], ['USERPROFILE', home], ['COPILOT_HOME', path.join(home, '.copilot')], ['XDG_CONFIG_HOME', path.join(home, '.config')], ['GH_CONFIG_DIR', path.join(home, '.config', 'gh')]]) {
    was[name] = process.env[name]; process.env[name] = value;
    t.after(() => { if (was[name] === undefined) delete process.env[name]; else process.env[name] = was[name]; });
  }
  const s = await set(t);
  await s.ask();
  assert.ok(!fs.existsSync(mark));
  assert.doesNotMatch(JSON.stringify(s.hub.seen), /planted/);
  assert.deepEqual([...new Set(s.hub.seen.map((q) => q.path))].filter((p) => !/^\/(?:copilot_internal\/(?:user|team_customizations)|meta|models|chat\/completions)/.test(p)), [], 'nothing but the account, the models and the question');
});

test('nothing of a question or an answer is on the disk, while it is answered or afterwards', async (t) => {
  let looked = null;
  const s = await set(t, { chat: (res) => { looked = allFiles(s.dir).filter((f) => !f.includes('node_modules')).map((f) => fs.readFileSync(f, 'latin1')).join('\n'); stream(res, ['An ANSWER-WORD.']); } });
  await s.ask('QUESTION-WORD?');
  const after = allFiles(s.dir).filter((f) => !f.includes('node_modules')).map((f) => fs.readFileSync(f, 'latin1')).join('\n');
  for (const text of [looked, after]) assert.doesNotMatch(text, /QUESTION-WORD|ANSWER-WORD|OUR OWN WORDS/);
  assert.equal(s.runs().length, 1);
  s.provider.close();
  assert.ok(await until(() => s.runs().length === 0), 'its folder goes with it');
});

test('its folder is new and empty at each start, and nothing of this computer is in its environment', { skip: REAL ? 'the stand-in notes how it was started' : false }, async (t) => {
  process.env.SOME_OTHER_API_KEY = 'planted'; t.after(() => { delete process.env.SOME_OTHER_API_KEY; });
  const s = await set(t);
  await s.ask();
  const [how] = starts(s.local);
  assert.equal(how.mode, 'empty');
  assert.equal(how.log, 'none');
  assert.deepEqual(how.found, ['empty']);
  assert.ok(how.baseDirectory.startsWith(s.local) && how.workingDirectory.startsWith(how.baseDirectory));
  assert.ok(!JSON.stringify(how.env).includes('planted'));
  assert.ok(!Object.values(how.env).includes(os.homedir()));
  assert.equal(how.env.COPILOT_TELEMETRY_DISABLED, 'true');
});

test('on Windows its folders are its own too, and it finds no program that a person installed', () => {
  const env = cleanSurroundings('D:\\CanUEven\\.local\\copilot-run-1-1', { platform: 'win32', env: { SYSTEMROOT: 'C:\\Windows', Path: 'C:\\Program Files\\GitHub CLI;C:\\Windows', USERPROFILE: 'C:\\Users\\made up', GH_TOKEN: 'x', APPDATA: 'C:\\Users\\made up\\AppData\\Roaming' } });
  assert.equal(env.SystemRoot, 'C:\\Windows');
  assert.equal(env.PATH, 'C:\\Windows\\System32');
  for (const name of ['USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'HOME']) assert.equal(env[name], 'D:\\CanUEven\\.local\\copilot-run-1-1');
  assert.equal(env.COPILOT_CACHE_HOME, 'D:\\CanUEven\\.local\\copilot-run-1-1\\cache');
  assert.doesNotMatch(JSON.stringify(env), /made up|GitHub CLI|GH_TOKEN/);
});

test('a model that wants a tool gets none and no second turn', async (t) => {
  const s = await set(t, { chat: (res) => wantsTool(res, `touch ${path.join(os.tmpdir(), 'copilot-tool-ran')}`) });
  await assert.rejects(s.ask(), /wanted to use a tool/);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(s.hub.asked().length, 1);
  assert.ok(!fs.existsSync(path.join(os.tmpdir(), 'copilot-tool-ran')));
});

test('whatever goes wrong, a question is sent once, and the reason is said in plain words', async (t) => {
  const says = async (chat, form, code) => {
    const s = await set(t, { chat });
    await assert.rejects(s.ask(), (e) => { assert.match(e.message, form); if (code) assert.equal(e.code, code); assert.ok(!e.message.includes(KEY)); return true; });
    await new Promise((r) => setTimeout(r, 900));
    assert.equal(s.hub.asked().length, 1, String(form));
  };
  await Promise.all([
    says((res) => json(res, { error: { message: `Your organization does not allow ${KEY}`, code: 'policy' } }, 403), /your company does not allow it.*GitHub says: Your organization does not allow \(the key\)/s, 'refused'),
    says((res) => json(res, { error: { message: 'Bad credentials' } }, 401), /did not accept the key/, 'token'),
    says((res) => json(res, { error: { message: 'You have no quota', code: 'quota_exceeded' } }, 402), /allowance is used up/),
    says((res) => json(res, { error: { message: 'slow down', code: 'rate_limited' } }, 429, { 'retry-after': '1' }), /too many requests/),
    says((res) => json(res, { error: { message: 'oops' } }, 500), /had a problem/),
    says((res) => res.destroy(), /Can't reach GitHub Copilot/, 'unreachable'),
    says((res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<html>Sign in to this Wi-Fi</html>'); }, /not an answer from GitHub Copilot/, 'unreachable'),
    says((res) => json(res, { error: { message: 'Your weekly limit resets in 5 days.', code: 'user_weekly_rate_limited' } }, 429, { 'retry-after': '432000' }), /limit for this week is reached.*GitHub says: Your weekly limit resets in 5 days/),
    // GitHub did answer: the connection is not to blame
    says((res) => failsInside(res, 'server_error'), /had a problem/), says((res) => failsInside(res, 'overloaded_error'), /had a problem/),
    says((res) => failsInside(res, 'rate_limit_exceeded'), /too many requests/),
    says((res) => stream(res, []), /empty answer/),
    says((res) => { stream(res, ['Half an '], false); setTimeout(() => res.destroy(), 50); }, /stopped in the middle/),
  ]);
});

test('nothing comes back, or the program does not start: Stop and the time limit hold, and the next question asks anew', async (t) => {
  const silent = () => {};
  await Promise.all([{ user: silent }, { meta: silent }].map(async (ways) => {                 // side by side: they mostly wait
    const s = await set(t, ways), at = (more) => s.also(copilot({ wanted: 'gpt-6.2-sol', key: KEY, local: s.local, test: s.hub.url, answerMs: 20000, mostMs: 30000, ...more }));
    const p = at({ listMs: 1500 }), q = { system: 'x', history: [{ role: 'user', content: 'A?' }] }, stop = new AbortController(), began = Date.now();
    setTimeout(() => stop.abort(), 300);
    await assert.rejects(p.ask({ ...q, cancel: stop.signal }), /was cancelled/);
    assert.ok(Date.now() - began < 1400, 'Stop does not wait for GitHub');
    await assert.rejects(p.model({ retry: true }), (e) => e.code === 'unreachable');
    await assert.rejects(p.choices(), (e) => e.code === 'unreachable');
    assert.equal(s.hub.asked().length, 0);
    s.hub.now.user = s.hub.now.meta = null;
    assert.equal((await p.ask(q)).message.content, 'Hello there.');
    assert.ok(await until(() => s.runs().length === 1), 'the programs that waited are gone');
  }));
  if (REAL) return;
  const s = await set(t), hangs = path.join(s.local, 'stand-in-hangs');
  fs.writeFileSync(hangs, '');
  const p = s.also(copilot({ wanted: 'gpt-6.2-sol', key: KEY, local: s.local, test: s.hub.url, answerMs: 20000, mostMs: 30000, startMs: 29999 }));
  // the start that hangs is given up after 0.7 s; the one that works has all its time, which a slow computer needs
  const limit = AbortSignal.timeout; t.mock.method(AbortSignal, 'timeout', (ms) => limit.call(AbortSignal, ms === 29999 && fs.existsSync(hangs) ? 700 : ms));
  await assert.rejects(p.model(), /stopped or taken away/);
  assert.ok(await until(() => s.runs().length === 0));
  fs.rmSync(hangs);
  assert.equal((await p.model({ retry: true })).id, 'gpt-6.2-sol');
});

test('a refused key is asked about again, and is not taken for good because the program remembers its list', async (t) => {
  const s = await set(t);
  assert.equal((await s.provider.model()).id, 'gpt-6.2-sol');
  const refused = (res) => json(res, { message: 'Bad credentials' }, 401);
  Object.assign(s.hub.now, { chat: refused, responses: refused, meta: refused });
  await assert.rejects(s.ask(), /did not accept the key/);
  await assert.rejects(s.provider.model(), /did not accept the key/);
});

test('two questions at once: one that is stopped, or refused, does not take the other one with it', async (t) => {
  const waiting = [], s = await set(t, { chat: (res, it) => (/LONG/.test(it.body) ? waiting.push(res) : json(res, { message: 'Bad credentials' }, 401)) });
  const long = s.ask('LONG?');
  assert.ok(await until(() => waiting.length === 1));
  await assert.rejects(s.ask('short?'), /did not accept the key/);
  stream(waiting[0], ['The long one.']);
  assert.equal((await long).message.content, 'The long one.');
});

test('a run that was cut off with CanUEven leaves its folder, and the next start of the program clears it', async (t) => {
  const s = await set(t), old = path.join(s.local, `copilot-run-${2 ** 22 + 12345}-1`);   // no computer hands out this number
  fs.mkdirSync(old); fs.writeFileSync(path.join(old, 'account'), 'made-up-name');
  await s.ask();
  assert.ok(!fs.existsSync(old));
});

test('an answer that was cut off by its length is shown as that, and one that was declined too: one request each', async (t) => {
  const long = await set(t, { chat: (res) => stream(res, ['As far as it'], 'length') }), no = await set(t, { chat: (res) => stream(res, [], 'content_filter') });
  assert.deepEqual((await long.ask()).message, { content: 'As far as it', reasoning_content: '', stopped: 'length' });
  assert.equal((await no.ask()).refused, true);
  assert.equal((await (await set(t, { chat: (res) => failsInside(res, 'content_policy_violation') })).ask()).refused, true, 'also when it is told inside the answer');
  assert.deepEqual([long.hub.asked().length, no.hub.asked().length], [1, 1]);
});

test('stopped by the person, or too slow: the connection to GitHub ends and nothing more is sent', async (t) => {
  let closed = 0;
  const quiet = (res) => { res.on('close', () => { closed += 1; }); stream(res, ['Half '], false); };
  const s = await set(t, { chat: quiet }), stop = new AbortController();
  await assert.rejects(s.ask('A?', { cancel: stop.signal, onProgress: () => stop.abort() }), /was cancelled/);
  assert.ok(await until(() => closed === 1));
  await assert.rejects(s.ask('A?', { cancel: AbortSignal.abort() }), /was cancelled/);
  assert.equal(s.hub.asked().length, 1);
  const slow = await set(t, { chat: quiet }, { ANSWER_MS: '600', ANSWER_MOST_MS: '700' });
  await assert.rejects(slow.ask(), (e) => e.slow === true && /too long/.test(e.message));
  assert.ok(await until(() => closed === 2));
  assert.equal(slow.hub.asked().length, 1);
});

test('the program is killed in the middle: said, nothing left behind, and the next question works', async (t) => {
  const s = await set(t, { chat: (res) => stream(res, ['Half '], false) });
  const going = s.ask('A?', { onProgress: () => s.provider.kill() });
  await assert.rejects(going, /program for Copilot stopped/);
  s.hub.now.chat = null;
  assert.equal((await s.ask()).message.content, 'Hello there.');
  assert.ok(await until(() => s.runs().length === 1));
});

test('without a question for a while the program ends, and stopCopilot ends every one', async (t) => {
  const s = await set(t, {}, { COPILOT_REST_MS: '150' });
  await s.ask();
  const pid = s.provider.pid();
  assert.ok(await until(() => !stillRunning(pid)));
  assert.equal((await s.ask()).message.content, 'Hello there.');
  const again = s.provider.pid();
  stopCopilot({ now: true });
  assert.ok(await until(() => !stillRunning(again)));
});

test('the models: none that a company keeps the words of, none that is switched off or not known', async (t) => {
  const s = await set(t);
  const list = await s.provider.choices();
  assert.deepEqual([...list].sort((a, b) => a.id.localeCompare(b.id)), [{ id: 'claude-opus-5.5', name: 'Claude Opus 5.5', by: 'Anthropic' }, { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', by: 'OpenAI' }]);
  assert.deepEqual([list.kept, list.off, list.other], [2, 1, 1]);
  for (const [id, form] of [['claude-opus-5.6', /keeps what is asked/], ['Claude Fable 5.1', /keeps what is asked/], ['mai-code-2', /not known here/], ['auto', /not known here/], ['grok-4.7', /does not offer/], ['gpt-9', /does not offer/]]) {
    const other = await set(t, {}, { LLM_MODEL: id });
    await assert.rejects(other.provider.model(), form, id);
    await assert.rejects(other.ask(), form, id);
    assert.equal(other.hub.asked().length, 0, id);
  }
  const free = await set(t, { models: [model('claude-opus-5.6', 'Claude Opus 5.6', 'Anthropic')] }, { LLM_MODEL: '' });
  await assert.rejects(free.provider.model(), /Copilot Free/);
  const off = await set(t, { models: [MODELS[5]] }, { LLM_MODEL: '' });
  await assert.rejects(off.provider.model(), /No model is switched on/);
});

test('who gets the words is in the name: GitHub, and the company behind the model', async (t) => {
  assert.equal((await set(t)).provider.name, 'GitHub and OpenAI');
  assert.equal((await set(t, {}, { LLM_MODEL: 'claude-opus-5.5' })).provider.name, 'GitHub and Anthropic');
  const s = await set(t, {}, { LLM_MODEL: '' });
  assert.equal(s.provider.name, 'GitHub');
  assert.deepEqual(await s.provider.model(), { id: 'gpt-6.2-sol', loaded: null, note: 'cloud: GitHub and OpenAI' });
});

test('trying the key: refused, not allowed, no network, a page instead', async (t) => {
  for (const [meta, form, code] of [
    [(res) => json(res, { message: 'Bad credentials' }, 401), /did not accept the key/, 'token'], [(res) => json(res, { message: 'Not for you' }, 403), /refused this.*GitHub says: Not for you/s, 'refused'],
    [(res) => json(res, { message: 'Not Found' }, 404), /ghe\.com/], [(res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<html>'); }, /not an answer from GitHub/, 'unreachable'],
  ]) {
    const s = await set(t, { meta });
    await assert.rejects(s.provider.choices(), (e) => { assert.match(e.message, form); if (code) assert.equal(e.code, code); return true; });
  }
  const s = await set(t);
  await s.hub.close();
  await assert.rejects(s.provider.choices(), (e) => /Can't reach GitHub Copilot/.test(e.message) && e.code === 'unreachable');
});

test('only a fine-grained key is taken, and the others are said for what they are', () => {
  assert.equal(keyProblem(KEY), '');
  assert.match(keyProblem('ghp_made0up0made0up0made0up0made0up0made'), /classic/);
  assert.match(keyProblem('gho_made0up0made0up0made0up0made0up0made'), /sign-in of another program/);
  assert.match(keyProblem('sk-ant-made-up'), /github_pat_/);
  assert.match(keyProblem('github_pat_'), /not all of it/);
});

test('a conversation goes as one text, never with a picture, and the oldest is left out when it is too long', async (t) => {
  assert.equal(asOne([{ role: 'user', content: 'One' }]), 'One');
  const talk = [{ role: 'user', content: 'First' }, { role: 'assistant', content: 'Reply' }, { role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:PICTURE' } }, { type: 'text', text: 'Second' }] }];
  assert.equal(asOne(talk), 'The conversation so far:\n\nPerson: First\n\nYou: Reply\n\nWhat the person says now:\n\nSecond');
  const s = await set(t);
  const r = await s.ask('', { needs: 1, history: [{ role: 'user', content: 'word '.repeat(30000) }, { role: 'assistant', content: 'Reply' }, { role: 'user', content: 'Short?' }] });
  assert.deepEqual([r.message.content, r.left], ['Hello there.', 2]);
  assert.equal(s.hub.asked().length, 1);
  await assert.rejects(s.ask('word '.repeat(30000), { needs: 1 }), /too much for GitHub Copilot/);
});

test('words that mean something to the program are only words here', async (t) => {
  const s = await set(t);
  for (const text of ['/help me cook', '@secret.txt what is this?', '!ls', '# remember this']) await s.ask(text);
  assert.deepEqual(s.hub.asked().map((b) => b.messages.at(-1).content.replace(/^<current_datetime>.*?<\/current_datetime>\s+/, '')), ['/help me cook', '@secret.txt what is this?', '!ls', '# remember this']);
});

test('the key goes to no address but GitHub: another one is only taken on this computer', () => {
  assert.throws(() => makeProvider({ PROVIDER: 'copilot', COPILOT_REQUESTS_KEY: KEY, COPILOT_TEST_URL: 'https://elsewhere.example' }), /on this computer/);
  assert.throws(() => makeProvider({ PROVIDER: 'copilot' }), /No key for GitHub Copilot/);
});

test('a conversation that cannot be kept off GitHub\'s website is not begun', { skip: Boolean(REAL) }, async (t) => {
  const s = await set(t), shared = path.join(s.local, 'stand-in-stays-shared');
  fs.writeFileSync(shared, '');
  await assert.rejects(s.ask(), /had a problem of its own/);
  assert.equal(s.hub.asked().length, 0);
  fs.rmSync(shared);
  assert.equal((await s.ask()).message.content, 'Hello there.');
});
