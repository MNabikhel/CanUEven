// What a person reads on the computer's screens and on the phone page: nothing of the screen Apps or the phone
// page is without its Chinese words, every app that came with CanUEven has its picture, and what is offered fits
// what is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { ZH, FORMS, inWords } from '../panel/words.js';
import * as screens from '../panel/screens.js';
import { ZH as privacy, privacyOf } from '../glasses/privacy.js';
import * as phone from '../glasses/phone.js';
import { wordsIn, inPlace } from '../glasses/language.js';
import * as setup from '../panel/setup.js';
import { modelLabel } from '../panel/model.js';
import { FIRST, SAYINGS } from '../glasses/sayings.js';
import { paint, WIDTH, HEIGHT } from '../glasses/paint.js';
import { traditional } from '../glasses/traditional.js';
import { screenConvert, simplifiedTexts } from './make-traditional.mjs';
import { CALENDARS, SERVICES } from '../connectors/catalog.mjs';
import { sentencesIn } from './fixtures/said.mjs';
import { ADVICE, builderView, makeBuilder, nameOf } from '../builder/model.mjs';
import { checkShapes } from '../glassapps/picture.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { named } from '../features/glassapps.mjs';
import { waitPicture } from '../glasses/builder.js';
import { lmStudioHere, NOT_OPENED } from '../lmstudio.mjs';
import { NO_LOCAL } from '../builder/stays.mjs';
import { speechModelProblem, speechPartMessage } from '../lib.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const panel = read('panel.html'), screen = (id) => panel.slice(panel.indexOf(`<section class="screen" id="${id}"`), panel.indexOf('</section>', panel.indexOf(`<section class="screen" id="${id}"`)));
/** The words a person sees or hears in a piece of a page: its texts, its hints and its labels. */
const seenIn = (html) => [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/>([^<]+)<|(?:placeholder|aria-label)="([^"]+)"/g)].map((m) => (m[1] ?? m[2]).replace(/&amp;/g, '&').replace(/&#8203;/g, '\u200b').replace(/\s+/g, ' ').trim()).filter((x) => /[A-Za-z]{2}/.test(x));
/** The first argument of each t('...') in a file, with every text in it. */
function spokenIn(code) {
  const said = [];
  for (const m of code.matchAll(/\bt\(/g)) {
    let i = m.index + 2, deep = 1, quote = '';
    const from = i;
    for (; deep && i < code.length; i++) {
      const c = code[i];
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; } else if (/['"`]/.test(c)) quote = c; else if ('({['.includes(c)) deep++; else if (')}]'.includes(c)) deep--; else if (c === ',' && deep === 1) break;
    }
    for (const [, one, two] of code.slice(from, i).matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) said.push((one ?? two).replace(/\\(.)/g, '$1').replace(/\s+/g, ' ').trim());
  }
  return said.filter((x) => /[A-Za-z]{2}/.test(x) && !['building', 'changing'].includes(x));
}
const chinese = (text) => /[\u3400-\u9fff]/.test(text);

test('everything on the screen Apps has its Chinese words', () => {
  const t = inWords('zh'), js = read('panel.js'), NAMES = ['English', 'Claude (Anthropic)', 'GPT (OpenAI)'];
  const said = [...spokenIn(read('panel/builder.js')), ...spokenIn(js.slice(js.indexOf('// ---- Apps:'), js.indexOf('// ---- Settings ---'))), ...seenIn(screen('apps')), ...spokenIn(read('panel/look.js')), ADVICE.costs, ADVICE.leaves, ADVICE.range, ...ADVICE.points.flat()].filter((x) => !NAMES.includes(x));
  assert.ok(said.length > 110, String(said.length));
  assert.deepEqual(said.filter((x) => !chinese(t(x))), []);
  assert.equal(t('Built by {m} for {cost}.', { m: 'A', cost: t('about 12 cents') }), '由 A 制作，花费约 12 美分。');
  assert.equal(inWords('en')('Built by {m}.', { m: 'A' }), 'Built by A.'); assert.equal(t('Nobody wrote this down'), 'Nobody wrote this down');
  for (const [en, zh] of [...Object.entries(ZH), ...Object.entries(FORMS)]) assert.deepEqual([...zh.matchAll(/\{\w+\}/g)].map(String).sort(), [...en.matchAll(/\{\w+\}/g)].map(String).sort(), en);
});

test('everything in the menu, on Home and on Try it has its Chinese words', () => {
  const t = wordsIn('zh', { ...screens.ZH, ...screens.HEARD }, screens.FORMS), menu = wordsIn('zh', { ...screens.ZH, ...screens.MENU }, screens.FORMS), js = read('panel.js'), setup = read('panel/setup.js');
  const SAME = ['CanUEven', 'English', 'lmstudio.ai', 'hub.evenrealities.com', 'platform.claude.com', 'platform.openai.com', 'Work IQ', 'Even Hub', 'Scan QR', 'Click', 'Double Click'];   // names, and the words on somebody else's button
  const has = (x, words = t) => chinese(words(x)) || Object.hasOwn(screens.ZH, x) || SAME.includes(x);
  const nav = panel.slice(panel.indexOf('<nav'), panel.indexOf('</nav>')); assert.deepEqual(seenIn(nav).filter((x) => !has(x, menu)), []);
  const seen = [...seenIn(screen('home')), ...seenIn(screen('try'))]; assert.ok(seen.length > 60, String(seen.length)); assert.deepEqual(seen.filter((x) => !has(x)), []);
  // what the script writes there: whole sentences in quotes; those with something in them are lines of FORMS, tried below
  const cut = (a, b) => js.slice(js.indexOf(a), js.indexOf(b)), code = (cut('let askedHealth', '// ---- LM Studio: what CanUEven') + cut('// ---- Home: the code', '// ---- Apps: small') + setup).replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '').replace(/ \/\/ .*$/gm, '').replace(/\/\*\*?.*?\*\//g, '').replace(/`(?:[^`\\]|\\.)*`/g, '``');
  const said = [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map((m) => (m[1] ?? m[2]).replace(/\\(.)/g, '$1').trim()).filter((x) => /^[A-Z][^]* [^]*\w[.?"]?$/.test(x));
  assert.ok(said.length > 50, String(said.length));
  assert.deepEqual(said.filter((x) => !has(x) && !/^(?:Any other chat model works too|LM Studio is loading it now|Not loaded yet|On another computer in your network$)/.test(x)), []);
  for (const x of ['Ready, on this computer. The first question will be slow while LM Studio loads it.', 'Ready, at OpenAI, over the internet', 'Ready, on another computer in your network', 'Questions go to OpenAI', 'Try Next Meeting on this computer', 'Same Wi-Fi: 192.168.1.5 (Wi-Fi)', 'Another connection, probably not for the phone: 10.20.30.40 (gpd0)',
    'LM Studio is downloading Model A: 2.1 of 6.3 GB. It is loaded by itself when it is here.', "Phone can't open the page? This computer's firewall may be stopping it. CanUEven listens on port 8000."]) assert.ok(chinese(t(x)), x);
  for (const [en, zh] of [...Object.entries(privacy), ...Object.entries(screens.FORMS)]) assert.deepEqual([...zh.matchAll(/\{\w+\}/g)].map(String).sort(), [...en.matchAll(/\{\w+\}/g)].map(String).sort(), en);
  // where questions go is put together from sentences, each with its Chinese words
  const { text, title } = privacyOf({ llm: { cloud: true, provider: 'OpenAI' }, stt: { at: 'here' }, services: { outside: ['Todoist'], told: false } }, 'Anthropic', wordsIn('zh', { ...screens.ZH, ...privacy })); assert.doesNotMatch(title + text, /[a-z]{3,} [a-z]{2,}/); assert.match(text, /OpenAI[^]*Todoist[^]*Anthropic/);
});

test('why there is no hearing has its Chinese words where a person can put it right: a full or guarded disk, a Node.js for the other chip', () => {
  const t = wordsIn('zh', screens.ZH, screens.FORMS);
  for (const x of [...['ENOSPC', 'EACCES', 'Error (429) occurred'].map((code) => speechModelProblem(code, 'm', { isDefault: true })), speechPartMessage(null, 'darwin', 'x64', true)]) assert.ok(chinese(t(x)), x);
});

/** What of these a person would read in English on a Chinese screen. */
const stillEnglish = (said) => { const t = wordsIn('zh', { ...screens.ZH, ...screens.HEARD }, screens.FORMS); return [...new Set(said)].filter((x) => !chinese(t(x)) && !NAMES_ONLY.includes(x)); };
const EXAMPLE_TITLES = [...(read('connectors/example.mjs') + read('connectors/events.mjs')).matchAll(/name: '\w+', title: '([^']+)'/g)].map((m) => m[1]);
const NAMES_ONLY = ['GitHub', 'GitHub Copilot', 'OpenAI', 'Anthropic', 'ChatGPT', 'Claude', 'LM Studio', 'Work IQ', 'workiq', 'https://'];

test('everything on Settings has its Chinese words, also what the computer answers there', () => {
  const js = read('panel.js'), cut = (a, b) => { const i = js.indexOf(a), j = js.indexOf(b, i); assert.ok(i > 0 && j > i, a); return js.slice(i, j); };
  const settings = screen('settings').replace(/<pre[\s\S]*?<\/pre>/, ''), said = [...seenIn(settings), ...sentencesIn(cut('/** LM Studio in Settings: one line', "let lmErrorFor = ''")), ...sentencesIn(cut('// ---- Settings ---', '// ---- the language ---'))];
  assert.ok(said.length > 110, String(said.length));
  assert.deepEqual(stillEnglish(said.filter((x) => !/^(?:A (?:key|token) is 7\.)/.test(x))), []);
  // how a line stands, and what is put together
  for (const x of ['Off', 'On', 'On, and shown', 'Not set up', 'Set up', 'All on', '3 off', 'Version 0.5.0', 'Version 9.9.9 is available.', 'Your key from OpenAI', 'Your choices cannot be read, so the assistant uses nothing. Tick any box and the whole list is on again.', 'The API key has characters that can\'t be used, or is too long.', 'A key is saved, ends in ...1234.',
    'It could not be used on this computer: the download was refused (403 Forbidden), on 2026-12-17. Switching it on and saving tries once more at the next start.']) assert.ok(chinese(wordsIn('zh', screens.ZH, screens.FORMS)(x)), x);
  // what is refused: each sentence of the files that answer Settings
  const answers = refusedIn('settings.mjs', 'update.mjs').filter((x) => !/^(?:UPDATE_TEST_SOURCE|7 has characters|TimeoutError$|The (?:API key|model name|API token|server name|language|address)$)/.test(x)); assert.ok(answers.length > 40, String(answers.length));
  assert.deepEqual(stillEnglish(answers), []);
  assert.equal(wordsIn('zh', screens.ZH, screens.FORMS)('A sentence nobody knows.'), 'A sentence nobody knows.', 'in English rather than not at all');
  // the list of models, in Settings and on Home, and the line there (panel/model.js)
  const said_ = wordsIn('zh', screens.ZH, screens.FORMS), list = [{}, { loaded: true }, { tooBig: true }].flatMap((m) => ['', 'a'].flatMap((mark) => [modelLabel({ id: 'a', name: 'qwen3-8b', gb: 5.2, ...m }, mark), modelLabel({ id: 'b', name: 'qwen3-8b', gb: 5.2, ...m }, mark)]));
  assert.deepEqual(list.filter((x) => /, (?:loaded|suggested|may be)/.test(said_(x)) && !/large.*suggested/.test(x)), []); assert.equal(said_('qwen3-8b, 5.2 GB, loaded now'), 'qwen3-8b，5.2 GB，已加载'); assert.equal(said_('qwen3-8b, loaded now'), 'qwen3-8b，已加载');
  assert.deepEqual(sentencesIn(read('panel/model.js').replace(/^\/\/.*$|\/\*\*[\s\S]*?\*\/|\/\/ .*$/gm, '')).filter((x) => x !== 'Escape' && !chinese(said_(x))), []);
});

/** What each of these files answers when something cannot be done, as sentences with a made-up value in them. */
const refusedIn = (...files) => files.flatMap((file) => { const code = read(file); return [...code.matchAll(/(?:new Error|\b(?:fail|plain|refuse|problem|stop))\(/g)].flatMap((m) => sentencesIn(code.slice(m.index + m[0].length, code.indexOf('\n', m.index)))); });

test('a line that has nothing in it finds its Chinese words also among those that have', () => {
  const t = wordsIn('zh', screens.ZH, screens.FORMS);
  for (const x of Object.keys(screens.FORMS).filter((k) => !k.includes('{'))) assert.ok(chinese(t(x)), x);
  assert.equal(t('A key is saved. Leave empty to keep it.'), '已保存一个密钥。留空就继续用它。');
});

test('what is wrong with the speech model is said in Chinese under "Hears better" and on Home', () => {
  const t = wordsIn('zh', { ...screens.ZH, ...screens.HEARD }, screens.FORMS), plain = (text) => t(text).replace(/huggingface\.co|cdn\.example|https:\/\/nodejs\.org|Node\.js|LTS|CanUEven|STT_MODEL|bridge\/\.env|node_modules|bridge|Intel|Apple|Mac|MB|IT|HTTP|onnx\/some-model/g, '');
  const said = ['', ', 40% done'].flatMap((done) => [`Getting the speech model ready (a one-time download of about 243 MB${done}). Typed questions already work.`, `The speech model that hears better is being downloaded (once, about 243 MB${done}). Until it is here, the standard one is used.`]);
  for (const why of ['ENOSPC', 'Forbidden access', 'Could not locate file', 'fetch failed', 'a web page arrived']) for (const isDefault of [true, false]) said.push(speechModelProblem(why, 'onnx/some-model', { isDefault, mb: 243 }));
  said.push(speechModelProblem('', 'm', { proxyKind: 'refused' }));
  // what stopped the connection (speech-get.mjs), at huggingface.co and at the server it hands the file on to
  for (const handed of [false, true]) for (const button of [false, true]) {
    const met = (kind, code = 'ECONNRESET') => ({ server: handed ? 'cdn.example' : 'huggingface.co', handed, kind, code, lookUp: button }), more = { isDefault: true, button };
    for (const kind of ['refused', 'page', 'busy', 'cut', 'invalid', 'unknown', 'gone']) said.push(speechModelProblem('', 'm', { ...more, met: met(kind) }));
    said.push(speechModelProblem('', 'm', { ...more, met: met('gone', 'ENOTFOUND') }), speechModelProblem('', 'm', { ...more, met: met('gone'), proxy: true }), speechModelProblem('', 'm', { ...more, met: met('gone'), offline: true }));
    for (const kind of ['page', 'refused']) said.push(speechModelProblem('', 'm', { ...more, met: { ...met(kind), from: 'huggingface.co', server: 'cdn.example' } }));
    said.push(speechModelProblem('', 'm', { ...more, met: { ...met('unknown'), lookUp: 'late' } }));
    for (const proxyKind of ['refused', 'dead', 'unread', 'sign-in', 'no way']) said.push(speechModelProblem('', 'm', { ...more, met: met('proxy'), proxyKind }));
  }
  const glasses = wordsIn('zh', phone.ZH, phone.FORMS);
  for (const x of said) assert.ok(chinese(glasses(x)) || !/^(?:The speech model \(|The proxy)/.test(x), `on the glasses: ${x}`);
  said.push('Getting the speech model ready (a one-time download). Typed questions already work.', `The standard speech model is used. ${said.at(-2)}`, speechPartMessage(new Error('x'), 'darwin', 'x64'), speechPartMessage(new SyntaxError('x'), 'win32', 'x64'), speechPartMessage(new Error('x'), 'win32', 'x64'));
  for (const x of said) assert.doesNotMatch(plain(x), /[A-Za-z]{2}/, `${x} -> ${t(x)}`);
});

test('everything on Connectors has its Chinese words, also what a calendar or a service answers there', () => {
  const NAMES = ['Google', 'iCloud', 'Outlook.com', 'Todoist', 'TickTick', 'Any.do', 'Notion', 'Fastmail', 'Home Assistant', 'CanUEven', 'Enter', 'Escape', 'Linear', 'ClickUp', 'Sunsama', 'Morgen', 'Granola', 'Evernote', 'Capacities', 'Attio', 'Close', 'Intercom', 'Everhour'];
  const said = [...seenIn(screen('connectors')), ...sentencesIn(read('panel/connect.js')), ...sentencesIn(read('panel/rows.js')), ...sentencesIn(JSON.stringify([CALENDARS, SERVICES].flat().map(({ from, open, address, ...x }) => x))), ...EXAMPLE_TITLES];
  assert.ok(said.length > 120, String(said.length)); assert.deepEqual(stillEnglish(said).filter((x) => !NAMES.includes(x)), []);
  const answers = refusedIn(...['calendar', 'events', 'example', 'ics', 'index', 'rules', 'service', 'signin', 'store', 'web'].map((f) => `connectors/${f}.mjs`)); assert.ok(answers.length > 70, String(answers.length));
  // the page a sign-in ends on is not on this screen; the others are tried whole below
  assert.deepEqual(stillEnglish(answers).filter((x) => !/^(?:Not connected|Go back to CanUEven: it says why\.|7 wants you to sign in7|7 did not answer7|7 could not begin\. It 7\.|7 answered 7\.)/.test(x)), []);
  for (const x of ['a.example wants you to sign in, under Connectors on the computer.', 'a.example wants you to sign in again, under Connectors on the computer.', 'a.example did not answer. Check the address and the internet connection, and try again.', 'a.example did not answer: no such address was found, or this computer is offline. Check the address and the internet connection, and try again.', 'a.example could not begin. It answered 500.', 'Change: My calendar']) assert.ok(chinese(wordsIn('zh', screens.ZH, screens.FORMS)(x)), x);
});

test('everything on My things has its Chinese words, also what the computer answers there', () => {
  const NAMES = ['Word', 'Markdown', 'Files', 'Enter', 'Escape', 'Content-Type', '7 small'], FILES = ['index', 'rows', 'papers', 'kept', 'stage', 'cards', 'speech'].map((f) => read(`panel/${f}.js`));
  const said = [...seenIn(screen('things')), ...FILES.flatMap((code) => sentencesIn(code))]; assert.ok(said.length > 150, String(said.length));
  assert.deepEqual(stillEnglish(said).filter((x) => !NAMES.includes(x)), []);
  const answers = [...refusedIn(...['kept', 'papers', 'cards', 'stage', 'speech'].map((f) => `features/${f}.mjs`)), ...sentencesIn(/const SAY = \{[^]*?\n\};/.exec(read('papers/read.mjs'))[0])]; assert.ok(answers.length > 30, String(answers.length));
  assert.deepEqual(stillEnglish(answers), []);
  // what is put together from several, as papers/read.mjs and the lists do it
  const t = wordsIn('zh', screens.ZH, screens.FORMS);
  for (const x of ['Pages 2, 3 of 9 could not be read (unusual letters or pictures of text).', 'Some letters on page 4 could not be read.', 'Page 5 is damaged, and part of the text may be missing.', 'Damaged: cannot be searched, about 3 pages, added 2026/12/22', '12 cards', '1 card, 1 to practise today', '3 to practise today', '4, switched off', 'Open: Papers', 'Switch on: Notes', 'Close: Flash cards']) assert.doesNotMatch(t(x), /[a-z]{3}/, x);
});

test('the notices on My things say everything they said, in both languages', () => {
  const t = wordsIn('zh', screens.ZH, screens.FORMS), said = [...seenIn(screen('things')), ...['kept', 'papers', 'stage', 'index'].flatMap((f) => sentencesIn(read(`panel/${f}.js`)))];
  for (const [en, zh] of [[/do not keep passwords or card numbers/, /不要记密码或银行卡号/], [/Anyone who can use your account on this computer can read what is kept/, /能使用你这台电脑账户的人都能看到/], [/The glasses show the words first, and a tap keeps them/, /先显示文字，轻点才会记下/], [/No AI model is shown what is kept/, /不会给任何 AI 模型看/],
    [/someone who tampers with the network could read what you ask to see again/, /篡改网络的人可能看到你要再看的内容/], [/Your papers are never sent to a cloud service/, /你的文件绝不会发送给云端服务/], [/travels to your phone like any other answer/, /和其他回答一样，会传到你的手机/], [/It is not saved\.$/, /不会保存/], [/It stays on this computer\.$/, /只留在这台电脑上/]]) {
    const one = said.find((x) => en.test(x)); assert.ok(one, String(en)); assert.match(t(one), zh);
  }
  // the warning stands by the tick, before anything is switched on
  const code = read('panel/kept.js'); assert.match(code, /const care = make\('div', \{ className: 'care' \}, [^\n]*'The glasses show the words first[^\n]*make\('label', \{ className: 'option' \}, tick, tickText\)\)/); assert.match(code, /example\.hidden = !kept\?\.on/);
});

test('the notices on Connectors say everything they said, in both languages', () => {
  const t = wordsIn('zh', screens.ZH, screens.FORMS), js = sentencesIn(read('panel/connect.js')).concat(CALENDARS.flatMap((c) => [c.note, c.leak].filter(Boolean)));
  const facts = [
    [/works like a key\. It is saved on this computer only/, /就像钥匙，只保存在这台电脑上/], [/Press "Reset" beside it at Google/, /按它旁边的“Reset”/], [/anyone who has it can read everything in this calendar/, /谁有它，谁就能查看这个日历里的所有内容/], [/"Unpublish" in the same place ends it/, /取消发布/],
    [/never sees your password\. Not yet tried with real accounts/, /看不到你的密码。尚未用真实账号试过/], [/gets only the words needed to look something up/, /只会收到查找所需的词/], [/through the phone\. CanUEven does not save it\. An app you allowed to look can keep/, /经手机传到眼镜，CanUEven 不保存。你允许查看的应用可以保留/],
    [/only when your question needs that\. LM Studio may keep that question in its own log/, /只有问题需要时 AI 才会读取。LM Studio 可能会把问题记在自己的日志里/], [/Let 7 read what my services answer/, /允许 7 读取我的服务给出的内容/], [/those need no AI\. Any other question goes to the AI as you said it, with nothing from your services/, /不需要 AI。其他问题会按你说的原话发给 AI，但不带你的服务里的任何内容/],
    [/On the same Wi-Fi, someone who tampers with the network could read these answers\. This also applies to apps/, /在同一个 Wi-Fi 下，篡改网络的人可能看到这些内容。对查看过的应用同样有效/], [/An account from work is your company's to allow/, /工作账号要由公司允许/], [/runs as you do, and can read and change everything you can\. Never paste a command from somebody you do not trust/, /以你的身份运行，能查看和更改你能查看和更改的一切。绝不要粘贴/],
    [/trust it with everything on this computer/, /信任它使用这台电脑上的一切/], [/show exactly what will be sent, and only your tap does it/, /显示将要发送的确切内容，只有你轻点才会执行/], [/Check that name at the top of the page before you type anything/, /输入任何内容之前，请先核对页面顶部的这个名称/], [/lets 7 use your account at 7\. Go on only if you trust both/, /使用你在 7 的账号。两者都信任才继续/]];
  for (const [en, zh] of facts) { const one = js.find((x) => en.test(x)); assert.ok(one, String(en)); assert.match(t(one), zh); }
});

test('the safety notices on Settings say everything they said, in both languages', () => {
  const t = wordsIn('zh', screens.ZH, screens.FORMS), html = screen('settings'), js = read('panel.js');
  const warning = new Function('speechGoes', `const health = null; ${/const cloudWarning = [\s\S]*?\];/.exec(js)[0]} return cloudWarning('OpenAI')`)(() => 'Speech is always turned into text on this computer: no audio is sent.');
  const work = seenIn(html.slice(html.indexOf('id="workiq-warn"'), html.indexOf('id="workiq-via-label"'))), better = seenIn(html.slice(html.indexOf('id="better-hearing"'), html.indexOf('id="after-pause"')));
  const facts = [
    [warning, [/go to OpenAI over the internet/, /charges your account for each one/, /papers never do/, /calendar and to-dos do not, unless you allow it/, /company or confidential information/, /no audio is sent/], [/通过互联网发送给 OpenAI/, /从你的账户收费/, /文件绝不会发送/, /日历和待办也不会，除非/, /公司信息或机密信息/, /不会发送声音/]],
    [work, [/can hold company information/, /your company allows it/, /only over an encrypted connection/, /through the Even app/, /bills Work IQ use to your company, in Copilot Credits/, /log files on this computer keep the questions/, /My company allows this/], [/可能有公司信息/, /确认公司允许/, /只通过加密连接/, /经过 Even 应用/, /向你的公司收取 Work IQ 的费用，以 Copilot Credits 计/, /日志文件会保留问题/, /我的公司允许/]],
    [better, [/sound goes to this computer as you speak/, /243 MB/, /for reference and learning purposes only/, /Commercial use is permitted/, /Read it before using it for work/, /FunAudioLLM \(Alibaba Group\)/], [/边说边传到这台电脑/, /243 MB/, /仅作为参考和学习使用/, /允许商用/, /用于工作前请先阅读/, /FunAudioLLM（阿里巴巴集团）/]]];
  for (const [said, en, zh] of facts) { for (const f of en) assert.match(said.join('\n'), f); for (const f of zh) assert.match(said.map((x) => t(x)).join('\n'), f); }
});

test('everything the phone page says itself has its Chinese words', () => {
  const app = read('app.html'), t = wordsIn('zh', phone.ZH, phone.FORMS);
  const body = app.slice(app.indexOf('<body'), app.indexOf('<script type="module"')).replace(/<section id="sayings"[\s\S]*?<\/section>/, ''), script = app.slice(app.indexOf('<script type="module">'));
  const said = [...script.matchAll(/\bst\((?:listening \? )?(?:'([^'\n]+)'|"([^"\n]+)")/g)].map((m) => m[1] ?? m[2]);
  assert.ok(said.length > 15, String(said.length));
  // what glasses/phone.js writes by itself
  const own = [...read('glasses/phone.js').matchAll(/'((?:What is|Everything|Back to|Ask something)[^']*)'(?!:)/g)].map((m) => m[1]);
  assert.ok(own.length >= 4, String(own.length));
  assert.deepEqual([...seenIn(body), ...said, ...own].filter((x) => !['CanUEven', 'English', 'hub.evenrealities.com'].includes(x) && !chinese(t(x))), []);
  assert.ok(chinese(t(/const CANT_REACH = "([^"]+)"/.exec(app)[1])));
  assert.equal(t('Not ready: The connection to the computer was lost. Try again.'), '还没有就绪：和电脑的连接断开了。请再试一次。');
  assert.equal(t('Model: small-model'), '模型：small-model');
  assert.match(app, /id="lang-en"[\s\S]{0,120}id="lang-zh"[^>]*lang="zh">中文</);
});

test('what the computer answers when an app cannot be built or changed has its Chinese words too, and nothing in braces is lost', () => {
  const t = inWords('zh'), from = (file) => [...read(file).matchAll(/(?:new Error|\bfail)\((?:local\s*\? )?(?:'([^'\n]+)'|"([^"\n]+)")/g)].map((m) => m[1] ?? m[2]);
  const said = [NO_LOCAL, ...from('builder/maker.mjs'), ...from('apps.mjs'), 'The model stopped before the app was finished. Ask for something simpler.', "Can't reach Anthropic. Check this PC's internet connection.", 'OpenAI took too long to answer.', 'Anthropic is busy right now. Try again in a minute.',
    'The Anthropic account is out of credit. Add credit at Anthropic, or choose LM Studio in Settings.', 'LM Studio has no chat model yet. Home offers to download one; any chat model from LM Studio works too.', 'LM Studio no longer has small-model. Choose another model on CanUEven\'s Home screen on the computer.', 'Good did not load. A OCR may be taking the memory. See CanUEven\'s Home screen on the computer.', 'Good did not load. Close some programs, or choose a smaller model on CanUEven\'s Home screen on the computer.', 'Good could not answer this. Ask again. If it happens again, choose another model on CanUEven\'s Home screen on the computer.', 'Good stopped working. Try again. If it happens again, choose another model on CanUEven\'s Home screen on the computer.'];
  assert.ok(said.length > 18, String(said.length));
  assert.deepEqual(said.filter((x) => !chinese(t(x))), []);
  // it names what really stands on the screen
  const kept = /const kept = (\(n\) => .*);/.exec(read('panel/builder.js'))[1], sizes = new Function('t', `return ${kept}`)((text, v = {}) => text.replace('{size}', v.size));
  assert.deepEqual([0, 74, 2.5e6].map(sizes), ['', 'Remembers what you entered.', 'Remembers what you entered (2.5 MB).']);   // the size only when it matters
  assert.match(NO_LOCAL, /press Change beside "Built by"/); assert.match(read('panel.html'), /id="build-choose"[^>]*>Change</);
  for (const lang of ['en', 'zh']) assert.equal(inWords(lang)('Counts {x} for you'), 'Counts {x} for you');
});

test('a Chinese display says in Chinese why a cloud service did not answer', () => {
  const credit = (c) => `The ${c} account is out of credit. Add credit at ${c}, or choose LM Studio in Settings.`;
  const said = [credit('Anthropic'), credit('OpenAI'), `${credit('Anthropic')} After adding credit, ask your question again.`,
    'Anthropic is busy right now. Try again in a minute.', 'Anthropic had a problem answering. Try again in a minute.', 'Anthropic says: too many requests right now. Try again in a moment.'];
  for (const lang of ['zh', 'zh-Hant']) {
    const t = wordsIn(lang, phone.ZH, phone.FORMS);
    for (const x of [...said, ...said.map((s) => `Not ready: ${s}`)]) { assert.ok(chinese(t(x)), `${lang}: ${t(x)}`); assert.doesNotMatch(t(x), /[a-z]{3,} [a-z]{2,}/, t(x)); }
  }
});

test('the firewall note has its Chinese words on every kind of computer', () => {
  const code = read('panel.js'), from = code.indexOf('const fw = `') + 11, note = new Function('pc', `return ${code.slice(from, code.indexOf('`;', from) + 1)}`), t = wordsIn('zh', screens.ZH, screens.FORMS);
  for (const platform of ['win32', 'darwin', 'linux']) { const said = t(note({ port: 8787, platform })); assert.match(said, /8787/); assert.doesNotMatch(said, /[a-z]{3,} [a-z]{2,}/, said); }
});

test('the code on Home stays with the connection that was chosen, and belongs to the label shown', () => {
  const code = read('panel.js'), els = {}, el = () => ({ hidden: false, textContent: '', src: '' });
  const pick = { options: [], at: 0, set innerHTML(_) { this.options = []; this.at = 0; }, add(o) { this.options.push({ value: o.value, text: `中文：${o.text}` }); }, get value() { return this.options[this.at]?.value ?? ''; }, set value(v) { this.at = this.options.findIndex((o) => o.value === String(v)); }, get selectedOptions() { return this.options.slice(this.at, this.at + 1); } };
  const $ = (id) => (id === 'way' ? pick : (els[id] ??= el()));
  const draw = new Function('$', 'note', 'Option', `let pc; ${code.slice(code.indexOf("let waysKey = ''"), code.indexOf("async function refreshPc"))}; return (now) => { pc = now; drawWays(); };`)($, () => {}, class { constructor(text, value) { this.text = text; this.value = String(value); } });
  const choose = (n) => { pick.value = String(n); pick.onchange(); };
  const chosen = () => pick.selectedOptions[0]?.text.replace('中文：', '') ?? '';             // on a Chinese screen the list is in Chinese
  const way = (name, more = {}) => ({ label: `Same Wi-Fi: ${name}`, step: `Join ${name}.`, kind: 'wifi', ...more }), show = (...targets) => { draw({ targets, port: 1, platform: 'linux' }); return chosen(); };
  const belongs = (targets) => { const q = new URL($('qr').src, 'http://x/').searchParams; assert.equal(targets[q.get('t')].label, chosen()); assert.equal(q.get('v'), chosen()); assert.equal($('step1').textContent, targets[q.get('t')].step); };
  const [a, b, c] = ['a', 'b', 'c'].map((n) => way(n));
  assert.equal(show(a, b), a.label); belongs([a, b]);
  assert.equal(show(b), b.label, 'the Wi-Fi drops out'); assert.equal(show(a, b), a.label, 'and is back: nobody chose the other one'); belongs([a, b]);
  choose(1); assert.equal(show(c, a, b), b.label, 'a new way at the top changes nothing'); belongs([c, a, b]);
  assert.equal(show(b), b.label); belongs([b]);
  assert.equal(show(c, a), c.label, 'it is gone: the first'); belongs([c, a]);
  assert.equal(show(c, a, b), b.label, 'back again: still the chosen one'); belongs([c, a, b]);
  const renamed = { ...b, label: b.label.replace('Same Wi-Fi', 'Another connection, probably not for the phone') };
  assert.equal(show(a, renamed), renamed.label, 'the same connection under another heading'); belongs([a, renamed]);
  // the line about a VPN: only when one that is not for the phone is among them, and the code is for the Wi-Fi
  assert.equal($('vpn-note').hidden, true); const vpn = way('gpd0', { otherVpn: true });
  show(a, vpn); assert.equal($('vpn-note').hidden, false); show({ ...way('t'), kind: 'vpn' }, vpn); assert.equal($('vpn-note').hidden, true); assert.equal(show(), ''); assert.equal($('qr').hidden, true);
});

test('a hint that the page has written anew is not put back to the old one when the language changes', () => {
  const at = { placeholder: 'Type a question' }; let written = 0;
  const box = { nodeType: 1, getAttribute: (a) => at[a] ?? null, setAttribute(a, v) { written++; at[a] = v; } };
  box.ownerDocument = { createTreeWalker: () => ({ currentNode: box, nextNode: () => null }) };
  const zh = wordsIn('zh', phone.ZH, phone.FORMS), en = wordsIn('en', phone.ZH);
  inPlace(box, zh); assert.equal(at.placeholder, '输入问题'); inPlace(box, zh); assert.equal(written, 1, 'the same words are not written again');
  at.placeholder = 'Escriba en español'; inPlace(box, en); assert.equal(at.placeholder, 'Escriba en español');
  at.placeholder = 'Type a question'; inPlace(box, zh); inPlace(box, en); assert.equal(at.placeholder, 'Type a question');
});

test('the touches and the field of an open app change language too: the display has left Try it then', () => {
  const words = { nodeType: 3, nodeValue: 'Swipe up' }, button = { nodeType: 1, getAttribute: () => null, setAttribute() {}, parentElement: null, closest: () => null };
  words.parentElement = button;
  const focused = [];
  const fake = (nodes = []) => {
    const el = { nodeType: 1, hidden: false, parentElement: null, contains: () => false, getAttribute: () => null, setAttribute() {}, focus(how) { focused.push(how?.preventScroll); }, closest: () => null };
    el.ownerDocument = { createTreeWalker: () => { let i = 0; return { currentNode: el, nextNode: () => nodes[i++] ?? null }; } };
    return el;
  };
  // Try it is empty here, as it is while an app's screen holds the display
  const page = new Map([['glasses', fake([words])]]), $ = (id) => { if (!page.has(id)) page.set(id, fake()); return page.get(id); };
  const win = new EventTarget(); win.Event = Event; win.MutationObserver = class { observe() {} };
  const kept = new Map([['canueven-language', 'en']]), had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) } });
  try {
    screens.makeScreens({ $, win });
    $('menu-zh').onclick(); assert.equal(words.nodeValue, '上滑');
    $('menu-en').onclick(); assert.equal(words.nodeValue, 'Swipe up');
    assert.deepEqual(focused, [true, true], 'the screen stays where it is: Settings jumped down when its language was changed');
  } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; }
});

test('why it is not ready is said in Chinese too, with the words the computer uses today', () => {
  const t = wordsIn('zh', phone.ZH, phone.FORMS), hant = wordsIn('zh-Hant', phone.ZH, phone.FORMS);
  const code = ['lmstudio.mjs', 'providers.mjs', 'speech.mjs', 'server.mjs', 'settings.mjs', 'answers.mjs', 'lib.mjs'].map(read).join('\n').replace(/\\'/g, "'");
  for (const why of ['LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.', 'LM Studio has no chat model yet. Home offers to download one; any chat model from LM Studio works too.',
    'This computer has too little memory to run a model itself. You can use ChatGPT or Claude with your own key: choose it in Settings.', 'The model took too long to answer.',
    'Getting the speech model ready (a one-time download). Typed questions already work.']) {
    const start = why.split(/[.;(]/)[0];
    assert.ok(code.includes(start), `the computer no longer says: ${start}`);
    assert.ok(phone.ZH[why], why); assert.equal(t(`Not ready: ${why}`), `还没有就绪：${phone.ZH[why]}`); assert.match(hant(`Not ready: ${why}`), /^還沒有就緒：/);
  }
  assert.equal(t('Not ready: OpenAI took too long to answer.'), '还没有就绪：OpenAI 太久没有回答。');
  assert.equal(t("Not ready: Can't reach OpenAI. Check this PC's internet connection."), '还没有就绪：连不上 OpenAI。请检查这台电脑的网络连接。');
});

test('the Traditional characters are those of the converter', async () => {
  for (const text of await simplifiedTexts()) assert.equal(traditional(text), screenConvert(text), 'run: node test/make-traditional.mjs');
  // the sample pictures too: a page in Traditional characters does not show them in Simplified ones
  const { zh } = JSON.parse(read('glassapps/included/habits/sample.json')); assert.ok((await simplifiedTexts()).includes(zh.words));
  assert.match(read('panel/builder.js'), /lang === 'zh-Hant' \? JSON\.parse\(traditional\(JSON\.stringify\(s\)\)\)/);
});

test('each app that came with CanUEven has a picture and a name in both languages, and opens by either name', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-screens-')), store = makeGlassStore(dir), apps = store.list().filter((a) => a.included);
  assert.ok(apps.length >= 19);
  assert.deepEqual(apps.slice(0, 11).map((a) => a.id), ['home-by', 'two-hour-plan', 'work-bars', 'my-week', 'fair-talk', 'next-meeting', 'meeting-pilot', 'day-board', 'promises', 'focus-tree', 'habits'], 'those for work first');
  const fun = apps.map((a) => a.fun); assert.ok(fun.includes(true) && !fun[0] && !fun.slice(fun.indexOf(true)).includes(false), 'those for fun after all others');
  for (const a of apps) {
    assert.ok(chinese(a.zh?.name ?? '') && chinese(a.zh?.about ?? ''), `${a.id} has no Chinese name`);
    const sample = store.sample(a.id);
    for (const lang of ['en', 'zh']) {
      const s = sample?.[lang];
      assert.ok(s?.shapes?.length && s.words && typeof s.bottom === 'string', `${a.id}, ${lang}: run node test/make-samples.mjs ${a.id}`);
      assert.deepEqual(checkShapes(s.shapes).odd ?? [], [], `${a.id}, ${lang}`);
    }
    assert.ok(chinese(sample.zh.words), a.id);
    for (const name of [a.name, a.zh.name]) assert.deepEqual([named(apps, name)].flat().map((x) => x?.id ?? x?.app?.id), [a.id], name);
  }
  assert.equal(store.sample('../included/score'), null); assert.equal(store.sample('no-such-app'), null);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the model that builds is named as people know it, and a strong one gets no advice', () => {
  assert.deepEqual(['claude-opus-5-6', 'claude-sonnet-5', 'claude-haiku-4-5-20251001', 'gpt-6.3-astra', 'gpt-5.4', 'my-own'].map(nameOf), ['Claude Opus 5.6', 'Claude Sonnet 5', 'Claude Haiku 4.5', 'GPT-6.3 Astra', 'GPT-5.4', 'my-own']);
  const env = (model) => ({ PROVIDER: 'anthropic', LLM_MODEL: model }), view = (model) => builderView(env(model), makeBuilder(env(model), { cloud: 'Anthropic' }));
  const local = builderView({}, makeBuilder({}, { cloud: false }));
  assert.equal(local.cloud, false); assert.equal(local.questionsCloud, false);
  assert.match(local.advice.range, /^\d+ to \d+ cents$/);
  assert.equal(view('claude-opus-5-6').better, '');
  const seen = view('claude-opus-5-5');
  assert.deepEqual([seen.name, seen.better, seen.company, seen.questionsCloud, seen.own], ['Claude Opus 5.5', 'Claude Opus 5.6', 'Anthropic', true, false]); assert.match(seen.cost, /cents/);
  assert.equal(view('claude-opus-5-6').name, 'Claude Opus 5.6');
});

test('while an app is built, the glasses say to which company the wish goes', () => {
  const picture = (sent) => waitPicture({ title: 'Building your app', wish: 'an app that counts my push-ups', doing: 'The model is writing it', step: 'writing', time: '1:20', written: 2000, sent, bottom: '' });
  assert.ok(picture('The wish goes to Anthropic').shapes.some((s) => s.text === 'The wish goes to Anthropic'));
  assert.ok(!picture('').shapes.some((s) => /goes to/.test(s.text ?? '')));
  for (const sent of ['', 'The wish goes to Anthropic', '你的要求会发送给 Anthropic']) assert.deepEqual(checkShapes(picture(sent).shapes).odd ?? [], []);
});

test('LM Studio is looked for before anybody is told to start it', () => {
  const at = (platform, ...found) => lmStudioHere({ home: platform === 'win32' ? 'C:\\Users\\a' : '/home/a', system: { PATH: platform === 'win32' ? 'C:\\bin' : '/bin', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local' }, platform, there: (p) => found.includes(p) });
  for (const p of ['linux', 'darwin', 'win32']) assert.equal(at(p), false, p);
  assert.equal(at('linux', '/home/a/.lmstudio'), true); assert.equal(at('darwin', '/Applications/LM Studio.app'), true);
  assert.equal(at('win32', 'C:\\Users\\a\\.lmstudio'), true); assert.equal(at('win32', 'C:\\Users\\a\\AppData\\Local\\Programs\\LM Studio'), true); assert.equal(at('linux', '/bin/lms'), true);
});

test('Home offers an app to build and a choice of where answers come from, in plain words', () => {
  const home = screen('home'), all = panel.replace(/<!--[\s\S]*?-->/g, ''), js = read('panel.js');
  // one short line in the menu says where questions go, and pressed it says all of it
  assert.match(panel, /<details class="where soft" id="privacy"[^>]*><summary id="privacy-short"><\/summary><div class="in" id="privacy-all">/); assert.match(js, /\$\('privacy-all'\)\.textContent = goes\.text/);
  assert.ok(home.indexOf('id="home-build"') > 0 && home.indexOf('id="home-build"') < home.indexOf('id="works"'));
  assert.match(home, /What app do you want on your glasses\?/);
  assert.match(home, /Free and private/); assert.match(home, /https:\/\/lmstudio\.ai\//); assert.match(home, /id="use-cloud"/);
  assert.match(read('glasses/privacy.js'), /App wishes go to \{c\}\./); assert.match(js, /privacyOf\(h, pc\?\.wishesTo/);
  assert.match(screen('settings'), /Choose the model that builds apps/);
  // a company's model builds although none answers questions yet: the wish can be written on Apps, whatever Home shows
  assert.doesNotMatch(screen('apps'), /id="(?:app-request|build-card)"[^>]*hidden/);
  const said = /t\('(What you wrote here before[^']+)'\)/.exec(js)?.[1]; assert.ok(said); assert.ok(chinese(inWords('zh')(said)));
  // a picture keeps its shape: the black around it is not taken from its height
  assert.match(panel, /\.own-picture \{[^}]*box-sizing: content-box;[^}]*aspect-ratio: 2;/); assert.match(panel, /\.shot \{[^}]*aspect-ratio: 2/);
  // one button that builds; the other kind has one name everywhere
  assert.equal((screen('apps').match(/<button[^>]*>Build[^<]*</g) ?? []).length, 1);
  assert.doesNotMatch(all + js + read('panel/builder.js'), /Pages on this computer|frontier/i);
  assert.doesNotMatch(all.slice(all.indexOf('<body')), /Speech-to-text|STT_CMD|claude-(?:opus|sonnet)/);
});

/** The part of panel.js about the choice on Home, with a page that only remembers what is written in it. */
function homeChoice({ post = async () => ({}), lm = {}, health = {}, askToLeave = async () => true } = {}) {
  const js = read('panel.js'), cut = (a, b) => { const i = js.indexOf(a), j = js.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return js.slice(i, j); }, els = {}, events = {};
  const el = (id) => ({ id, value: '', textContent: '', hidden: false, checked: false, disabled: false, readOnly: false, className: '', href: '', classes: new Set(), attrs: {}, get classList() { return { toggle: (c, on) => { if (on) this.classes.add(c); else this.classes.delete(c); } }; }, setAttribute(k, v) { this.attrs[k] = v; }, replaceChildren(...x) { this.textContent = x.join(''); }, hasAttribute: () => true, focus() {}, click() { if (!this.disabled) return this.onclick(); } });
  const page = vm.createContext({ lm, health, chat: null, settings: null, post, askToLeave, dirty: false, drawn: 0, drawSettings() { page.drawn++; }, drawProviderPart() {}, form: { elements: { provider: {} } }, KEYS_AT: { anthropic: 'https://a.example/', openai: 'https://o.example/' }, refreshHealth() {}, refreshPc() {}, refreshLm() {},
    typedEnter: (e) => e.key === 'Enter', speechGoes: () => 'Speech is always turned into text on this computer: no audio is sent.', addEventListener: (name, f) => { events[name] = f; }, $: (id) => (els[id] ??= el(id)) });
  const row = { kids: [], get firstElementChild() { return this.kids[0]; }, append(x) { this.kids = [...this.kids.filter((k) => k !== x), x]; } };
  for (const id of ['way-local', 'way-key']) { page.$(id).parentElement = row; row.kids.push(page.$(id)); }
  vm.runInContext(`const SERVICES = { openai: { company: 'OpenAI' }, anthropic: { company: 'Anthropic' } };\n${cut('const wrote =', 'const sleep')}${cut('function note(', 'const lens =')}${cut('// ---- Home: where the answers', "/** Settings, with the part for a key of one's own")}`, page);
  return { page, els, events, row, run: (code) => vm.runInContext(code, page), type(text) { page.$('home-key').value = text; page.$('home-key').oninput(); } };
}

test('what is wrong with a pasted key is brought into sight, once and not at every letter', () => {
  const h = homeChoice(), note = h.page.$('home-key-note'), seen = []; note.hidden = true; note.scrollIntoView = (how) => seen.push([note.textContent.slice(0, 32), how.block]);
  h.type('sk-made-up'); assert.deepEqual(seen, []);
  h.type('AIzaMadeUp'); h.type('AIzaMadeUp1'); assert.deepEqual(seen, [['CanUEven does not recognise this', 'nearest']]);
  h.type(''); h.type('github_pat_madeup'); assert.equal(seen.length, 2);
  assert.match(read('panel.html'), /#home-key-note \{ scroll-margin-bottom: 220px; \}/, 'above the line at the foot, not behind it');
});

test('a key on Home: whose it is, the screen before the company, one request, and nothing left behind', async () => {
  const sent = [], asked = []; let answer = async () => ({ provider: 'openai' }), leave = false;
  const h = homeChoice({ post: (...x) => { sent.push(structuredClone(x)); return answer(); }, askToLeave: async (to) => { asked.push(to); return leave; } }), { page, els } = h, t = wordsIn('zh', screens.ZH, screens.FORMS), key = () => page.$('home-key').value, said = () => page.$('home-key-note').textContent;
  h.type('sk-ant-made-up'); assert.equal(els['home-key-part'].hidden, false); assert.equal(els['home-key-use'].textContent, 'Use Claude');
  assert.match(els['home-key-warn'].textContent, /^Don't use it for company or confidential information unless that is approved\. $/); assert.match(read('panel.js'), /const \[goes, never, \.\.\.rest\] = cloudWarning\(service\.company\)[^\n]*;\s+\$\('cloud-warn-text'\)\.replaceChildren\(\.\.\.\[goes, never, \.\.\.trains, rest\]\.map/, 'the same warning in Settings, all of it');
  const may = () => els['home-key-use'].attrs['aria-disabled'] === 'false', blue = () => ['lm-get', 'home-key-next', 'home-key-use'].filter((id) => els[id]?.classes.has('next') && !els[id].hidden);
  assert.equal(may(), true); assert.deepEqual(blue(), ['home-key-use']); await els['home-key-use'].onclick(); assert.deepEqual([sent.length, asked], [0, ['anthropic']], '"Stay": nothing is sent or saved');
  leave = true;
  h.type('sk-made-up'); assert.equal(els['home-key-use'].textContent, 'Use ChatGPT');
  h.type('sk-'); h.type('s'); assert.equal(said(), '', 'still being typed');
  h.type('hello'); assert.equal(els['home-key-part'].hidden, true); assert.match(said(), /^CanUEven does not recognise this key\. Check that all of it was copied, or choose the service in Settings\.$/);
  assert.equal(els['use-cloud-line'].hidden, false, 'the sentence names Settings, so the way there stands under it'); h.type('sk-'); assert.equal(els['use-cloud-line'].hidden, true); h.type('hello');
  // refused by the company: its own sentence, and the key stays to be put right
  answer = async () => { throw new Error('OpenAI did not accept the API key. Check it in the settings.'); };
  h.type(' sk-wrong '); await els['home-key-use'].onclick(); assert.equal(said(), 'OpenAI did not accept the API key. Check it in the settings.'); assert.notEqual(key(), ''); assert.equal(els['home-key'].readOnly, false);
  assert.match(read('panel.js'), /note\('home-key-note', e\.message, 'bad'\);\s+\$\('home-key-use'\)\.scrollIntoView/, 'what went wrong moved the button under the chat');
  answer = async () => ({ provider: 'openai' }); h.type('sk-right'); const going = els['home-key-use'].onclick(); assert.equal(els['home-key'].readOnly, true); await els['home-key-use'].onclick(); await going;
  assert.deepEqual(sent, [['settings', { provider: 'openai', model: '', apiKey: 'sk-wrong', cloudOk: true }], ['settings', { provider: 'openai', model: '', apiKey: 'sk-right', cloudOk: true }]]);
  assert.equal(key(), ''); assert.equal(els['home-key-part'].hidden, true); assert.equal(said(), ''); assert.equal(page.drawn, 1);
  for (const leave2 of [() => h.run('forgetHomeKey()'), () => h.events.pagehide()]) { h.type('sk-ant-left'); leave2(); assert.equal(key(), ''); }
  assert.match(read('panel.js'), /if \(name !== 'home'\) forgetHomeKey\(\);/, 'when the screen is left');
  assert.doesNotMatch(read('panel.js').replace(/localStorage\.[gs]etItem\('[^']*'/g, ''), /(?:localStorage|sessionStorage)[^\n]*key\b/i);
  // with Work IQ on there is no field, only the way to Settings
  h.type('sk-ant-made-up'); page.lm = { missing: true, get: { can: true, url: '' } }; page.health = { workIq: { on: true } }; h.run('drawWaysToAnswer()'); assert.equal(els['home-key-box'].hidden, true); assert.equal(key(), '');
  assert.ok(screen('home').indexOf('id="home-key-box"') < screen('home').indexOf('id="use-cloud">More choices in Settings')); assert.match(screen('home'), /<\/div>\s*<p[^>]*><button[^>]*id="use-cloud">More choices in Settings/, 'outside the part that goes away');
  for (const x of [...h.run("['OpenAI', 'Anthropic'].flatMap(cloudWarning)"), 'Checking with OpenAI...', 'Tick the box to confirm that questions may be sent to OpenAI.', 'Anthropic did not accept the API key. Check it in the settings.', 'An API key has no spaces in it. Paste it again.', 'That key has a character in it that no key has, often a quote mark from a chat or a document. Copy it again.',
    'That token has a character in it that no token has, often a quote mark from a chat or a document. Copy it again.', ...['OpenAI', 'Anthropic'].map((c) => `The ${c} account is out of credit. Add credit at ${c}, or choose LM Studio in Settings. After adding credit, ask your question again.`)]) assert.ok(chinese(t(x)), x);
});

test('Home gives the way that works on this computer, and says how much a download needs', () => {
  const h = homeChoice(), { page, els, row } = h, t = wordsIn('zh', screens.ZH, screens.FORMS), draw = (lm) => { page.lm = lm; h.run('drawWaysToAnswer()'); }, first = () => row.kids[0].id;
  assert.ok(screen('home').includes(`id="lm-unopened" hidden>${NOT_OPENED}<`), 'the words the computer uses too');
  draw({ missing: true, get: { can: true, url: 'https://lmstudio.ai/download/latest/win32/x64' } }); assert.equal(first(), 'way-local'); assert.equal(els['lm-direct'].hidden, false); assert.equal(els['lm-get'].href, 'https://lmstudio.ai/download/latest/win32/x64'); assert.equal(els['lm-steps'].hidden, true, 'the line under the button says the same'); assert.equal(els['lm-unopened'].hidden, true);
  draw({ missing: true, get: { can: true, url: '' } }); assert.equal(els['lm-direct'].hidden, true); assert.equal(els['lm-steps'].hidden, false);
  draw({ unopened: true, get: { can: true, url: 'https://lmstudio.ai/x' } }); assert.equal(els['lm-direct'].hidden, true); assert.equal(els['lm-steps'].hidden, true); assert.equal(els['lm-unopened'].hidden, false); assert.equal(els['lm-opened'].hidden, false, 'a way on for whoever did open it');
  for (const [why, says] of [['intel', /^LM Studio does not run on a Mac with an Intel chip\. Use Claude or ChatGPT/], ['macos', /^LM Studio needs macOS 14 or newer\. Use/], ['small', /^This computer has too little memory to run a model itself\. Use Claude or ChatGPT/]]) {
    draw({ missing: true, get: { can: false, why } }); assert.equal(first(), 'way-key'); assert.match(els['lm-cannot'].textContent, says); assert.ok(chinese(t(els['lm-cannot'].textContent)));
    for (const id of ['lm-direct', 'lm-steps', 'lm-unopened', 'lm-about']) assert.equal(els[id].hidden, true, id);
  }
  // why a download did not work stays under the button: the next look at the computer does not wipe it
  assert.match(read('panel.js'), /const help = \(lmErrorFor === 'model' && lmError\) \|\| words\.low/);
  assert.match(read('server.mjs'), /tooSmallForAModel\(memoryHere\(\)\) \? \{ can: false, why: 'small' \}/);
  const E4B = { name: 'Gemma 4 E4B', gb: 6.3 }, E2B = { name: 'Gemma 4 E2B', gb: 4.4 }, words = (lm) => { page.lm = lm; return h.run('offerWords()'); };
  assert.deepEqual({ ...words({ suggestion: E4B, smaller: E2B, low: null }) }, { button: 'Download Gemma 4 E4B (6.3 GB)', smaller: 'Quicker, but makes more mistakes: Gemma 4 E2B (4.4 GB)', low: '' });
  const low = words({ suggestion: E4B, smaller: E2B, low: { freeGb: 8, smaller: false } }); assert.equal(low.button, 'Download anyway (6.3 GB)'); assert.equal(low.low, 'This computer has about 8 GB free, and Gemma 4 E4B needs 6.3 GB. That leaves too little for the computer itself. Free some space first, or take the smaller one.');
  const inSettings = h.run('offerWords(false)').low; assert.match(inSettings, /Free some space first\.$/, 'Settings has no button for the smaller one'); assert.match(read('panel.js').slice(read('panel.js').indexOf('function drawLm()')), /offerWords\(false\)/);
  const five = words({ suggestion: E4B, smaller: E2B, low: { freeGb: 5, smaller: false } }).low; assert.equal(five, 'This computer has about 5 GB free, and Gemma 4 E4B needs 6.3 GB. Free some space first, or take the smaller one.');
  const none = words({ suggestion: E4B, smaller: E2B, low: { freeGb: 5, smaller: true } }); assert.match(none.low, /Free some space first\.$/, 'the smaller one has no room either');
  assert.equal(words({ suggestion: E2B, smaller: null, low: null }).smaller, '');
  for (const x of [inSettings, five, low.button, low.low, none.low, low.smaller, 'The model in LM Studio needs more memory than this computer has. Gemma 4 E2B (4.4 GB) fits.']) assert.ok(chinese(t(x)), x);
  assert.equal(t(low.button), '仍然下载（6.3 GB）');
});

test('the apps pictured on Home have the name, the picture and the order of the page\'s language', async () => {
  const { makeOwnApps } = await import('../panel/builder.js'), was = globalThis.document, stored = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); let lang = 'zh';
  const el = () => ({ style: {}, dataset: {}, setAttribute() {}, addEventListener() {}, append() {}, replaceChildren() {}, querySelectorAll: () => [] });
  globalThis.document = { createElement: el, getElementsByName: () => [], querySelector: () => null };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => lang, setItem() {} } });
  try {
    const plan = { id: 'plan', name: 'Time Plan', zh: { name: '两小时计划' }, included: true }, samples = { plan: { en: { words: 'x' }, zh: { words: 'y' } } };
    const on = async () => (await makeOwnApps({ $: el, get: async (name) => (name === 'own-apps' ? { apps: [plan] } : { samples }), typedEnter: () => false }).pictures(['plan', 'gone'])).map(({ name, open }) => [name, open]);
    assert.deepEqual(await on(), [['两小时计划', '打开两小时计划']]); lang = 'en'; assert.deepEqual(await on(), [['Time Plan', 'open Time Plan']]);
  } finally { globalThis.document = was; if (stored) Object.defineProperty(globalThis, 'localStorage', stored); else delete globalThis.localStorage; }
});

test('the screen shows the app that was just finished, also when an older answer comes in late', async () => {
  const { makeOwnApps } = await import('../panel/builder.js'), els = {}, was = globalThis.document;
  const el = () => { const kids = []; return { value: '', textContent: '', dataset: {}, style: {}, kids, childNodes: kids, contains: () => false, append(...x) { kids.push(...x); }, replaceChildren(...x) { kids.splice(0, kids.length, ...x); }, setAttribute() {}, addEventListener() {}, querySelectorAll: () => [], focus() {}, scrollIntoView() {}, add() {}, options: [], classList: { add() {}, remove() {}, toggle() {} } }; };
  const $ = (id) => (els[id] ??= el()), words = (e) => [e.textContent, ...(e.kids ?? []).map((k) => (typeof k === 'string' ? k : words(k)))].join(' ');
  const option = globalThis.Option; globalThis.Option = class { constructor(text, value) { Object.assign(this, { text, value }); } };
  globalThis.document = { createElement: (tag) => Object.assign(el(), { tag }), getElementsByName: () => [], querySelector: () => null, activeElement: null, body: null };
  try {
    const mine = { id: 'push', name: 'Push-up Count', about: 'Counts', uses: [], allowed: [], model: '' }, came = { id: 'score', name: 'Score', about: 'Keeps score', included: true, uses: [], allowed: [] };
    let jobs = [], apps = [came], hold = [], ideas = [], has = [], now = builderView({}, makeBuilder({}, { cloud: false }));
    const answer = () => ({ apps: [...apps], jobs: [...jobs], putAway: 0, builder: now, ideas, connectors: [], has });
    const get = (name) => (name === 'own-apps' ? Promise.resolve(answer()) : new Promise((r) => { hold.push(() => r({ samples: {} })); }));
    const own = makeOwnApps({ $, get, call() {}, say() {}, buildPage() {}, tryIt() {}, typedEnter: () => false, post: async (name) => { if (name === 'own-apps-build') jobs = [{ id: 'push', name: 'push-ups', request: 'push-ups', state: 'building', began: Date.now() }]; return { id: 'push' }; }, go: () => {}, play: () => {}, stop: () => {} });
    const early = own.refresh(); await new Promise((r) => { setTimeout(r); });       // it waits for the pictures
    const building = own.build('push-ups'); await new Promise((r) => { setTimeout(r); });
    for (const go of hold.splice(0)) go();
    await early; await new Promise((r) => { setTimeout(r); }); for (const go of hold.splice(0)) go(); await building;
    assert.match(words($('app-now')), /Building: push-ups/); assert.equal(own.busy(), true);
    jobs = []; apps = [mine, came]; await own.refresh();
    assert.match(words($('app-now')), /Push-up Count is ready[\s\S]*Try it/);
    // on its own screen it is changed; a change that is done before the screen asks again is still called a change
    const all = (e) => [e, ...(e.kids ?? []).flatMap((k) => (typeof k === 'string' ? [] : all(k)))], press = (box, name) => all($(box)).find((e) => e.dataset?.act === name).onclick();
    own.show('push'); press('app-end', 'change'); const box = all($('app-part')).find((e) => e.dataset?.act === 'change-text'); box.value = 'bigger'; box.oninput(); press('app-part', 'change-go');
    for (let i = 0; i < 5; i++) await new Promise((r) => { setTimeout(r); }); await own.refresh();
    assert.match(words($('app-part')), /Changed: bigger[\s\S]*Undo[\s\S]*Change it again/);
    own.show('');
    assert.doesNotMatch(words($('came-list')), /Push-up Count/); assert.match(words($('own-list')), /Push-up Count/); assert.match(words($('came-list')), /Score/);
    jobs = [{ id: 'x', name: 'x', request: 'x', state: 'failed', kind: 'noModel', noModel: true, why: 'No answer.' }, { id: 'y', name: 'y', request: 'y', state: 'failed', kind: 'cannot', why: 'Too hard.' }]; await own.refresh();
    assert.match(words($('app-now')), /Try again/); assert.match(words($('app-now')), /Say it differently/);
    // those for work first, those for fun under a heading of their own, which goes away when there are none
    jobs = []; await own.refresh();
    assert.equal($('fun-box').hidden, true); apps = [came, { ...came, id: 'spin-it', name: 'Spin It', fun: true }]; await own.refresh();
    assert.equal($('came-all').hidden, false, 'those for fun wait behind "Show all"'); $('came-all').onclick();
    assert.equal($('fun-box').hidden, false); assert.match(words($('fun-list')), /Spin It/); assert.doesNotMatch(words($('came-list')), /Spin It/);
    // the ideas are the words to build from
    ideas = [{ en: 'My day', zh: '我的一天', 'zh-Hant': '我的一天', needs: '' }]; await own.refresh();
    assert.match(words($('app-ideas-list')), /“My day”/);
    // another model is chosen and saved: the line under the field names the one that builds from now on
    assert.match($('build-now').textContent, /Built on this computer/);
    own.choose('cloud'); $('build-key').value = 'sk-ant-made-up'; const env = { BUILD_PROVIDER: 'anthropic', BUILD_MODEL: 'claude-opus-5-6', ANTHROPIC_API_KEY: 'made-up' };
    now = builderView(env, makeBuilder(env, { cloud: false })); assert.equal(now.cloud, true);
    await $('build-form').onsubmit();
    assert.match($('build-now').textContent, /Claude Opus 5\.6[\s\S]*sent to Anthropic/);
  } finally { globalThis.document = was; globalThis.Option = option; }
});

/** The screen Apps and an app's own screen on a made-up page, with a made-up computer behind it. */
async function ownScreen(run) {
  const { makeOwnApps } = await import('../panel/builder.js'), els = {}, was = globalThis.document, option = globalThis.Option;
  const el = () => { const kids = []; return { value: '', textContent: '', dataset: {}, style: {}, kids, childNodes: kids, contains: () => false, append(...x) { kids.push(...x); }, replaceChildren(...x) { kids.splice(0, kids.length, ...x); }, setAttribute() {}, addEventListener() {}, querySelectorAll: () => [], focus() {}, scrollIntoView() {}, add() {}, options: [], classList: { add() {}, remove() {}, toggle() {} } }; };
  const $ = (id) => (els[id] ??= el()), words = (e) => [e.textContent, ...(e.kids ?? []).map((k) => (typeof k === 'string' ? k : words(k)))].join(' ');
  const all = (e) => [e, ...(e.kids ?? []).flatMap((k) => (typeof k === 'string' ? [] : all(k)))], act = (box, name) => all($(box)).find((e) => e.dataset?.act === name);
  globalThis.Option = class { constructor(text, value) { Object.assign(this, { text, value }); } };
  globalThis.document = { createElement: (tag) => Object.assign(el(), { tag }), getElementsByName: () => [], querySelector: () => null, activeElement: null, body: null };
  try {
    const pc = { apps: [], jobs: [], down: false, sent: [], builds: null };
    const get = async (name) => { if (pc.down) throw new Error('nothing answers'); return name === 'own-apps' ? { apps: [...pc.apps], jobs: [...pc.jobs], putAway: 0, builder: builderView(pc.env ?? {}, makeBuilder(pc.env ?? {}, { cloud: false })), ideas: [], connectors: [], has: [] } : { samples: {} }; };
    const own = makeOwnApps({ $, get, call() {}, say() {}, buildPage: async (text) => { (pc.pages ??= []).push(text); return true; }, tryIt() {}, typedEnter: () => false, go: () => {}, play: (app, lang, left) => { pc.left = left; }, stop: () => {}, back: () => { pc.backs = (pc.backs ?? 0) + 1; }, show: (id) => own.show(id),
      post: async (name, body) => { pc.sent.push(name); (pc.bodies ??= []).push(body); if (pc.asks && /-(?:build|change)$/.test(name)) throw new Error('Nothing was sent.'); if (name === 'own-apps-change') pc.atOnce?.(); if (name === 'own-apps-undo') pc.undone?.(); if (name === 'own-apps-change') return { id: pc.jobs[0]?.id ?? body.id }; if (name === 'own-apps-build' && pc.big && !body.where) return { computer: true }; if (name === 'own-apps-build') pc.jobs = [{ id: 'push', name: body.request, request: body.request, state: 'building', began: Date.now() }]; return { id: 'push' }; } });
    await run({ own, pc, $, words, act });
  } finally { globalThis.document = was; globalThis.Option = option; }
}

test('a build that CanUEven was closed during is said to have stopped, and the wish is in the field again (computer-7)', () => ownScreen(async ({ own, pc, $, words }) => {
  await own.refresh(); await own.build('count my laps');
  assert.match(words($('app-now')), /Building: count my laps/); assert.equal($('app-want').value, '');
  pc.down = true; await own.refresh();
  pc.down = false; pc.jobs = []; await own.refresh();
  assert.equal($('app-want').value, 'count my laps');
  assert.match(words($('app-note')), /CanUEven was closed meanwhile, so the build stopped\. Your wish is in the field again\./);
  assert.doesNotMatch(words($('app-now')), /Building/); assert.equal(own.busy(), false);
}));

test('a game for this computer that CanUEven was closed during is said to have stopped too (computer-7)', async () => {
  const code = read('panel.js'), from = code.indexOf('async function refreshApps()'), body = code.slice(from, code.indexOf('\n}\n', from) + 2);
  const els = {}, $ = (id) => (els[id] ??= { value: '', textContent: '' }), notes = {};
  let answer = () => ({ apps: [{ id: 'g', name: 'pong', request: 'a ping pong game', state: 'building' }] });
  const run = new Function('$', 'call', 'note', 't', `let apps = [], watching = 'g', watchTurn = 0, appsOut = false, openApp = null; const drawApps = () => {}, showApp = () => {}, ownApps = null, pageLanguage = () => 'en'; ${body}; return { refreshApps, watched: () => watching };`)($, async () => answer(), (id, text) => { notes[id] = text; }, (text) => text);
  await run.refreshApps();
  answer = () => { throw new Error('nothing answers'); }; await run.refreshApps();
  answer = () => ({ apps: [] }); await run.refreshApps();
  assert.equal($('app-want').value, 'a ping pong game'); assert.equal(run.watched(), '');
  assert.equal(notes['app-note'], 'CanUEven was closed meanwhile, so the build stopped. Your wish is in the field again.');
});

test('an app that is ready and draws nothing shows its words inside the display, not against its edge', () => ownScreen(async ({ own, pc, $, words }) => {
  await own.refresh(); await own.build('count my laps');
  pc.jobs = []; pc.apps = [{ id: 'push', name: 'Laps', about: 'Counts', uses: [], allowed: [], preview: [{ lines: ['Laps', '12'] }] }]; await own.refresh();
  const all = (e) => [e, ...(e.kids ?? []).flatMap((k) => (typeof k === 'string' ? [] : all(k)))], lens = all($('app-now')).find((e) => e.className === 'lens');
  assert.match(words($('app-now')), /Laps is ready/); assert.equal(lens.kids[0].className, 'words few');
  assert.match(panel, /\.lens \.words \{[^}]*padding: 24px 28px;/);
}));

test('a change that failed while its app was not open: the ways out lead to that app, with the wish', () => ownScreen(async ({ own, pc, $, act }) => {
  pc.apps = [{ id: 'push', name: 'Laps', about: 'Counts', uses: [], allowed: [] }];
  const failed = [{ id: 'push', name: 'Laps', request: 'bigger', state: 'failed', change: true, kind: 'broken', why: 'It did not run.' }];
  pc.jobs = failed; await own.refresh();
  const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => { setTimeout(r); }); };
  pc.jobs = [...failed]; const press = act('app-now', 'simpler').onclick; pc.jobs = []; press(); await settle();
  assert.equal(act('app-part', 'change-text')?.value, 'bigger');
  // no model answered: "Try again" asks for the change to that app, not to none
  own.show(''); pc.jobs = [{ ...failed[0], kind: 'noModel' }]; await own.refresh();
  const again = act('app-now', 'again').onclick; pc.jobs = []; again(); await settle();
  assert.deepEqual(pc.bodies.at(-1), { id: 'push', request: 'bigger', stays: false });
}));

for (const [provider, key, model] of [['anthropic', 'ANTHROPIC_API_KEY', 'claude-opus-5-6'], ['openai', 'OPENAI_API_KEY', 'gpt-5'], ['copilot', 'COPILOT_REQUESTS_KEY', 'gpt-5']]) {
  test(`while "On this computer" is marked and not saved, nothing goes to the service from before: ${provider}`, () => ownScreen(async ({ own, pc, $, words, act }) => {
    pc.env = { BUILD_PROVIDER: provider, BUILD_MODEL: model, [key]: 'made-up' };
    pc.apps = [{ id: 'push', name: 'Laps', about: 'Counts', uses: [], allowed: [], fault: 'It stopped.' }]; await own.refresh();
    const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => { setTimeout(r); }); }, said = /Nothing was sent[\s\S]*press "Done" first/;
    assert.equal(builderView(pc.env, makeBuilder(pc.env, { cloud: false })).cloud, true);
    own.choose('lmstudio'); await own.build('my private wish');
    assert.deepEqual(pc.sent, []); assert.match(words($('app-note')), said); assert.equal($('app-want').value, 'my private wish', 'the wish is still there');
    assert.match(own.undecided(), said, 'panel.js asks this before it builds or changes an app for the computer');
    // "Try again" of a wish that failed: it is neither sent nor taken away
    pc.jobs = [{ id: 'x', name: 'x', request: 'x', state: 'failed', kind: 'noModel', why: 'No answer.' }]; await own.refresh(); act('app-now', 'again').onclick(); await settle();
    assert.deepEqual(pc.sent, []); pc.jobs = []; await own.refresh();
    // a change, and a repair, on the app's own screen
    own.show('push'); act('app-end', 'change').onclick(); const box = act('app-part', 'change-text'); box.value = 'bigger'; box.oninput(); act('app-part', 'change-go').onclick(); await settle();
    assert.deepEqual(pc.sent, []); assert.match(words($('app-one-note')), said); assert.equal(act('app-part', 'change-text').value, 'bigger');
    own.show(''); own.show('push'); act('app-end', 'repair').onclick(); await settle(); assert.deepEqual(pc.sent, []); own.show('');
    // the same choice as the saved one, or none open, holds nothing up
    own.choose(); assert.equal(own.undecided(), ''); await own.build('a wish'); assert.deepEqual(pc.sent, ['own-apps-build']);
  }));
}

test('an app for this computer is built and changed only once the choice of who builds is saved', () => {
  const code = read('panel.js');
  for (const name of ['build', 'change']) { const from = code.indexOf(`async function ${name}(`), body = code.slice(from, code.indexOf('\n}\n', from)); assert.ok(body.indexOf('ownApps.undecided()') > 0 && body.indexOf('ownApps.undecided()') < body.indexOf('await post('), name); }
});

test('before the computer has answered, the screen Apps shows no empty button and no line that waits for its words', () => {
  for (const id of ['came-end', 'build-line', 'own-box', 'own-back']) assert.match(screen('apps'), new RegExp(`id="${id}"[^>]* hidden`), id);
});

test('the apps a person built stand first and open, above the ones that came with CanUEven', () => {
  const apps = screen('apps');
  assert.match(apps, /<details class="short" id="page-apps"[^>]* open hidden><summary><span>Games and apps for this computer<\/span><svg/);
  assert.ok(apps.indexOf('id="own-box"') < apps.indexOf('id="page-apps"') && apps.indexOf('id="page-apps"') < apps.indexOf('id="came-box"'));
  const written = fs.readFileSync(new URL('../panel.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../panel/builder.js', import.meta.url), 'utf8');
  assert.equal(written.match(/t\('Built by \{m\}\.', \{ m: a\.(?:modelName \?\? a\.)?model \}\)/g).length >= 2, true);
});

test('a second failure of the same build is drawn anew: what is said is why it failed now', () => ownScreen(async ({ own, pc, $, words }) => {
  const failed = (kind, why) => [{ id: 'push', name: 'push-ups', request: 'push-ups', state: 'failed', kind, why }];
  pc.jobs = failed('cannot', 'No camera.'); await own.refresh(); assert.match(words($('app-now')), /This app cannot be built\.[\s\S]*No camera\./);
  pc.jobs = failed('noModel', 'Its server is off.'); await own.refresh();                  // it was tried again on the glasses meanwhile
  assert.match(words($('app-now')), /No model answered[\s\S]*Its server is off\./);
}));

test('a change that took a while is called Changed on the app\'s screen, with Undo, also when it made a new version', () => ownScreen(async ({ own, pc, $, words, act }) => {
  const app = { id: 'push', name: 'Push-up Count', about: 'Counts', included: true, uses: [], allowed: [] };
  pc.apps = [app]; await own.refresh(); own.show('push');
  act('app-end', 'change').onclick();
  const box = act('app-part', 'change-text'); box.value = 'bigger'; box.oninput();
  pc.jobs = [{ id: 'push-2', name: 'Push-up Count', request: 'bigger', state: 'building', began: Date.now() }];
  act('app-part', 'change-go').onclick();
  for (let i = 0; i < 5; i++) await new Promise((r) => { setTimeout(r); });
  await own.refresh();                                  // the screen has seen the job at work
  pc.jobs = []; pc.apps = [app, { ...app, id: 'push-2', included: false, updated: 2 }]; await own.refresh();
  assert.match(words($('app-part')), /Changed: bigger[\s\S]*Undo[\s\S]*Change it again/);
}));

for (const [how, atOnce] of [['the AI', false], ['no AI, at once', true]]) {
  test(`a change made by ${how} closes the open app before its news comes: its screen stays, with Changed and Undo`, () => ownScreen(async ({ own, pc, $, words, act }) => {
    const app = { id: 'push', name: 'Push-up Count', about: 'Counts', uses: [], allowed: [], updated: 1 }, settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => { setTimeout(r); }); };
    pc.apps = [app]; await own.refresh(); own.show('push'); act('app-end', 'change').onclick();
    const box = act('app-part', 'change-text'), done = () => { pc.jobs = []; pc.apps = [{ ...app, updated: 2 }]; pc.left(true); }; box.value = 'bigger'; box.oninput();      // the display says of every closing that it was one by hand
    if (atOnce) pc.atOnce = done; else pc.jobs = [{ id: 'push', name: app.name, request: 'bigger', state: 'building', change: true, began: Date.now() }];
    act('app-part', 'change-go').onclick(); await settle();
    if (!atOnce) { await own.refresh(); done(); }
    await own.refresh(); await settle();
    assert.equal(pc.backs ?? 0, 0, 'nobody left the app'); assert.match(words($('app-part')), /Changed: bigger[\s\S]*Undo[\s\S]*Change it again/); assert.doesNotMatch(words($('app-one-note')), /stopped/);
    pc.undone = () => pc.left(true); act('app-part', 'undo').onclick(); await settle(); assert.equal(pc.sent.at(-1), 'own-apps-undo'); assert.equal(pc.backs ?? 0, 0, 'Undo closes it too');
    pc.left(true); assert.equal(pc.backs, 1, 'a double tap afterwards leaves it');
  }));
}

test('a change that hides what an app had saved says so beside Undo, and under Details, as the glasses do', () => ownScreen(async ({ own, pc, $, words, act }) => {
  const app = { id: 'push', name: 'Push-up Count', about: 'Counts', uses: [], allowed: [], kept: 40, updated: 1 }, settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => { setTimeout(r); }); }, said = /What it had saved is not shown\. Undo brings it back\./;
  pc.apps = [app]; await own.refresh(); own.show('push');
  for (const forgets of [false, true]) {
    act('app-end', 'change').onclick(); const box = act('app-part', 'change-text'); box.value = 'prettier'; box.oninput();
    pc.atOnce = () => { pc.apps = [{ ...app, updated: pc.apps[0].updated + 1, canUndo: true, ...(forgets ? { forgets } : {}) }]; }; act('app-part', 'change-go').onclick(); await settle();
    assert.match(words($('app-part')), /Changed: prettier/); assert.equal(said.test(words($('app-part'))), forgets);
    act('app-end', 'details').onclick(); assert.equal(said.test(words($('app-end'))), forgets); act('app-end', 'details').onclick();
  }
  act('app-part', 'undo').onclick(); await settle(); assert.deepEqual(pc.bodies.at(-1), { id: 'push', all: true }, 'back past every change that hides it');
  // deleted for good: the line goes in both places, and Undo is one step
  pc.apps = [{ ...app, updated: 9, canUndo: true, forgets: true }]; await own.refresh(); act('app-end', 'details').onclick(); assert.match(words($('app-end')), said);
  act('app-end', 'forget').onclick(); pc.apps = [{ ...app, updated: 9, canUndo: true, kept: 0 }]; act('app-end', 'forget').onclick(); await settle(); assert.equal(pc.sent.at(-1), 'glassapp-forget');
  assert.doesNotMatch(`${words($('app-part'))} ${words($('app-end'))}`, said); act('app-end', 'undo-last').onclick(); await settle(); assert.deepEqual(pc.bodies.at(-1), { id: 'push' });
}));

test('a wish that may need a bigger screen: the person says where it goes, and nothing is built before', async () => {
  for (const where of ['computer', 'glasses']) await ownScreen(async ({ own, pc, $, words, act }) => {
    const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => { setTimeout(r); }); };
    pc.big = true; await own.refresh(); $('app-want').value = 'a map of my garden'; $('app-build-glasses').onclick(); await settle();
    assert.match(words($('app-note')), /may need a bigger screen than the glasses\. Where do you want to use it\?[\s\S]*On this computer[\s\S]*On my glasses/); assert.equal($('app-note').hidden, false);
    assert.deepEqual([pc.pages ?? [], pc.jobs], [[], []], 'nothing is built yet'); assert.equal($('app-want').value, 'a map of my garden', 'the words are still there');
    act('app-note', where).onclick(); await settle();
    assert.deepEqual([pc.pages ?? [], pc.jobs.map((j) => j.request)], where === 'computer' ? [['a map of my garden'], []] : [[], ['a map of my garden']]);
    if (where === 'glasses') { pc.jobs = [{ ...pc.jobs[0], state: 'failed', kind: 'noModel', why: 'No answer.' }]; await own.refresh(); act('app-now', 'again').onclick(); await settle(); assert.equal(pc.bodies.at(-1).where, 'glasses', '"Try again" does not ask it once more'); }
  });
});

test('the day after Work IQ, a wish that was not sent has a button to look at the words and send them', () => ownScreen(async ({ own, pc, $, words, act }) => {
  const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => { setTimeout(r); }); }, why = 'Work IQ was on today, so nothing was sent. You can send it on the computer, on the screen Apps, or wait a day.';
  const failed = { id: 'x', name: 'x', request: 'draw my levels', state: 'failed', kind: 'today', why, to: 'Anthropic', stays: false };
  pc.jobs = [failed]; await own.refresh(); assert.match(words($('app-now')), /Work IQ was on today, so nothing was sent\./); assert.doesNotMatch(words($('app-now')), /on the screen Apps/, 'this is that screen');
  const press = act('app-now', 'look'); assert.equal(press.textContent, 'Look at the words and send them'); assert.match(press.className, /next/);
  // it goes the way of the field: there the computer shows the words and asks. "Keep here" sends nothing, and the words stay
  pc.jobs = []; pc.asks = true; press.onclick(); await settle();
  assert.deepEqual([pc.sent, pc.bodies.at(-1)], [['own-apps-drop', 'own-apps-build'], { request: 'draw my levels', where: 'glasses', stays: false }]);
  assert.equal($('app-want').value, 'draw my levels'); assert.match(words($('app-note')), /Nothing was sent\./);
  // a change to an app: the same, for that app
  pc.apps = [{ id: 'push', name: 'Laps', about: 'Counts', uses: [], allowed: [] }]; pc.jobs = [{ ...failed, id: 'push', name: 'Laps', request: 'bigger', change: true }]; await own.refresh(); own.show('push');
  const again = act('app-part', 'look').onclick; pc.jobs = []; again(); await settle(); assert.deepEqual(pc.bodies.at(-1), { id: 'push', request: 'bigger', stays: false }); assert.equal(act('app-part', 'change-text').value, 'bigger');
}));

test('a double click on the yes for Delete asks the computer once (computer-9)', () => ownScreen(async ({ own, pc, act }) => {
  pc.apps = [{ id: 'push', name: 'Push-up Count', about: 'Counts', uses: [], allowed: [], model: '' }];
  await own.refresh(); own.show('push'); act('app-end', 'delete').onclick();
  const yes = act('app-end', 'delete-yes');
  await Promise.all([yes.onclick(), yes.onclick()]);
  assert.equal(pc.sent.filter((name) => name === 'own-apps-delete').length, 1);
}));

test('out of an app\'s screen the keyboard stays on the card, also when the browser then takes its own step back', async () => {
  const code = read('panel.js'), from = code.indexOf('function go(name, fromPage = false)'), to = code.indexOf('/** In a narrow window', from);
  const focused = [], steps = [], shown = [], hear = {}, location = { hash: '#app-pong' };
  const el = (id) => ({ id, hidden: false, classList: { contains: () => false }, style: { setProperty() {} }, closest() { return this; }, querySelector: (what) => ({ focus: () => focused.push(what) }), setAttribute() {}, removeAttribute() {} });
  const els = {}, $ = (id) => (els[id] ??= el(id)), history = { state: { app: 'pong' }, replaceState: (a, b, hash) => { location.hash = hash; }, pushState() {}, back: () => { location.hash = '#apps'; hear.popstate(); } };
  const window = { scrollTo() {}, addEventListener: (name, fn) => { hear[name] = fn; } };
  let open = 'pong';
  const ownApps = { show: (id) => { shown.push(id); const was = open; open = id; return !id && Boolean(was); }, refresh() {} };
  const run = new Function('$', 'ownApps', 'history', 'location', 'window', 'setTimeout', 'document', `const screens = ['home', 'apps'], openMenu = () => {}, forgetHomeKey = () => {}, drawUnsaved = () => {}, drawStopped = () => {}, placeDisplay = () => {}, refreshApps = () => {}; ${code.slice(from, to)}; return { go, leaveApp };`)($, ownApps, history, location, window, (fn) => steps.push(fn), { querySelectorAll: () => [] });
  run.go('app-pong'); run.leaveApp();
  assert.deepEqual(shown, ['pong'], 'nothing is drawn before the browser has taken its step: that step would take the keyboard off the card again');
  for (const step of steps.splice(0)) step();
  assert.deepEqual(shown, ['pong', '']);
  assert.deepEqual(focused, [], 'the card has the keyboard: the heading does not take it');
  assert.equal(location.hash, '#apps');
});

// ---- Home: one state at a time ----
const inZh = wordsIn('zh', { ...screens.ZH, ...screens.HEARD, ...privacy }, screens.FORMS);
const now = 1_800_000_000_000, wifi = [{ kind: 'wifi', label: 'Same Wi-Fi' }];
const good = { ok: true, llm: { ok: true, at: 'here', loaded: true }, stt: { ok: true, at: 'here' } };
const down = (code, more = {}) => ({ ok: false, llm: { ok: false, at: 'here', code, error: 'Why it does not answer.', ...more }, stt: good.stt });
const pc = (more = {}) => ({ targets: wifi, phoneSeenAt: 0, platform: 'win32', ...more }), here = pc({ phoneSeenAt: now - 1000 });
const E2B = { name: 'Gemma 4 E2B', gb: 4.4 };
const table = [
  ['nothing answers any more', { health: null, pc: pc() }, 'stopped', /^To start it again, double-click windows-start\.bat in the CanUEven folder and leave its window open\.$/],
  ['... and there is a shortcut', { health: null, pc: pc(), shortcut: true }, 'stopped', /double-click CanUEven on the desktop/],
  ['no LM Studio on this computer', { health: down('unreachable'), pc: pc(), lm: { missing: true } }, 'try first', /^This is what the glasses show\. No glasses and no AI needed\.$/],
  ['nothing is chosen, and LM Studio is not asked yet', { health: down('unreachable', { none: { en: 'x' } }), pc: pc() }, 'try first', /No glasses/],
  ['LM Studio was never opened', { health: down('unreachable'), pc: pc(), lm: { unopened: true } }, 'try first', /./],
  ['a company answers: LM Studio does not matter', { health: { ...good, llm: { ok: true, cloud: true, provider: 'OpenAI' } }, pc: pc(), lm: { missing: true } }, 'first', /This computer is ready/],
  ['its server is off', { health: down('unreachable'), pc: here, lm: { inUse: true } }, 'fault', /^Its server is off/],
  ['it could not be started', { health: down('unreachable'), pc: here, lm: { inUse: true, startWhy: 'LM Studio did not start.' } }, 'fault', /^LM Studio did not start\.$/],
  ['LM Studio on another computer', { health: down('unreachable', { at: 'network' }), pc: here, lm: { inUse: true } }, 'fault', /^Why it does not answer/],
  ['it is starting', { health: down('unreachable'), pc: pc(), lm: { inUse: true, starting: true } }, 'loading', /^LM Studio is starting\. Meanwhile, connect your glasses\.$/],
  ['the chosen model is gone', { health: down('model gone', { name: 'Good' }), pc: pc(), lm: { inUse: true } }, 'model gone', /^LM Studio no longer has Good\.$/],
  ['it did not load, another one is there', { health: down('not loaded', { name: 'Good' }), pc: pc(), lm: { inUse: true, model: { inWay: [{ name: 'A OCR' }] } } }, 'not loaded', /^A OCR is loaded too and may be taking the memory\. Unloading it deletes nothing\.$/],
  ['... or two', { health: down('not loaded', { name: 'Good' }), pc: pc(), lm: { inUse: true, model: { inWay: [{ name: 'A OCR' }, { name: 'B' }] } } }, 'not loaded', /^A OCR, B are loaded too/],
  ['... or none', { health: down('not loaded', { name: 'Good' }), pc: pc(), lm: { inUse: true, model: {} } }, 'not loaded', /^There may be too little memory\./],
  ['the model that loads has a name', { health: { ...good, llm: { ok: true, at: 'here', loading: true, name: 'Good' } }, pc: pc() }, 'loading', /^Good is loading\. Meanwhile, connect your glasses\.$/],
  ['a token is asked for', { health: down('token'), pc: pc(), lm: { inUse: true } }, 'fault', /^Why/],
  ['the key is refused', { health: down('key', { cloud: true, provider: 'OpenAI' }), pc: pc() }, 'fault', /^Why/],
  ['no model', { health: down('no model'), pc: pc(), lm: { inUse: true, suggestion: E2B } }, 'no model', /^Download one here\. Meanwhile, connect your glasses\.$/],
  ['the download broke off', { health: down('no model'), pc: pc(), lm: { inUse: true, suggestion: E2B, download: { error: 'The disk is full.' } } }, 'no model', /^The disk is full\.$/],
  ['a model is on its way', { health: down('no model'), pc: pc(), lm: { inUse: true }, getting: 'half' }, 'loading', /^It is used as soon as it is here\. Meanwhile, connect your glasses\.$/],
  ['the model is too large', { health: { ...good, llm: { ok: true, at: 'here', loaded: false } }, pc: pc(), lm: { inUse: true, model: { tooBig: true }, suggestion: E2B } }, 'no model', /Gemma 4 E2B \(4\.4 GB\) fits/],
  ['the model is loading', { health: { ...good, llm: { ok: true, at: 'here', loading: true } }, pc: pc() }, 'loading', /^The model is loading\. Meanwhile, connect your glasses\.$/],
  ['the hearing is on its way', { health: { ...good, ok: false, stt: { ok: false, loading: true, error: 'On its way.' } }, pc: pc() }, 'loading', /^On its way/],
  ['the hearing is missing', { health: { ...good, ok: false, stt: { ok: false, error: 'It is missing.' } }, pc: pc() }, 'fault', /^It is missing/],
  ['the phone is not asked yet', { health: good, pc: null }, 'starting', /./],
  ['the first day', { health: good, pc: pc() }, 'first', /This computer is ready/],
  ['... and nothing comes', { health: good, pc: pc(), openFor: 100000 }, 'first', /firewall is the usual reason: open "It does not connect"/, true],
  ['the phone was here', { health: good, pc: pc({ phoneSeenAt: now - 9e5 }) }, 'away', /Scan the code again/],
  ['a new day', { health: good, pc: pc(), before: true, openFor: 100000 }, 'away', /Scan the code again/],
  ['an old code', { health: good, pc: pc({ phoneSeenAt: now - 9e5, phoneOldCodeAt: now - 1000 }) }, 'away', /old code/, true],
  ['only this computer', { health: good, pc: pc({ targets: [], localOnly: true }) }, 'blocked', /no connections from other devices/],
  ['no network', { health: good, pc: pc({ targets: [] }) }, 'no network', /Connect this computer to Wi-Fi/],
  ['Work IQ without an encrypted way', { health: good, pc: pc({ targets: [], encryptedOnly: true }) }, 'no safe way', /no encrypted connection is set up/],
  ['the phone is there', { health: good, pc: here }, 'glasses', /glasses light up/],
  ['the glasses did not take it', { health: good, pc: here, setup: { glasses: 'refused' } }, 'first', /did not take it/, true],
  ['... with a code from before', { health: good, pc: { ...here, phoneWay: 'open' }, setup: { glasses: 'refused' } }, 'glasses', /did not take it/, true],
  ['an ordinary browser', { health: good, pc: here, setup: { glasses: 'browser' } }, 'first', /tap Scan QR there/, true],
  ['no question yet', { health: good, pc: here, setup: { glasses: 'glasses' } }, 'question', /Why is the sky blue/],
  ['... but on an earlier day', { health: good, pc: here, setup: { glasses: 'glasses' }, before: true }, 'daily', /Tap the touchpad/],
  ['the microphone did not start', { health: good, pc: here, setup: { glasses: 'glasses', asked: 'microphone' }, before: true }, 'question', /Allow the microphone/, true],
  ['all is well', { health: good, pc: here, setup: { glasses: 'glasses', asked: 'answered' } }, 'daily', /tap again to send/],
];

test('Home is in one state at a time, and each says what is so or what to do, in both languages', () => {
  const met = new Set();
  for (const [name, input, state, lead, stuck = false] of table) {
    const is = setup.homeState({ now, ...input }); met.add(is.state);
    assert.equal(is.state, state, name); assert.match(is.lead, lead, name); assert.equal(is.stuck || ['fault', 'no model'].includes(state), stuck || ['fault', 'no model'].includes(state), name);
    assert.ok(is.title, name); assert.ok(chinese(inZh(is.title)), is.title);
    if (!/^(?:Why|On its way|It is missing|The disk is full\.|LM Studio did not start\.)/.test(is.lead)) assert.ok(chinese(inZh(is.lead)), is.lead);
  }
  assert.deepEqual([...met].sort(), Object.keys(setup.HOME_PARTS).sort(), 'every state is tried');
  assert.equal(setup.homeState({ now, health: down('not loaded', { name: 'Good' }), pc: pc() }).state, 'starting', 'what else is in memory is not known yet: no reason is given that may change at once');
  for (const platform of ['win32', 'darwin', 'linux']) for (const shortcut of [true, false]) assert.ok(chinese(inZh(`CanUEven has stopped. ${setup.startAgain(platform, shortcut)}`)));
});

test('a phone that can be read along: Home says so under the title in every state it is connected in, with one button for the code', () => {
  const scan = (more, way = 'open') => setup.homeState({ health: good, pc: { ...here, phoneWay: way }, now, ...more }).scan;
  const connected = [{}, { setup: { glasses: 'refused' } }, { setup: { glasses: 'glasses' } }, { setup: { glasses: 'glasses', asked: 'microphone' } }, { setup: { glasses: 'glasses', asked: 'answered' } }, { setup: { glasses: 'glasses' }, before: true }];
  for (const more of connected) { assert.equal(scan(more), true, JSON.stringify(more)); for (const way of ['sealed', 'encrypted', 'old', '']) assert.equal(scan(more, way), false, `${way} ${JSON.stringify(more)}`); }
  // nobody was ever connected, something else comes first, or the code stands there anyway
  for (const more of [{ pc: pc() }, { health: null }, { health: down('unreachable'), lm: { inUse: true } }, { health: { ...good, stt: { ok: false, error: 'It is missing.' } } }, { setup: { glasses: 'browser' } }]) assert.equal(scan(more), false, JSON.stringify(more));
  const home = screen('home'), line = home.match(/id="scan-again" hidden><p>([^<]+)<\/p>/)?.[1] ?? '';
  assert.match(line, /^Scan the code again with your phone\./); assert.ok(chinese(inZh(line)), line); assert.doesNotMatch(line, /secure/i);
  assert.ok(home.indexOf('id="scan-again"') < home.indexOf('id="home-wait"'), 'right under the title and its sentence');
});

test('each part of Home belongs to a state, stays hidden until then, and every page of the menu has its words', () => {
  const home = screen('home');
  for (const id of new Set(Object.values(setup.HOME_PARTS).flat())) assert.match(home, new RegExp(`id="${id}"[^>]* hidden>`), id);
  // the code stands in the states that need it scanned, and is a press away in the others
  for (const [state, parts] of Object.entries(setup.HOME_PARTS)) assert.equal(parts.includes('connect'), ['first', 'away'].includes(state), state);
  assert.equal((home.match(/class="text show-code"/g) ?? []).length, 1, 'one, always at the same place');
  // it says why the code went, in every language, right under the title
  const hides = home.match(/id="phone-hides">([^<]+)</)?.[1] ?? ''; assert.ok(chinese(inZh(hides)), hides);
  assert.ok(home.indexOf('id="scan-again"') < home.indexOf('id="phone-line"') && home.indexOf('id="phone-line"') < home.indexOf('id="home-wait"'));
  // blue means "do this next": none where all is well
  for (const part of ['home-build', 'works', 'home-glass', 'connect']) { const from = home.indexOf(`id="${part}"`), end = home.indexOf('class="gap', from); assert.doesNotMatch(home.slice(from, end < 0 ? undefined : end), /class="btn next"/, part); }
  assert.deepEqual([...panel.matchAll(/<button class="go" data-go="([a-z]+)"/g)].map((m) => m[1]), ['home', 'try', 'apps', 'things', 'connectors', 'settings']);
});

test('a page whose script never began says so by itself after a while, and one that began does not', () => {
  const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), app = read('app.html'), panel = read('panel.html');
  for (const [page, what, script] of [[app, 'Scan the code again.', app.slice(app.lastIndexOf('<script type="module">'))], [panel, 'Load it again', read('panel.js')]]) {
    const late = page.match(/<p id="late"[^>]*>(.*?)<\/p>/)?.[1] ?? '';
    assert.ok(late.includes('This page did not load completely.') && late.includes(what) && /[\u4e00-\u9fff]/.test(late), late || 'no such line');
    assert.match(page, /#late \{[^}]*animation: late-line [\d.]+s 15s backwards/, 'no script is needed for it');
    assert.match(page, /@keyframes late-line \{ from, to \{ visibility: hidden; max-height: 0; /, 'and it takes no room until then');
    assert.match(script.replace(/^(?:<script[^>]*>|import .*|\/\/.*|\s*)\n/gm, '').split('\n').slice(0, 3).join('\n'), /\$\('late'\)\.hidden = true;/, 'the first thing it does');
  }
});

test('what is running is one fact a line, with its Chinese words, and says where questions go', () => {
  const facts = (health, more = {}) => setup.homeFacts({ health, pc: here, setup: { glasses: 'glasses' }, now, ...more });
  assert.deepEqual(facts(good), [['Model', 'Ready, on this computer', true], ['Hearing', 'Ready, on this computer', true], ['Phone', 'Connected', true], ['Glasses', 'Showing CanUEven', true]]);
  // how the phone is connected: never called secure, and red only where somebody can simply read along
  for (const [way, words, ok] of [['open', /Not encrypted: others on this network may be able to read along\. Scan the code on Home again/, false], ['old', /over an encrypted connection, with an old code that will stop working\. Scan the code on Home again/, false], ['sealed', /Hidden from people who only listen, not from someone who tampers/, true], ['encrypted', /over an encrypted connection/, true]]) {
    const [, text, well] = facts(good, { pc: { ...here, phoneWay: way } }).find(([name]) => name === 'Phone');
    if (way === 'open') { assert.equal(text, 'Connected, with an old code', 'the top of Home says the rest (#scan-again)'); assert.equal(well, false); assert.ok(chinese(inZh(text))); assert.match(setup.phoneWay({ ...here, phoneWay: way }, now), words); continue; }
    assert.match(text, words); assert.equal(well, ok); assert.ok(chinese(inZh(text)), text); assert.doesNotMatch(text, /secure|safe|protected/i);
    assert.equal(setup.phoneWay({ ...here, phoneWay: way }, now), text, 'the same line in Settings');
    assert.equal(setup.phoneWay({ ...here, phoneWay: way }, now + 90000), 'No phone is connected now.');
  }
  assert.ok(chinese(inZh('No phone is connected now.')));
  assert.deepEqual(facts({ ...good, llm: { ok: true, cloud: true, provider: 'OpenAI' } }, { pc: pc() })[0], ['Model', 'Ready, at OpenAI, over the internet', true]);
  const all = [good, down('unreachable'), { ...good, llm: { ok: true, at: 'network' } }, { ...good, llm: { ok: true, at: 'here', loaded: false } }, ...['program', 'lmstudio'].map((via) => ({ ...good, workIq: { on: true, via } }))].flatMap((h) => facts(h));
  for (const [name, text] of all) { assert.ok(chinese(inZh(name)) || name === 'Work IQ', name); assert.ok(chinese(inZh(text)), text); }
  assert.deepEqual(facts(null), []);
});

test('the few words in the menu promise no more than all of it does', () => {
  const few = (llm = {}, more = {}, wishes = '') => { const h = { llm: { cloud: false, provider: 'LM Studio', at: 'here', ...llm }, stt: { at: 'here' }, services: { outside: [] }, ...more }; return setup.inFewWords(h, privacyOf(h, wishes)); };
  assert.equal(few(), 'Private, on this computer'); assert.equal(setup.inFewWords(null, privacyOf(null)), 'Not running');
  assert.equal(few({ cloud: true, provider: 'OpenAI', at: undefined }), 'Questions go to OpenAI'); assert.equal(few({ at: 'llm.example.com' }), 'Questions go to llm.example.com');
  const less = [few({ at: 'network' }), few({}, { stt: { at: 'network' } }), few({}, { stt: { at: 'speech.example.com' } }), few({}, { services: { outside: ['Todoist'] } }), few({}, {}, 'Anthropic'), few({}, { workIq: { on: true } })];
  for (const x of less) { assert.doesNotMatch(x, /on this computer/); assert.ok(chinese(inZh(x)), x); }
  assert.equal(less[2], 'Speech goes to the internet'); assert.match(less[5], /^Work IQ is on\. .*Even app/);
});

test('Try it begins with six sentences: the calendar when there is one, sums when not', () => {
  assert.equal(FIRST.length, 7); assert.deepEqual(FIRST.slice(0, 2), ['calendar', 'sums']);
  for (const id of FIRST) assert.ok(SAYINGS.some((s) => s.id === id), id);
  const first = (id) => SAYINGS.find((s) => s.id === id).words.en.say[0];
  assert.deepEqual(['sums', 'timer', 'list', 'apps'].map(first), ['What time is it in Tokyo?', 'Remind me at three to call home', 'Shopping list with milk, eggs and bread', 'Make me an app that tracks my time per project']);
  assert.match(read('panel/look.js'), /TOLD = \[[^\]]*'interpreter', 'captions'/, 'what the microphone does is told beside the sentence');
});

/** A canvas that writes down what is asked of it. */
function recorder(width) {
  const did = [], state = {}, c = new Proxy(state, {
    get: (_, k) => (k === 'canvas' ? { width, height: width / 2 } : k === 'measureText' ? (s) => ({ width: [...s].length * 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) : k in state ? state[k] : (...x) => { did.push([k, ...x.map((v) => (typeof v === 'object' ? 'object' : v))]); return { addColorStop() {} }; }),
    set: (_, k, v) => { state[k] = v; if (typeof v !== 'object') did.push([k, v]); return true; },
  });
  return { c, did };
}
test('pictures are drawn with twice the dots on the computer, and unchanged for the glasses', () => {
  const shapes = [{ text: '18 min', at: [20, 20], size: 40 }, { path: [0, 100, 200, 100] }, { box: [10, 120, 100, 40] }, { circle: [300, 100, 40] }, { icon: 'clock', at: [400, 60], size: 40 }];
  const glasses = recorder(WIDTH), computer = recorder(WIDTH * 2);
  paint(glasses.c, shapes); paint(computer.c, shapes);
  assert.equal(WIDTH, 576); assert.equal(HEIGHT, 288);
  const scales = ({ did }) => did.filter(([k]) => k === 'setTransform');
  assert.deepEqual(scales(glasses), [['setTransform', 1, 0, 0, 1, 0, 0]]); assert.deepEqual(scales(computer), [['setTransform', 2, 0, 0, 2, 0, 0]]);
  // everything else is asked for at the same places: only the scale differs
  assert.deepEqual(glasses.did.filter(([k]) => k !== 'setTransform'), computer.did.filter(([k]) => k !== 'setTransform')); assert.ok(glasses.did.length > 8);
});

test('the line "Thinking" on Settings has its own Chinese, not the words for "the AI is thinking now"', () => {
  const t = wordsIn('zh', screens.ZH, screens.FORMS);
  assert.match(read('panel.html'), /<span>Thinking&#8203;<\/span>/);
  assert.equal(t('Thinking\u200b'), '思考'); assert.equal(t('Thinking'), '正在思考');
});

test('the line "Away from this Wi-Fi" on Settings is named without the quotation marks it has inside a sentence', () => {
  const t = wordsIn('zh', screens.ZH, screens.FORMS);
  assert.match(read('panel.html'), /<span>Away from this Wi-Fi&#8203;<\/span>/);
  assert.equal(t('Away from this Wi-Fi\u200b'), '不在同一个 Wi-Fi 时'); assert.equal(t('Away from this Wi-Fi'), '“不在同一个 Wi-Fi 时”');
});

test('a download on a Chinese Home says how far it is in Chinese too', () => {
  const t = wordsIn('zh', screens.ZH, screens.FORMS);
  for (const p of ['starting', 'paused in LM Studio', '2.1 of 6.3 GB', '2.1 of 6.3 GB, about a minute left', '2.1 of 6.3 GB, about 4 minutes left']) {
    const said = t(`LM Studio is downloading Model A: ${p}. It is loaded by itself when it is here.`);
    assert.doesNotMatch(said.replace(/LM Studio|Model A|GB/g, ''), /[A-Za-z]{2}/, said);
    const home = t(`LM Studio is downloading Model A: ${p}`);                                // Home says the shorter line
    assert.doesNotMatch(home.replace(/LM Studio|Model A|GB/g, ''), /[A-Za-z]{2}/, home); assert.match(home, /^LM Studio 正在下载 Model A：/);
  }
});

test('nothing in the frame jumps or is squeezed: room is kept while things load, and a narrow closed line keeps its name in one piece', () => {
  const nav = panel.slice(panel.indexOf('<nav'), panel.indexOf('</nav>')), from = panel.indexOf('@media (max-width: 800px)'), narrow = panel.slice(from, panel.indexOf('@media (prefers-reduced-motion', from));
  assert.deepEqual([...nav.matchAll(/<button[^>]*data-go="(\w+)"[^>]*\shidden/g)].map((m) => m[1]), [], 'a menu entry that comes later pushes the ones under it down');
  assert.equal((screen('home').match(/<li class="card wait"/g) ?? []).length, 3, 'the three pictures have their room before they are painted');
  assert.match(panel, /\.card\.wait \{[^}]*visibility: hidden/);
  assert.match(narrow, /summary \{ grid-template-columns: fit-content\(60%\) minmax\(0, 1fr\)/);
  assert.match(panel, /#home-wait \{[^}]*flex-wrap: nowrap/);
  assert.match(panel, /\.menu \.news \{[^}]*display: inline-block/, 'read out as two words, not "Try itnew"');
});

test('a phone-sized window with very large text: the four touches share the width, and do not push the page sideways (everybody 6)', () => {
  const from = panel.indexOf('@media (max-width: 800px)'), narrow = panel.slice(from, panel.indexOf('@media (prefers-reduced-motion', from));
  assert.match(narrow, /\.touches \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \} \.touches \.btn \{ white-space: normal; \}/);
});

test('Settings does not move when the saved settings arrive: the line under "Send by itself" has its room, as most will see it', () => {
  assert.match(read('panel.html'), /<small id="after-pause-note">/, 'there from the start; drawHearing takes it away only with "Hears better" ticked');
  assert.match(read('panel.html'), /id="speech-goes" hidden>/, 'an empty line takes no room before the computer has answered');
});

test('at a large zoom the phone\'s code fits the window and is brought into sight, and a focused button stays there', () => {
  assert.match(panel, /\.setup \.code \{ width: min\(240px, calc\(100vh - 48px\)\); \}/, 'never taller than the window');
  assert.match(read('panel.js'), /if \(codeOpen\) \$\('connect'\)\.querySelector\('\.code'\)\.scrollIntoView\(\{ block: 'center' \}\);/);
  assert.match(read('panel/builder.js'), /\$\('app-ideas'\)\.hidden = true; if \(\$\('wish'\)\.getClientRects\?\.\(\)\.length !== 0\) document\.activeElement\?\.scrollIntoView\?\.\(\{ block: 'nearest' \}\); \}/, 'what moved up is scrolled back to');
});

test('"More choices in Settings" goes to the chosen service on the screens as they are now', () => {
  const [, body] = /\$\('use-cloud'\)\.onclick = async \(\) => \{([^]*?)\n\};/.exec(read('panel.js'));
  assert.doesNotMatch(body, /closest\('\.box'\)/, 'Settings has no boxes any more: this failed, and the keyboard stayed behind');
  assert.match(body, /form\.elements\.provider\[2\]\.scrollIntoView\(\{ block: 'center' \}\)/);
});

test('a key pasted with a quote mark before it is told what is wrong, not that it is unknown', () => {
  const h = homeChoice({ post: async () => ({}) });
  h.type('“sk-proj-made-up'); assert.match(h.page.$('home-key-note').textContent, /character in it that no key has/);
  h.type('hello'); assert.match(h.page.$('home-key-note').textContent, /does not recognise this key/);
});

test('“No Scan QR button?” keeps its own Chinese beside the button that says No', () => {
  const t = wordsIn('zh', screens.ZH, screens.FORMS), line = seenIn(/<p>[^<]*<b>Scan QR<\/b> button\?[\s\S]*?<\/p>/.exec(read('panel.html'))[0]);
  assert.match(t(line[0].trim()), /找不到/, line[0]);
  assert.equal(t('No'), '不用');
});

test("the sign-in at Even's site is Home's first step until an Even app has opened the code, whatever its glasses did", () => {
  for (const [was, ended] of [[null, false], [{ met: false, glasses: '' }, false], [{ met: false, glasses: 'browser' }, false], [{ met: false, glasses: 'refused' }, true], [{ met: false, glasses: 'lost' }, true], [{ met: true, glasses: '' }, true]]) assert.equal(setup.evenAppCame(was), ended, JSON.stringify(was));
  const steps = /<ol class="numbers big">([\s\S]*?)<\/ol>/.exec(screen('home'))[1].split('<li').slice(1), t = wordsIn('zh', screens.ZH, screens.FORMS);
  assert.equal(steps.length, 3); assert.match(steps[0], /^ id="sign-in" hidden>/, 'not shown before it is known');
  assert.deepEqual(seenIn(steps[0]).map((x) => t(x)), ['只需一次：请登录 ', 'hub.evenrealities.com', '，用你的 Even 账号。然后完全关闭 Even 应用，再重新打开。']);
});

test('hearing that does not work hides no way to the phone: the code is there as long as no phone has come', () => {
  const health = { llm: { ok: true }, stt: { ok: false, error: 'No speech-to-text here.' } }, pc = { targets: [{}] };
  assert.equal(setup.homeState({ health, pc }).code, true);
  assert.ok(!setup.homeState({ health, pc: { targets: [{}], phoneSeenAt: 1 } }).code);
  assert.ok(!setup.homeState({ health, pc: { targets: [] } }).code);
  assert.match(read('panel.js'), /id === 'connect' && \(now\.code/);
});

test('while the AI is on its way Home already shows the code, or says what the phone that is there can do', () => {
  const ways = [['starting', { health: down('unreachable'), lm: { inUse: true, starting: true } }], ['loading', { health: { ...good, llm: { ok: true, at: 'here', loading: true } } }],
    ['downloading', { health: down('no model'), lm: { inUse: true }, getting: 'half' }], ['no model', { health: down('no model'), lm: { inUse: true, suggestion: E2B } }],
    ['hearing', { health: { ...good, ok: false, stt: { ok: false, loading: true, error: 'On its way.' } } }]];
  const at = (input, more) => setup.homeState({ now, ...input, ...more });
  for (const [name, input] of ways) {
    for (const more of [{ pc: pc() }, { pc: pc(), before: true }, { pc: pc({ phoneSeenAt: now - 9e5 }) }]) {      // the first day, a new day, a phone that has gone
      const is = at(input, more); assert.equal(is.code, true, name); assert.match(is.lead, /\. Meanwhile, connect your glasses\.$/, name); assert.ok(name === 'hearing' || chinese(inZh(is.lead)), is.lead);
    }
    for (const phone of [{ glasses: 'glasses' }, { glasses: 'glasses', asked: 'answered' }, { glasses: 'glasses', asked: 'failed' }]) {
      const is = at(input, { pc: here, setup: phone }); assert.ok(!is.code, name);
      assert.match(is.lead, name === 'hearing' ? /\. Your phone is connected\.$/ : /\. Your phone is connected: timers and lists work already\.$/, name); assert.ok(name === 'hearing' || chinese(inZh(is.lead)), is.lead);
    }
    for (const none of [null, pc({ targets: [] }), pc({ targets: [], localOnly: true }), pc({ targets: [], encryptedOnly: true })]) { const is = at(input, { pc: none }); assert.ok(!is.code, name); assert.doesNotMatch(is.lead, /glasses|phone/, name); }
    // a page that has just opened has not said yet whether it has the glasses: the code does not go away for that moment
    const opening = at(input, { pc: here, setup: { glasses: '' } }); assert.equal(opening.code, true, name); assert.doesNotMatch(opening.lead, /work already/, name);
    // nothing comes for a while: the usual reasons are said now, in the words that stand there when all is ready, so the code does not move then
    const long = at(input, { pc: pc(), openFor: 91000 }); assert.deepEqual([long.code, long.stuck], [true, true], name); assert.match(long.lead, /^No phone has reached this computer yet\..*firewall/, name); assert.ok(chinese(inZh(long.lead)));
    assert.equal(long.lead, at({ health: good }, { pc: pc(), openFor: 91000 }).lead, name);
    // the phone's camera opened it: what to do about that is said now, not after a download of an hour
    const camera = at(input, { pc: here, setup: { glasses: 'browser' } }); assert.deepEqual([camera.code, camera.stuck], [true, true], name); assert.match(camera.lead, /tap Scan QR there/, name);
  }
  // whether a model is on its way is not known before LM Studio has said so: no fault until then
  const soon = at({ health: down('no model'), lm: null }, { pc: pc() }); assert.deepEqual([soon.state, soon.title], ['starting', 'Looking for LM Studio...']); assert.ok(chinese(inZh(soon.title)));
  // the download has just ended, and the health answer is from before: not a fault for a moment
  const ended = at({ health: down('no model'), lm: { inUse: true, model: { id: 'x' }, suggestion: null, download: { state: 'completed', error: '' } } }, { pc: pc() }); assert.deepEqual([ended.state, ended.code], ['loading', true]);
  // the code does not go away again when the start or the download fails, and what is wrong is said alone
  for (const [state, input] of [['fault', { health: down('unreachable'), lm: { inUse: true, startWhy: 'LM Studio did not start.' } }], ['no model', { health: down('no model'), lm: { inUse: true, suggestion: E2B, download: { error: 'The disk is full.' } } }]]) {
    const is = at(input, { pc: pc() }); assert.deepEqual([is.state, is.code], [state, true]); assert.match(is.lead, /^(LM Studio did not start|The disk is full)\.$/);
    assert.ok(!at(input, { pc: here, setup: { glasses: 'glasses' } }).code); assert.ok(!at(input, { pc: pc({ targets: [] }) }).code);
  }
});

test('the speech model did not arrive: Home says so in every state, once, and takes nothing away from the step one is at', () => {
  const error = 'The speech model did not arrive.', bad = { ok: false, error }, busy = { ok: false, loading: true, error: 'On its way.' };
  const at = (input, stt) => setup.homeState({ now, ...input, health: input.health && { ...input.health, stt } }), rest = ({ hearing, ...is }) => is;
  const before = new Set();
  for (const [name, input] of table.filter(([, { health }]) => health?.stt.ok && !(health.llm.ok && !health.llm.loading && !(health.llm.loaded === false)))) {
    const is = at(input, bad); before.add(is.state);
    assert.equal(is.hearing, error, name); assert.ok(!is.lead.includes(error), name);
    assert.deepEqual([is.state, is.title, is.code, is.stuck], [at(input, good.stt).state, at(input, good.stt).title, at(input, good.stt).code, at(input, good.stt).stuck], `${name}: nothing else moves`);
    for (const stt of [good.stt, busy, { ok: false, checking: true }]) assert.equal(at(input, stt).hearing, '', `${name}: here, on its way, or not known yet`);
    assert.deepEqual(rest(is), rest(at(input, busy)), name);
  }
  assert.deepEqual([...before].sort(), ['fault', 'loading', 'model gone', 'no model', 'not loaded', 'try first']);
  // it is what Home is about: the title and its sentence say it, and not a second time
  const last = at({ health: good, pc: pc() }, bad); assert.deepEqual([last.title, last.lead, last.hearing], ['The hearing is not ready', error, '']);
  assert.equal(at({ health: null, pc: pc() }).hearing, ''); assert.equal(at({ health: down('no model'), lm: null, pc: pc() }, bad).hearing, '', 'this very second it says that it is looking');
  // nor under "What is running", which can stand on the same screen
  const facts = (said) => setup.homeFacts({ health: { ...down('unreachable'), stt: bad }, pc: pc(), said }).find(([what]) => what === 'Hearing');
  assert.deepEqual(facts(false), ['Hearing', error, false]); assert.deepEqual(facts(true), ['Hearing', 'Not ready. The reason is further down.', false], 'and where to look for it'); assert.ok(chinese(inZh('Not ready. The reason is further down.')));
  const home = screen('home'), line = home.match(/id="home-hearing"[^>]* hidden><h3 tabindex="-1">([^<]+)<\/h3><p class="soft"><\/p>/)?.[1] ?? '';
  assert.ok(chinese(inZh(line)), 'its words, in both languages'); assert.ok(chinese(inZh('The hearing is not ready. Why?')));
  for (const id of ['home-try', 'where-from', 'fix', 'connect']) assert.ok(home.indexOf(`id="${id}"`) < home.indexOf('id="home-hearing"'), `below ${id}`);
});

test('a downloaded update says that the start window has to be closed too: with only the page closed, the old version comes back', () => {
  const said = read('panel.js').match(/`(Version \$\{upd\.ready\} is downloaded and checked\.[^`]*)`/)?.[1].replace('${upd.ready}', '9.9.9') ?? '';
  assert.match(said, /start window too, not only this page/);
  for (const [lang, words] of [['zh', /不只是这个页面[^]*启动窗口/], ['zh-Hant', /不只是這個頁面[^]*啟動視窗/]]) assert.match(wordsIn(lang, screens.ZH, screens.FORMS)(said), words);
});

test('no AI answers yet: the reason under the step does not say that typed questions work, in English and in Chinese', () => {
  const messages = ['fetch failed', 'Forbidden access to file', 'Could not locate file', 'ENOSPC', 'EACCES', 'a web page', '(503)', 'the speech model could not be opened'];
  const reasons = [...messages.flatMap((m) => [true, false].flatMap((isDefault) => [true, false].flatMap((button) => [true, false].map((proxy) => speechModelProblem(m, 'some/model', { isDefault, button, proxy }))))),
    speechPartMessage(new Error('gone')), speechPartMessage(new SyntaxError('cut short')), speechPartMessage(new Error('x'), 'darwin', 'x64'), speechPartMessage(new Error('x'), 'darwin', 'x64', true)];
  for (const error of new Set(reasons)) {
    const at = (health) => setup.homeState({ now, pc: pc(), lm: { missing: true }, health: { ...health, stt: { ok: false, error } } }), quiet = at(down('unreachable')).hearing;
    assert.match(error, /Typed questions on Try it still work\./); assert.doesNotMatch(quiet, /Typed questions|  | $/, quiet); assert.ok(quiet.length > 60, quiet);
    const zh = inZh(quiet); assert.doesNotMatch(zh, /打字提问/); assert.equal(zh, inZh(error).replace('在“试一试”里仍然可以打字提问。', ''), 'the same Chinese, without that sentence'); assert.doesNotMatch(zh, /[a-z]{3,} [a-z]{3,} [a-z]{3,} [a-z]{3,} [a-z]{3,} [a-z]{3,} [a-z]{3,}/, zh);
    assert.equal(at(good).lead, error, 'an AI answers: there it is true, and stays');
  }
});

test('while no AI is chosen Home notices the glasses, and says what they can do and what questions need', () => {
  const today = ['Try it now', 'This is what the glasses show. No glasses and no AI needed.', false], on = { glasses: 'glasses' };
  const at = (more) => { const is = setup.homeState({ health: down('unreachable'), lm: { missing: true }, pc: here, setup: on, now, ...more }); assert.equal(is.state, 'try first'); assert.ok(!is.code); return [is.title, is.lead, is.stuck]; };
  for (const asked of ['', 'answered', 'failed']) assert.deepEqual(at({ setup: { ...on, asked } }), ['Your glasses are connected', 'Timers and lists work already. For questions, choose an AI.', false]);
  assert.deepEqual(at({ health: { ...down('unreachable'), stt: { ok: false, loading: true, error: 'On its way.' } } }), ['Your glasses are connected', 'For questions, choose an AI.', false], 'nothing is heard yet');
  // nobody there, gone again, not known yet, or a phone whose glasses are not known yet: as without glasses
  for (const more of [{ pc: null }, { pc: pc() }, { pc: pc({ phoneSeenAt: now - 80000, targets: [] }) }, { setup: null }, { setup: { glasses: '' } }]) assert.deepEqual(at(more), today);
  // it was here and has gone: it has to scan again, and why, as with an AI
  const gone = { phoneSeenAt: now - 80000 }; assert.deepEqual(at({ pc: pc(gone) }), ['Ready for the glasses', 'The page stops when the phone locks. Scan the code again.', false]);
  for (const [more, says] of [[{ addressChanged: true }, /address has changed/], [{ phoneOldCodeAt: now - 1000 }, /old code/]]) { const is = at({ pc: pc({ ...gone, ...more }) }); assert.equal(is[0], 'Ready for the glasses'); assert.match(is[1], says); assert.equal(is[2], true); }
  // the page is open on the phone, and not on the glasses: what to do about it
  for (const [glasses, title, says] of [['browser', 'Connect your glasses', /tap Scan QR there/], ['refused', 'Put your glasses on', /did not take it/], ['lost', 'Put your glasses on', /lost the glasses/]]) {
    const is = at({ setup: { glasses } }); assert.equal(is[0], title); assert.match(is[1], says); assert.equal(is[2], true); assert.deepEqual(at({ setup: { glasses }, pc: pc() }), today);
  }
  for (const text of ['Your glasses are connected', 'Timers and lists work already. For questions, choose an AI.', 'For questions, choose an AI.']) assert.ok(chinese(inZh(text)), text);
});

test('a computer too small for any model: Home says so and offers the settings, instead of asking for a model', () => {
  const error = 'This computer has too little memory to run a model itself. You can use ChatGPT or Claude with your own key: choose it in Settings.';
  const health = { llm: { ok: false, code: 'no model', error }, stt: { ok: true } };
  const is = setup.homeState({ health, pc: { targets: [{}] }, lm: { inUse: true, suggestion: null } });
  assert.deepEqual([is.state, is.lead], ['fault', error]);
});

test('no words of the app send anybody to Documents or Desktop, which are often copied to the internet, the keys along', () => {
  for (const f of ['lib.mjs', 'panel.js', 'panel.html', 'app.html', 'panel/screens.js', 'panel/settings-words.js', 'panel/words.js', 'glasses/phone.js', 'glasses/traditional.js', 'app/say.mjs', 'app/fetch-parts.mjs']) {
    for (const [at] of read(f).matchAll(/.{0,30}\bDocuments\b/g)) assert.match(at, /not Documents$/, `${f}: ${at}`);
  }
  for (const f of ['lib.mjs', 'panel/screens.js', 'panel/settings-words.js']) assert.match(read(f), /your own user folder \(not Documents or Desktop\)/, f);
});

test('the command that accepts Work IQ’s terms is named only after reading and deciding, and in Chinese too', async () => {
  const { LICENCE_FIRST } = await import('../workiq.mjs');
  assert.match(LICENCE_FIRST, /^Work IQ's [^.]*\. Read Microsoft's terms for Work IQ at https:\/\/github\.com\/microsoft\/work-iq and decide whether you accept them \(on a company computer: ask IT\)\.[\s\S]*accepts them[\s\S]*npx -y @microsoft\/workiq accept-eula$/);
  const zh = wordsIn('zh', { ...screens.ZH }, screens.FORMS)(LICENCE_FIRST);
  assert.match(zh, /github\.com\/microsoft\/work-iq[\s\S]*决定[\s\S]*IT[\s\S]*接受[\s\S]*accept-eula$/);
});

test('an Escape that only shuts an input method\'s characters throws no typed words away', () => {
  for (const file of ['builder.js', 'kept.js', 'papers.js', 'connect.js']) for (const line of read(`panel/${file}`).split('\n').filter((l) => /key (!==|===) 'Escape'/.test(l) && /shut\(true\)|stop\(\)|back\(\)|draft/.test(l))) assert.match(line, /isComposing/, `${file}: ${line.trim()}`);
});

test('the computer: an app asked for in the chat stands in the "Build it" field, and nothing is sent', () => {
  const listener = /addEventListener\?\.\('chat-show'[\s\S]*?\n  \}\);/.exec(read('panel/builder.js'))?.[0] ?? '';
  assert.match(listener, /detail\?\.wish\) \{ putWish\(detail\.wish, .*\$\('app-build-glasses'\)\.focus\(/);
  assert.match(listener, /detail\?\.change && one/);
  assert.doesNotMatch(listener, /post\(|call\(|build\(/);
});

test('the code on Home stands on the edges of its column however long the address is, with its white border outside', () => {
  const code = read('panel.js'), start = code.indexOf('function codeFits'), codeFits = new Function(`${code.slice(start, code.indexOf('\n}\n', start) + 2)}; return codeFits;`)();
  for (const squares of [25, 33, 45, 57]) {
    const img = { naturalWidth: (squares + 8) * 10, style: {} }; codeFits(img);
    const wide = parseFloat(img.style.width), out = parseFloat(img.style.margin), one = wide / (squares + 8);
    assert.ok(Math.abs(one * squares - 100) < 0.01, `${squares}: the squares are ${one * squares} % of the column`); assert.ok(Math.abs(out + one * 4) < 0.01, 'four squares of white on every side');
  }
  const none = { naturalWidth: 0, style: {} }; codeFits(none); assert.deepEqual(none.style, {});
});
