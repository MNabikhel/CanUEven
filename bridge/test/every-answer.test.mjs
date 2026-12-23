// Every kind of answer through the whole program, with an AI on this computer, with a cloud one, and with a
// cloud one in the day after Work IQ: a person never reads a programmer's sentence.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const SAID = [
  'set a timer for five minutes', '定一个五分钟的计时器', 'what are my timers', '我有什么计时器', 'what reminders do I have', '我有什么提醒', "what's on my list", '清单上有什么',
  'never mind', '算了', 'remind me tomorrow at 9 to call Sam', '明天九点提醒我打电话', 'undo', '撤销', 'and add twenty', 'add milk to my list', '把牛奶加到清单上', 'three hundred', 'make me an app that counts laps', '做一个记圈数的应用',
  'start the stopwatch', '开始秒表', 'count my push-ups', '数一下俯卧撑', 'make the text bigger', '把字调大一点', 'what can you do', '你会做什么', 'take a memo to file the report', 'start a walk', 'steps for making tea', '教我泡茶',
  'connect my calendar', '连接我的日历', "what's 15 percent of 80", '80 的百分之十五是多少', 'how far is a mile in kilometres', 'draw a circle', '画一个圆', 'captions on', '打开字幕', 'follow my speech', 'flip a coin', '抛硬币',
  'practice an interview', '练习面试', 'are you sure', '你确定吗', 'interpret between English and Spanish', '帮我做翻译', 'brief me', 'what do my papers say about pets', '我的文件里关于宠物写了什么', 'what did I note about the car',
  'do you hear me', '你能听见吗', 'remember that the car is on level 3', '记住车停在三楼', 'between us, what should I do', '保密，我该怎么办', 'forget the bins', 'next step', '下一步', 'make it rounder', 'help', '帮助',
  'I took a photo', 'say that again', '再说一遍', 'why is the sky blue', '天空为什么是蓝色的', 'good morning', '早上好', 'forget everything', '忘掉一切',
];
const TOOLS = Buffer.from(JSON.stringify({ about: null, has: ['timer', 'list'], timers: [], older: { timers: 1, list: true } })).toString('base64');
const BROKEN = /is not a function|is not defined|Cannot read|undefined|TypeError|ReferenceError|\bNaN\b|\[object/;

for (const [state, provider, workIqAgo] of [['with the AI on this computer', 'lmstudio', 0], ['with a cloud AI', 'openai', 0], ['with a cloud AI the day after Work IQ', 'openai', 3600_000]]) {
  test(`${state}: every kind of answer reads as a person's sentence`, async () => {
    const ai = http.createServer(async (req, res) => { for await (const c of req) void c; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(req.method === 'GET' ? { data: [{ id: 'gpt-6.3-astra' }] } : { choices: [{ message: { role: 'assistant', content: 'An answer.' }, finish_reason: 'stop' }] })); });
    await new Promise((r) => { ai.listen(0, '127.0.0.1', r); });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-every-')), port = await freePort(), key = 'try-key-0123456789abcdefgh', at = `http://127.0.0.1:${ai.address().port}/v1`;
    if (workIqAgo) { fs.mkdirSync(path.join(dir, '.local')); fs.writeFileSync(path.join(dir, '.local', 'workiq-on-at'), String(Date.now() - workIqAgo)); }
    const child = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', PROVIDER: provider, LLM_URL: at, LM_AUTOSTART: '0', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: at }) });
    try {
      for (let i = 0; i < 300 && !(await fetch(`http://127.0.0.1:${port}/k/${key}/health`).catch(() => null))?.ok; i++) await new Promise((r) => { setTimeout(r, 100); });
      const wrong = [];
      for (const text of SAID) {
        const got = await (await fetch(`http://127.0.0.1:${port}/k/${key}/ask-text`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tools': TOOLS, 'x-canueven-shown': provider === 'openai' ? 'OpenAI' : 'here' }, body: JSON.stringify({ text }) })).text();
        if (BROKEN.test(got)) wrong.push([text, got.slice(0, 200)]);
      }
      assert.deepEqual(wrong, []);
    } finally { await stopped(child); ai.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  });
}
