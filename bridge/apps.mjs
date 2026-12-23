// Apps the AI builds on request: "create a ping pong game".
//
// An app is one HTML file, written by the model and kept in the "apps" folder inside the
// project. It is only ever shown in a locked frame on this computer's own screen:
//   - it loads and sends nothing over the network (APP_RULES below, which says where that has a gap, and the script
//     withReporter adds for what those rules do not cover),
//   - it cannot see the bridge key, the settings or any other page: the frame has no
//     origin of its own, and its address is a throwaway ticket, not the bridge key,
//   - it gets no files, camera, microphone, pop-ups or downloads.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { splitReply, plainSaveError } from './lib.mjs';
import { replaceFile } from './update.mjs';
import { joined } from './builder/stays.mjs';

/** The rules the browser enforces on a built app: scripts and styles from its own file
 *  only, pictures and fonts only if they are inside the file, and no connections at all.
 *  Connection-Allowlist: a policy alone still lets a page greet a name (a link, a move of the page, preconnect), which
 *  carries whatever is in the name. This header stops that too, in browsers that know it: tried in Chromium 159. */
export const APP_RULES = {
  'Content-Security-Policy': "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
    + "img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'",
  'Connection-Allowlist': '()',
};

const MAX_APP = 400 * 1024;                // bytes; a small game is a few thousand
export const MAX_REQUEST = 600;            // characters in a description

/** What the model is told before every build. */
export const BUILDER = [
  'You build small web apps and games. Reply with one complete HTML file and nothing else: no explanation before or after it.',
  'Rules:',
  '- Everything is in that one file: CSS in a <style> tag, JavaScript in a <script> tag.',
  '- It runs in a locked frame with no network. Load nothing: no libraries, images, fonts, sounds or links from the internet, and no fetch calls. Draw with CSS, canvas or inline SVG.',
  '- These do not work in the frame, so do not use them: localStorage, sessionStorage, cookies, alert, prompt, confirm, pop-ups, downloads, forms that submit, links to other pages.',
  '- It must fill the whole window, whatever its size (often about 840 by 520 pixels), and adapt when the window is resized. Nothing may overlap.',
  '- It must work with the keyboard and with the mouse. For a game: keep score, show the controls, and let the player start again without reloading the page.',
  '- The Escape key leaves the app, so do not use it inside the app (use P to pause). Never block the Tab key.',
  '- Give it a short <title>: the name of the app.',
  '- Keep it small and complete: working code only, no placeholders.',
  "- Write the app's words in the language of the request.",
  '',
  'For a game, start from this skeleton. Its canvas fills the window. Draw everything on the canvas, the score and the controls included, with sizes and speeds worked out from canvas.width and canvas.height:',
  '',
  '<!doctype html>',
  '<html>',
  '<head>',
  '<meta charset="utf-8">',
  '<title>Name of the game</title>',
  '<style>html, body { margin: 0; height: 100%; overflow: hidden; background: #111; } canvas { display: block; }</style>',
  '</head>',
  '<body>',
  '<canvas id="game"></canvas>',
  '<script>',
  "const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');",
  'function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }',
  "addEventListener('resize', resize);",
  'resize();',
  'const keys = {};',
  "addEventListener('keydown', (e) => { keys[e.key] = true; if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); });",
  "addEventListener('keyup', (e) => { keys[e.key] = false; });",
  'function update() { /* move things */ }',
  'function draw() { /* clear the canvas, then draw everything */ }',
  'function frame() { update(); draw(); requestAnimationFrame(frame); }',
  'requestAnimationFrame(frame);',
  '</script>',
  '</body>',
  '</html>',
].join('\n');

/** The conversation for a build, or for a change to an app that exists. */
export function buildMessages({ request, current = '' }) {
  return [{
    role: 'user',
    content: current
      ? `Here is an app:\n\n${current}\n\nChange it like this: ${request}\n\nReply with the complete new HTML file.`
      : `Build this: ${request}`,
  }];
}

const NOUN = /\b(apps?|applications?|games?|tools?|widgets?|workflows?)\b(?:\s+([\w']+))?/i;
const AFTER_NOUN = /^(that|which|where|with|for|to|about|called|named|like|and|so|in|on|i|we|you|it|please|where)$/i;
// The request has to end with the thing to build (a closing 吗 or 吧 is dropped), with at most one
// clause of detail after a comma, so "写一篇关于游戏的文章" or "做游戏有什么技巧" stay questions.
const ZH = /^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|帮忙|幫忙|你能|能不能|可以|可不可以)*\s*(?:做出|做(?!好)|创建|創建|生成|写|寫|制作|製作|开发|開發|编写|編寫)(?:一下)?(?:一个|一個|一款|个|個)?([^，,？?。！!]{0,24}?(?:游戏|遊戲|应用程序|應用程式|应用|應用|小程序|小程式|工具|工作流))(?:吗|嗎|吧|呢|啊|呀|好吗|好嗎|好不好)?(?:[，,]([^？?。]{1,80}))?$/u;
const ZH_QUESTION = /什么|什麼|甚麼|怎么|怎麼|怎样|怎樣|如何|多少|为什么|為什麼|哪些|哪个|哪個|哪种|哪種|哪里|哪裡|哪儿|哪兒/u;
// Before a plural noun, only a word like these makes it a thing to build ("make some games");
// "can you make apps" or "code review tools" is a question.
const COUNT = /^(an?|the|some|\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)$/i;
const NOT_THE_THING = new Set(['of', 'about', 'for', 'to', 'in', 'on', 'which', 'what', 'how']);
// A word like "with" or "from" right before "an app" (or before the noun itself) means the app is
// only mentioned: "can you make money with an app?", "a living from games", "money by building an app".
// With other words in between it is part of the name: "a words with friends game", "a paint by numbers app".
const ONLY_MENTIONED = new Set(['with', 'from', 'through', 'without', 'around', 'using', 'by', 'into', 'between', 'against']);
const MENTION = /^(an?|my|your|our|this|that)$/;

/** If a question asks for an app to be built ("create a ping pong game", "做一个乒乓球游戏"),
 *  what to build; otherwise null. Deliberately narrow: "make a game plan" is a question. */
export function appRequest(text) {
  const s = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '');
  if (!s || s.length > MAX_REQUEST) return null;
  const en = s.match(/^(?:(?:hey|ok|okay|please|can you|could you|would you|will you|i want you to|i'd like you to)[\s,]+)*(?:create|make|build|generate|code)\s+(?:me\s+|us\s+)?(.+)$/i);
  if (en) {
    const noun = en[1].match(NOUN);
    if (!noun || (noun[2] && !AFTER_NOUN.test(noun[2]))) return null;
    // The noun has to be the thing asked for: in "a list of games" or "a case for AI tools" it is not.
    // Spoken "to do" ("a to do list app") counts as one word, as "to-do" does.
    const before = en[1].slice(0, noun.index).replace(/\bto\s+do\b/gi, 'to-do')
      .trim().toLowerCase().split(/\s+/).filter(Boolean)
      .map((word) => word.replace(/^[^\w]+|[^\w]+$/g, ''));
    if (before.some((word) => NOT_THE_THING.has(word))) return null;
    if (before.some((word, i) => ONLY_MENTIONED.has(word) && (i === before.length - 1 || MENTION.test(before[i + 1])
      || (/ing$/.test(before[i + 1]) && MENTION.test(before[i + 2] ?? ''))))) return null;
  // "Can you make a living writing an app?" asks about a living: unsure is never a build
  if (/\b(?:make|earn)\b.{0,40}\b(?:living|career|business|money|income|fortune|(?:a|per) (?:day|week|month|year))\b.{0,20}\b(?:writing|building|making|creating|selling|coding)\b/i.test(String(text))) return null;
    if (/s$/i.test(noun[1]) && !COUNT.test(before[0] ?? '')) return null;
    // "a living writing apps", "a career making apps": one thing, then many. Nobody asks for "a apps"
    if (/s$/i.test(noun[1]) && /^an?$/.test(before[0]) && before[1] !== 'few') return null;
    return en[1].replace(/^(an?|the|some)\s+/i, '').trim();
  }
  if (ZH_QUESTION.test(s)) return null;
  const zh = s.match(ZH);
  return zh ? (zh[2] ? `${zh[1]}，${zh[2].trim()}` : zh[1]).trim() : null;
}

/** A slip in the app's own code that stops it from starting, such as a missing bracket, with the
 *  line it is in; '' if there is none. The code is only read here, never run. Mistakes that only
 *  show while the app runs are not found this way: the app's frame reports those (withReporter). */
export function codeProblem(html) {
  const scripts = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  for (let found; (found = scripts.exec(html));) {
    const [, attributes, code] = found;
    if (/\bsrc\s*=/i.test(attributes)) continue;
    const type = (attributes.match(/\btype\s*=\s*["']?([^"'\s>]+)/i)?.[1] ?? '').toLowerCase();
    if (type && !/^(text|application)\/(java|ecma)script$/.test(type)) continue;   // modules, JSON and templates are left alone
    try { new vm.Script(code, { filename: 'app.js' }); } catch (e) {
      if (e?.name !== 'SyntaxError') continue;
      const line = Number(String(e.stack).match(/app\.js:(\d+)/)?.[1] || 0);
      const text = line ? (code.split('\n')[line - 1] ?? '').trim().slice(0, 160) : '';
      return `${e.message}${text ? `, in this line: ${text}` : ''}`;
    }
  }
  return '';
}

// Words an inline handler may start with that are not the app's own functions: JavaScript's own
// words, browser functions, and methods of the element or page the handler runs on.
const NOT_THE_APPS = new Set(('if return typeof new function void delete await while for switch catch with do else in of '
  + 'instanceof yield super this import class alert confirm prompt print open close focus blur scrollTo setTimeout '
  + 'setInterval clearTimeout clearInterval requestAnimationFrame cancelAnimationFrame parseInt parseFloat isNaN Number '
  + 'String Boolean Math JSON Date Array Object console fetch queueMicrotask click remove select submit append prepend '
  + 'before after replaceWith scrollIntoView requestFullscreen showModal getElementById querySelector setAttribute '
  + 'removeAttribute toggleAttribute showPopover hidePopover togglePopover write').split(' '));

/** Something in the app that the locked frame refuses, so the app comes up blank or a button does
 *  nothing, told as one sentence the model can act on; '' if nothing was found. Kept narrow on
 *  purpose: each finding costs a whole second build, so only what surely breaks the app counts.
 *  A font or style sheet from the internet (<link>) only falls back to a plain one, so it is not
 *  reported. */
export function appProblem(html) {
  const outside = String(html).match(/<(?:script|img|audio|video|source|iframe)\b[^<>]*?\ssrc\s*=\s*["']?((?:https?:)?\/\/[^"'\s>]+)/i);
  if (outside) return `It loads ${outside[1].slice(0, 100)} from the internet, which the frame refuses. Put everything in the one file.`;
  const scripts = [], inline = [];
  for (const [, attributes, code] of String(html).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/i.test(attributes)) continue;
    inline.push(code);                    // a module can define a handler too, as window.go = ...
    const type = (attributes.match(/\btype\s*=\s*["']?([^"'\s>]+)/i)?.[1] ?? '').toLowerCase();
    if (type && !/^(text|application)\/(java|ecma)script$/.test(type)) continue;
    scripts.push(code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1'));   // a comment that names localStorage uses nothing
  }
  for (const code of scripts) {
    // Reading these throws in the frame and stops the script, unless the app is ready for that.
    const stored = code.match(/\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/);
    if (stored && !/\btry\b/.test(code)) return `It uses ${stored[1]}, which the frame refuses and which stops the code. Keep the data in variables.`;
  }
  const all = inline.join('\n');
  for (const [, , name] of String(html).matchAll(/\son\w+\s*=\s*(["'])\s*([A-Za-z_$][\w$]*)\s*\(/g)) {
    if (NOT_THE_APPS.has(name)) continue;
    const it = name.replace(/\$/g, '\\$&');
    if (new RegExp(`\\bfunction\\s*\\*?\\s*${it}(?![\\w$])|(?<![\\w$])${it}\\s*=(?!=)|\\b(?:const|let|var|class)\\s+${it}(?![\\w$])`).test(all)) continue;
    return `A button calls ${name}(), which the code never defines.`;
  }
  return '';
}

export const NOT_AN_APP = "The model's reply was not an app. Try again, or use a model that is better at writing code.";

/** The HTML file out of the model's reply. Throws a sentence a person can act on.
 *  local: the model runs in LM Studio, whose context length is then worth raising. */
export function extractHtml(reply, { local = true } = {}) {
  let text = splitReply(reply, '', { tidy: false }).answer || String(reply ?? '');    // without a thinking model's notes, code untouched
  const open = text.search(/```(?:html)?[ \t]*\r?\n/i);                   // inside a code block
  // A ``` inside the app's own code (after the page has begun, with no page after it) is not a code block.
  const page = /<!doctype html|<html\b/i;
  if (open !== -1 && (!page.test(text) || page.test(text.slice(open)))) {
    text = text.slice(open).replace(/^```(?:html)?[ \t]*\r?\n/i, '');
    const close = text.lastIndexOf('```');
    if (close !== -1 && close > text.toLowerCase().lastIndexOf('</html>')) text = text.slice(0, close);
  }
  const start = text.search(/<!doctype html|<html\b/i);
  if (start > 0) text = text.slice(start);
  const end = text.toLowerCase().lastIndexOf('</html>');
  if (end !== -1) text = text.slice(0, end + 7);
  text = text.trim();
  if (!/<(?:script|canvas|body|button|svg)\b/i.test(text)) {
    throw new Error(NOT_AN_APP);
  }
  const opened = (text.match(/<script\b/gi) || []).length, closed = (text.match(/<\/script>/gi) || []).length;
  if (opened !== closed) {
    throw new Error(local
      ? 'The model stopped before the app was finished. Ask for something simpler, or give the model more room: raise its context length in LM Studio.'
      : 'The model stopped before the app was finished. Ask for something simpler.');
  }
  if (Buffer.byteLength(text) > MAX_APP) throw new Error('The app the model wrote is too big to keep.');
  return text;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** A name for the list: the app's own title, or else the request. */
export function appName(html, request) {
  // The list shows the name as plain text, so entities such as &amp; are turned back into
  // the characters they stand for. A code point that does not exist is left as written.
  let title = html.match(/<title[^>]*>([^<]{1,200})<\/title>/i)?.[1]
    .replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|lt|gt|quot|apos));/gi, (whole, dec, hex, word) => {
      if (word) return ENTITIES[word.toLowerCase()];
      const code = dec ? Number(dec) : parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : whole;
    })
    .replace(/\s+/g, ' ').trim();
  // A model that keeps the placeholder title of the skeleton in BUILDER has not named the
  // app, so the request names it instead.
  if (title?.toLowerCase() === 'name of the game') title = '';
  const name = title || String(request).replace(/\s+/g, ' ').trim();
  // Cut by characters, not UTF-16 units, so an emoji is never split in half.
  const chars = [...name];
  const short = chars.length > 60 ? `${chars.slice(0, 57).join('')}...` : name;
  return short.charAt(0).toUpperCase() + short.slice(1);
}

// Added to an app as it is shown, before any of the app's own code and on one line so its
// own line numbers stay right. It does two things, each its own statement:
//   - it takes WebRTC away from the app. The browser's connection rules (APP_RULES) do not
//     cover WebRTC, so without this an app could still send what is typed into it off the
//     computer. A frame inside the app would get a fresh copy of WebRTC, so frames, and the
//     ways to hide one where the page cannot see it, are taken away too: every frame,
//     object or embed the app adds is removed, also inside shadow roots, and the calls that
//     can write a hidden (declarative) shadow root do nothing. It keeps its own copies of
//     the browser functions it uses, so an app that replaces those cannot switch it off.
//     Apps are one file without frames, so none of this is something an app needs.
//   - it tells the screen around it when the app's code fails, so the AI can be asked to fix it.
//   - Esc tells the screen around it to move the keyboard to Close, so a person who uses the
//     keyboard can always leave, even an app that keeps every other key to itself. It listens
//     before the app does and leaves the key to the app as well. It holds on to the screen
//     around it from the start, so an app that uses the name "parent" for its own things
//     does not cut it off.
const REPORTER = '<script>'
  + '["RTCPeerConnection","webkitRTCPeerConnection","RTCDataChannel","RTCSessionDescription","RTCIceCandidate"].forEach(function(k){try{Object.defineProperty(window,k,{value:undefined,writable:false,configurable:false})}catch(e){}});'
  + '(function(){try{var P=Reflect.apply,MO=MutationObserver,OB=MO.prototype.observe,QD=Document.prototype.querySelectorAll,QF=DocumentFragment.prototype.querySelectorAll,'
  + 'NL=Object.getOwnPropertyDescriptor(NodeList.prototype,"length").get,NI=NodeList.prototype.item,RM=Element.prototype.remove,O={__proto__:null,childList:true,subtree:true};'
  + 'var C=function(r,q){var l=P(q,r,["iframe,frame,object,embed"]);for(var i=P(NL,l,[]);i--;)P(RM,P(NI,l,[i]),[])};'
  + 'var W=function(r,q){C(r,q);P(OB,new MO(function(){C(r,q)}),[r,O])};W(document,QD);'
  + 'var L=function(o,k,v){try{if(o)Object.defineProperty(o,k,{value:v,writable:false,configurable:false})}catch(e){}},N=function(){};'
  + 'var A=Element.prototype.attachShadow;L(Element.prototype,"attachShadow",function(){var r=P(A,this,arguments);W(r,QF);return r});'
  + 'var S=window.ShadowRoot&&ShadowRoot.prototype;L(Element.prototype,"setHTMLUnsafe",N);L(S,"setHTMLUnsafe",N);L(Document,"parseHTMLUnsafe",N);'
  + 'L(Element.prototype,"setHTML",N);L(S,"setHTML",N);L(Document,"parseHTML",N);L(Document.prototype,"write",N);L(Document.prototype,"writeln",N)}catch(e){}})();'
  + '(function(){var s=function(t){try{parent.postMessage({canueven:"error",text:String(t).slice(0,400)},"*")}catch(e){}};'
  + 'addEventListener("error",function(e){s(e.message+(e.lineno?" (line "+e.lineno+")":""))});'
  + 'addEventListener("unhandledrejection",function(e){s(e.reason&&e.reason.message||e.reason)})})();'
  + '(function(p){addEventListener("keydown",function(e){if(e.key==="Escape")try{p.postMessage({canueven:"leave"},"*")}catch(_){}},true)})(parent);</script>';

// A page that starts with a doctype has to keep it first, or the browser draws it the old,
// "quirks" way. Comments and blank space may come before it. A comment ends where the
// browser ends it ("<!-->", "<!--->", "-->" or "--!>"), so no code can hide in what looks
// like a comment here but is not one to the browser. Anything else before the doctype, and
// the script goes at the very start.
const DOCTYPE = /^\uFEFF?(?:[\t\n\f\r ]|<!--(?:-?>|(?!-?>)(?:(?!--!?>)[^])*--!?>))*<!doctype[^>]*>/i;

/** The app as it is sent to the frame: the script above goes before anything of the app's
 *  own (straight after its doctype, or else at the very start), so no code of the app runs
 *  first and no comment or stray tag in the app can hide it. Declarative shadow roots are
 *  turned into plain templates here, because a frame inside one is out of the script's
 *  reach. Only the copy that is shown changes; the stored file stays as it is. */
export function withReporter(html) {
  // Renamed wherever the word stands, not only in tags that look like templates: the
  // browser reads tags more loosely than a pattern can (a "/" between attributes, a ">"
  // inside a quoted value), and no app has a reason to use the word. ("shadowRoot" on its
  // own, which apps with their own elements do use, is left alone.)
  html = html.replace(/shadowrootmode/gi, 'data-off-$&');
  const m = html.match(DOCTYPE);
  const at = m ? m[0].length : 0;
  return html.slice(0, at) + REPORTER + html.slice(at);
}

export const newAppId = () => crypto.randomBytes(6).toString('hex');

// ---- files that are there but cannot be opened (a virus scanner, a backup, another program) ----
let patient = 0;                           // no waiting before this: one that stays held does not hold every page up
const wait = (ms) => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
/** Reads; null when nothing is there. Whatever else keeps it from being opened is an error (code "held") after a few
 *  short tries, never "nothing there": who takes it for empty writes over it. */
export function readOrNone(read) {
  for (let tries = 0; ; tries++) {
    try { return read(); } catch (e) {
      if (['ENOENT', 'ENOTDIR'].includes(e.code)) return null;
      if (['EBUSY', 'EPERM', 'EACCES'].includes(e.code) && Date.now() >= patient) {
        if (tries < 3) { wait(50); continue; }
        patient = Date.now() + 10000;
      }
      throw Object.assign(new Error('A file of this app could not be opened just now. Another program may be using it, such as a virus scanner or a backup. Nothing was changed. Try again in a moment.'), { status: 503, code: 'held' });
    }
  }
}
/** The text of a file, without the mark some editors put at its start; null when it is not there. */
export const readKept = (file) => readOrNone(() => fs.readFileSync(file, 'utf8'))?.replace(/^\uFEFF/, '') ?? null;
/** How an app whose files cannot be read stands in the lists. e: why; canUndo: a version before it is there. */
export const unreadable = (id, e, canUndo) => (e.code === 'held'
  ? { id, name: 'An app that cannot be opened now', about: 'Its files could not be opened just now. Another program may be using them, such as a virus scanner or a backup. Nothing is lost.', updated: 0, broken: true, held: true, canUndo: false }
  : { id, name: 'A damaged app', about: canUndo ? 'Its files are damaged, but the version before the last change is still there.' : 'Its files cannot be read. It can only be deleted.', updated: 0, broken: true, canUndo });
export const damaged = () => Object.assign(new Error('The files of this app are damaged. The screen Apps on the computer says what can be done.'), { status: 409, code: 'damaged' });

const missing = () => Object.assign(new Error('That app is not here any more.'), { status: 404 });

/** The apps on disk: "<id>.html" and "<id>.json" (its name and the request it came from). */
export function makeStore(dir) {
  const file = (id, ext) => {
    if (!/^[a-f0-9]{12}$/.test(String(id))) throw missing();
    return path.join(dir, `${id}.${ext}`);
  };
  const write = (target, text) => {
    const fresh = `${target}.${process.pid}.new`;
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(fresh, text, { mode: 0o600, flush: true });
      replaceFile(fresh, target);
    } catch (e) { try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ } throw Object.assign(new Error(plainSaveError(e, dir)), { status: 500 }); }
  };
  const away = (files) => { try { for (const f of files) fs.rmSync(f, { force: true, maxRetries: 3, retryDelay: 50 }); } catch (e) { throw Object.assign(new Error(plainSaveError(e, dir)), { status: 500 }); } };
  const earlier = (id) => ['html', 'json'].every((ext) => fs.existsSync(file(id, `prev.${ext}`)));
  function get(id) {
    const text = readKept(file(id, 'json'));
    if (text === null && !fs.existsSync(file(id, 'html'))) throw missing();
    let meta = null;
    try { meta = JSON.parse(text); } catch { /* told below */ }
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) throw damaged();
    return { id, ...meta, canUndo: earlier(id) };
  }
  return {
    get,
    html(id) { const text = readKept(file(id, 'html')); if (text === null) throw missing(); return text; },
    list() {
      let names = [];
      try { names = fs.readdirSync(dir); } catch { return []; }
      return [...new Set(names.filter((n) => /^[a-f0-9]{12}\.(?:json|html)$/.test(n)).map((n) => n.slice(0, 12)))].map((id) => { try { return get(id); } catch (e) { return e.status === 404 ? null : unreadable(id, e, earlier(id)); } })
        .filter(Boolean).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    },
    /** keep: set the version there is now aside first, so that a change can be undone. */
    save(id, meta, html, keep = false) {
      if (keep) meta = { ...meta, stays: joined(get(id).stays, meta.stays) };
      // the mark first: if the rest cannot be written, new code never stands beside an old "free"
      if (keep) { const { id: _, canUndo, ...now } = get(id); if (now.stays !== meta.stays) write(file(id, 'json'), JSON.stringify({ ...now, stays: meta.stays }, null, 1)); }
      if (keep) for (const ext of ['html', 'json']) { const text = readKept(file(id, ext)); if (text === null) throw missing(); write(file(id, `prev.${ext}`), text); }
      write(file(id, 'html'), html);
      try { write(file(id, 'json'), JSON.stringify(meta, null, 1)); }
      catch (e) { if (!keep) try { away([file(id, 'html')]); } catch { /* the first problem is the one to tell */ } throw e; }   // no page alone: it would be listed as a damaged app
    },
    /** Go back to the version from before the last change. */
    undo(id) {
      let stays = true, old = null;                                        // a damaged one: its mark is not known, so it stays here
      try { ({ stays } = get(id)); } catch (e) { if (e.code !== 'damaged') throw e; }
      if (!earlier(id)) throw Object.assign(new Error('There is no earlier version to go back to.'), { status: 409 });
      const html = readKept(file(id, 'prev.html')), meta = readKept(file(id, 'prev.json'));
      try { old = JSON.parse(meta); } catch { /* told below */ }
      if (html === null || !old || typeof old !== 'object' || Array.isArray(old)) throw Object.assign(new Error('The earlier version is damaged, so the app stays as it is.'), { status: 409 });
      write(file(id, 'html'), html);
      write(file(id, 'json'), JSON.stringify({ ...old, stays: joined(old.stays, stays) }, null, 1));      // the mark does not go away with the change
      away(['prev.html', 'prev.json'].map((ext) => file(id, ext)));                                       // last: until here it can be done again
    },
    /** Those from before there was a mark (builder/stays.mjs) are marked: Work IQ is or was in use here. */
    markUnknown() {
      let failed = null;
      for (const { id, stays, canUndo, ...meta } of this.list()) if (meta.broken) { if (meta.held) failed ??= new Error(meta.about); } else if (stays !== true && stays !== false) try { write(file(id, 'json'), JSON.stringify({ ...meta, stays: true }, null, 1)); } catch (e) { failed = e; }
      if (failed) throw failed;                                            // the others are marked all the same
    },
    remove(id) {
      away(['prev.html', 'prev.json', 'html', 'json'].map((ext) => file(id, ext)));
    },
  };
}
