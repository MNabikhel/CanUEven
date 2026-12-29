// On a network with a proxy that CanUEven cannot use (SOCKS here; proxy.test.mjs has the ones it uses), "check the
// internet" is untrue: the person is told about the proxy. Its address, which can hold a password, is never said.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openAiCompatible, anthropic } from '../providers.mjs';
import { checkForUpdate, proxyInWay } from '../update.mjs';
import { speechModelProblem } from '../lib.mjs';
import * as phonePage from '../glasses/phone.js';
import { wordsIn } from '../glasses/language.js';

const SECRET = 'socks5://someone:pass-word@proxy.invalid:8080';
const SAID = /^This network uses a proxy\. CanUEven cannot use it for this yet\./;
const NAMES = ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'NODE_USE_ENV_PROXY'].flatMap((n) => [n, n.toLowerCase()]);

/** This check's own proxy settings, whatever the shell has, and a network on which nothing gets out. */
function network(t, settings = {}) {
  const before = Object.fromEntries(NAMES.map((n) => [n, process.env[n]]));
  for (const n of NAMES) delete process.env[n];
  Object.assign(process.env, settings);
  t.after(() => { for (const n of NAMES) { if (before[n] === undefined) delete process.env[n]; else process.env[n] = before[n]; } });
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('fetch failed'); });
}
const failure = async (run) => { try { await run(); } catch (e) { return e.message; } return assert.fail('it did not fail'); };

const openai = async () => (await openAiCompatible({ name: 'OpenAI', cloud: true, url: 'https://api.openai.com/v1', apiKey: 'sk-test', wanted: 'gpt-x', maxTokens: 100 }).look()).problem;
const claude = () => failure(() => anthropic({ wanted: '', maxTokens: 100, apiKey: 'sk-ant-test', checkMs: 2000 }).choices());
const update = () => failure(() => checkForUpdate({ current: '0.5.0' }));

test('a proxy is set: the update check and the cloud services say so, not "check the internet"', async (t) => {
  network(t, { HTTPS_PROXY: SECRET });
  for (const said of [await openai(), await claude(), await update()]) {
    assert.match(said, SAID);
    assert.doesNotMatch(said, /internet|pass-word|proxy\.invalid/);
  }
});

test('no proxy, or the address is not to go through it: the words as they were', async (t) => {
  network(t);
  assert.match(await openai(), /^Can't reach OpenAI\. Check this PC's internet/);
  assert.match(await claude(), /^Can't reach Anthropic\. Check this PC's internet/);
  assert.match(await update(), /^Can't reach GitHub from this computer/);
  Object.assign(process.env, { https_proxy: SECRET, NO_PROXY: '.openai.com, anthropic.com,raw.githubusercontent.com:443' });
  assert.match(await openai(), /^Can't reach OpenAI/);
  assert.match(await claude(), /^Can't reach Anthropic/);
  assert.match(await update(), /^Can't reach GitHub/);
});

test('when a proxy stands in the way: one that is set and cannot be used', async () => {
  const at = 'https://huggingface.co', how = (env) => proxyInWay(at, { env, platform: 'linux' });
  for (const name of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'ALL_PROXY']) assert.equal(await how({ [name]: SECRET }), true, name);
  assert.equal(await how({}), false);
  assert.equal(await how({ HTTPS_PROXY: 'http://proxy.invalid:8080' }), false, 'that one is used');
  assert.equal(await how({ HTTPS_PROXY: SECRET, no_proxy: '*' }), false);
  assert.equal(await how({ HTTPS_PROXY: SECRET, NO_PROXY: 'face.co' }), true, 'only whole parts of a name');
  assert.equal(await proxyInWay('http://127.0.0.1:1234', { env: { HTTP_PROXY: SECRET } }), false);
});

test('the speech model: the proxy is named only when the network is what failed', () => {
  const say = (why, proxy) => speechModelProblem(why, 'Xenova/whisper-base', { isDefault: true, proxy });
  assert.match(say('fetch failed', true), /could not be reached from this computer\. This network uses a proxy\. CanUEven cannot use it for this yet\. .*Typed questions on Try it still work\.$/);
  assert.doesNotMatch(say('fetch failed', true), /onnect to the internet/);
  assert.match(say('fetch failed', false), /If none opens, connect to the internet/);
  assert.equal(say('ENOSPC', true), say('ENOSPC', false));
});

test('the new sentences are there in Chinese', async (t) => {
  network(t, { HTTPS_PROXY: SECRET });
  const screens = await import('../panel/screens.js');
  const panel = wordsIn('zh', screens.ZH, screens.FORMS), phone = wordsIn('zh', phonePage.ZH, phonePage.FORMS);
  for (const said of [await openai(), await claude()]) for (const t2 of [panel, phone]) assert.match(t2(said), /^这个网络使用代理服务器.*LM Studio/);
  for (const said of [await update(), speechModelProblem('fetch failed', 'x', { isDefault: true, proxy: true })]) assert.match(panel(said), /这个网络使用代理服务器/);
});
