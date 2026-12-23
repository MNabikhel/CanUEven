// The chat's routes (design 4.5), only for this computer: server.mjs asks here from pcOnly. What the chat may use of
// the bridge is handed in (hands, design 4.8): it imports nothing from server.mjs.
import fs from 'node:fs';
import { makeEngine } from './engine.mjs';
import * as understand from './understand.mjs';
import * as help from './help.mjs';

const MOST = 8 * 1024;
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const LANGUAGES = ['en', 'zh', 'zh-Hant'];

/** A change comes from the page this bridge served, on this port. Unlike the other routes, the Origin has to be there. */
function fromOurPage(req) {
  try {
    const url = new URL(req.headers.origin);
    return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.host === String(req.headers.host || '').toLowerCase();
  } catch { return false; }
}
function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...HEADERS });
  res.end(JSON.stringify(obj));
}
/** The body, or a number: why it is refused. What is over the limit is read and dropped. */
function body(req) {
  return new Promise((resolve) => {
    const parts = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size <= MOST) parts.push(c);
      else { parts.length = 0; if (size > 2 * 1024 * 1024) { resolve(413); req.destroy(); } }
    });
    req.on('end', () => {
      if (size > MOST) return resolve(413);
      try {
        const got = JSON.parse(Buffer.concat(parts).toString() || '{}');
        resolve(got && typeof got === 'object' ? got : 400);
      } catch { resolve(400); }
    });
    req.on('error', () => resolve(400));
  });
}
const REFUSED = {
  en: { 400: 'That was not understood.', 403: 'Not from this app.', 413: 'That is too long. Say it more shortly.', 415: 'Send JSON.' },
  zh: { 400: '没有看懂。', 403: '不是从这个应用发来的。', 413: '太长了，请说短一点。', 415: '请求的格式不对。' },
};

export function makeChat(hands, parts = {}) {
  let book = parts.help?.book;
  book ??= help.load(fs.readFileSync(new URL('./help.md', import.meta.url), 'utf8'));
  const engine = makeEngine({ hands, understand: parts.understand ?? understand, help: { find: help.find, words: help.words, ...parts.help, book } });

  async function view(language) {
    await engine.refresh(language);
    return engine.view();
  }

  /** chat/say: any number of {"t":"words"}, then one {"t":"line"} or {"t":"error"}. */
  async function sayTo(res, input) {
    if (engine.busy()) return send(res, 409, { error: input.language === 'en' ? 'One sentence at a time.' : '一次只能处理一句话。' });
    const stop = new AbortController();
    res.on('close', () => { if (!res.writableEnded) stop.abort(); });
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', ...HEADERS });
    res.flushHeaders();
    const write = (o) => { if (!res.writableEnded && !res.destroyed) res.write(`${JSON.stringify(o)}\n`); };
    try {
      const line = await engine.say(input, { signal: stop.signal, onWords: (text) => write({ t: 'words', text }) });
      write({ t: 'line', line });
    } catch (e) {
      write({ t: 'error', error: e.message });                            // the engine makes its errors sentences
    }
    res.end();
  }

  return {
    async serve(req, res, route) {
      let language = 'en';
      try {
        if (req.method === 'GET' && route === 'chat') return send(res, 200, await view(language));
        const what = req.method === 'POST' && route.match(/^chat\/(say|do|done|back|forget|send)$/)?.[1];
        if (!what) { res.writeHead(404, { 'Content-Type': 'text/plain', ...HEADERS }); return res.end('not found'); }
        if (!fromOurPage(req)) return send(res, 403, { error: REFUSED.en[403] });
        if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return send(res, 415, { error: REFUSED.en[415] });
        const input = await body(req);
        if (typeof input === 'number') return send(res, input, { error: REFUSED.en[input] });
        language = LANGUAGES.includes(input.language) ? input.language : 'en';
        input.language = language;
        if (what === 'say') return await sayTo(res, input);
        if (what === 'forget') { hands.forgetAll('new'); return send(res, 200, await view(language)); }
        // the tap on "Send" or "Don't" (assistant/sight.mjs): its own address, which no sentence and no action of the chat reaches
        if (what === 'send') return send(res, 200, await hands.sight({ ticket: String(input.ticket ?? ''), send: input.send === true }));
        const line = await engine[what === 'do' ? 'act' : what](input);
        return send(res, 200, { line });
      } catch (e) {
        // never a raw error, and nothing in the log: an error can repeat what was said
        const made = e.status && e.message;
        if (res.headersSent) return res.end();
        return send(res, e.status ?? 500, { error: made ? e.message : language === 'en' ? 'That did not work. Nothing was changed.' : '没有成功，什么都没有改。' });
      }
    },
    forget: (why) => engine.forget(why),
  };
}
