// Promises in docs/security.md about a speech program of one's own (STT_CMD): what others say does not go to it, it
// holds a recording for a minute at most, the screens say who hears, and it is started without keys and passwords.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withoutSecrets } from '../settings.mjs';
import { ZH, privacyOf, privacyOnPhone } from '../glasses/privacy.js';
import { watched, watchEnv } from './fixtures/watch.mjs';

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const hook = new URL('./fixtures/fake-transformers-hook.mjs', import.meta.url).href;
/** The minute a speech program gets is over half a second after the program has said who it is: a slow computer needs seconds to start it. */
const hurry = `data:text/javascript,${encodeURIComponent(`import fs from 'node:fs'; const real = globalThis.setTimeout;
globalThis.setTimeout = (f, ms, ...more) => { if (ms !== 60000) return real(f, ms, ...more); const look = setInterval(() => { if (fs.existsSync(process.env.STUBBORN_PID)) { clearInterval(look); real(f, 500, ...more); } }, 20); return look; };`)}`;
/** Two seconds of a tone: loud enough to count as speech. */
const SOUND = Buffer.alloc(64000);
for (let i = 0; i < 32000; i++) SOUND.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
const ROOM = [['captions-hear', 'captions'], ['stage-hear?lang=other', 'a talk'], ['interpret-hear?mine=en&them=de&turn=them', 'the interpreter']];
const speechPrograms = (w) => w.programs().filter((p) => /fake-stt|stubborn-stt/.test(JSON.stringify(p)));
const asSound = { headers: { 'Content-Type': 'application/octet-stream' } };
const listening = async (t, env = {}) => watched(t, {
  env: { STT_CMD: `"${process.execPath}" "${path.join(fixtures, 'fake-stt.mjs')}"`, NODE_OPTIONS: `${watchEnv('').NODE_OPTIONS} --import=${hook}`, ...env },
});

test('what others say is heard by the built-in speech recognition, not by a speech program', async (t) => {
  const w = await listening(t);
  for (const [route, what] of ROOM) {
    const got = await w.post(`do/${route}`, SOUND, asSound);
    assert.equal(got.status, 200, `${what}: ${got.text}`);
    assert.match(got.text, /hello/i, what);
  }
  assert.deepEqual(speechPrograms(w), [], 'the program was not started');
  // the wearer's own question still goes to it
  await w.post('ask-audio', SOUND, asSound);
  assert.equal(speechPrograms(w).length, 1);
});

test('without the built-in speech recognition, what others say is heard by nothing, and it says why', async (t) => {
  const w = await listening(t, { FAKE_ASR_FAIL: 'missing' });
  for (const [route, what] of ROOM) {
    const got = await w.post(`do/${route}`, SOUND, asSound);
    assert.match(got.json?.error ?? '', /built into CanUEven, not by your speech program/, `${what}: ${got.text}`);
  }
  assert.deepEqual(speechPrograms(w), []);
});

test('a speech program that will not stop is stopped all the same, and the recording is removed', async (t) => {
  const pidFile = path.join(os.tmpdir(), `g2-stubborn-${process.pid}.pid`);
  t.after(() => { try { process.kill(Number(fs.readFileSync(pidFile, 'utf8')), 'SIGKILL'); } catch { /* gone, as it should be */ } fs.rmSync(pidFile, { force: true }); });
  const w = await watched(t, { env: {
    STT_CMD: `"${process.execPath}" "${path.join(fixtures, 'stubborn-stt.mjs')}"`, STUBBORN_PID: pidFile,
    NODE_OPTIONS: `${watchEnv('').NODE_OPTIONS} --import=${hurry}`,
  } });
  const began = Date.now();
  const got = await Promise.race([w.post('ask-audio', SOUND, asSound), new Promise((r) => { setTimeout(r, 30000, null).unref(); })]);
  assert.ok(got, `no answer after ${Date.now() - began} ms: the program is still being waited for`);
  assert.match(got.text, /speech-to-text command/);
  const file = w.writes().map((x) => x.file).find((f) => /g2-[0-9a-f]{16}\.wav$/.test(f));
  assert.ok(file, 'the recording was written for the program');
  assert.equal(fs.existsSync(path.resolve(w.dir ?? '', file)), false, 'and is gone');
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  assert.throws(() => process.kill(pid, 0), 'the program is stopped');
});

test('a speech program that does stop is left to finish, and its words are used', async (t) => {
  const w = await watched(t, { heard: 'what comes after three' });
  assert.equal((await w.listen()).heard, 'what comes after three');
});

test('the box says who hears, when a speech program of your own does', () => {
  const h = (more = {}) => ({ llm: { at: 'here', cloud: false, provider: '' }, stt: { mode: 'command', at: 'here' }, ...more });
  for (const health of [h(), h({ llm: { at: 'network' } }), h({ services: { outside: ['Todoist'] } })]) {
    const box = privacyOf(health);
    assert.equal(box.title, 'Heard by a program you set up');
    assert.match(box.text, /CanUEven cannot know where it sends the sound/);
  }
  for (const health of [h({ llm: { at: 'here', cloud: true, provider: 'OpenAI' } }), h({ workIq: { on: true } })]) {
    assert.match(privacyOf(health).text, /by a program you set up/);
    assert.doesNotMatch(privacyOnPhone(health).join(' '), /Speech is still turned into text on the computer/);
  }
  assert.match(privacyOnPhone(h()).join(' '), /by a program you set up/);
  const zh = privacyOf(h(), '', (text) => ZH[text] ?? text);
  assert.doesNotMatch(zh.title + zh.text, /program you/);
  assert.equal(privacyOf(h({ stt: { mode: 'built-in', at: 'here' } })).title, 'Private');
});

test('programs are started without keys, tokens, secrets and passwords, however the names are written', () => {
  const env = {
    ANTHROPIC_AUTH_TOKEN: 'a', anthropic_auth_token: 'b', openai_api_key: 'c', Bridge_Token: 'd', GITHUB_TOKEN: 'e', CLIENT_SECRET: 'f', DB_PASSWORD: 'g', AWS_SECRET_ACCESS_KEY: 'h',
    PATH: '/usr/bin', SSH_AUTH_SOCK: '/run/x', GIT_ASKPASS: '/usr/bin/ask', KEYBOARD_LAYOUT: 'de', LMS_HOME: '/lms', HTTPS_PROXY: 'http://proxy.invalid:8080',
    NPM_TOKEN: 'i', NODE_AUTH_TOKEN: 'j', 'npm_config_//registry.invalid/:_authToken': 'k',
  };
  assert.deepEqual(Object.keys(withoutSecrets(env)).sort(), [
    'HTTPS_PROXY', 'PATH', 'SSH_AUTH_SOCK', 'GIT_ASKPASS', 'KEYBOARD_LAYOUT', 'LMS_HOME', 'NPM_TOKEN', 'NODE_AUTH_TOKEN', 'npm_config_//registry.invalid/:_authToken',
  ].sort());
});
