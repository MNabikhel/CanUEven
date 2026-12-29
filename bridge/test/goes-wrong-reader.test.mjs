// What the second reader of "goes wrong" found. Nothing leaves this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { ZH, FORMS } from '../glasses/phone.js';
import { wordsIn } from '../glasses/language.js';
import { CANNOT } from '../glasses/line.js';

test('in Chinese, the phone and the glasses say the new troubles in Chinese', () => {
  const t = wordsIn('zh', ZH, FORMS);
  for (const said of [
    'The model server stopped in the middle of its reply.',
    'Anthropic stopped in the middle of its reply.',
    'The model server sent something that is not an answer. Try again. If it goes on, restart the model server.',
    'LM Studio put the model away before the answer was finished. Try again: CanUEven loads it again.',
    'The model in LM Studio stopped working. Try again. If it happens again, choose a smaller model in Settings.',
    'That is too much for this OpenAI account to take at once. Ask something shorter.',
    'This code is old and will stop working. Scan the one on Home.', "Not ready: This code is old. Scan the one on CanUEven's Home screen.", CANNOT, `Not ready: ${CANNOT}`,
  ]) assert.doesNotMatch(t(said), /[a-z]{3,} [a-z]{3,}/, said);
  for (const why of [
    'This network sent a web page of its own in place of OpenAI, as sign-in and block pages do. Open any website in your browser and sign in if it asks. On a company network, ask IT whether that service is allowed.',
    'OpenAI could not prove who it is, so nothing was sent. On hotel Wi-Fi, open any website in your browser and sign in. On a company network, ask IT.',
    'OpenAI could not be reached safely: its certificate looks out of date to this computer. Check that the date and time on the computer are right (switch on automatic time), then try again.',
    'OpenAI sent something that is not an answer. Check the internet connection (a guest Wi-Fi may want you to sign in first), then try again.',
    'OpenAI says: too many requests, or the account is out of credit. Try again in a moment. If it goes on, look at your account at OpenAI.',
    'OpenAI had a problem answering (error 500). Try again in a minute.',
  ]) assert.doesNotMatch(t(`Not ready: ${why}`), /[a-z]{3,} [a-z]{3,}/, why);
});

test('the chat on the computer, in Chinese, gives the reason a company does not answer in Chinese', async (t) => {
  const company = http.createServer((q, r) => { q.resume(); r.writeHead(401, { 'Content-Type': 'application/json' }); r.end('{"error":{"message":"bad key"}}'); });
  await new Promise((r) => { company.listen(0, '127.0.0.1', r); });
  t.after(() => { company.closeAllConnections(); company.close(); });
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-')), key = 'made-up-reader-key-0123456789abcdef', port = await freePort(), base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs')], { env: cleanEnv({ PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: key, DATA_DIR: own, SETTINGS_FILE: path.join(own, 's.env'),
    HOME: own, USERPROFILE: own, STT_CMD: 'x', START_LM_STUDIO: '0', OPEN_BROWSER: '0', OWN_WINDOW: '0', PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up-0000', OPENAI_BASE_URL: `http://127.0.0.1:${company.address().port}/v1` }), stdio: 'ignore' });
  t.after(async () => { await stopped(child); fs.rmSync(own, { recursive: true, force: true }); });
  const route = `${base}/k/${key}/`;
  for (let i = 0; ; i++) { try { await fetch(`${route}health`); break; } catch (e) { if (i > 200) throw e; await new Promise((r) => { setTimeout(r, 50); }); } }
  const said = await (await fetch(`${route}chat/say`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify({ text: '法国的首都是哪里', language: 'zh' }) })).text();
  assert.match(said, /OpenAI 没有接受这个 API 密钥/, said);
});

test('Home on the computer, in Chinese: a speech server that fails is said in Chinese', async () => {
  const screens = await import('../panel/screens.js'), t = wordsIn('zh', screens.ZH, screens.FORMS);
  for (const why of [
    'The speech-to-text server did not accept STT_API_KEY. Check it in bridge/.env.',
    'The speech-to-text server asks for a key. Put it in STT_API_KEY in bridge/.env.',
    'The speech-to-text server could not turn the recording into text (it answered 500).',
    'The speech-to-text server sent something that is not a transcript. Check STT_URL.',
    'The speech-to-text server took more than a minute. Try a shorter question or a smaller speech model.',
    "Can't reach the speech-to-text server at http://192.168.0.5:9000.",
    'The speech-to-text server at http://192.168.0.5:9000 tried to pass the recording on to another address, so it was not sent. Set STT_URL to the speech server\'s own address.',
  ]) for (const said of [`The last recording was not turned into text. ${why}`, `Ready, on this computer. The last recording was not turned into text. ${why}`]) {
    const shown = t(said);
    assert.doesNotMatch(shown, /[a-z]{3,} [a-z]{3,}/, shown);
    assert.match(shown, /^(?:就绪，在这台电脑上。)?上一段录音没有转成文字。/);
  }
});
