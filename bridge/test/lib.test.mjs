import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  parseCommand, isLocalHost, isLocalUrl, hostAllowed, isLoopbackAddress, newToken, tokenOk,
  wavFromPcm, pcmStats, hasSpeech, cleanTranscript, pickModel, cleanReply, noAnswer, splitReply, readChatStream,
  languageNote, isChinese, qrSvg, qrTerminal, sortWays, defaultRouteAddress, lanAddresses, isVpnAddress,
  phoneTargets, onlyEncrypted, onlyFromAnywhere, isLocalOnlyHost, openInBrowser, lanInterfaces, speechLanguages, likeliest, chatModels, shortName, forgetAfterMs, makeForgetting, cameOverVpn,
  speechModelProblem, isRefusal, retryLater, oneAtATime, sttServerError, sttCommandError, isBatchFile, tidyForGlasses,
  speechPartMessage, claudePartMessage, plainSaveError, savedKey, AT_START,
} from '../lib.mjs';
import { readToolStream } from '../workiq.mjs';
import { held, utf16 } from './helpers.mjs';

// all.mjs finds the check files itself, so none can be left out; all.test.mjs tries it. Nothing else may stand in the line:
// an "|| exit 0" at its end would make every failed check count as passed.
test('"npm test" is the program that runs every check file, and nothing else', () => {
  assert.equal(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts.test, 'node test/all.mjs');
});

test('parseCommand keeps quoted paths with spaces together', () => {
  assert.deepEqual(parseCommand('whisper-cli -nt -m model.bin -f'), ['whisper-cli', '-nt', '-m', 'model.bin', '-f']);
  assert.deepEqual(parseCommand('"C:\\Program Files\\w\\whisper-cli.exe" -m "D:\\my models\\base.bin" -f'),
    ['C:\\Program Files\\w\\whisper-cli.exe', '-m', 'D:\\my models\\base.bin', '-f']);
  assert.deepEqual(parseCommand("  python3 '/opt/my tools/stt.py'  "), ['python3', '/opt/my tools/stt.py']);
  assert.deepEqual(parseCommand(''), []);
});

test('isLocalHost accepts this PC and private networks only', () => {
  for (const h of ['localhost', '127.0.0.1', '10.1.2.3', '172.16.0.9', '172.31.255.1', '192.168.1.20', '169.254.3.4', '100.100.1.1', '::1', '[::1]', 'fd12::1', 'fe80::1', 'my-pc', 'my-pc.local'])
    assert.equal(isLocalHost(h), true, h);
  for (const h of ['api.openai.com', '8.8.8.8', '172.32.0.1', '192.169.1.1', '100.128.0.1', '2606:4700::1', 'example.com', 'localhost.example.com'])
    assert.equal(isLocalHost(h), false, h);
  assert.equal(isLocalUrl('http://127.0.0.1:1234/v1'), true);
  assert.equal(isLocalUrl('https://api.openai.com/v1'), false);
  assert.equal(isLocalUrl('not a url'), false);
});

test('hostAllowed blocks look-alike domain names', () => {
  assert.equal(hostAllowed('localhost:8787'), true);
  assert.equal(hostAllowed('192.168.1.20:8787'), true);
  assert.equal(hostAllowed('[::1]:8787'), true);
  assert.equal(hostAllowed('evil.example:8787'), false);
  assert.equal(hostAllowed('127.0.0.1.evil.example'), false);
  assert.equal(hostAllowed(undefined), false);
  assert.equal(hostAllowed('pc.tailnet.ts.net', ['PC.tailnet.ts.net']), true);
});

test('isLoopbackAddress', () => {
  assert.equal(isLoopbackAddress('127.0.0.1'), true);
  assert.equal(isLoopbackAddress('::ffff:127.0.0.1'), true);
  assert.equal(isLoopbackAddress('::1'), true);
  assert.equal(isLoopbackAddress('192.168.1.5'), false);
  assert.equal(isLoopbackAddress(undefined), false);
  // names that only look like an address can point to any computer
  assert.equal(isLoopbackAddress('127.evil.com'), false);
  assert.equal(isLoopbackAddress('127.0.0.1.nip.io'), false);
});

test('tokens are long, random and compared exactly', () => {
  const a = newToken(), b = newToken();
  assert.match(a, /^[A-Za-z0-9_-]{32}$/);
  assert.notEqual(a, b);
  assert.equal(tokenOk(a, a), true);
  assert.equal(tokenOk(a.slice(0, -1), a), false);
  assert.equal(tokenOk('', ''), false);
  assert.equal(tokenOk(undefined, a), false);
});

test('pickModel prefers the chat model that is loaded and never picks an embedding model', () => {
  const native = { models: [
    { type: 'embedding', key: 'text-embedding-nomic-embed-text-v1.5', loaded_instances: [{ id: 'text-embedding-nomic-embed-text-v1.5' }] },
    { type: 'llm', key: 'qwen/qwen3-1.7b', loaded_instances: [] },
    { type: 'llm', key: 'google/gemma-3-1b', loaded_instances: [{ id: 'google/gemma-3-1b' }] },
  ] };
  assert.deepEqual(pickModel({ native }), { id: 'google/gemma-3-1b', loaded: true, note: 'loaded in LM Studio' });
  native.models[2].loaded_instances = [];
  const p = pickModel({ native });
  assert.equal(p.id, 'qwen/qwen3-1.7b'); assert.equal(p.loaded, false);
  assert.throws(() => pickModel({ native: { models: [native.models[0]] } }), /no chat model/);
});

test('pickModel says so when nothing is chosen or loaded and every model is too big, and only then', () => {
  const big = { type: 'llm', key: 'big', size_bytes: 12e9, loaded_instances: [] }, small = { type: 'llm', key: 'small', size_bytes: 4e9, loaded_instances: [] }, memory = 8 * 2 ** 30;
  const p = pickModel({ native: { models: [big] }, memory }); assert.equal(p.id, 'big', 'it is tried all the same'); assert.equal(p.tooBig, true);
  assert.equal('tooBig' in pickModel({ native: { models: [big, small] }, memory }), false); assert.equal(pickModel({ native: { models: [big, small] }, memory }).id, 'small');
  assert.equal('tooBig' in pickModel({ native: { models: [big] }, wanted: 'big', memory }), false, 'chosen in Settings: never doubted');
  assert.equal('tooBig' in pickModel({ native: { models: [{ ...big, loaded_instances: [{ id: 'big' }] }] }, memory }), false, 'it is in memory: it fits');
  assert.equal('tooBig' in pickModel({ native: { models: [big] } }), false, 'memory not known');
});

test('pickModel falls back to the OpenAI-style list and honours LLM_MODEL', () => {
  const openai = { data: [{ id: 'text-embedding-nomic-embed-text-v1.5' }, { id: 'gemma-3-1b' }] };
  assert.equal(pickModel({ openai }).id, 'gemma-3-1b');
  assert.throws(() => pickModel({ openai: { data: [{ id: 'text-embedding-x' }] } }), /no chat model/);
  assert.throws(() => pickModel({}), /no chat model/);
  assert.equal(pickModel({ wanted: 'my-model', openai }).id, 'my-model');
});

test('a model chosen in the settings is used whether or not it is loaded, and the screen can tell which', () => {
  const native = { models: [
    { type: 'embedding', key: 'nomic-embed', loaded_instances: [] },
    { type: 'llm', key: 'google/gemma-3-1b', display_name: 'Gemma 3 1B', loaded_instances: [{ id: 'google/gemma-3-1b' }] },
    { type: 'llm', key: 'qwen/qwen3-1.7b', loaded_instances: [] },
  ] };
  assert.deepEqual(pickModel({ native, wanted: 'qwen/qwen3-1.7b' }).loaded, false);
  assert.deepEqual(pickModel({ native, wanted: 'google/gemma-3-1b' }).loaded, true);
  assert.throws(() => pickModel({ native, wanted: 'not-in-the-list' }), (e) => e.code === 'model gone'
    && e.message === "LM Studio no longer has not-in-the-list. Choose another model on CanUEven's Home screen on the computer." && e.model === 'not-in-the-list');
  assert.throws(() => pickModel({ native: { models: [native.models[0]] }, wanted: 'google/gemma-3-1b' }), (e) => e.code === 'no model', 'the last one was deleted: there is nothing to choose from');
  assert.deepEqual(pickModel({ native, wanted: 'qwen/qwen3-1.7b@q4_k_m' }).loaded, false, 'one variant of a model LM Studio has');
  assert.equal(pickModel({ native, wanted: 'qwen/qwen3-1.7b@q4_k_m' }).id, 'qwen/qwen3-1.7b@q4_k_m');
  assert.equal(pickModel({ native: { models: [{ type: 'llm', key: 'a/b', variants: ['a/b@q8_0'], loaded_instances: [] }] }, wanted: 'a/b@q8_0' }).id, 'a/b@q8_0');
  assert.deepEqual(chatModels(native), [{ id: 'google/gemma-3-1b', name: 'Gemma 3 1B', loaded: true }, { id: 'qwen/qwen3-1.7b', name: 'qwen/qwen3-1.7b', loaded: false }]);
  assert.deepEqual(chatModels(null), []);
  // its size, and whether it fits: said only where the models run on this computer, and never of one that is in memory
  const sizes = { models: [{ type: 'llm', key: 'a', size_bytes: 6.34e9, loaded_instances: [] }, { type: 'llm', key: 'b', size_bytes: 42e9, loaded_instances: [] }, { type: 'llm', key: 'c', size_bytes: 42e9, loaded_instances: [{}] }] };
  assert.deepEqual(chatModels(sizes, 16 * 2 ** 30).map((m) => [m.gb, Boolean(m.tooBig)]), [[6.3, false], [42, true], [42, false]]);
  assert.deepEqual(chatModels(sizes).map((m) => Boolean(m.tooBig)), [false, false, false]);
  assert.deepEqual(['maker/a-model', 'Gemma 4 E4B', 'x'.repeat(40)].map(shortName), ['a-model', 'Gemma 4 E4B', `${'x'.repeat(31)}…`]);
});

test('languageNote: only a question in Chinese gets the note, in the chosen characters', () => {
  assert.equal(languageNote('法国的首都是哪里？'), '（请用中文回答）');
  assert.equal(languageNote('法國的首都是哪裡？', 'traditional'), '（請用繁體中文回答）');
  assert.equal(languageNote('What is the capital of France?'), '');
  assert.equal(languageNote(''), '');
  // an English question about a Chinese word, Japanese or Korean is not a question in Chinese
  assert.equal(languageNote('What does 你好 mean?'), '');
  assert.equal(languageNote('Is 北京 bigger than Shanghai?'), '');
  assert.equal(languageNote('東京の天気はどうですか'), '');
  assert.equal(languageNote('서울 날씨 어때?'), '');
  // Chinese with an English word or two still is
  assert.equal(languageNote('今天天气怎么样'), '（请用中文回答）');
  assert.equal(languageNote('帮我解释一下 machine learning'), '（请用中文回答）');
  assert.equal(languageNote('用 Python 写一个 hello world'), '（请用中文回答）');
});

test('isChinese: mostly Chinese characters, and no Japanese kana or Korean letters', () => {
  for (const t of ['你好', '北京', 'OK 好的', '苹果 iPhone 17 Pro Max 多少钱', '做一个乒乓球游戏', '達・芬奇是誰']) assert.equal(isChinese(t), true, t);
  for (const t of ['', null, undefined, 'Hello', 'How do you write 谢谢 in Chinese?', '東京の天気はどうですか', '한국어 漢字']) assert.equal(isChinese(t), false, String(t));
});

test('cleanReply shows the answer and hides the thinking', () => {
  assert.equal(cleanReply({ content: 'Paris.' }), 'Paris.');
  assert.equal(cleanReply({ content: '<think>\nThe user asks...\n</think>\n\nParis.' }), 'Paris.');
  assert.equal(cleanReply({ content: 'user asks about France...</think>Paris.' }), 'Paris.');
  assert.equal(cleanReply({ content: '**Paris** is the `capital`.' }), 'Paris is the capital.');
  assert.match(cleanReply({ content: '<think>still thinking when the tokens ran out' }), /room for thinking/);
  assert.match(cleanReply({ content: '', reasoning_content: 'long thoughts' }), /room for thinking/);
  assert.match(cleanReply({ content: '', reasoning: 'long thoughts' }), /room for thinking/);
  assert.equal(cleanReply(undefined), '(The model gave no answer. Ask again.)');
  assert.equal(noAnswer({ content: 'Paris.' }), false);
  assert.equal(noAnswer({ content: '', reasoning_content: 'long thoughts' }), true);
  assert.equal(noAnswer({ content: '<think>still thinking' }), true);
  assert.equal(noAnswer(undefined), true);
});

// The note in place of an answer names something the wearer can do in the app's Settings,
// not a line in bridge/.env, and comes in Chinese when the question was asked in Chinese.
test('cleanReply: the note in place of an answer says what to do, in the question\'s language', () => {
  const thinkingOnly = { content: '<think>still thinking when the tokens ran out' };
  const note = cleanReply(thinkingOnly, { lessHelps: true });
  assert.doesNotMatch(note, /MAX_TOKENS/);
  assert.match(note, /in Settings, set "Thinking" to "Off", or choose another model/);
  assert.equal(cleanReply(thinkingOnly, { question: 'What is the capital of France?', lessHelps: true }), note);
  assert.equal(cleanReply(thinkingOnly, { question: '法国的首都是哪里？', lessHelps: true }),
    '（模型把篇幅都用在思考上，没有给出回答。请在电脑上的“设置”里把“思考”设为“关”，或换一个模型。）');
  assert.equal(cleanReply(thinkingOnly, { question: '法國的首都是哪裡？', script: 'traditional', lessHelps: true }),
    '（模型把篇幅都用在思考上，沒有給出回答。請在電腦上的「設定」裡把「思考」設為「關」，或換一個模型。）');
  // named only where switching it off would help; otherwise (a cloud service, Work IQ, a model that always
  // thinks, off already) only another model is suggested
  assert.equal(cleanReply(thinkingOnly),
    '(The model used all its room for thinking and gave no answer. On the computer, in Settings, choose another model.)');
  assert.equal(cleanReply(thinkingOnly, { question: '法国的首都是哪里？' }), '（模型把篇幅都用在思考上，没有给出回答。请在电脑上的“设置”里换一个模型。）');
  assert.equal(cleanReply(thinkingOnly, { question: '法國的首都是哪裡？', script: 'traditional' }), '（模型把篇幅都用在思考上，沒有給出回答。請在電腦上的「設定」裡換一個模型。）');
  assert.equal(cleanReply({ content: 'Paris.' }, { lessHelps: true }), 'Paris.', 'an answer is shown as it is');
  assert.equal(cleanReply(undefined, { lessHelps: true }), '(The model gave no answer. Ask again.)', 'no thinking: nothing to switch off');
  assert.equal(cleanReply({ content: '' }, { question: '法国的首都是哪里？' }), '（模型没有回答，请再问一次。）');
  assert.equal(cleanReply(undefined, { question: '法國的首都是哪裡？', script: 'traditional' }), '（模型沒有回答，請再問一次。）');
  // a model on this computer is named, and there is another one to choose
  assert.equal(cleanReply(undefined, { model: 'A OCR' }), "(A OCR gave no answer. Ask again, or choose another model on CanUEven's Home screen on the computer.)");
  assert.match(cleanReply(undefined, { model: 'A OCR', question: '法国的首都是哪里？' }), /^（A OCR 没有回答。.*“主页”/); assert.match(cleanReply(undefined, { model: 'A OCR', question: '法國的首都是哪裡？', script: 'traditional' }), /^（A OCR 沒有回答。.*「主頁」/);
  // an English question that only names a Chinese word keeps the English note
  assert.equal(cleanReply(undefined, { question: 'What does 你好 mean?' }), '(The model gave no answer. Ask again.)');
  assert.equal(cleanReply({ content: 'Paris.' }, { question: '法国的首都是哪里？' }), 'Paris.');
});

/** The computing time since then, in ms. By the clock it would also count what else the computer does meanwhile. */
const worked = (since) => { const { user, system } = process.cpuUsage(since); return Math.round((user + system) / 1000); };
test('the glasses get plain text: markdown and formula markup are taken out, real text is not', () => {
  const tidied = [
    ['```python\nprint(1)\n```', 'print(1)'],
    ['See [the docs](https://example.com/a/very/long/path) and ![a cat](cat.png).', 'See the docs and a cat.'],
    ['Read [this](https://en.wikipedia.org/wiki/Pi_(number)) now.', 'Read this now.'],
    ['***Note:*** done', 'Note: done'],
    ['**bold\nacross** lines', 'bold\nacross lines'],
    ['That is *really* good, (*very*) good.', 'That is really good, (very) good.'],
    ['It was ~~old~~ new.', 'It was old new.'],
    ['> quoted\n> > twice', 'quoted\ntwice'],
    ['Above\n---\nBelow\n***\nEnd\n___', 'Above\nBelow\nEnd'],
    ['| a | b |\n|---|:---:|\n| 1 | 2 |', 'a, b\n1, 2'],
    ['one<br>two<br/>three<br />four', 'one\ntwo\nthree\nfour'],
    ['$A = \\pi r^2$', 'A = pi r^2'],
    ['\\(3.14 \\times 4\\) and \\[ E = mc^2 \\]', '3.14 x 4 and  E = mc^2'],
    ['$\\frac{1}{2} \\cdot \\sqrt{9} \\approx 1.5$, $x \\le 2$, $y \\ge 3$', '1/2 * sqrt(9) ~= 1.5, x <= 2, y >= 3'],
  ];
  const kept = ['2*3*4 = 24', '5 * 6 * 7', 'It costs $5 and $10.', 'snake_case and __init__ and file_name_here',
    'C# and F#', 'a - b', '- Apples\n- Pears', '* Plums', 'Paris.'];
  for (const [before, after] of tidied) assert.equal(cleanReply({ content: before }), after, before);
  for (const text of kept) assert.equal(cleanReply({ content: text }), text);
  for (const text of [...tidied.map(([before]) => before), ...kept]) {
    assert.equal(tidyForGlasses(tidyForGlasses(text)), tidyForGlasses(text), `tidying twice changes nothing: ${text}`);
  }
  assert.equal(splitReply('<think>*plan* [x](y)</think>Ok', '').thinking, '*plan* [x](y)', 'the thinking is left as it is');
  assert.equal(splitReply('See [the docs](https://exa', '', { partial: true }).answer, 'See [the docs](https://exa');
  assert.equal(splitReply('a `b`  \n\n\n\n**c**', '', { tidy: false }).answer, 'a `b`  \n\n\n\n**c**');
  // a model stuck in a loop can write very long lines; the clean-up runs on every piece as it arrives, so it must stay quick
  const started = process.cpuUsage();
  for (const text of ['|' + '-'.repeat(30000) + 'x', '$' + 'a\\b '.repeat(8000), '[['.repeat(8000)]) tidyForGlasses(text);
  assert.ok(worked(started) < 1000, `the clean-up took ${worked(started)} ms`);
  // nothing but spaces or tabs, which such a model writes too: each of these took seconds with a rule that looked
  // for the spaces in front of a times sign from every one of them
  const blank = process.cpuUsage();
  for (const text of [' '.repeat(100000), 'a' + '\t'.repeat(60000) + 'b', '3 \\times' + ' '.repeat(60000) + '4', ' \t'.repeat(30000) + '\\times 2']) tidyForGlasses(text);
  assert.ok(worked(blank) < 1000, `the clean-up of long blank runs took ${worked(blank)} ms`);
  assert.equal(tidyForGlasses('3' + ' '.repeat(50) + '\\times' + ' '.repeat(50) + '4'), '3 x 4', 'and the spaces around a times sign still become one each side');
  assert.doesNotMatch(tidyForGlasses('a \\times \\times b and 2\\times\\times 3'), /times/, 'two times signs in a row are both shown as x');
  // one fraction after another, which such a model writes too: these took seconds with a rule that searched
  // everything before each fraction for a division sign
  const fractionRun = process.cpuUsage();
  for (const text of ['\\frac{1}{2}'.repeat(20000), '\\frac{1}{2} + '.repeat(20000), '3/' + ' '.repeat(50000) + '\\frac{1}{2}']) tidyForGlasses(text);
  assert.ok(worked(fractionRun) < 1000, `the clean-up of long runs of fractions took ${worked(fractionRun)} ms`);
  assert.equal(tidyForGlasses('3 /      \\frac{1}{2} and 3 \\div \\frac{1}{2}'), '3 /      (1/2) and 3 \\div (1/2)', 'and a fraction after a division sign and blanks is still divided by as a whole');
  // nothing but formula marks, which such a model writes too: the reading for paths remembers where the next
  // mark stands, and without that these take seconds
  const marks = process.cpuUsage();
  for (const text of ['\\('.repeat(50000), '\\( \n'.repeat(30000), '\\[ \\( '.repeat(25000)]) tidyForGlasses(text);
  assert.ok(worked(marks) < 1000, `the clean-up of long runs of formula marks took ${worked(marks)} ms`);
});

// A wrong number on the glasses is worse than markup: the wearer cannot see that anything changed.
test('the glasses get fractions with their grouping kept, so the value does not change', () => {
  const fractions = [
    ['\\frac{6}{2+1}', '6/(2+1)'],
    ['\\frac{2+4}{2}', '(2+4)/2'],
    ['\\frac{a}{\\frac{b}{c}}', 'a/(b/c)'],
    ['\\frac{\\frac{a}{b}}{c}', '(a/b)/c'],
    ['\\frac{1}{2x}', '1/(2x)'],
    ['\\frac{1}{n(n+1)}', '1/(n(n+1))'],
    ['2\\frac{1}{2}', '2 1/2'],
    ['\\frac{1}{2}x', '(1/2)x'],
    ['x\\frac{1}{2}', 'x(1/2)'],
    ['10^2\\frac{1}{2}', '10^2(1/2)'],
    ['$\\frac{6}{2+1}$', '6/(2+1)'],
    ['\\(\\frac{2+4}{2}\\)', '(2+4)/2'],
    ['So the answer is $\\frac{6}{2+1} = 2$, as expected.', 'So the answer is 6/(2+1) = 2, as expected.'],
    // these stay compact, as they were: brackets only where they are needed
    ['\\frac{1}{2}', '1/2'],
    ['\\frac{2x}{3}', '2x/3'],
    ['\\frac{-1}{2}', '-1/2'],
    ['\\frac{x^2}{y}', 'x^2/y'],
    ['\\sqrt{\\frac{1}{4}}', 'sqrt(1/4)'],
    ['\\frac{\\sqrt{2}}{2}', 'sqrt(2)/2'],
  ];
  for (const [before, after] of fractions) assert.equal(tidyForGlasses(before), after, before);
  const kept = ['It costs $5.', 'and/or', '1/2', 'a/b/c'];
  for (const text of kept) assert.equal(tidyForGlasses(text), text);
  for (const text of [...fractions.map(([before]) => before), ...kept]) {
    assert.equal(tidyForGlasses(tidyForGlasses(text)), tidyForGlasses(text), `tidying twice changes nothing: ${text}`);
  }
});

test('powers written with two stars keep them, and bold text still loses its marks', () => {
  for (const text of ['2**8 is 256 and 2**10 is 1024.', '2**3**2 is 512', 'x**2 + y**2 = z**2', '(a+b)**2 = a**2 + 2ab + b**2', '2 ** 8 is 256, 2 ** 10 is 1024', '2**8 is 256\nand 2**10 is 1024', '**2**8 = 256**']) {
    assert.equal(tidyForGlasses(text), text, text);
  }
  for (const [before, after] of [['**Note: **hi', 'Note: hi'], ['**Note:**hi', 'Note:hi'], ['这是**巴黎**的', '这是巴黎的'], ['(**a**)', '(a)'], ['Note:**a**', 'Note:a'], ['**a** and **b**, **c**', 'a and b, c'],
    ['2**8 is **256**', '2**8 is 256'], ['**2**8** is 256', '**2**8** is 256'], ['**two\nlines**', 'two\nlines'], ['***both***', 'both']]) assert.equal(tidyForGlasses(before), after, before);
});

test('the glasses show words, brackets and small spaces in a formula without their markup', () => {
  const cases = [
    ['\\text{speed} = \\frac{\\text{distance}}{\\text{time}}', 'speed = distance/(time)'],
    ['\\left(\\frac{1}{2}\\right)^2', '(1/2)^2'],
    ['5\\,\\text{m}', '5 m'],
    ['\\frac{\\text{km}}{\\text{h}}', 'km/h'],
    ['$5\\,\\text{m}$', '5 m'],
    ['2\\frac{1}{2}\\text{ cups}', '2 1/2 cups'],
    // one of each word wrapper
    ['\\text{a b}', 'a b'],
    ['\\textbf{x}', 'x'],
    ['\\textit{x}', 'x'],
    ['\\mathrm{d}x', 'dx'],
    ['\\mathbf{v}', 'v'],
    ['\\mathit{v}', 'v'],
    ['\\operatorname{sin} x', 'sin x'],
    ['\\frac{\\mathrm{d}y}{\\mathrm{d}x}', 'dy/dx'],
    ['\\text{\\text{a}}', 'a'],
    // round and square brackets, and the dot that stands for no bracket
    ['\\left[0, 1\\right)', '[0, 1)'],
    ['\\left.\\frac{1}{x}\\right]_1^2', '1/x]_1^2'],
    ['\\left(\\left(a+b\\right)c\\right)', '((a+b)c)'],
    // small spaces: one space at most, and \! none
    ['5\\,000', '5 000'],
    ['5 \\, \\; \\text{m}', '5 m'],
    ['5\\;\\text{kg}', '5 kg'],
    ['5\\:\\text{kg}', '5 kg'],
    ['5\\ \\text{kg}', '5 kg'],
    ['5\\!\\text{kg}', '5kg'],
    ['2\\,\\cdot\\,3', '2 * 3'],
  ];
  for (const [before, after] of cases) {
    assert.equal(tidyForGlasses(before), after, before);
    assert.equal(tidyForGlasses(tidyForGlasses(before)), after, `tidying twice changes nothing: ${before}`);
  }
  // left as they are: a wrapper with braces inside, a \left without its \right, and ordinary
  // text, paths among it, where a backslash comes before these names or signs
  const kept = ['\\text{a{b}c}', '\\left( x', '\\left|x\\right|', 'It costs $5.', 'and/or', '1/2/2026', 'https://example.com/a/b',
    'C:\\Users\\name\\notes', '\\\\server\\share\\notes', 'C:\\text\\left\\notes.txt', 'C:\\Users\\left(copy)\\notes',
    'Put it in C:\\Temp\\ and run it.', 'PATH=C:\\Python312\\;C:\\tools\\bin', 'C:\\Temp\\;D:\\Temp\\',
    // a backslash before a space, a semicolon or a '!' in a path, with a digit or a name after it
    'Save it in C:\\Backup\\ 3 times.', '\\\\server\\share\\ 2', 'PATH=C:\\bin\\;\\tools', 'C:\\Games\\!2024',
    'cd ~/Documents/Taxes\\ 2024', '\\text{|x|}',
    // folders and files named left, right or text, or starting with a comma and a digit
    'Copy C:\\photos\\left.jpg and C:\\photos\\right.jpg', 'Copy photos\\left.jpg and photos\\right.jpg',
    'Compare C:\\scans\\left(1).jpg with C:\\scans\\right(1).jpg', 'Open D:\\audio\\left[mic].wav and D:\\audio\\right[mic].wav',
    '\\\\srv\\share\\left(1).txt and \\\\srv\\share\\right(1).txt', 'Copy to \\\\server\\share\\left(1)\\right).txt',
    '\\\\fs01\\share\\left(2024)\\right(old)\\a.txt', 'C:\\Users\\me\\left(1)\\x.txt', 'C:\\Users\\me\\text{old}\\a.txt',
    'Path C:\\data\\,5\\x',
    // folders named like the signs a formula uses
    'C:\\pi\\project', 'D:\\ge\\reports\\q3.xlsx', 'C:\\le\\notes.txt', 'C:\\times\\new', 'C:\\cdot\\a and C:\\approx\\b',
    '\\\\server\\pi\\share', 'Open C:\\Users\\me\\times\\table.xlsx now', 'C:\\frac{1}{2}\\x', 'C:\\sqrt{2}\\x'];
  for (const text of kept) {
    assert.equal(tidyForGlasses(text), text, text);
    assert.equal(tidyForGlasses(tidyForGlasses(text)), text, text);
  }
  // a formula on the same line as a path is still tidied, and one written the usual way too
  assert.equal(tidyForGlasses('Path C:\\a\\left.x then 3\\left(4\\right)'), 'Path C:\\a\\left.x then 3(4)');
  assert.equal(tidyForGlasses('Save C:\\a\\text{b}.txt, 5\\,\\text{m} and 5\\,000'), 'Save C:\\a\\text{b}.txt, 5 m and 5 000');
  assert.equal(tidyForGlasses('x = 2\\left(a+b\\right)'), 'x = 2(a+b)');
  assert.equal(tidyForGlasses('x = 2\\left(a+b\\right) and \\left[0,1\\right]'), 'x = 2(a+b) and [0,1]');
  assert.equal(tidyForGlasses('\\left.\\frac{dy}{dx}\\right.'), 'dy/dx');
  assert.equal(tidyForGlasses('In C:\\pi\\area.txt: \\pi r^2 is about 3\\times r^2, and \\frac{1}{2} \\le 1'), 'In C:\\pi\\area.txt: pi r^2 is about 3 x r^2, and 1/2 <= 1');
});

// A link is shown as its words only where the round brackets hold an address. Sized brackets side by side
// become [2+3](4+5), which is a product: taken for a link, it lost its second factor at the next tidying.
test('square and round brackets side by side keep both factors, and a real link is still shown as its words', () => {
  const sums = [
    ['\\left[2+3\\right]\\left(4+5\\right) = 45', '[2+3](4+5) = 45'],
    ['\\left[a\\right]\\left(b\\right)', '[a](b)'],
    ['\\left[0,1\\right]\\left(x\\right)', '[0,1](x)'],
    ['[2+3](4+5) = 45', '[2+3](4+5) = 45'],
    ['f[x](y) and a[i](j) = 3', 'f[x](y) and a[i](j) = 3'],
    ['[2+3](a/b), [k](4.5), [x](a:b), [1](2)', '[2+3](a/b), [k](4.5), [x](a:b), [1](2)'],
    // a ratio, a time or a name and a colon is no address
    ['[r](3:4), [t](12:30), [k](abc:2), [n](data:5), [s](max:min)', '[r](3:4), [t](12:30), [k](abc:2), [n](data:5), [s](max:min)'],
    // a fraction right after a square bracket gets round brackets of its own, and stays
    ['[2+3]\\frac{1}{2} = 2.5', '[2+3](1/2) = 2.5'],
  ];
  const links = [
    ['[label](https://example.com)', 'label'],
    ['[mail me](mailto:someone@example.com), [top](#top), [call](tel:+15550100)', 'mail me, top, call'],
    ['[readme](docs/readme.md), [here](./docs/readme), [up](../notes), [root](/home)', 'readme, here, up, root'],
    ['[site](www.example.com), [site](example.com), [page](example.com/page?x=1)', 'site, site, page'],
    ['![a cat](cat.png) in [the folder](C:\\Users\\Jane) on [the share](\\\\server\\share)', 'a cat in the folder on the share'],
    // what a phone, a mail program or Microsoft 365 opens, written without //
    ['[chat](msteams:/l/chat/0/0?users=a), [notes](onenote:https://example.com/n), [doc](ms-word:ofe|u|https://example.com/d)', 'chat, notes, doc'],
    ['[mail](outlook:inbox), [text me](sms:+15550100), [call](sip:someone@example.com), [file](file:C:/notes.txt)', 'mail, text me, call, file'],
    ['![chart](data:image/png;base64,iVBORw0KGgo=)', 'chart'],
    // the same kinds with no file or site ending in the address, so each is known by its kind alone
    ['[notes](onenote:#Section1), [call](sip:4711), [doc](ms-word:ofe|u|/sites/team/d), [file](file:C:/notes)', 'notes, call, doc, file'],
    ['[ring](callto:+15550100), [chat](skype:someone?call)', 'ring, chat'],
    // a computer by its number or as localhost, with or without a port
    ['[router](192.168.1.1), [server](192.168.1.5:8080), [app](localhost:1234/v1), [here](localhost)', 'router, server, app, here'],
  ];
  // The price of telling a sum from a link: an address that reads like one stays as it was written.
  // A folder with no ending reads like a/b, a name with a port like 3:4, one bare word like (y).
  const kept = ['[readme](docs/README)', '[nas](nas:8080)', '[page](page)', '[app](myapp:open)'];
  for (const [before, after] of [...sums, ...links, ...kept.map((k) => [k, k])]) {
    assert.equal(tidyForGlasses(before), after, before);
    assert.equal(tidyForGlasses(tidyForGlasses(before)), after, `tidying twice changes nothing: ${before}`);
    assert.equal(cleanReply({ content: before }), after, before);
  }
});

// How far the care for paths goes, which docs/tested.md says in words: the
// formula rules leave a path alone from a drive letter or \\server up to the first space. A change that makes
// one of these lines fail changes what that page has to say.
test('the formula rules keep a Windows path as written from its drive letter or network name up to its first space, and no further', () => {
  const kept = ['C:\\Users\\Jane\\pi\\notes.txt', '\\\\server\\share\\ge\\q3.xlsx',
    // a folder or file whose name starts with a bracket, and shares named with a dollar sign
    'C:\\Music\\[Live]\\song.mp3', 'C:\\Users\\Jane\\(old)\\notes.txt', '\\\\server\\share\\[2024]\\q3.xlsx', 'C:\\scans\\(1).pdf',
    'Copy \\\\pc1\\C$\\Users\\pi to \\\\pc2\\D$\\Backup'];
  for (const text of kept) {
    assert.equal(tidyForGlasses(text), text, text);
    assert.equal(tidyForGlasses(tidyForGlasses(text)), text, text);
  }
  // formula marks on the same line as such a path still go
  assert.equal(tidyForGlasses('In C:\\Music\\[Live] there are \\(2\\times3\\) files, $\\frac{1}{2}$ of \\\\pc1\\C$\\all'),
    'In C:\\Music\\[Live] there are 2 x 3 files, 1/2 of \\\\pc1\\C$\\all');
  // after a space in a folder name, and in a path that starts with neither, a folder named like a sign or
  // starting with a bracket is still changed
  assert.equal(tidyForGlasses('C:\\Users\\Jane Doe\\pi\\notes.txt'), 'C:\\Users\\Jane Doepi\\notes.txt');
  assert.equal(tidyForGlasses('C:\\Program Files\\times\\new'), 'C:\\Program Files x \\new');
  assert.equal(tidyForGlasses('C:\\Program Files\\(old)\\notes.txt'), 'C:\\Program Filesold)\\notes.txt');
  assert.equal(tidyForGlasses('docs\\pi\\notes.txt'), 'docspi\\notes.txt');
  // the care is for formula signs: markdown marks are taken out of a path like anywhere else
  assert.equal(tidyForGlasses('C:\\a\\~~b~~\\c'), 'C:\\a\\b\\c');
  // and it has a price: one letter and a colon right before a formula is taken for a drive, so the marks stay
  assert.equal(tidyForGlasses('x:\\(a+b\\)'), 'x:\\(a+b\\)');
  assert.equal(tidyForGlasses('x: \\(a+b\\)'), 'x: a+b');
});

// A formula is read from its opening mark to its closing one before anything in it can be taken for a path:
// f:\mathbb{R} looks like a drive, and read as one it kept the closing mark of its formula, or both dollar signs.
test('a letter, a colon and a backslash inside a formula are no drive: the marks around the formula go as a pair', () => {
  const formulas = [
    ['The map \\(f:\\mathbb{R}\\to\\mathbb{R}\\) is onto.', 'The map f:\\mathbb{R}\\to\\mathbb{R} is onto.'],
    ['Then \\(g\\circ f:\\mathbb{R}\\to\\mathbb{R}\\) too, and \\(f:\\mathbb{R}\\)\\(g\\).', 'Then g\\circ f:\\mathbb{R}\\to\\mathbb{R} too, and f:\\mathbb{R}g.'],
    ['Set \\(A=\\{x:\\,x>0\\}\\) ok', 'Set A=\\{x:\\,x>0\\} ok'],
    ['\\[T:\\mathbb{R}^n\\to\\mathbb{R}^m\\]', 'T:\\mathbb{R}^n\\to\\mathbb{R}^m'],
    ['Here $f:\\mathbb{R} \\to \\mathbb{R}$ maps.', 'Here f:\\mathbb{R} \\to \\mathbb{R} maps.'],
    ['$$f:\\mathbb{R}\\to\\mathbb{R}$$', 'f:\\mathbb{R}\\to\\mathbb{R}'],
    ['函数$f:\\mathbb{R}\\to\\mathbb{R}$是连续的。', '函数f:\\mathbb{R}\\to\\mathbb{R}是连续的。'],
    ['Both $f:\\mathbb{R}\\to\\mathbb{R}$ and $g:\\mathbb{R}\\to\\mathbb{R}$ are onto.', 'Both f:\\mathbb{R}\\to\\mathbb{R} and g:\\mathbb{R}\\to\\mathbb{R} are onto.'],
    // between dollar signs only with the letter and the colon right after the first sign: further on it could
    // as well be a file between two prices, so it is left as it was written, dollar signs included
    ['With $g\\circ f:\\mathbb{R}\\to\\mathbb{R}$.', 'With $g\\circ f:\\mathbb{R}\\to\\mathbb{R}$.'],
    ['With $(f:\\mathbb{R}\\to\\mathbb{R})$.', 'With $(f:\\mathbb{R}\\to\\mathbb{R})$.'],
    // the marks go; the formula signs after the letter and the colon then read like a path and stay as the
    // model wrote them, up to the next space
    ['Ratio \\(a:\\frac{1}{2}\\) here', 'Ratio a:\\frac{1}{2} here'],
    ['Time $t:\\pi$', 'Time t:\\pi'],
    // in Chinese written without spaces that is the rest of the line; marks there still go, those of a later
    // formula and ** alike
    ['设\\(a:\\frac{1}{2}\\)，则\\(x\\times y\\)，**重要**。', '设a:\\frac{1}{2}，则x\\times y，重要。'],
    ['函数$f:\\mathbb{R}\\to\\mathbb{R}$，且$\\frac{1}{3}$。', '函数f:\\mathbb{R}\\to\\mathbb{R}，且\\frac{1}{3}。'],
  ];
  for (const [before, after] of formulas) {
    assert.equal(tidyForGlasses(before), after, before);
    assert.equal(tidyForGlasses(tidyForGlasses(before)), after, `tidying twice changes nothing: ${before}`);
  }
  // a path that starts before a formula, or after one, on the same line is still kept
  assert.equal(tidyForGlasses('C:\\scans\\(1).pdf holds \\(f:\\mathbb{R}\\to\\mathbb{R}\\) and \\\\pc1\\C$\\pi'),
    'C:\\scans\\(1).pdf holds f:\\mathbb{R}\\to\\mathbb{R} and \\\\pc1\\C$\\pi');
  // two dollar signs are no formula where the second belongs to a path: a price before a share, or before a
  // name that starts with a dollar sign, also with the first sign right before the drive letter, with a
  // backslash right after the second, or with a word and a colon that are no drive right after the first
  for (const text of ['It costs $5 to copy \\\\nas\\D$\\photos', 'It costs $5 to open \\\\nas\\D$ today', 'Pay $5, then look in C:\\Users\\$Recycle.Bin',
    'Look in $C:\\Users\\$Recycle.Bin', 'Look in $C:\\Users\\$\\foo', 'Pay $ab:\\x for C:\\Tools\\a.txt, 5$']) {
    assert.equal(tidyForGlasses(text), text, text);
  }
  // nor where they are two prices, or a name and a price, around a file: both keep their dollar signs, and a
  // share at the end of the path keeps its own
  for (const text of ['Costs $5 per user (see C:\\Tools\\price.txt) or 50 US$.', 'Costs $5 per seat (see C:\\Setup\\app.exe); prices in US$ excl. tax.',
    'Plan: 5$/month, the log is in C:\\Temp\\app.log, total 60$.', 'Set $env:Path to C:\\Tools\\bin and pay 5$.', 'Pay $5 for D:\\backup\\C$ today',
    // also with a folder named like a formula sign in the path
    'Pay $5 for C:\\ge\\q3.xlsx, not 60$.',
    // and with no space before the path: in Chinese, or in a bracket
    '费用为$5，详见C:\\Tools\\price.txt，合计60$。', '每月5$，日志在C:\\Temp\\app.log，总计60$。', 'Costs $5/user(C:\\Tools\\price.txt) or 50 US$.',
    // or with the path right after a price, whether the price ends in a digit or in letters
    'It is 5$C:\\Temp\\app.log, total 60$.', 'Pay US$C:\\Temp\\a.log, then 60$.']) {
    assert.equal(tidyForGlasses(text), text, text);
  }
  // two prices around a file close nothing after them: a formula later on the line still loses its marks
  assert.equal(tidyForGlasses('Pay $5, see C:\\Tools\\a.txt, 60$. Then $f:\\mathbb{R}\\to\\mathbb{R}$ is onto.'),
    'Pay $5, see C:\\Tools\\a.txt, 60$. Then f:\\mathbb{R}\\to\\mathbb{R} is onto.');
  // a dollar sign that opens nothing is passed by, and the next one is read from where it stands: the price
  // keeps its sign, the path its bracket, and the formula after them loses its marks
  assert.equal(tidyForGlasses('It costs $5 (see C:\\a\\(1).txt), and $f:\\mathbb{R}\\to\\mathbb{R}$ is the map.'),
    'It costs $5 (see C:\\a\\(1).txt), and f:\\mathbb{R}\\to\\mathbb{R} is the map.');
  assert.equal(tidyForGlasses('It is 60$. Half is $\\frac{1}{2}$, see C:\\times\\new for 5$/month'), 'It is 60$. Half is 1/2, see C:\\times\\new for 5$/month');
  // a path right after a formula, and a share's dollar sign later on the line: the formula's second sign opens
  // no pair of its own, and the bracket in the path is kept
  assert.equal(tidyForGlasses('Half is $\\frac{1}{2}$C:\\a\\(1).txt, see D:\\backup\\C$.'), 'Half is (1/2)C:\\a\\(1).txt, see D:\\backup\\C$.');
  // a formula that opens with a digit is still one, beside a path
  assert.equal(tidyForGlasses('$2\\pi r$ is in C:\\calc\\pi.txt'), '2pi r is in C:\\calc\\pi.txt');
  // an opening mark with nothing to close it on its line goes alone, and a path after it is kept
  assert.equal(tidyForGlasses('\\(a+b is in C:\\pi\\notes'), 'a+b is in C:\\pi\\notes');
  // an opening mark whose closing mark comes only after another opening mark of its kind, or on a later line,
  // has none: the path after it is kept, and a later pair still goes
  assert.equal(tidyForGlasses('\\(a+b is in C:\\scans\\(1).pdf, and \\(c\\)'), 'a+b is in C:\\scans\\(1).pdf, and c');
  assert.equal(tidyForGlasses('\\(n\nC:\\Music\\[Live] and \\)'), 'n\nC:\\Music\\[Live] and ');
});

test('the glasses keep the value of a fraction after a division sign, space out the times sign and show dy/dx plainly', () => {
  const cases = [
    // a fraction on the right of a division is divided by as a whole
    ['3/\\frac{1}{2}', '3/(1/2)'],
    ['3 \\div \\frac{1}{2}', '3 \\div (1/2)'],
    ['3÷\\frac{1}{2}', '3÷(1/2)'],
    ['\\frac{2}{3}/\\frac{1}{6}', '2/3/(1/6)'],
    ['\\frac{2}{3}÷\\frac{1}{6}', '2/3÷(1/6)'],
    ['1/\\frac{a+b}{c}', '1/((a+b)/c)'],
    ['\\frac{1}{\\frac{1}{2}}/\\frac{1}{4}', '1/(1/2)/(1/4)'],
    // on the left of a division it needs nothing: a row of divisions is read from left to right
    ['\\frac{1}{2}/3', '1/2/3'],
    // the x for \times stands apart, so it is not read as the letter x
    ['\\frac{1}{2}\\times 3', '1/2 x 3'],
    ['2\\times\\frac{1}{2}', '2 x 1/2'],
    ['2\\times3', '2 x 3'],
    ['a\\times b', 'a x b'],
    ['2 \\times 3', '2 x 3'],
    ['\\times 3\n4 \\times', 'x 3\n4 x'],
    // a rate of change is written the usual way
    ['\\frac{dy}{dx}', 'dy/dx'],
    ['\\frac{d}{dx}', 'd/dx'],
    ['\\frac{du}{dt}', 'du/dt'],
    ['\\frac{1}{dx}', '1/(dx)'],
    ['\\frac{dy}{dxy}', 'dy/(dxy)'],
    ['\\frac{ab}{cd}', 'ab/(cd)'],
    ['\\frac{1}{xy}', '1/(xy)'],
  ];
  for (const [before, after] of cases) {
    assert.equal(tidyForGlasses(before), after, before);
    assert.equal(tidyForGlasses(tidyForGlasses(before)), after, `tidying twice changes nothing: ${before}`);
  }
  const kept = ['It costs $5.', 'and/or', '1/2/2026', 'a/b/c', 'https://example.com/a/b', 'C:\\Users\\name\\notes',
    '\\\\server\\share\\notes', 'Solve 2x = 3, then x = 1.5 fits in the box, at most max.'];
  for (const text of kept) {
    assert.equal(tidyForGlasses(text), text);
    assert.equal(tidyForGlasses(tidyForGlasses(text)), text);
  }
});

test('cleanTranscript drops non-speech markers', () => {
  assert.equal(cleanTranscript(' What is the capital of France?'), 'What is the capital of France?');
  assert.equal(cleanTranscript('[BLANK_AUDIO]'), '');
  assert.equal(cleanTranscript(' (silence) [Music] '), '');
});

test('cleanTranscript drops what Whisper invents for silence', () => {
  for (const t of [' you', 'You.', ' And', 'Thank you.', ' Thanks for watching!']) assert.equal(cleanTranscript(t), '', t);
  assert.equal(cleanTranscript('And you are?'), 'And you are?');
});

test('cleanTranscript drops more stock phrases from noise, and filler said over and over', () => {
  for (const t of ['you you you you', 'Thank you. Thank you.', 'Thank you very much.', 'Thank you so much for watching!', 'Please subscribe to my channel.',
    "I'll see you next time.", 'Bye bye.', '多谢收看', '感谢观看', '谢谢谢谢', '优优独播剧场——YoYo Television Series Exclusive']) assert.equal(cleanTranscript(t), '', t);
  for (const t of ['Thank you, what time is it?', 'See you next time in Paris, how far is it?', 'And you are?', 'How do I unsubscribe?', 'Thank you you']) {
    assert.equal(cleanTranscript(t), t, t);
  }
});

test('cleanTranscript keeps Chinese questions and drops what Whisper invents in Chinese', () => {
  assert.equal(cleanTranscript('法国的首都是哪里?'), '法国的首都是哪里?');
  assert.equal(cleanTranscript(' 今天天气怎么样？ '), '今天天气怎么样？');
  assert.equal(cleanTranscript('你好'), '你好');
  for (const t of ['谢谢观看', '謝謝觀看!', '字幕由Amara.org社区提供', '请不吝点赞 订阅 转发 打赏支持明镜与点点栏目', '(音乐)', '（字幕君）', '嗯。']) assert.equal(cleanTranscript(t), '', t);
});

test('cleanTranscript drops subtitle credit lines but keeps questions about subscribing, subtitles or likes', () => {
  for (const t of ['字幕由Amara.org社区提供', '小编字幕由Amara.org社区提供', '请不吝点赞 订阅 转发 打赏支持明镜与点点栏目', '中文字幕志愿者 李宗盛',
    '明镜需要您的支持 欢迎订阅明镜', '字幕by索兰娅', '點贊、訂閱、轉發', 'Subtitles by the Amara.org community']) assert.equal(cleanTranscript(t), '', t);
  for (const t of ['怎么取消订阅？', '怎么取消订阅Netflix？', '如何给视频加字幕', '點贊是什麼意思', '抖音点赞多少钱', '订阅号和服务号有什么区别',
    '订阅和点赞有什么区别', '明镜高悬是什么意思', '这部电影有中文字幕吗', '字幕组是什么',
    'Which streaming services have subtitles by default?', 'How do I unsubscribe?']) assert.equal(cleanTranscript(t), t, t);
});

test('speechLanguages reads the language setting: English and Mandarin unless told otherwise', () => {
  assert.deepEqual(speechLanguages(''), ['en', 'zh']);
  assert.deepEqual(speechLanguages(undefined), ['en', 'zh']);
  assert.deepEqual(speechLanguages('zh'), ['zh']);
  assert.deepEqual(speechLanguages('EN, zh,fr'), ['en', 'zh', 'fr']);
  assert.deepEqual(speechLanguages('auto'), []);
  assert.throws(() => speechLanguages('english'), /not a language code/);
});

test('likeliest takes the best-scoring of the allowed languages only', () => {
  const scores = { en: 2.5, zh: 7.1, ja: 9.9 };
  assert.equal(likeliest(['en', 'zh'], (c) => scores[c]), 'zh', 'Japanese scores higher but is not allowed');
  assert.equal(likeliest(['en'], (c) => scores[c]), 'en');
  assert.equal(likeliest([], (c) => scores[c]), null);
});

test('forgetAfterMs reads FORGET_AFTER_MIN, and anything that is not minutes means 10', () => {
  assert.equal(forgetAfterMs(''), 600000);
  assert.equal(forgetAfterMs(undefined), 600000);
  assert.equal(forgetAfterMs('ten'), 600000, 'not "never forget"');
  assert.equal(forgetAfterMs('-1'), 600000);
  assert.equal(forgetAfterMs('0.5'), 30000);
  assert.equal(forgetAfterMs('0'), 0);
});

test('the conversation is forgotten when the idle time runs out, not when the next question comes', (t) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  let forgotten = 0;
  const forgetting = makeForgetting(() => { forgotten += 1; });
  forgetting.idle(600000);                                                // an answer has ended
  mock.timers.tick(599999);
  assert.equal(forgotten, 0, 'not before the time');
  mock.timers.tick(1);
  assert.equal(forgotten, 1, 'with no next question');

  forgetting.idle(600000);
  mock.timers.tick(300000);
  forgetting.busy();                                                      // a slow question is being answered
  mock.timers.tick(600000);
  assert.equal(forgotten, 1, 'a question in progress is not cut by an earlier timer');
  forgetting.idle(600000);
  forgetting.stop();                                                      // cleared some other way
  mock.timers.tick(600000);
  assert.equal(forgotten, 1);

  forgetting.idle(1e12);                                                  // a very long setting does not fire at once
  mock.timers.tick(10);
  assert.equal(forgotten, 1);
  forgetting.stop();
});

test('speechModelProblem: a busy huggingface.co is said as that, without its long address', () => {
  const at = 'occurred while trying to load file: "https://huggingface.co/Xenova/whisper-base/resolve/main/onnx/decoder_model_merged_quantized.onnx".';
  for (const why of [`Error (429) ${at}`, `Error (502) ${at}`, `Internal server error error ${at}`, `Service unavailable ${at}`, `Bad gateway error ${at}`, '429 from the server', '503 from the server']) {
    const said = speechModelProblem(why, 'Xenova/whisper-base', { isDefault: true });
    assert.match(said, /did not work: huggingface\.co is too busy right now\. Leave CanUEven open: it tries again in a few minutes/, why);
    assert.doesNotMatch(said, /https?:|onnx|\(\d{3}\)/, why);
  }
  assert.match(speechModelProblem(`Forbidden access to file ${at}`, 'm', { isDefault: true }), /the download was refused/, 'a refusal stays a refusal');
});

test('speechModelProblem says in plain words why the speech model could not be downloaded, and what to do', () => {
  const say = (message, model = 'Xenova/whisper-base') => speechModelProblem(message, model, { isDefault: model === 'Xenova/whisper-base' });
  assert.match(say('fetch failed'), /that did not work: huggingface\.co could not be reached from this computer\. Open any website in your browser\. If none opens, connect to the internet\./);
  assert.match(speechModelProblem('fetch failed', 'm', { offline: true }), /this computer is not connected to any network\. Connect to the internet/);
  assert.match(say('getaddrinfo ENOTFOUND huggingface.co'), /could not be reached/);
  assert.match(speechModelProblem('', 'm', { met: { server: 'huggingface.co', handed: false, kind: 'gone', code: 'UND_ERR_HEADERS_TIMEOUT' } }), /Open any website in your browser/, 'silent: nothing ended the connection');
  assert.match(say('Forbidden access to file: "http://x/Xenova/whisper-base/resolve/main/config.json".'), /the download was refused \(a company network may block it\)/);
  assert.match(say('Could not locate file: "http://x"', 'Xenova/whisper-tiny'), /the speech model named in STT_MODEL \(Xenova\/whisper-tiny\) was not found there\. Check the name in STT_MODEL/);
  assert.doesNotMatch(say('Could not locate file: "http://x"', 'Xenova/whisper-tiny'), /Connect to the internet/, 'a wrong name is not fixed by the internet');
  assert.match(say('ENOSPC: no space left on device, write'), /the disk is full\. Free some space on the disk/);
  assert.match(say("EPERM: operation not permitted, open 'C:\\Users\\sam\\x' EPERM"), /did not let CanUEven save it in its folder\. Move the CanUEven folder .*ask IT whether a security tool stopped it\. Typed/);
  assert.match(say('fetch failed EACCES'), /huggingface\.co could not be reached/, 'a connection that a firewall refused is not about the folder');
  assert.match(say('Something new occurred while trying to load file: "x"'), /did not work: Something new occurred while trying to load file: "x"\./, 'an unknown reason is kept');
  for (const place of ['/Users/sam/CanUEven/bridge/models/a.onnx', 'C:\\Users\\sam\\models\\a.onnx', 'C:/Users/sam/a.onnx', '\\\\server\\sam\\a.onnx', 'file:///home/sam/a.onnx']) {
    const out = say(`Load model from ${place} failed:Protobuf parsing failed.`);
    assert.match(out, /did not work: the speech model could not be opened\./); assert.doesNotMatch(out, /sam/, 'a folder of this computer is not named');
  }
  const long = say('x'.repeat(300) + '\nsecond line');
  assert.ok(long.includes('x'.repeat(160)) && !long.includes('x'.repeat(161)) && !long.includes('second line'), 'kept to one short line');
  assert.match(say('fetch failed'), /\(about 77 MB\)/);
  assert.doesNotMatch(say('fetch failed', 'Xenova/whisper-tiny'), /77 MB/);
  for (const m of ['fetch failed', 'Forbidden access to file: "x"', 'Could not locate file: "x"', 'ENOSPC: no space left',
    '`local_files_only=true` or `env.allowRemoteModels=false` and file was not found locally at "x/config.json".']) {
    const out = say(m);
    assert.doesNotMatch(out, /fetch failed|Settings/);
    assert.match(out, /Typed questions on Try it still work\.$/);
  }
});

test('a file that could not be saved is told in plain words: a full disk, a locked folder, a name taken by a file', () => {
  const folder = '/Users/me/CanUEven/bridge';
  assert.equal(plainSaveError({ code: 'ENOSPC', message: 'ENOSPC: no space left on device, write' }, folder), 'The disk is full. Free some space, then try again.');
  for (const code of ['EACCES', 'EPERM', 'EROFS']) {
    const out = plainSaveError({ code, message: `${code}: operation not permitted, open` }, folder);
    assert.match(out, /did not let CanUEven save in its folder \(\/Users\/me\/CanUEven\/bridge\)\. Move the CanUEven folder into your own user folder \(not Documents or Desktop\)/);
    assert.doesNotMatch(out, new RegExp(code));
  }
  assert.equal(plainSaveError({ code: 'EEXIST', message: 'EEXIST: file already exists, mkdir' }, folder), `CanUEven cannot use ${folder} as its folder, because a file is in the way. Move or rename that file, then start CanUEven again.`);
  assert.equal(plainSaveError(new Error('something else'), folder), 'something else');
  for (const [code, words] of [['EBUSY', /^Another program is using the file\./], ['EDQUOT', /^There is no more room.*Free some space/], ['EIO', /^The file could not be saved \(EIO\)\. Try again\./]]) assert.match(plainSaveError(Object.assign(new Error(`${code}: x, rename '/a' -> '/b'`), { code, syscall: 'rename' }), folder), words);
});

test('a file that holds no bridge key counts as none', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-saved-key-')), file = path.join(dir, 'key'), key = newToken();
  try {
    assert.equal(savedKey(file), '');
    for (const [holds, is] of [[`${key}\n`, key], [`\uFEFF${key}\r\n`, key], [Buffer.alloc(33), ''], ['', ''], ['two\nlines of something', ''], ['<html>', ''], [`${key.slice(0, 20)}\0\0`, '']]) { fs.writeFileSync(file, holds); assert.equal(savedKey(file), is); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a bridge key that another program holds is waited for, and never taken for none', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-held-key-')), file = path.join(dir, 'key'), key = newToken(); fs.writeFileSync(file, `${key}\n`);
  try {
    const atStart = held(t, file, { times: 20, code: 'EBUSY' }); assert.equal(savedKey(file, AT_START), key, 'held for two seconds at the start'); atStart();
    const free = held(t, file); assert.throws(() => savedKey(file), (e) => /cannot be opened: .*Close other programs that use it, then start CanUEven again\.$/.test(e.message) && !e.message.includes(key)); free();
    const soon = held(t, file, { times: 2, code: 'EBUSY' }); assert.equal(savedKey(file), key); soon();
    fs.writeFileSync(file, utf16(`${key}\r\n`)); assert.equal(savedKey(file), key);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a missing speech or Claude part is told with a step a person can take, and Intel Macs are told plainly', () => {
  const intel = Object.assign(new Error("Cannot find module '../bin/napi-v6/darwin/x64/onnxruntime_binding.node'"), { code: 'MODULE_NOT_FOUND' });
  const missing = Object.assign(new Error("Cannot find package '@huggingface/transformers' imported from /x/bridge/server.mjs"), { code: 'ERR_MODULE_NOT_FOUND' });
  const onIntel = speechPartMessage(intel, 'darwin', 'x64');
  assert.match(onIntel, /Intel/);
  assert.match(onIntel, /Typed questions/);
  // an Apple chip, and only the Node.js is one for Intel chips: that can be put right
  const translated = speechPartMessage(intel, 'darwin', 'x64', true);
  assert.match(translated, /this Mac has Apple silicon.*Typed questions.*install the LTS version of Node\.js from https:\/\/nodejs\.org.*delete the folder node_modules.*untick "Open using Rosetta"/);
  assert.doesNotMatch(translated, /on a Mac with an Intel chip|npm install/); assert.equal(speechPartMessage(missing, 'win32', 'x64', true), speechPartMessage(missing, 'win32', 'x64'));
  assert.doesNotMatch(onIntel, /node_modules|STT_URL|STT_CMD/, 'fetching the part again cannot help on an Intel Mac');
  for (const [platform, arch] of [['darwin', 'arm64'], ['win32', 'x64'], ['win32', 'arm64']]) {
    const out = speechPartMessage(missing, platform, arch);
    assert.doesNotMatch(out, /Intel/);
    assert.match(out, /Typed questions on Try it still work\..*delete the folder node_modules inside the bridge folder/);
  }
  // a file that was cut short, or one file that is gone, is repaired by the next start; a program file is not
  const at = '/x/bridge/node_modules/y/';
  for (const e of [new SyntaxError('Unexpected end of input'), new Error(`Cannot find module '${at}dist/a.js' imported from ${at}b.js`), new Error("Cannot find module 'C:\\\\x\\\\a.js'"), new Error("Cannot find module './a.js'")]) {
    for (const out of [speechPartMessage(e, 'win32', 'x64'), claudePartMessage(e)]) {
      assert.match(out, /is damaged\..*close CanUEven and start it again while connected to the internet/);
      assert.doesNotMatch(out, /node_modules/);
    }
  }
  for (const e of [new Error(`Cannot find module '${at}bin/onnxruntime_binding.node'`), new Error('libonnxruntime.so.1: cannot open shared object file'), new Error("Cannot find module '@img/sharp-linux-x64'")]) assert.match(speechPartMessage(e, 'linux', 'x64'), /delete the folder node_modules/);
  const claude = claudePartMessage();
  assert.match(claude, /Choose another model service in Settings/);
  for (const out of [onIntel, speechPartMessage(missing, 'darwin', 'arm64'), claude]) assert.doesNotMatch(out, /npm install/);
  // No message thrown to the person tells them to run a command they may not know how to run.
  for (const file of ['server.mjs', 'providers.mjs']) {
    assert.doesNotMatch(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), /Run \\?"npm install/, file);
  }
});

test('speech-to-text failures are told in plain words, never with the recording\'s path', () => {
  const timeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  assert.match(sttServerError(timeout, 'http://127.0.0.1:9000/v1'), /^The speech-to-text server took more than a minute\. Try a shorter question/);
  assert.equal(sttServerError(new TypeError('fetch failed'), 'http://127.0.0.1:9000/v1'), "Can't reach the speech-to-text server at http://127.0.0.1:9000/v1.");
  const path = '/home/me/CanUEven/bridge/.local/tmp/g2-0123456789abcdef.wav';
  const errors = {
    missing: Object.assign(new Error(`spawn nosuchwhisper ENOENT`), { code: 'ENOENT', path: 'nosuchwhisper', spawnargs: [path] }),
    slow: Object.assign(new Error(`Command failed: sleep 5 ${path}`), { killed: true, signal: 'SIGTERM', code: null }),
    failing: Object.assign(new Error(`Command failed: false ${path}`), { code: 1, killed: false, signal: null }),
    stopped: Object.assign(new Error(`Command failed: whisper ${path}`), { code: null, killed: false, signal: 'SIGKILL' }),
    unstartable: Object.assign(new Error(`spawn ${path} EACCES`), { code: 'EACCES' }),
    talkative: Object.assign(new Error('stdout maxBuffer length exceeded'), { code: 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER', cmd: `whisper ${path}` }),
  };
  assert.match(sttCommandError(errors.missing), /^The speech-to-text command in STT_CMD was not found on this computer\./);
  assert.equal(sttCommandError(errors.slow), 'The speech-to-text command took longer than a minute.');
  assert.equal(sttCommandError(errors.failing), 'The speech-to-text command failed (exit code 1).');
  assert.equal(sttCommandError(errors.stopped), 'The speech-to-text command stopped before it finished.');
  assert.match(sttCommandError(errors.unstartable), /could not be started\. Check STT_CMD/);
  assert.match(sttCommandError(errors.talkative), /^The speech-to-text command printed far more than a transcript\./);
  for (const e of Object.values(errors)) assert.doesNotMatch(sttCommandError(e), /g2-|\.wav|\.local|Command failed|spawn/);
  assert.equal(isBatchFile('C:\\tools\\whisper.bat', 'win32'), true);
  assert.equal(isBatchFile('C:\\tools\\Whisper.CMD', 'win32'), true);
  assert.equal(isBatchFile('C:\\tools\\whisper-cli.exe', 'win32'), false);
  assert.equal(isBatchFile('/opt/tools/whisper.bat', 'darwin'), false, 'only Windows needs its command window for these');
  assert.equal(isBatchFile('', 'win32'), false);
});

test('retryLater remembers a failed download for a while, in memory only', () => {
  let t = 1000;
  const r = retryLater({ waitMs: 300000, now: () => t });
  const e = new Error('no');
  assert.equal(r.blocked('m'), null);
  r.failed('m', e);
  assert.equal(r.blocked('m'), e);
  assert.equal(r.blocked('other'), null, 'another model is not held back');
  t += 299999;
  assert.equal(r.blocked('m'), e);
  t += 1;
  assert.equal(r.blocked('m'), null, 'after the wait it may be tried again');
  r.failed('m', e);
  assert.equal(r.last('m'), e, 'why it failed is known until something works');
  r.clear('m');
  assert.equal(r.blocked('m'), null); assert.equal(r.last('m'), null);
  // a network that said no is not asked again by itself, however long it takes
  const no = Object.assign(new Error('no'), { refused: true });
  r.failed('m', no); t += 1e10;
  assert.equal(r.blocked('m'), no);
  r.clear('m');
  assert.equal(r.blocked('m'), null, 'only when somebody asks for it');
});

test('retryLater tries again by itself, each time after a longer pause, and never after a no', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const tried = [], r = retryLater({ waitMs: 300000, again: (name) => tried.push(name) }), after = (minutes) => { t.mock.timers.tick(minutes * 60000 + 1000); return tried.splice(0).length; };
  for (const minutes of [5, 10, 20, 40, 60, 60]) {
    r.failed('m', new Error('fetch failed'));
    t.mock.timers.tick(minutes * 60000 - 1000); assert.equal(tried.length, 0, `not before ${minutes} minutes`);
    t.mock.timers.tick(1000); assert.equal(after(0), 1);
  }
  r.failed('m', new Error('fetch failed')); r.clear('m'); assert.equal(after(120), 0, 'it is here');
  for (const why of ['refused', 'notOpened']) { r.failed('m', Object.assign(new Error('no'), { [why]: true })); assert.equal(after(120), 0, why); r.clear('m'); }
});

test('a refused download: who said no, what to do, and nothing about trying again by itself', () => {
  for (const [why, kind] of [['Forbidden access to file: "x"', ''], ['Unauthorized access to file: "x"', ''], ['403 from the server', ''], ['407 from the server', ''], ['fetch failed', 'refused']]) {
    assert.equal(isRefusal(why, kind), true, why);
    const said = speechModelProblem(why, 'm', { isDefault: true, proxyKind: kind });
    assert.match(said, /Once it is allowed, start CanUEven again\./, why); assert.doesNotMatch(said, /tries again|Connect to the internet/, why);
  }
  for (const [why, kind] of [['fetch failed', ''], ['fetch failed', 'silent'], ['ENOSPC', ''], ['a web page arrived', ''], ['Error (429) occurred', ''], ['503 from the server', ''], ['Could not locate file', '']]) assert.equal(isRefusal(why, kind), false, why);
});

test('oneAtATime runs tasks strictly in order, and a failed one does not hold up the next', async () => {
  const inTurn = oneAtATime();
  const steps = [];
  let releaseFirst;
  const first = inTurn(() => new Promise((resolve) => { steps.push('first starts'); releaseFirst = resolve; }));
  const second = inTurn(async () => { steps.push('second starts'); return 2; });
  await sleep(10);
  assert.deepEqual(steps, ['first starts'], 'the second waits for the first');
  releaseFirst(1);
  assert.equal(await first, 1);
  assert.equal(await second, 2);
  assert.deepEqual(steps, ['first starts', 'second starts']);

  const failed = inTurn(async () => { throw new Error('no'); });
  const after = inTurn(async () => 'next');
  await assert.rejects(failed, /no/, 'the caller of a failed task hears of it');
  assert.equal(await after, 'next');
});

test('oneAtATime does not keep the last answer in memory once it is handed over', async (t) => {
  let gc;
  try { v8.setFlagsFromString('--expose-gc'); gc = vm.runInNewContext('gc'); } catch { /* not available */ }
  if (typeof gc !== 'function') { t.skip('garbage collection cannot be started here'); return; }
  const inTurn = oneAtATime();
  let ref;
  await (async () => {
    const reply = { reply: 'the last answer' };
    ref = new WeakRef(reply);
    assert.equal(await inTurn(async () => reply), reply);
  })();
  for (let i = 0; i < 5 && ref.deref() !== undefined; i++) { await sleep(10); gc(); }
  assert.equal(ref.deref(), undefined, 'the queue let go of the answer');
});

test('hasSpeech tells speech from silence and steady noise', () => {
  const make = (secs, fn) => { const b = Buffer.alloc(32000 * secs); for (let i = 0; i < 16000 * secs; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(fn(i) * 32767))), i * 2); return b; };
  let seed = 7; const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
  assert.equal(hasSpeech(Buffer.alloc(32000 * 5)).speech, false, 'silence');
  assert.equal(hasSpeech(make(5, () => noise() * 0.03)).speech, false, 'steady hiss');
  assert.equal(hasSpeech(make(5, () => noise() * 0.3)).speech, false, 'steady loud noise');
  assert.equal(hasSpeech(Buffer.alloc(3200)).speech, false, 'too short');
  // bursts of sound with gaps, like words: half a second on, half a second off, over quiet hiss
  const wordy = make(4, (i) => noise() * 0.004 + (Math.floor(i / 8000) % 2 ? 0 : Math.sin(i / 6) * 0.2));
  const r = hasSpeech(wordy);
  assert.equal(r.speech, true, 'speech-like');
  assert.equal(r.seconds, 4);
  // one word, and then nobody taps: the microphone stays on for its 30 seconds
  assert.equal(hasSpeech(make(30, (i) => noise() * 0.004 + (i > 16000 && i < 28000 ? Math.sin(i / 6) * 0.2 : 0))).speech, true, 'one word in half a minute');
  assert.equal(hasSpeech(make(30, (i) => noise() * 0.004 + (i > 16000 && i < 17000 ? Math.sin(i / 6) * 0.2 : 0))).speech, false, 'a click in half a minute');
  assert.equal(hasSpeech(make(30, () => noise() * 0.03)).speech, false, 'half a minute of hiss');
});

test('pcmStats and wavFromPcm', () => {
  const silent = Buffer.alloc(32000);
  assert.deepEqual(pcmStats(silent), { seconds: 1, rms: 0 });
  const loud = Buffer.alloc(32000);
  for (let i = 0; i < 16000; i++) loud.writeInt16LE(Math.round(Math.sin(i / 5) * 8000), i * 2);
  assert.ok(pcmStats(loud).rms > 0.1);
  const wav = wavFromPcm(loud);
  assert.equal(wav.length, 32044);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.readUInt32LE(24), 16000);
  assert.equal(wav.readUInt32LE(40), 32000);
});

test('splitReply separates thinking from the answer, also while the reply is still arriving', () => {
  assert.deepEqual(splitReply('<think>hmm</think>Paris.'), { thinking: 'hmm', answer: 'Paris.' });
  assert.deepEqual(splitReply('Paris.', 'from the separate field'), { thinking: 'from the separate field', answer: 'Paris.' });
  assert.deepEqual(splitReply('<think>still going'), { thinking: 'still going', answer: '' });
  assert.deepEqual(splitReply('2 < 3 is true'), { thinking: '', answer: '2 < 3 is true' });
  // a tag cut in half by the stream must not flash on the display
  assert.deepEqual(splitReply('<think>abc</thi', '', { partial: true }), { thinking: 'abc', answer: '' });
  assert.deepEqual(splitReply('Paris is <th', '', { partial: true }), { thinking: '', answer: 'Paris is' });
});

test('readChatStream follows a streamed reply: thinking first, then the answer', async () => {
  const sse = (delta) => `data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`;
  const text = sse({ role: 'assistant', reasoning_content: 'The user' }) + sse({ reasoning_content: ' asks.' })
    + sse({ content: 'Par' }) + sse({ content: 'is.' }) + sse({}) + 'data: [DONE]\n\n';
  const bytes = Buffer.from(text);
  async function* body() { for (let i = 0; i < bytes.length; i += 7) yield bytes.subarray(i, i + 7); }   // lines cut mid-way
  const seen = [];
  const message = await readChatStream(body(), (p) => seen.push(p));
  assert.deepEqual(seen, [
    { thinking: 'The user', answer: '' }, { thinking: 'The user asks.', answer: '' },
    { thinking: 'The user asks.', answer: 'Par' }, { thinking: 'The user asks.', answer: 'Paris.' },
  ]);
  assert.equal(cleanReply(message), 'Paris.');
  assert.equal('stopped' in message, false, 'a reply that ended by itself is not marked as cut off');
});

// What fetch can do in Node.js 20, and 22 before 22.23.4, when a request is stopped after its reply has arrived: the
// next read is never answered. The stand-in does that in every Node.js, so the check holds on all of them.
test('a stopped request ends the reading of its reply, also when the reply itself never says so', async () => {
  const silent = (text) => new ReadableStream({ start(c) { c.enqueue(Buffer.from(text)); } });
  const inTime = async (p) => { let t; try { return await Promise.race([p, new Promise((_, no) => { t = setTimeout(no, 5000, new Error('the reading never ended')); })]); } finally { clearTimeout(t); } };
  for (const read of [
    (body, stop) => readChatStream(body, () => stop.abort(), stop.signal),
    (body, stop) => readToolStream(body, { onProgress: () => stop.abort(), signal: stop.signal }),
  ]) {
    const stop = new AbortController(), text = `data: ${JSON.stringify({ choices: [{ delta: { content: 'Paris.' } }], type: 'message.delta', content: 'Paris.' })}\n\n`;
    await assert.rejects(inTime(read(silent(text), stop)), { name: 'AbortError' });
    const later = new AbortController();                                  // stopped from outside, while the next piece is waited for
    setTimeout(() => later.abort(), 20);
    await assert.rejects(inTime(read(silent(': nothing yet\n'), later)), { name: 'AbortError' });
  }
});

test('readChatStream marks a reply cut off by the length limit, and throws an error sent in the middle', async () => {
  const sse = (obj) => `data: ${JSON.stringify(obj)}\n\n`;
  async function* body(text) { yield Buffer.from(text); }
  const cut = await readChatStream(body(sse({ choices: [{ delta: { content: 'The capital of France is' } }] })
    + sse({ choices: [{ delta: {}, finish_reason: 'length' }] }) + 'data: [DONE]\n\n'));
  assert.equal(cut.content, 'The capital of France is');
  assert.equal(cut.stopped, 'length');
  const ended = await readChatStream(body(sse({ choices: [{ delta: { content: 'Paris.' }, finish_reason: 'stop' }] })));
  assert.equal('stopped' in ended, false);

  const broken = sse({ choices: [{ delta: { content: 'The cap' } }] }) + sse({ error: { message: 'out of\n memory' } });
  await assert.rejects(readChatStream(body(broken)), (e) => { assert.equal(e.said, 'out of memory'); return true; });
  await assert.rejects(readChatStream(body(sse({ error: 'Model crashed' }))), /Model crashed/);
  await assert.rejects(readChatStream(body(`event: error\ndata: ${JSON.stringify({ message: 'overloaded' })}\n\n`)), /overloaded/);
});

test('the QR code reads back as exactly the address it was given', async (t) => {
  let jsQR;
  try { jsQR = (await import('jsqr')).default; } catch { return t.skip('jsqr is not installed (npm install without --omit=dev)'); }
  jsQR = jsQR.default ?? jsQR;
  const url = 'http://192.168.1.23:8787/k/AbCdEfGhIjKlMnOpQrStUvWxYz012345/';
  // Paint the terminal drawing into pixels and read it with an independent QR reader.
  const rows = [];
  for (const line of qrTerminal(url, { color: false }).split('\n')) {
    rows.push([...line].map((ch) => ch === '█' || ch === '▀'));     // upper half of the line
    rows.push([...line].map((ch) => ch === '█' || ch === '▄'));     // lower half
  }
  const scale = 4, w = rows[0].length * scale, h = rows.length * scale, px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = rows[Math.floor(y / scale)][Math.floor(x / scale)] ? 0 : 255;
    px.set([v, v, v, 255], (y * w + x) * 4);
  }
  assert.equal(jsQR(px, w, h)?.data, url);

  const svg = qrSvg(url);
  assert.match(svg, /^<svg [^>]*viewBox="0 0 (\d+) \1"/);
  assert.equal(Number(svg.match(/viewBox="0 0 (\d+)/)[1]), rows[0].length, 'the image and the terminal drawing are the same size');
  // Home reads the number of squares from the picture's own size (panel.js, codeFits)
  assert.match(svg, new RegExp(` width="${rows[0].length * 10}" height="${rows[0].length * 10}" `));
  assert.ok(!svg.includes('192.168'), 'the address is in the pattern, not in readable text');
  assert.match(qrTerminal(url), /\x1b\[30;107m/, 'drawn black on white whatever the window colours are');
});

test("the web browser is opened without CanUEven's keys or the bridge key", { skip: process.platform === 'win32' && 'the stand-in for the browser opener is a shell script' }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-open-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const log = path.join(dir, 'env.json');
  for (const name of ['xdg-open', 'open']) {                               // write down the names it was given
    fs.writeFileSync(path.join(dir, name), `#!/bin/sh\n"${process.execPath}" -e 'require("fs").writeFileSync(process.argv[1], JSON.stringify(Object.keys(process.env)))' "${log}"\n`, { mode: 0o755 });
  }
  // As in a start window: openInBrowser only opens the browser for a person at a terminal.
  const r = spawnSync(process.execPath, ['--input-type=module', '-e',
    `process.stdout.isTTY = true; const { openInBrowser } = await import(${JSON.stringify(pathToFileURL(fileURLToPath(new URL('../lib.mjs', import.meta.url))).href)}); openInBrowser('http://localhost:18998/k/x/panel');`], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, DISPLAY: ':0', OPEN_BROWSER: '', BRIDGE_TOKEN: 'made-up-bridge-key', LLM_API_KEY: 'made-up-1', OPENAI_API_KEY: 'made-up-2', ANTHROPIC_API_KEY: 'made-up-3', STT_API_KEY: 'made-up-4', OPEN_TEST_NOTE: 'kept' },
  });
  assert.equal(r.status, 0, r.stderr);
  let names = null;                                                        // the opener runs on its own
  for (let i = 0; i < 100 && !names; i++) {
    try { names = JSON.parse(fs.readFileSync(log, 'utf8')); } catch { await sleep(50); }
  }
  assert.ok(names, 'the stand-in for the browser opener was started');
  assert.ok(names.includes('OPEN_TEST_NOTE'), 'the rest of the environment is still passed on');
  for (const secret of ['BRIDGE_TOKEN', 'LLM_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'STT_API_KEY']) assert.ok(!names.includes(secret), secret);
});

test('the web browser counts as opened only where the person sees it; it is asked everywhere, as before', { skip: process.platform === 'win32' && 'the stand-in for the browser opener is a shell script' }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-seen-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const empty = path.join(dir, 'empty'); fs.mkdirSync(empty);
  for (const name of ['xdg-open', 'open']) fs.writeFileSync(path.join(dir, name), '#!/bin/sh\n: > "$ASKED"\n', { mode: 0o755 });
  const opened = (name, more) => {
    const env = { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, ASKED: path.join(dir, name), OPEN_BROWSER: '' };
    for (const n of ['DISPLAY', 'WAYLAND_DISPLAY', 'BROWSER', 'SSH_CONNECTION']) delete env[n];
    const r = spawnSync(process.execPath, ['--input-type=module', '-e',
      `process.stdout.isTTY = true; const { openInBrowser } = await import(${JSON.stringify(new URL('../lib.mjs', import.meta.url).href)}); process.stdout.write(String(openInBrowser('http://localhost:18998/k/x/panel')));`], { encoding: 'utf8', env: { ...env, ...more } });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const asked = async (name) => { for (let i = 0; i < 200 && !fs.existsSync(path.join(dir, name)); i++) await sleep(50); return fs.existsSync(path.join(dir, name)); };
  assert.equal(opened('desktop', { DISPLAY: ':0' }), 'true'); assert.ok(await asked('desktop'));
  // Over SSH the screen would open on the other computer: the person needs the whole text and the phone's code.
  assert.equal(opened('ssh', { DISPLAY: ':0', SSH_CONNECTION: '192.0.2.1 50000 192.0.2.2 22' }), 'false'); assert.ok(await asked('ssh'));
  if (process.platform === 'linux') { assert.equal(opened('bare', {}), 'false'); assert.ok(await asked('bare'), 'Linux inside Windows can open a browser without a desktop of its own'); }
  assert.equal(opened('none', { DISPLAY: ':0', PATH: empty }), 'false', 'nothing to open it with');
});

const WIFI = '255.255.255.0', ONE = '255.255.255.255', NO_MAC = '00:00:00:00:00:00';
const adapter = (name, address, netmask = WIFI, mac = 'a4:00:00:00:00:01') => ({ name, address, netmask, mac });
// made-up computers: [what it is, its connections as the system lists them, the default one, the order for the phone]
const COMPUTERS = [
  ['Windows, Wi-Fi with WSL and VMware', [adapter('vEthernet (WSL (Hyper-V firewall))', '172.28.0.1', '255.255.240.0'), adapter('VMware Network Adapter VMnet8', '192.168.88.1'), adapter('Ethernet 2', '169.254.7.7', '255.255.0.0'), adapter('Wi-Fi', '192.168.1.20')], '192.168.1.20', ['Wi-Fi', 'vEthernet (WSL (Hyper-V firewall))', 'VMware Network Adapter VMnet8', 'Ethernet 2']],
  ['Windows, a work VPN as the default', [adapter('Ethernet 5', '10.20.30.40', ONE), adapter('VirtualBox Host-Only Network', '192.168.56.1'), adapter('Wi-Fi', '192.168.1.20')], '10.20.30.40', ['Wi-Fi', 'Ethernet 5', 'VirtualBox Host-Only Network']],
  ['Windows, Hyper-V has taken over the network card', [adapter('vEthernet (Default Switch)', '172.20.0.1'), adapter('vEthernet (Office)', '192.168.1.20')], '192.168.1.20', ['vEthernet (Office)', 'vEthernet (Default Switch)']],
  ['Windows, cable and Wi-Fi with Tailscale', [adapter('Tailscale', '100.101.1.2', ONE), adapter('Wi-Fi', '192.168.1.20'), adapter('Ethernet', '192.168.1.21')], '192.168.1.21', ['Ethernet', 'Wi-Fi', 'Tailscale']],
  ['Mac, a work VPN beside Tailscale', [adapter('utun4', '10.20.30.40', ONE, NO_MAC), adapter('utun5', '100.101.1.2', ONE, NO_MAC), adapter('bridge100', '192.168.64.1'), adapter('en0', '192.168.1.20')], '10.20.30.40', ['en0', 'utun5', 'utun4', 'bridge100']],
  ['Mac, Tailscale with an exit node', [adapter('utun5', '100.101.1.2', ONE, NO_MAC), adapter('en0', '192.168.1.20')], '100.101.1.2', ['en0', 'utun5']],
  ['Mac, a hotspot that hands out the range Tailscale uses', [adapter('en0', '100.72.10.5')], '100.72.10.5', ['en0']],
  ['Linux, GlobalProtect and Docker', [adapter('gpd0', '10.20.30.40', ONE, NO_MAC), adapter('docker0', '172.17.0.1', '255.255.0.0'), adapter('br-1a2b3c', '172.18.0.1', '255.255.0.0'), adapter('wlan0', '192.168.1.20')], '10.20.30.40', ['wlan0', 'gpd0', 'docker0', 'br-1a2b3c']],
  ['Linux, WireGuard, ZeroTier and OpenVPN', [adapter('tun0', '10.9.0.2', WIFI, NO_MAC), adapter('ztabc123', '10.147.17.5'), adapter('wg0', '10.8.0.1', WIFI, NO_MAC), adapter('eth0', '192.168.1.20')], '192.168.1.20', ['eth0', 'ztabc123', 'wg0', 'tun0']],
  ['a VPN with an address like those of Tailscale', [adapter('gpd0', '100.72.10.5', ONE, NO_MAC), adapter('ztun0', '100.64.0.9', ONE, NO_MAC), adapter('wlan0', '192.168.1.20')], '100.72.10.5', ['wlan0', 'gpd0', 'ztun0']],
  ['Linux, a mobile network card', [adapter('wwan0', '10.133.7.9', '255.255.255.252', NO_MAC), adapter('eth0', '192.168.1.20')], '10.133.7.9', ['eth0', 'wwan0']],
  ['only a VPN', [adapter('cscotun0', '10.20.30.40', ONE, NO_MAC)], '10.20.30.40', ['cscotun0']],
  ['only a virtual adapter', [adapter('docker0', '172.17.0.1')], null, ['docker0']],
  ['no network', [], null, []],
];
const ownVpn = (name) => /Tailscale|utun5|^zta|^wg/.test(name), notForPhone = (name) => /VMware|VirtualBox|WSL|Default Switch|Ethernet 5|utun4|bridge100|gpd|docker|br-|tun0|wwan/.test(name);

test('the connections: those a phone most likely reaches come first, and none is dropped', async () => {
  for (const [what, list, usual, order] of COMPUTERS) {
    const sorted = sortWays(list, usual);
    assert.deepEqual(sorted.map((a) => a.name), order, what);
    const ways = await phoneTargets({ port: 1, token: 'K', mine: list, usual });
    assert.deepEqual(ways.map((w) => w.label), sorted.map(({ name, address }) => `${notForPhone(name) ? 'Another connection, probably not for the phone' : ownVpn(name) ? 'From anywhere, with the VPN on' : 'Same Wi-Fi'}: ${address} (${name})`), what);
  }
  const real = await defaultRouteAddress(); assert.ok(real === null || lanAddresses().includes(real));
  const twice = [adapter('eth0', '10.0.0.5'), adapter('eth1', '10.0.0.5')]; assert.equal((await phoneTargets({ port: 1, token: 'K', mine: twice, usual: null })).length, 1, 'one address is one way');
});

test('the new order and the new labels leave alone what counts as encrypted', async () => {
  for (const [what, list, usual] of COMPUTERS) {
    const ways = await phoneTargets({ port: 1, token: 'K', mine: list, usual });
    for (const { name, address } of list) assert.equal(ways.find((w) => w.url === `http://${address}:1/k/K/`).kind, /tailscale|zerotier|wireguard|^(wg|tun|utun|zt)\d*/i.test(name) ? 'vpn' : 'wifi', `${what}: ${name}`);
    assert.ok(!onlyEncrypted(ways, true).some((w) => /gpd0|cscotun0|Ethernet 5/.test(w.label)), 'a work VPN with a name nobody knows is not offered with Work IQ on');
    assert.deepEqual(ways.filter((w) => w.otherVpn).map((w) => /\((.*)\)$/.exec(w.label)[1]).sort(), list.map((a) => a.name).filter((n) => /Ethernet 5|utun4|gpd|cscotun|tun0/.test(n)).sort(), what);
  }
});

// What adapters are really called on GitHub's machines: names and kinds, no addresses. Nothing is printed elsewhere.
test('the names of the connections of this machine', { skip: !process.env.GITHUB_ACTIONS && "only on GitHub's machines" }, async (t) => {
  for (const a of sortWays(lanInterfaces(), await defaultRouteAddress())) t.diagnostic(`${process.platform}: "${a.name}" is ${a.sort}`);
});

test('cameOverVpn needs the phone itself on the VPN, not on the same Wi-Fi as this PC', () => {
  const interfaces = [
    { name: 'en0', address: '192.168.1.10', netmask: '255.255.255.0' },
    { name: 'tailscale0', address: '100.101.1.2', netmask: '255.255.255.255' },
    { name: 'wg0', address: '10.8.0.1', netmask: '255.255.255.255' },
  ];
  const came = (local, remote) => cameOverVpn({ local, remote, interfaces });
  assert.equal(came('100.101.1.2', '100.90.3.4'), true);                  // a Tailscale phone
  assert.equal(came('::ffff:100.101.1.2', '::ffff:100.90.3.4'), true);
  // A device on the same Wi-Fi can send to the VPN address through the Wi-Fi card on a Mac
  // or Linux computer: the address it was sent to is the VPN's, but the trip was not encrypted.
  assert.equal(came('100.101.1.2', '192.168.1.50'), false);
  assert.equal(came('100.101.1.2', '::ffff:192.168.1.50'), false);
  assert.equal(came('100.101.1.2', '172.16.4.4'), false);                 // not a Tailscale address at all
  assert.equal(came('10.8.0.1', '10.8.0.7'), true);                       // WireGuard with a /32 address
  assert.equal(came('10.8.0.1', '192.168.1.77'), false);
  assert.equal(came('192.168.1.10', '192.168.1.50'), false);              // plain Wi-Fi
  assert.equal(came('100.101.1.2', 'fd7a:115c:a1e0::1'), false);
  assert.equal(came('10.9.9.9', '10.8.0.7'), false);                      // not an address of this PC
  assert.equal(cameOverVpn({ local: undefined, remote: undefined, interfaces }), false);
  // A WireGuard network inside a wider home network: its own senders are answered through the
  // VPN, the rest of the home network is not.
  const wide = [{ name: 'eth0', address: '10.0.0.5', netmask: '255.0.0.0' }, { name: 'wg0', address: '10.8.0.1', netmask: '255.255.255.0' }];
  assert.equal(cameOverVpn({ local: '10.8.0.1', remote: '10.8.0.9', interfaces: wide }), true);
  assert.equal(cameOverVpn({ local: '10.8.0.1', remote: '10.9.0.9', interfaces: wide }), false);
  // and the other way round: a home network inside a wider WireGuard network wins
  const narrow = [{ name: 'eth0', address: '10.8.0.5', netmask: '255.255.255.0' }, { name: 'wg0', address: '10.0.0.1', netmask: '255.0.0.0' }];
  assert.equal(cameOverVpn({ local: '10.0.0.1', remote: '10.8.0.9', interfaces: narrow }), false);
  assert.equal(cameOverVpn({ local: '10.0.0.1', remote: '10.9.0.9', interfaces: narrow }), true);
});

test('phoneTargets lists the ways to reach this PC, with the key in each address', async () => {
  assert.equal(isVpnAddress('100.101.102.103', 'Tailscale'), true);      // Tailscale on Windows
  assert.equal(isVpnAddress('100.101.102.103', 'tailscale0'), true);     // on Linux
  assert.equal(isVpnAddress('100.101.102.103', 'utun4'), true);          // on a Mac
  // Some hotspots and guest networks hand out the same 100.64.0.0/10 range on plain
  // Wi-Fi or Ethernet: the address alone does not make a connection encrypted.
  assert.equal(isVpnAddress('100.72.10.5', 'en0'), false);
  assert.equal(isVpnAddress('100.72.10.5', 'Wi-Fi'), false);
  assert.equal(isVpnAddress('100.72.10.5', 'Ethernet'), false);
  assert.equal(isVpnAddress('100.101.102.103'), false);
  assert.equal(isVpnAddress('100.63.0.1'), false);
  assert.equal(isVpnAddress('192.168.1.7', 'Wi-Fi'), false);
  assert.equal(isVpnAddress('10.147.17.5', 'ZeroTier One [abc]'), true);
  const list = await phoneTargets({ port: 8787, token: 'KEY', remoteUrl: 'https://pc.tail1234.ts.net' });
  assert.deepEqual(list[0], { kind: 'remote', label: 'From anywhere: pc.tail1234.ts.net', url: 'https://pc.tail1234.ts.net/k/KEY/', step: list[0].step });
  for (const t of list.slice(1)) { assert.match(t.url, /^http:\/\/\d+\.\d+\.\d+\.\d+:8787\/k\/KEY\/$/); assert.ok(['wifi', 'vpn'].includes(t.kind)); }
  assert.equal(list.length - 1, lanAddresses().length);
});

test('with Work IQ on, only the encrypted ways are offered: the VPN and an https address', () => {
  const list = [
    { kind: 'remote', url: 'https://pc.tail1234.ts.net/k/KEY/' }, { kind: 'remote', url: 'http://pc.example:8787/k/KEY/' },
    { kind: 'wifi', url: 'http://192.168.1.7:8787/k/KEY/' }, { kind: 'vpn', url: 'http://100.101.102.103:8787/k/KEY/' },
  ];
  assert.deepEqual(onlyEncrypted(list, true).map((t) => t.url), ['https://pc.tail1234.ts.net/k/KEY/', 'http://100.101.102.103:8787/k/KEY/']);
  assert.deepEqual(onlyEncrypted(list, false), list);
});

test('HOST set to this computer only leaves just the address away from the Wi-Fi', () => {
  for (const h of ['127.0.0.1', '127.0.0.2', '::1', '[::1]', 'localhost', 'LOCALHOST', 'LocalHost']) assert.equal(isLocalOnlyHost(h), true, h);
  for (const h of ['0.0.0.0', '::', '192.168.1.7', '100.101.102.103', 'my-pc', '127.example.com', '', undefined]) assert.equal(isLocalOnlyHost(h), false, String(h));
  const list = [
    { kind: 'remote', url: 'https://pc.tail1234.ts.net/k/KEY/' }, { kind: 'wifi', url: 'http://192.168.1.7:8787/k/KEY/' },
    { kind: 'vpn', url: 'http://100.101.102.103:8787/k/KEY/' },
  ];
  assert.deepEqual(onlyFromAnywhere(list, true).map((t) => t.url), ['https://pc.tail1234.ts.net/k/KEY/']);
  assert.deepEqual(onlyFromAnywhere(list, false), list);
});

test('"npm run url" with Work IQ on lists no Wi-Fi address, and says why when nothing is left', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-tools-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const run = (env) => spawnSync(process.execPath, [fileURLToPath(new URL('../tools.mjs', import.meta.url)), 'url'], {
    encoding: 'utf8', env: { ...process.env, WORK_IQ: '', REMOTE_URL: '', DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), BRIDGE_TOKEN: 'MADEUPKEY', PORT: '18999', ...env },
  });
  const wifi = lanInterfaces().filter((a) => !isVpnAddress(a.address, a.name)).map((a) => `http://${a.address}:18999/`);
  const on = run({ WORK_IQ: '1' });
  for (const w of wifi) assert.ok(!on.stdout.includes(w), `with Work IQ on, ${w} is not offered`);
  if (!on.stdout.trim()) { assert.equal(on.status, 1); assert.match(on.stderr, /Work IQ is on, so the phone can only use an encrypted connection/); }
  const withHttps = run({ WORK_IQ: '1', REMOTE_URL: 'https://pc.tail1234.ts.net' });
  assert.equal(withHttps.status, 0);
  assert.match(withHttps.stdout, /^1\. From anywhere: pc\.tail1234\.ts\.net\n {3}https:\/\/pc\.tail1234\.ts\.net\/k\/MADEUPKEY\/$/m);
  for (const w of wifi) assert.ok(!withHttps.stdout.includes(w));
  const plain = run({ WORK_IQ: '1', REMOTE_URL: 'http://pc.example:8787' });
  assert.ok(!plain.stdout.includes('http://pc.example'), 'an http address is not offered with Work IQ on');
  const off = run({ REMOTE_URL: 'http://pc.example:8787' });
  assert.equal(off.status, 0);
  assert.match(off.stdout, /http:\/\/pc\.example:8787\/k\/MADEUPKEY\//);
  for (const w of wifi) assert.ok(off.stdout.includes(w), `with Work IQ off, ${w} is offered`);
});

test('"npm run url" with HOST set to this computer only lists no Wi-Fi address, and says why', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-tools-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const run = (env) => spawnSync(process.execPath, [fileURLToPath(new URL('../tools.mjs', import.meta.url)), 'url'], {
    encoding: 'utf8', env: { ...process.env, WORK_IQ: '', REMOTE_URL: '', HOST: '', DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), BRIDGE_TOKEN: 'MADEUPKEY', PORT: '18999', ...env },
  });
  const local = run({ HOST: '127.0.0.1' });
  assert.equal(local.status, 1);
  assert.equal(local.stdout, '', 'no address is offered');
  assert.match(local.stderr, /CanUEven listens only to this computer \(HOST in the settings file\), so the phone cannot reach it over Wi-Fi/);
  assert.match(local.stderr, /take the HOST line out of the settings file/);
  assert.doesNotMatch(local.stderr, /no network connection/);
  const withRemote = run({ HOST: 'localhost', REMOTE_URL: 'https://pc.tail1234.ts.net' });
  assert.equal(withRemote.status, 0);
  assert.equal(withRemote.stdout, '1. From anywhere: pc.tail1234.ts.net\n   https://pc.tail1234.ts.net/k/MADEUPKEY/\n', 'only the address away from the Wi-Fi');
  // The setting is read from the settings file, as the bridge reads it.
  fs.writeFileSync(path.join(dir, 'settings.env'), 'HOST=[::1]\n');
  const fromFile = spawnSync(process.execPath, [fileURLToPath(new URL('../tools.mjs', import.meta.url)), 'url'], {
    encoding: 'utf8', env: Object.fromEntries(Object.entries({ ...process.env, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), BRIDGE_TOKEN: 'MADEUPKEY', PORT: '18999' }).filter(([k]) => !['HOST', 'WORK_IQ', 'REMOTE_URL'].includes(k))),
  });
  assert.equal(fromFile.status, 1);
  assert.match(fromFile.stderr, /CanUEven listens only to this computer/);
});
