// Apps the AI builds: starts the real bridge against a stand-in for LM Studio that
// "writes" a known game, and checks that an app is built, kept inside the project's data
// folder, shown only in a locked frame on this computer, and can be changed and deleted.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv } from './helpers.mjs';
import { APP_RULES, appRequest, extractHtml, appName, withReporter, codeProblem, appProblem, makeStore, BUILDER } from '../apps.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const PONG = fs.readFileSync(path.join(here, 'pong.fixture.html'), 'utf8').trim();
const SLIP = PONG.replace('<script>', '<script>\nfunction score(points {\n  return points + 1;\n}');   // a missing bracket
const LIBRARY = PONG.replace('<script>', '<script src="https://cdn.jsdelivr.net/npm/phaser@3/dist/phaser.min.js"></script>\n<script>');
const KEY = 'test-key-0123456789abcdefghijklmn';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-apps-test-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- stand-in for LM Studio: answers a build request with a small game ---------------
// A build asked "slowly" thinks out loud first, then waits until the check calls lm.release().
const lm = { requests: [], gate: null, release: null };
const holdBuilds = () => { lm.gate = new Promise((r) => { lm.release = r; }); };
const fakeLm = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', async () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url === '/api/v1/models') return out(200, { models: [{ type: 'llm', key: 'test/coder', display_name: 'Test Coder', loaded_instances: [{ id: 'test/coder' }] }] });
    if (req.url !== '/v1/chat/completions') return out(404, { error: 'not found' });
    const asked = JSON.parse(Buffer.concat(body).toString());
    lm.requests.push(asked);
    const said = asked.messages.at(-1).content;
    let reply = 'Paris.', finish = 'stop';
    if (asked.messages[0].content === BUILDER) {
      if (/too long/.test(said)) { reply = '<!doctype html><html><body><script>let a = 1;'; finish = 'length'; }   // stopped by the length limit
      else if (/broken/.test(said)) reply = 'Sure! You could use a canvas and move two paddles with the keyboard.';
      else if (/cut off/.test(said)) reply = '<!doctype html><html><body><script>let a = 1;';
      else if (/add a slip/.test(said)) reply = SLIP.replace('<title>Pong</title>', '<title>Twice</title>');   // and its correction is no better
      else if (/answer in words/.test(said)) reply = 'I cannot add sound here. To change the colour, edit the <body> style yourself.';
      else if (/send only a button/.test(said)) reply = '```html\n<button onclick="start()">Again</button>\n```';
      else if (/with a slip/.test(said) && !said.startsWith('Here is an app:')) reply = SLIP.replace('<title>Pong</title>', /slip twice/.test(said) ? '<title>Twice</title>' : /cut short/.test(said) ? '<title>Short</title>' : '<title>Once</title>');
      else if (said.startsWith('Here is an app:') && said.includes('<title>Twice</title>')) reply = SLIP;
      else if (said.startsWith('Here is an app:') && said.includes('<title>Short</title>')) { reply = PONG; finish = 'length'; }   // a correction stopped by the length limit

      else if (/from a library/.test(said) && !said.startsWith('Here is an app:')) reply = LIBRARY;
      else if (said.startsWith('Here is an app:')) reply = `\`\`\`html\n${PONG.replace('<title>Pong</title>', '<title>Faster pong</title>')}\n\`\`\``;
      else reply = `<think>They want pong.</think>Here is your game:\n\n\`\`\`html\n${PONG}\n\`\`\`\n\nEnjoy!`;
    }
    if (!asked.stream) return out(200, { choices: [{ message: { role: 'assistant', content: reply } }] });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    if (asked.messages[0].content === BUILDER && /slowly/.test(said)) {
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { reasoning_content: 'First the paddles, then the ball.' } }] })}\n\n`);
      await lm.gate;
    }
    for (let i = 0; i < reply.length; i += 700) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: reply.slice(i, i + 700) } }] })}\n\n`);
    res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: finish }] })}\n\n`);
    res.end('data: [DONE]\n\n');
  });
});

function request(port, method, target, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: target.startsWith('/') ? target : `/k/${KEY}/${target}`, headers: { Host: `localhost:${port}`, ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        const text = Buffer.concat(parts).toString();
        let data = null; try { data = JSON.parse(text); } catch { /* not JSON */ }
        resolve({ status: res.statusCode, headers: res.headers, text, json: data });
      });
    });
    r.on('error', reject);
    r.end(body);
  });
}
const json = { 'Content-Type': 'application/json' };
const post = (port, route, data, headers = {}) => request(port, 'POST', route, { headers: { ...json, ...headers }, body: JSON.stringify(data ?? {}) });
const phone = { 'X-Forwarded-For': '203.0.113.9' };                      // anything that did not come from this computer itself
const list = async (port) => (await request(port, 'GET', 'apps')).json.apps;
async function settled(port, id) {
  for (let i = 0; i < 100; i++) {
    const a = (await list(port)).find((x) => x.id === id);
    if (a && a.state !== 'building' && a.state !== 'changing') return a;
    await sleep(50);
  }
  throw new Error('the build did not finish');
}
const filesOnDisk = () => { try { return fs.readdirSync(path.join(dataDir, 'apps')).sort(); } catch { return []; } };

const lmPort = await new Promise((r) => fakeLm.listen(0, '127.0.0.1', () => r(fakeLm.address().port)));
let log = '';
const port = await freePort();
const bridge = spawn(process.execPath, [serverFile], {
  env: cleanEnv({
    DATA_DIR: dataDir, SETTINGS_FILE: path.join(dataDir, 'settings.env'), PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY,
    PROVIDER: '', LLM_MODEL: '', LLM_API_KEY: '', SHOW_THINKING: '', STT_LANGUAGE: '', STT_CHINESE: '', REMOTE_URL: '', ALLOWED_HOSTS: '', ALLOW_REMOTE: '',
    LOG_TEXT: '', MAX_TOKENS: '', SYSTEM: '', LLM_URL: `http://127.0.0.1:${lmPort}/v1`, STT_URL: '', STT_CMD: 'x',
  }),
});
bridge.stdout.on('data', (d) => { log += d; });
bridge.stderr.on('data', (d) => { log += d; });
for (let i = 0; ; i++) {
  try { if ((await request(port, 'GET', 'health')).status === 200) break; } catch { /* not up yet */ }
  if (i > 100) throw new Error('bridge did not start:\n' + log);
  await sleep(100);
}
after(() => { bridge.kill(); fakeLm.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('only a clear request for an app counts as one', () => {
  assert.equal(appRequest('Create a ping pong game!'), 'ping pong game');
  assert.equal(appRequest('please make me a tip calculator app'), 'tip calculator app');
  assert.equal(appRequest('Can you build a game where I catch falling stars?'), 'game where I catch falling stars');
  assert.equal(appRequest('build an app that counts my push-ups'), 'app that counts my push-ups');
  assert.equal(appRequest('做一个乒乓球游戏'), '乒乓球游戏');
  assert.equal(appRequest('請幫我製作一個計時器工具。'), '計時器工具');
  for (const no of ['What is the capital of France?', 'make a game plan for Monday', 'How do I make an app?', 'create a poem about rain',
    'who made the game of chess', 'tell me about tools', '今天天气怎么样', '什么游戏最好玩']) assert.equal(appRequest(no), null, no);
});

test('a question that only mentions apps, games or tools does not start a build', () => {
  assert.equal(appRequest('make a space shooter game with three lives'), 'space shooter game with three lives');
  assert.equal(appRequest('make a simple two player ping pong game'), 'simple two player ping pong game');
  assert.equal(appRequest('create a to-do list app'), 'to-do list app');
  assert.equal(appRequest('create a to do list app'), 'to do list app');
  assert.equal(appRequest('make some mini games for my kids'), 'mini games for my kids');
  assert.equal(appRequest('make a few mini games'), 'few mini games');
  assert.equal(appRequest('你能帮我做一个游戏吗'), '游戏');
  assert.equal(appRequest('写一个井字棋游戏吧'), '井字棋游戏');
  assert.equal(appRequest('做一个关于太空的游戏'), '关于太空的游戏');
  assert.equal(appRequest('做一个乒乓球游戏，两个人玩'), '乒乓球游戏，两个人玩');
  assert.equal(appRequest('做一个记账应用程序'), '记账应用程序');
  assert.equal(appRequest('make a timer app with a big button'), 'timer app with a big button');
  assert.equal(appRequest('make a step by step cooking app'), 'step by step cooking app');
  assert.equal(appRequest('make a side by side comparison tool'), 'side by side comparison tool');
  assert.equal(appRequest('make a time off tracker app'), 'time off tracker app');
  for (const yes of ['make a words with friends game', 'make a paint by numbers app', 'make a race against the clock game',
    'make an escape from the island game', 'make a journey through space game', 'make a learning by doing app',
    'make a cooking with kids app']) assert.equal(appRequest(yes), yes.replace(/^make an? /, ''), yes);
  for (const no of ['Can you make apps?', 'Can you build games?', 'Make a list of good games to play',
    'Can you make a list of tools for woodworking?', 'Create a comparison of project management tools',
    'Build a case for using AI tools in our team', 'make a decision about which tools to buy', 'code review tools for python',
    '写一篇关于游戏的文章', '可以做游戏开发吗', '写一个关于工具的作文', '做游戏有什么技巧', '做一个应用需要多少钱',
    '开发一个应用需要多少钱', '生成工作流的最佳实践是什么', '写游戏用什么语言好', '可以写一个应用吗？我想学编程',
    '做好时间管理有哪些工具', '写一个关于游戏的总结', '做游戏开发需要学什么', '可以做什么游戏', '写游戏攻略',
    '帮我写一个工具推荐清单', '制作工作流需要哪些步骤', 'can you make money with an app?',
    'can you make a living from games?', 'can you make friends through a game?', 'can you make a website without a tool?',
    'can you generate income from an app?', 'can you build a business around an app?',
    'can you build muscle with a fitness app?', 'can you make money by building an app?',
    'can you make money with my app?', 'Can you make a living writing apps?', 'Can you make a living writing an app?', 'Can you make a living building a game?', 'Can you make two hundred a month writing apps?', 'Can you build a career making apps?',
    'can you build a business selling apps?']) assert.equal(appRequest(no), null, no);
});

test("the app is taken out of the model's reply, and a reply that is not an app is refused", () => {
  assert.equal(extractHtml(`Here you go:\n\`\`\`html\n${PONG}\n\`\`\`\nHave fun!`), PONG);
  assert.equal(extractHtml(`<think>hmm</think>\n${PONG}\n\nThat is the game.`), PONG);
  assert.throws(() => extractHtml('You could use a canvas.'), /was not an app/);
  assert.throws(() => extractHtml('<!doctype html><html><body><script>let a = 1;'), /stopped before the app was finished.*context length in LM Studio/);
  assert.throws(() => extractHtml('<!doctype html><html><body><script>let a = 1;', { local: false }), (e) => {
    assert.equal(e.message, 'The model stopped before the app was finished. Ask for something simpler.', 'no LM Studio advice for a cloud service');
    return true;
  });
  assert.equal(appName(PONG, 'ping pong game'), 'Pong');
  assert.equal(appName('<body><script>1</script></body>', 'ping pong game'), 'Ping pong game');
  assert.equal(appName('<title>Snake &amp; Ladders</title>', 'snake'), 'Snake & Ladders', 'entities are decoded');
  assert.equal(appName('<title>&quot;Hi&quot; &#39;x&#39; &lt;3 &#x1F40D; &#65;</title>', 'x'), '"Hi" \'x\' <3 \u{1F40D} A');
  assert.equal(appName('<title>Bad &#xD800; &#99999999;</title>', 'x'), 'Bad &#xD800; &#99999999;', 'a code point that does not exist stays as written');
  assert.equal(appName('<title> name of the GAME </title>', 'snake game'), 'Snake game', "the skeleton's placeholder title is not a name");
  const emoji = appName(`<title>${'\u{1F40D}'.repeat(70)}</title>`, 'x');
  assert.equal([...emoji].length, 60, 'cut to 60 characters');
  assert.ok(!/[\ud800-\udbff]\.\.\.$/.test(emoji), 'no emoji is cut in half');
  assert.equal(appName(`<title>${'a'.repeat(70)}</title>`, 'x'), `A${'a'.repeat(56)}...`);
  const shown = withReporter(PONG);
  assert.match(shown, /^<!doctype html><script>.*canueven.*<\/script>\n<html/i, 'the error reporter comes straight after the doctype');
  assert.equal(shown.split('\n').length, PONG.split('\n').length, "the app's line numbers stay as they were");
});

test("the app's code comes out of the reply exactly as the model wrote it, with no clean-up meant for the glasses", () => {
  // CSS id rules at a line start, '**', template literals and the spaces and blank lines inside
  // them are all part of a program; the glasses' markdown clean-up would break each of them.
  const page = '<!doctype html><html><head><style>\n#game { color: red; }\n#board { width: 300px; }\n</style></head>'
    + '<body><pre>a  \n\n\n\nb</pre><script>\nlet s = 1, a = 3, b = 4;\nconst t = `Score: ${s}   \n\n\n\nend`;\n'
    + 'const c = Math.sqrt(a**2 + b**2), d = 3 ** 2, e = 2 ** 3 ** 2;\n// **not bold**\n</script></body></html>';
  assert.equal(extractHtml(page), page);
  assert.equal(extractHtml(`Here it is:\n\`\`\`html\n${page}\n\`\`\`\nEnjoy!`), page);
  assert.equal(extractHtml(`<think>x</think>${page}`), page);
  assert.equal(extractHtml(`<think>plan</think>\`\`\`html\n${page}\n\`\`\``), page);
  assert.equal(codeProblem(page), '');
  // an app whose own code holds a ``` (a notes app, say) is not cut at it, with or without a code block around it
  const notes = '<!doctype html><html><body><script>\nconst md = `\n```html\n<b>x</b>\n```\n`;\n</script></body></html>';
  for (const reply of [notes, `Here:\n${notes}\nBye`, `Here:\n\`\`\`html\n${notes}\n\`\`\`\nBye`, `One \`<html>\` file:\n\`\`\`html\n${notes}\n\`\`\``]) {
    assert.equal(extractHtml(reply), notes, reply);
  }
});

test("the script added to an app comes before any of the app's own code, and no comment can hide it", () => {
  for (const html of [
    '<!doctype html><html><head><title>a</title></head><body><script>1</script></body></html>',
    '<!doctype html><html><script>x()</script><head></head>',
    '<!doctype html><!-- <head> --><html><head></head><body><script>1</script></body></html>',
    '<!-- note -->\n<!doctype html><html><body><script>1</script></body></html>',
    '<body><script>1</script></body>',
    '<script>1</script>',
    // what the browser closes as a comment earlier than it looks
    '<!-- --!><script>1</script><!-- --><!doctype html><html><body></body></html>',
    '<!--><script>1</script><!-- --><!doctype html><html><body></body></html>',
    '<!---><script>1</script><!-- --><!doctype html><html><body></body></html>',
  ]) {
    const shown = withReporter(html);
    const ours = shown.indexOf('canueven');
    const theirs = [...shown.matchAll(/<script/g)].map((m) => m.index).filter((i) => i !== shown.lastIndexOf('<script', ours));
    assert.ok(ours > 0 && theirs.length === 1 && theirs[0] > ours, `the added script runs first: ${html}`);
    assert.equal(shown.lastIndexOf('<!--', ours) <= shown.lastIndexOf('-->', ours), true, `not inside a comment: ${html}`);
    assert.equal(shown.split('\n').length, html.split('\n').length, html);
    if (/^(<!-- [^-]* -->\s*)?<!doctype/i.test(html)) assert.match(shown, /^(<!--[^]*?-->\s*)?<!doctype html><script>/, 'the doctype stays first');
  }
  // A file that starts with a great many comments is answered at once.
  const t = Date.now();
  withReporter(`${'<!--a-->'.repeat(5000)}<p>`);
  assert.ok(Date.now() - t < 500);
});

test('an app cannot use WebRTC, or hide a frame that would give it a fresh copy', () => {
  const html = '<!doctype html><body><div><template shadowrootmode="closed"><p>x</p></template></div>\n<template/SHADOWROOTMODE=open></template><script>1</script></body>';
  const shown = withReporter(html);
  assert.doesNotMatch(shown, /<template[^>]*?[\s/]shadowroot(mode)?\s*=/i, 'no declarative shadow root is left');
  assert.equal(shown.split('\n').length, html.split('\n').length);
  const script = withReporter('').match(/^<script>([^]*)<\/script>$/)[1];
  for (const word of ['MutationObserver', 'attachShadow', 'setHTMLUnsafe']) assert.ok(script.includes(word), word);
  const own = 'class A extends HTMLElement { constructor() { super(); const shadowRoot = this.attachShadow({ mode: "open" }); this.shadowRoot.innerHTML = "<b>hi</b>"; } }';
  assert.ok(withReporter(`<script>${own}</script>`).endsWith(`<script>${own}</script>`), 'an app with its own elements keeps working');

  // Run the added script the way a frame would, with stand-ins for the browser's parts.
  const frames = [];      // what the stand-in page holds: frames are taken out by remove()
  class NodeList { constructor(a) { this.a = a; } get length() { return this.a.length; } item(i) { return this.a[i]; } }
  const find = () => new NodeList(frames.slice());
  class Element { attachShadow() { return new DocumentFragment(); } setHTMLUnsafe() { return 'parsed'; } remove() { frames.splice(frames.indexOf(this), 1); } }
  class Document { write() { return 'written'; } writeln() { return 'written'; } querySelectorAll() { return find(); } }
  class DocumentFragment { querySelectorAll() { return find(); } }
  const observed = [], watchers = [];
  const page = {
    RTCPeerConnection: class {}, webkitRTCPeerConnection: class {}, RTCDataChannel: class {},
    Element, Document, DocumentFragment, NodeList, ShadowRoot: class { setHTMLUnsafe() {} }, document: new Document(),
    MutationObserver: class { constructor(f) { watchers.push(f); } observe(root) { observed.push(root); } },
    addEventListener: () => {}, parent: { postMessage() {} },
  };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(script, page);
  // An app that replaces the browser's own functions cannot keep a frame in the page.
  vm.runInContext('Element.prototype.remove = function () {}; Document.prototype.querySelectorAll = function () { return { length: 0 }; };'
    + 'Object.defineProperty(NodeList.prototype, "length", { get() { return 0; } }); Function.prototype.apply = Function.prototype.call = function () {};', page);
  frames.push(new Element(), new Element());
  watchers[0]();
  assert.equal(frames.length, 0, 'every frame the app adds is taken out again');
  vm.runInContext('RTCPeerConnection = class {}; webkitRTCPeerConnection = class {}; delete window.RTCPeerConnection; delete window.webkitRTCPeerConnection; delete window.RTCDataChannel', page);
  for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel']) assert.equal(page[name], undefined, name);
  assert.equal(new Element().setHTMLUnsafe('<p>'), undefined, 'setHTMLUnsafe does nothing');
  assert.equal(page.document.write('<p>'), undefined, 'document.write does nothing');
  const root = new Element().attachShadow({ mode: 'closed' });
  assert.deepEqual(observed, [page.document, root], 'the page and each new shadow root are watched for frames');
  vm.runInContext('Element.prototype.attachShadow = function () { return "free"; }', page);
  assert.notEqual(new Element().attachShadow({}), 'free', 'the watch cannot be replaced');
});

test('a person using the keyboard can always leave an app: the game skeleton keeps Tab, and Esc moves to Close', () => {
  // The skeleton the model starts from must not swallow every key, Tab and Esc included.
  const keydown = BUILDER.split('\n').find((l) => l.includes("addEventListener('keydown'"));
  assert.ok(keydown, 'the skeleton has a keydown line');
  assert.doesNotMatch(keydown, /=>\s*\{[^}]*;\s*e\.preventDefault\(\);\s*\}\)/, 'the skeleton does not block every key');
  // Esc leaves the app, so the model is told not to use it there (a game that paused on Esc would lose the keyboard).
  assert.match(BUILDER, /Escape key leaves the app, so do not use it/);
  assert.match(BUILDER, /Never block the Tab key/);

  // Whatever the app does with keys, Esc in the frame asks the screen around it to move on.
  const shown = withReporter(PONG);
  const ours = shown.indexOf('canueven:"leave"');
  assert.ok(ours > 0 && ours < shown.indexOf('<script>', shown.indexOf('</script>')), "before the app's own script");
  assert.equal(shown.split('\n').length, PONG.split('\n').length, "the app's line numbers stay as they were");
  const script = withReporter('').match(/^<script>([^]*)<\/script>$/)[1];
  const listeners = [], posted = [];
  const page = { addEventListener: (type, f, capture) => listeners.push({ type, f, capture }), parent: { postMessage: (m) => posted.push(m) } };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(script, page);
  vm.runInContext('let parent = { name: "a tree node" };', page); // an app's own "parent"
  const keys = listeners.filter((l) => l.type === 'keydown');
  assert.equal(keys.length, 1);
  assert.equal(keys[0].capture, true, 'heard before the app can stop the key');
  let blocked = false;
  for (const key of ['a', 'Tab', 'ArrowUp', 'Escape']) keys[0].f({ key, preventDefault: () => { blocked = true; } });
  assert.equal(JSON.stringify(posted), '[{"canueven":"leave"}]', 'only Esc asks to leave');
  assert.equal(blocked, false, 'the app still gets the key');

  // The screen answers only its own frame, and the error report keeps working.
  const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8');
  const handler = panel.slice(panel.indexOf("window.addEventListener('message'"), panel.indexOf('async function change('));
  assert.match(handler, /e\.source !== frame\.contentWindow/);
  assert.match(handler, /canueven === 'leave'\) \{ if \(document\.activeElement === frame\) \$\('player-close'\)\.focus\(/, 'only an Esc pressed in the app moves the keyboard');
  assert.match(handler, /canueven !== 'error'/);
  assert.match(fs.readFileSync(path.join(here, '..', 'panel.html'), 'utf8'), /Press Esc to leave the app\./);
});

test('the Apps list keeps the keyboard where it was while it is polled, and Delete asks first', async () => {
  // The list part of the screen, run against a very small stand-in for the page.
  const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8');
  const part = panel.slice(panel.indexOf('// ---- Apps:'), panel.indexOf('async function refreshApps('));
  class Node {
    constructor(tag) { Object.assign(this, { tag, children: [], parent: null, dataset: {}, attrs: {}, className: '', textContent: '', hidden: false, disabled: false }); }
    append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } }
    set innerHTML(v) { for (const k of this.children) k.parent = null; this.children = []; }
    setAttribute(n, v) { this.attrs[n] = v; }
    contains(n) { for (; n; n = n.parent) if (n === this) return true; return false; }
    closest(tag) { let n = this; while (n && n.tag !== tag) n = n.parent; return n; }
    querySelectorAll(tag) { return this.children.flatMap((k) => [...(k.tag === tag ? [k] : []), ...k.querySelectorAll(tag)]); }
    querySelector(tag) { return this.querySelectorAll(tag)[0] ?? null; }
    focus() { page.document.activeElement = this; }
    addEventListener(type, run) { (this.on ??= {})[type] = run; }
    text() { return this.textContent + this.children.map((k) => k.text()).join(' '); }
  }
  const ids = {};
  const removed = [];
  const page = vm.createContext({
    document: { activeElement: null, createElement: (tag) => new Node(tag), on: {}, addEventListener(type, run) { this.on[type] = run; } },
    setTimeout,
    $: (id) => (ids[id] ??= new Node(id === 'app-list' ? 'ul' : 'div')),
    removeApp: (a) => removed.push(a.id), showApp() {}, build() {}, health: null,
  });
  vm.runInContext(part, page);
  const list = page.$('app-list');
  const button = (id, act) => list.querySelectorAll('button').find((b) => b.dataset.app === id && b.dataset.act === act);
  const pong = { id: 'aaa', name: 'Pong', request: 'pong', model: 'T', state: 'ready', canUndo: false };
  const show = (written, state = 'building') => { page.list = [{ id: 'bbb', name: 'snake', request: 'snake', model: 'T', state, written }, pong]; vm.runInContext('apps = list; drawApps()', page); };

  show(100);
  const open = button('aaa', 'open');
  open.focus();
  const row = list.children[1];
  show(100);
  assert.equal(list.children[1], row, 'nothing changed: the list is not rebuilt');
  assert.equal(page.document.activeElement, open);
  show(350);
  assert.equal(list.children[1], row, 'a build moved on: only its status line changes, the buttons stay');
  assert.match(list.children[0].text(), /350 characters/);
  assert.equal(page.document.activeElement, open, 'and the keyboard stays on the same button');

  // a mouse button held down on Open: the list waits until it is let go, so the click is not lost
  const held = list.children[1];
  list.on?.pointerdown?.();
  show(400, 'ready');
  assert.equal(list.children[1], held, 'not redrawn while the button is held down');
  page.document.on.pointerup?.();
  await new Promise((r) => setTimeout(r, 10));
  assert.notEqual(list.children[1], held, 'redrawn once it is let go');
  assert.doesNotMatch(list.children[0].text(), /characters/);          // it is ready: no progress any more
  assert.equal(page.document.activeElement, button('aaa', 'open'), 'and the keyboard is back on the same button');
  show(400);

  button('aaa', 'delete').onclick();
  assert.deepEqual(removed, [], 'Delete only asks');
  assert.match(list.children[1].text(), /Delete it for good\? It can't be brought back\./);
  assert.equal(page.document.activeElement, button('aaa', 'keep'), 'the keyboard is on "Keep it"');
  show(600);
  assert.equal(page.document.activeElement, button('aaa', 'keep'), 'the question stays while the list is polled');
  button('aaa', 'keep').onclick();
  assert.deepEqual(removed, []);
  assert.equal(page.document.activeElement, button('aaa', 'delete'), 'Keep it: back on Delete');
  button('aaa', 'delete').onclick();
  button('aaa', 'delete-yes').onclick();
  assert.deepEqual(removed, ['aaa'], 'Delete, then Delete again, deletes it');
  assert.doesNotMatch(panel, /\bconfirm\(/, 'no pop-up question');
  page.list = [{ id: 'ccc', name: 'A damaged app', about: 'Its files cannot be read. It can only be deleted.', broken: true, state: 'ready', canUndo: false }]; vm.runInContext('apps = list; drawApps()', page);
  assert.deepEqual([button('ccc', 'open'), button('ccc', 'back')], [undefined, undefined], 'a damaged one is not opened'); assert.ok(button('ccc', 'delete')); assert.match(list.children[0].text(), /only be deleted/);
  page.list = [{ ...page.list[0], canUndo: true }]; vm.runInContext('apps = list; drawApps()', page); assert.ok(button('ccc', 'back'));
});

test('while an app is built or changed the Apps list stays put, and a finished change is heard', async () => {
  // The Apps part of the screen and its notes, run against a very small stand-in for the page.
  const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8');
  const part = panel.slice(panel.indexOf('const wrote ='), panel.indexOf('\n', panel.indexOf('const news ='))) + '\n' + panel.slice(panel.indexOf('function note('), panel.indexOf('const lens'))
    + panel.slice(panel.indexOf('// ---- Apps:'), panel.indexOf('function closeApp('))
    + panel.slice(panel.indexOf('async function change('), panel.indexOf("$('app-change-go').onclick"));
  class Node {
    constructor(tag) { Object.assign(this, { tag, children: [], parent: null, dataset: {}, attrs: {}, className: '', textContent: '', hidden: false, disabled: false, value: '' }); }
    append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } }
    set innerHTML(v) { for (const k of this.children) k.parent = null; this.children = []; }
    setAttribute(n, v) { this.attrs[n] = v; }
    hasAttribute(n) { return n in this.attrs; }
    contains(n) { for (; n; n = n.parent) if (n === this) return true; return false; }
    closest(tag) { let n = this; while (n && n.tag !== tag) n = n.parent; return n; }
    querySelectorAll(tag) { return this.children.flatMap((k) => [...(k.tag === tag ? [k] : []), ...k.querySelectorAll(tag)]); }
    querySelector(tag) { return this.querySelectorAll(tag)[0] ?? null; }
    focus() { page.document.activeElement = this; page.moves++; }
    addEventListener(type, run) { (this.on ??= {})[type] = run; }
    text() { return this.textContent + this.children.map((k) => k.text()).join(' '); }
  }
  const ids = {};
  const page = vm.createContext({ ownApps: null,
    document: { activeElement: null, createElement: (tag) => new Node(tag), addEventListener() {} },
    setTimeout, moves: 0, said: [], served: [],
    $: (id) => (ids[id] ??= new Node(id === 'app-list' ? 'ul' : 'div')),
    call: async () => ({ apps: page.served }),
    post: async (url) => ({ id: url.split('/')[1] }),
    showApp() {}, typedEnter: () => false, health: null,
  });
  vm.runInContext(part, page);
  const list = page.$('app-list');
  const pong = { id: 'aaa', name: 'Pong', request: 'pong', model: 'T', state: 'ready' };
  const poll = async (...apps) => { page.served = apps; await vm.runInContext('refreshApps()', page); };

  // a model that thinks first: its counter moves on every poll, but nothing shown changes
  await poll({ id: 'bbb', name: 'snake', request: 'snake', state: 'building', thinking: 10 }, pong);
  const row = list.children[1], open = row.querySelector('button');
  open.focus(); page.moves = 0;
  for (const thinking of [20, 30, 40]) await poll({ id: 'bbb', name: 'snake', request: 'snake', state: 'building', thinking }, pong);
  assert.equal(list.children[1], row, 'the list is not rebuilt while the model plans');
  assert.equal(page.document.activeElement, open);
  assert.equal(page.moves, 0, 'the keyboard is not moved, so a screen reader is not interrupted');
  // the code is being written: only the count in the status line changes
  for (const written of [100, 900]) await poll({ id: 'bbb', name: 'snake', request: 'snake', state: 'building', written }, pong);
  assert.equal(list.children[1], row);
  assert.match(list.children[0].text(), /the model is writing it, 900 characters\./);
  assert.equal(page.moves, 0);

  // a change asked for twice in a row: each time it is done, a screen reader hears it
  const say = page.$('say');
  for (const turn of [1, 2]) {
    page.served = [{ ...pong, state: 'changing', thinking: turn }];
    await vm.runInContext("openApp = apps.find((a) => a.id === 'aaa') ?? { id: 'aaa' }; change('make the ball faster')", page);
    say.textContent = '';
    await poll({ ...pong, canUndo: true });
    assert.equal(say.textContent, '"Pong" is changed.', `change ${turn} is announced`);
  }
});

let pong = '';
test('a description becomes an app, kept in the data folder', async () => {
  const r = await post(port, 'apps', { request: '  a ping pong game  ' });
  assert.equal(r.status, 200);
  const a = await settled(port, r.json.id);
  pong = a.id;
  assert.equal(a.state, 'ready', a.error);
  assert.equal(a.name, 'Pong', "named by the app's own title");
  assert.equal(a.request, 'a ping pong game');
  assert.equal(a.model, 'test/coder');
  const asked = lm.requests.at(-1);
  assert.equal(asked.messages[0].content, BUILDER);
  assert.equal(asked.messages[1].content, 'Build this: a ping pong game');
  assert.equal(asked.max_tokens, 8000, 'a build may be much longer than an answer for the glasses');
  assert.deepEqual(filesOnDisk(), [`${pong}.html`, `${pong}.json`]);
  assert.equal(fs.readFileSync(path.join(dataDir, 'apps', `${pong}.html`), 'utf8'), PONG);
});

let ticketUrl = '';
test('an app is shown through a throwaway address, locked down, and never with the bridge key', async () => {
  const r = await post(port, `apps/${pong}/open`);
  assert.equal(r.status, 200);
  ticketUrl = r.json.url;
  assert.match(ticketUrl, /^\/t\/[\w-]{20,}\/$/);
  assert.ok(!ticketUrl.includes(KEY));
  const shown = await request(port, 'GET', ticketUrl);
  assert.equal(shown.status, 200);
  const rules = shown.headers['content-security-policy'];
  for (const rule of ['sandbox allow-scripts', "default-src 'none'", "connect-src 'none'", "form-action 'none'", "frame-ancestors 'self'"]) assert.ok(rules.includes(rule), rule);
  assert.ok(!/allow-same-origin|allow-top-navigation|allow-popups|allow-forms|https?:/.test(rules), 'nothing else is allowed');
  assert.ok(shown.text.includes('const c = document.getElementById'), 'the game itself');
  assert.ok(shown.text.includes('canueven'), 'with the error reporter');
  assert.ok(!shown.text.includes(KEY), 'the app never contains the bridge key');
  assert.equal((await request(port, 'GET', ticketUrl, { headers: phone })).status, 404, 'not from another device');
  assert.equal((await request(port, 'GET', ticketUrl.slice(0, -1))).status, 404);
  assert.equal((await request(port, 'GET', '/t/aaaaaaaaaaaaaaaaaaaaaaaa/')).status, 404, 'a made-up ticket');
});

test("the screen's frame keeps an app in its box", () => {
  // The served app is locked down by its own rules too, but the frame is what stands between a
  // model-written page and the screen: a loosened frame hands the app the screen's address and its key.
  const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8');
  assert.match(panel, /setAttribute\(\s*['"]sandbox['"]\s*,\s*['"]allow-scripts['"]\s*\)/, 'without the sandbox the app runs as the screen itself, with every part of the bridge');
  assert.ok(!panel.includes('allow-same-origin'), 'allow-same-origin would give the app the screen\'s origin, its key and every part of the bridge');
  assert.ok(!panel.includes('allow-top-navigation'), 'allow-top-navigation would let the app send the whole screen to another page');
  assert.ok(!panel.includes('allow-popups'), 'allow-popups would let the app open windows outside its box');
  assert.ok(!panel.includes('allow-forms'), 'allow-forms would let the app send forms');
  assert.ok(!panel.includes('allow-modals'), 'allow-modals would let the app put up dialogs over the screen');
  assert.match(panel, /referrerPolicy:\s*['"]no-referrer['"]/, 'without it the app\'s requests would carry the screen\'s address, with the bridge key in it');
});

test('apps can be seen, built and opened only from this computer, and only from its own screen', async () => {
  assert.equal((await request(port, 'GET', 'apps', { headers: phone })).status, 404);
  assert.equal((await post(port, 'apps', { request: 'a clock app' }, phone)).status, 404);
  assert.equal((await post(port, `apps/${pong}/open`, {}, phone)).status, 404);
  assert.equal((await post(port, `apps/${pong}/delete`, {}, phone)).status, 404);
  assert.equal((await post(port, 'apps', { request: 'a clock app' }, { Origin: 'https://evil.example' })).status, 403, 'another web page');
  assert.equal((await request(port, 'POST', 'apps', { headers: { 'Content-Type': 'text/plain' }, body: '{"request":"a clock app"}' })).status, 415);
  assert.equal((await post(port, 'apps', { request: '   ' })).status, 400);
  assert.equal((await post(port, 'apps', { request: 'x'.repeat(601) })).status, 400);
  assert.equal((await post(port, 'apps/000000000000/open')).status, 404, 'an app that does not exist');
  assert.equal((await post(port, 'apps/..%2F..%2Fserver/open')).status, 404);
  assert.equal((await list(port)).length, 1, 'none of that built anything');
  const screen = await request(port, 'GET', 'panel');
  assert.ok(screen.headers['content-security-policy'].includes("frame-src 'self'"), 'the screen shows frames from the bridge only');
  assert.equal(APP_RULES['Connection-Allowlist'], '()', 'a page cannot greet a name either, in a browser that knows this');
  const frameSrc = screen.headers['content-security-policy'].split(';').map((d) => d.trim()).find((d) => d.startsWith('frame-src'));
  assert.ok(!/\*|data:|blob:/.test(frameSrc), `the screen's ${frameSrc} would let an app's frame be sent to a page the bridge does not serve`);
  assert.match(screen.text, /id="apps"/);
});

test('saying "create a ping pong game" builds it instead of chatting about it', async () => {
  const before = lm.requests.length;
  const r = await post(port, 'ask-text', { text: 'Create a ping pong game!' });
  assert.equal(r.status, 200);
  assert.match(r.json.reply, /Building it now/);
  for (let i = 0; i < 100 && (await list(port)).some((a) => a.state === 'building'); i++) await sleep(50);
  const apps = await list(port);
  assert.equal(apps.length, 2);
  assert.equal(apps[0].request, 'ping pong game');
  assert.equal(lm.requests.length, before + 1, 'one request to the model: the build');
  assert.equal(lm.requests.at(-1).messages[0].content, BUILDER);
  const zh = await post(port, 'ask-text', { text: '做一个乒乓球游戏' });
  assert.match(zh.json.reply, /正在制作/);
  // the page is named as the computer's window shows it in Chinese
  assert.match(zh.json.reply, /打开“应用”就能用/);
  assert.doesNotMatch(zh.json.reply.replace('“应用”', ''), /[“”]|Apps/);
  for (let i = 0; i < 100 && (await list(port)).some((a) => a.state === 'building'); i++) await sleep(50);
  const plain = await post(port, 'ask-text', { text: 'make a game plan for Monday' });
  assert.equal(plain.json.reply, 'Paris.', 'an ordinary question is still answered');
  assert.equal((await list(port)).length, 3);
});

test('an app can be changed: the model gets the app and the wish, and the new version replaces it', async () => {
  const was = (await list(port)).find((a) => a.id === pong);
  const r = await post(port, `apps/${pong}/change`, { request: 'make the ball faster' });
  assert.equal(r.status, 200);
  const a = await settled(port, pong);
  assert.equal(a.name, 'Faster pong');
  assert.equal(a.request, 'a ping pong game', 'the first description is kept');
  assert.equal(a.created, was.created);
  const said = lm.requests.at(-1).messages[1].content;
  assert.ok(said.startsWith('Here is an app:') && said.includes('const c = document.getElementById') && said.includes('Change it like this: make the ball faster'));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'apps', `${pong}.json`), 'utf8')).changes, ['make the ball faster']);
  assert.match((await request(port, 'GET', ticketUrl)).text, /<title>Faster pong<\/title>/, 'the open frame gets the new version');
});

test('a change can be undone, once', async () => {
  assert.equal((await list(port)).find((a) => a.id === pong).canUndo, true);
  assert.equal((await post(port, `apps/${pong}/undo`, {}, phone)).status, 404, 'not from the phone');
  const stale = await post(port, `apps/${pong}/undo`, { seen: 1 });
  assert.equal(stale.status, 409, 'a window that shows an older app takes nothing back');
  assert.match(stale.json.error, /changed somewhere else/);
  assert.equal((await list(port)).find((a) => a.id === pong).canUndo, true);
  assert.equal((await post(port, `apps/${pong}/undo`, { seen: (await list(port)).find((a) => a.id === pong).updated })).status, 200);
  const back = (await list(port)).find((a) => a.id === pong);
  assert.equal(back.name, 'Pong');
  assert.equal(back.canUndo, false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'apps', `${pong}.json`), 'utf8')).changes, []);
  assert.match((await request(port, 'GET', ticketUrl)).text, /<title>Pong<\/title>/, 'the open frame gets the earlier version');
  assert.ok(!filesOnDisk().some((f) => f.includes('prev')), 'the kept copy is used up');
  const again = await post(port, `apps/${pong}/undo`);
  assert.equal(again.status, 409);
  assert.match(again.json.error, /no earlier version/);
  // put the change back for the checks that follow
  await post(port, `apps/${pong}/change`, { request: 'make the ball faster' });
  assert.equal((await settled(port, pong)).name, 'Faster pong');
});

test('a build that fails says why, and leaves nothing behind', async () => {
  const count = filesOnDisk().length;
  const broken = await settled(port, (await post(port, 'apps', { request: 'a broken app' })).json.id);
  assert.equal(broken.state, 'failed');
  assert.match(broken.error, /was not an app/);
  const cut = await settled(port, (await post(port, 'apps', { request: 'a cut off app' })).json.id);
  assert.match(cut.error, /stopped before the app was finished/);
  const long = await settled(port, (await post(port, 'apps', { request: 'an app that is too long' })).json.id);
  assert.equal(long.error, 'The model ran out of room before the app was finished. Ask for something simpler, or choose a model that thinks less before it answers.');
  assert.equal((await post(port, `apps/${broken.id}/open`)).status, 404, 'nothing to open');
  assert.equal(filesOnDisk().length, count);
  // a change that fails keeps the app as it was
  const kept = await settled(port, (await post(port, `apps/${pong}/change`, { request: 'make it broken' })).json.id);
  assert.equal(kept.state, 'ready');
  assert.match(kept.error, /was not an app/);
  assert.match(fs.readFileSync(path.join(dataDir, 'apps', `${pong}.html`), 'utf8'), /Faster pong/);
  for (const id of [broken.id, cut.id, long.id]) assert.equal((await post(port, `apps/${id}/delete`)).status, 200);
  assert.ok(!(await list(port)).some((a) => a.state === 'failed'));
});

test('an app gets one change at a time: a second one is refused until the first is done, and none is lost', async () => {
  // the change that failed just before this does not count: the app can be changed again
  holdBuilds();
  assert.equal((await post(port, `apps/${pong}/change`, { request: 'make it slowly red' })).status, 200);
  const second = await post(port, `apps/${pong}/change`, { request: 'make the paddles blue' });
  assert.equal(second.status, 409);
  assert.match(second.json.error, /being changed right now/);
  assert.equal((await list(port)).find((a) => a.id === pong).state, 'changing');
  assert.equal((await post(port, `apps/${pong}/undo`)).status, 409, 'nothing to undo while it is being changed');
  assert.equal((await post(port, `apps/${pong}/delete`)).status, 409);
  lm.release();
  const done = await settled(port, pong);
  assert.equal(done.state, 'ready', done.error);
  assert.equal(done.error, undefined);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'apps', `${pong}.json`), 'utf8')).changes.at(-1), 'make it slowly red');
});

test('a build that waits for another one says so, and the one being made says the model is thinking', async () => {
  holdBuilds();
  const first = (await post(port, 'apps', { request: 'a clock, built slowly' })).json.id;
  const second = (await post(port, 'apps', { request: 'a dice app' })).json.id;
  let shown;
  for (let i = 0; i < 100 && !(shown = (await list(port)).find((a) => a.id === first))?.thinking; i++) await sleep(50);
  assert.ok(shown.thinking > 0, 'the model is thinking before it writes');
  assert.equal(shown.written, 0);
  assert.equal(shown.waiting, undefined);
  assert.ok(shown.began > 0, 'its turn has started');
  const waiting = (await list(port)).find((a) => a.id === second);
  assert.equal(waiting.waiting, true);
  assert.equal(waiting.began, undefined);
  lm.release();
  for (const id of [first, second]) {
    const a = await settled(port, id);
    assert.equal(a.state, 'ready', a.error);
    assert.equal(a.waiting, undefined);
    assert.equal((await post(port, `apps/${id}/delete`)).status, 200);
  }
});

test('a slip in the code is found without running it', () => {
  assert.equal(codeProblem(PONG), '');
  assert.match(codeProblem(SLIP), /in this line: function score\(points \{/);
  const page = (js, attributes = '') => `<!doctype html><html><body><script${attributes}>${js}</script></body></html>`;
  assert.equal(codeProblem(page('globalThis.wasRun = true;')), '');
  assert.equal(globalThis.wasRun, undefined, 'the code is read, not run');
  assert.equal(codeProblem(page('import a from "b"; let', ' type="module"')), '', 'modules are left alone');
  assert.equal(codeProblem(page('{ "a": ', ' type="application/json"')), '', 'and so is data');
  assert.match(codeProblem(page('let a = 1;') + page('if (a {')), /in this line: if \(a \{/, 'every script in the page is read');
});

test('an app that the locked frame would refuse is found too, with a sentence the model can act on', () => {
  const page = (body, js = '') => `<!doctype html><html><head><title>A</title></head><body>${body}<script>${js}</script></body></html>`;
  assert.equal(appProblem(PONG), '');
  assert.equal(appProblem(SLIP), '', 'a slip in the code is left to codeProblem');
  assert.equal(appProblem(LIBRARY), 'It loads https://cdn.jsdelivr.net/npm/phaser@3/dist/phaser.min.js from the internet, which the frame refuses. Put everything in the one file.');
  assert.match(appProblem(page('<img src="//example.com/ball.png">')), /^It loads \/\/example\.com\/ball\.png from the internet/);
  assert.equal(appProblem(page('', 'let best = localStorage.getItem("best") || 0;')),
    'It uses localStorage, which the frame refuses and which stops the code. Keep the data in variables.');
  assert.match(appProblem(page('', 'document.cookie = "a=1";')), /^It uses document\.cookie,/);
  assert.equal(appProblem(page('<button onclick="startGame()">Start</button>', 'function start() {}')),
    'A button calls startGame(), which the code never defines.');

  // What works, or only falls back quietly, is not reported: each finding costs a whole second build.
  assert.equal(appProblem(page('', 'let best = 0; try { best = localStorage.getItem("best"); } catch { /* the frame */ }')), '');
  assert.equal(appProblem(page('', '// no localStorage: the frame refuses it\nlet best = 0;')), '');
  assert.equal(appProblem(page('', 'let a = 1;').replace('<head>', '<head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">')), '');
  assert.equal(appProblem(page('<svg xmlns="http://www.w3.org/2000/svg"><circle r="4"/></svg>')), '');
  assert.equal(appProblem(page('<button onclick="location.reload()">Again</button><button onclick="window.start()">Go</button>')), '');
  assert.equal(appProblem(page('<button onclick="alert(1)">Hi</button><button onclick="if (ok) go()">Go</button>')), '');
  for (const defined of ['function go() {}', 'const go = () => {};', 'let go;', 'window.go = function () {};', 'var  go = 1;'])
    assert.equal(appProblem(page('<button onclick="go()">Go</button>', defined)), '', defined);
  assert.equal(appProblem(page("<button onclick='go(1)'>Go</button>", 'function go(n) {}')), '');
  assert.equal(appProblem(page('<button onclick="go()">Go</button>', 'window.go = () => {};').replace('<script>', '<script type="module">')), '', 'a module can define it too');
  assert.equal(appProblem(page('<button onclick="go()">Go</button>', "const path = 'a // b'; function go() {}")), '', 'a string with // in it is not a comment');
});

test('the model corrects a slip in its own code once; if that does not work, the first version is kept', async () => {
  const count = filesOnDisk().length;
  lm.requests.length = 0;
  const fixed = await settled(port, (await post(port, 'apps', { request: 'a game with a slip' })).json.id);
  assert.equal(fixed.state, 'ready', fixed.error);
  assert.equal(lm.requests.length, 2, 'asked once to build and once to correct');
  assert.match(lm.requests[1].messages[1].content, /^Here is an app:[\s\S]*Fix this mistake in the code\. It stops the app from starting: .*in this line: function score\(points \{/);
  assert.equal(codeProblem(fs.readFileSync(path.join(dataDir, 'apps', `${fixed.id}.html`), 'utf8')), '', 'the kept app is the corrected one');
  assert.equal(fixed.request, 'a game with a slip', 'and it is still described by what was asked for');
  assert.equal((await post(port, `apps/${fixed.id}/delete`)).status, 200);

  lm.requests.length = 0;
  const twice = await settled(port, (await post(port, 'apps', { request: 'a game with a slip twice' })).json.id);
  assert.equal(twice.state, 'ready', 'the build is not thrown away');
  assert.equal(lm.requests.length, 2, 'one correction was tried, not more');
  assert.match(codeProblem(fs.readFileSync(path.join(dataDir, 'apps', `${twice.id}.html`), 'utf8')), /function score/, 'the first version is the one kept; its screen reports the error and offers the fix');
  assert.equal((await post(port, `apps/${twice.id}/delete`)).status, 200);

  // a correction cut off by the length limit is not used: the first version is kept
  lm.requests.length = 0;
  const short = await settled(port, (await post(port, 'apps', { request: 'a game with a slip, cut short' })).json.id);
  assert.equal(short.state, 'ready', 'the build is not thrown away');
  assert.equal(lm.requests.length, 2, 'one correction was tried');
  assert.match(codeProblem(fs.readFileSync(path.join(dataDir, 'apps', `${short.id}.html`), 'utf8')), /function score/, 'the first version is the one kept');
  assert.equal((await post(port, `apps/${short.id}/delete`)).status, 200);
  assert.equal(filesOnDisk().length, count);
});

test('a change that cannot start, or that is not a whole app, leaves the app as it was', async () => {
  const count = filesOnDisk().length;
  const made = await settled(port, (await post(port, 'apps', { request: 'a ping pong game' })).json.id);
  const file = path.join(dataDir, 'apps', `${made.id}.html`), was = fs.readFileSync(file, 'utf8');
  for (const request of ['add a slip', 'answer in words', 'send only a button']) {
    await post(port, `apps/${made.id}/change`, { request });
    const after = await settled(port, made.id);
    assert.equal(fs.readFileSync(file, 'utf8'), was, request);
    assert.ok(after.error, `${request}: the person is told`);
    assert.equal(after.canUndo, false, 'nothing was changed, so there is nothing to undo');
  }
  assert.equal((await post(port, `apps/${made.id}/delete`)).status, 200);
  assert.equal(filesOnDisk().length, count);
});

test('an app that loads a library from the internet is corrected once, and the correction is kept', async () => {
  const count = filesOnDisk().length;
  lm.requests.length = 0;
  const fixed = await settled(port, (await post(port, 'apps', { request: 'a game from a library' })).json.id);
  assert.equal(fixed.state, 'ready', fixed.error);
  assert.equal(lm.requests.length, 2, 'asked once to build and once to correct');
  assert.match(lm.requests[1].messages[1].content, /^Here is an app:[\s\S]*Fix this mistake in the code\. .*It loads https:\/\/cdn\.jsdelivr\.net\/.* from the internet/);
  const kept = fs.readFileSync(path.join(dataDir, 'apps', `${fixed.id}.html`), 'utf8');
  assert.doesNotMatch(kept, /src\s*=\s*["']?(https?:)?\/\//, 'the kept app loads nothing from the internet');
  assert.equal(appProblem(kept), '');
  assert.equal((await post(port, `apps/${fixed.id}/delete`)).status, 200);
  assert.equal(filesOnDisk().length, count);
});

test('deleting an app removes its files and closes its address', async () => {
  assert.equal((await post(port, `apps/${pong}/delete`)).status, 200);
  assert.ok(!filesOnDisk().some((f) => f.startsWith(pong)));
  assert.equal((await request(port, 'GET', ticketUrl)).status, 404);
  assert.ok(!(await list(port)).some((a) => a.id === pong));
});

test('pages on disk: a damaged one is shown and can go or come back, a busy file loses nothing, and no half file is left', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-pages-')), pages = makeStore(dir), [a, b, c, d] = ['a', 'b', 'c', 'd'].map((x) => x.repeat(12)), at = (f) => path.join(dir, f), read = (f) => fs.readFileSync(at(f), 'utf8');
  try {
    pages.save(a, { name: 'Pong', stays: false }, '<p>1'); pages.save(a, { name: 'Pong 2', stays: false }, '<p>2', true);
    pages.save(b, { name: 'B' }, '<p>'); fs.writeFileSync(at(`${b}.json`), '{"na'); fs.writeFileSync(at(`${c}.html`), '<p>alone'); pages.save(d, { name: 'D', updated: 5 }, '<p>'); fs.writeFileSync(at(`${d}.json`), `\uFEFF${read(`${d}.json`)}`);
    const of = (id) => pages.list().find((x) => x.id === id);
    assert.deepEqual([b, c].map((id) => [of(id)?.broken, of(id)?.canUndo]), [[true, false], [true, false]]); assert.equal(of(d).name, 'D', 'a mark at the start is no damage');
    pages.markUnknown(); assert.equal(read(`${b}.json`), '{"na', 'nothing is written over a damaged one'); assert.equal(pages.get(d).stays, true);
    for (const id of [b, c]) pages.remove(id); assert.deepEqual(pages.list().map((x) => x.id).sort(), [a, d]);
    // busy: nothing is taken for gone or damaged, and nothing is written
    const real = { readFileSync: fs.readFileSync, renameSync: fs.renameSync }, busy = (name, which, fn) => { fs[name] = (f, ...more) => { if (which.test(name === 'renameSync' ? String(more[0]) : String(f))) throw Object.assign(new Error('busy'), { code: 'EBUSY' }); return real[name](f, ...more); }; try { fn(); } finally { fs[name] = real[name]; } };
    busy('readFileSync', /a\.json$/, () => { assert.doesNotMatch(of(a).name + of(a).about, /damaged|deleted/); for (const f of [() => pages.get(a), () => pages.undo(a), () => pages.save(a, { name: 'x', stays: false }, 'y', true), () => pages.markUnknown()]) assert.throws(f, /could not be opened/); });
    assert.deepEqual([pages.get(a).name, pages.html(a)], ['Pong 2', '<p>2']);
    busy('renameSync', /a\.json$/, () => assert.throws(() => pages.undo(a)));
    assert.equal(pages.get(a).canUndo, true, 'an undo that stopped half way can be done again'); assert.ok(!fs.readdirSync(dir).some((f) => /new|tmp/.test(f)));
    fs.writeFileSync(at(`${a}.json`), '[]'); assert.deepEqual([of(a).broken, of(a).canUndo], [true, true]);
    pages.undo(a); assert.deepEqual([pages.get(a).name, pages.html(a), pages.get(a).stays, pages.get(a).canUndo], ['Pong', '<p>1', true, false]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('a damaged page stands in the list with its own words, and can be brought back or deleted, not opened', async () => {
  const id = 'e'.repeat(12), at = (f) => path.join(dataDir, 'apps', `${id}.${f}`); fs.mkdirSync(path.join(dataDir, 'apps'), { recursive: true });
  for (const [f, text] of [['html', '<p>2'], ['json', '{"na'], ['prev.html', '<p>1'], ['prev.json', '{"name":"Back","request":"back","stays":false}']]) fs.writeFileSync(at(f), text);
  const a = (await list(port)).find((x) => x.id === id); assert.deepEqual([a?.broken, a?.canUndo, a?.name], [true, true, 'A damaged app']); assert.match(a.about, /still there/);
  assert.notEqual((await post(port, `apps/${id}/open`)).status, 200);
  assert.equal((await post(port, `apps/${id}/undo`)).status, 200); assert.equal((await list(port)).find((x) => x.id === id).name, 'Back');
  assert.equal((await post(port, `apps/${id}/delete`)).status, 200); assert.ok(!(await list(port)).some((x) => x.id === id));
});
test('descriptions are not written to the log', () => {
  assert.ok(!/ping pong|乒乓/.test(log), log);
  assert.match(log, /app built by test\/coder/);
});

test('a page app that could not be saved leaves no page alone, which would be listed as a damaged app', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-half-')), pages = makeStore(dir), id = 'e'.repeat(12), write = fs.writeFileSync;
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const m = t.mock.method(fs, 'writeFileSync', (file, ...rest) => { if (String(file).includes(`${id}.json`)) throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC', syscall: 'write' }); return write(file, ...rest); });
  assert.throws(() => pages.save(id, { name: 'Game' }, '<p>x</p>'), /disk is full/); m.mock.restore();
  assert.deepEqual(fs.readdirSync(dir), []); assert.deepEqual(pages.list(), []);
});
