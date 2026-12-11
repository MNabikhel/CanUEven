// G2 <-> local LLM bridge.
//
// Runs on the PC next to LM Studio. It serves the glasses app page, turns microphone
// audio into text, asks the local model, and returns the reply for the glasses display.
//
// Privacy by design:
//   - It only talks to model and speech servers on this PC or the private network
//     (it refuses to start otherwise, unless ALLOW_REMOTE=1).
//   - Every request must carry the bridge key (part of the address in the QR code).
//   - Questions, replies and audio are held in memory only and are not logged.
//
// Settings come from the environment or from a ".env" file in this folder
// (see .env.example). All are optional.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  parseCommand, isLocalUrl, hostAllowed, isLoopbackAddress, newToken, tokenOk, wavFromPcm,
  hasSpeech, pcmToFloat32, cleanTranscript, pickModel, cleanReply, readChatStream, phoneTargets, qrSvg, isLocalHost,
} from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile?.(path.join(here, '.env')); } catch { /* no .env file: use defaults */ }

const env = process.env;
const PORT = Number(env.PORT || 8787);
const HOST = env.HOST || '0.0.0.0';
const LLM_URL = (env.LLM_URL || 'http://127.0.0.1:1234/v1').replace(/\/$/, '');
const LLM_MODEL = env.LLM_MODEL || '';
const LLM_API_KEY = env.LLM_API_KEY || '';
const SYSTEM = env.SYSTEM || 'You answer on smart glasses with a small display. Reply in at most 2 short sentences, in plain text with no markdown or lists.';
const MAX_TOKENS = Number(env.MAX_TOKENS || 512);
const STT_URL = (env.STT_URL || '').replace(/\/$/, '');
const STT_CMD = env.STT_CMD || '';
const STT_MODE = STT_URL ? 'server' : STT_CMD ? 'command' : 'built-in';
const STT_MODEL = env.STT_MODEL || (STT_MODE === 'server' ? 'whisper-1' : 'Xenova/whisper-base.en');
const STT_LANGUAGE = env.STT_LANGUAGE || '';
const ALLOW_REMOTE = env.ALLOW_REMOTE === '1';
const ALLOWED_HOSTS = (env.ALLOWED_HOSTS || '').split(',').map((s) => s.trim()).filter(Boolean);
const LOG_TEXT = env.LOG_TEXT === '1';
const SHOW_THINKING = env.SHOW_THINKING === '1';
const FORGET_AFTER_MS = Number(env.FORGET_AFTER_MIN || 10) * 60000;
const MAX_BODY = 2 * 1024 * 1024;          // 2 MB is about 60 s of 16 kHz audio
const sdkPath = env.SDK_PATH || path.join(here, 'node_modules/@evenrealities/even_hub_sdk/dist/index.js');

// ---- refuse to send anything outside this PC or the private network -----------------
for (const [name, url] of [['LLM_URL', LLM_URL], ['STT_URL', STT_URL]]) {
  if (url && !isLocalUrl(url) && !ALLOW_REMOTE) {
    console.error(`Refusing to start: ${name} (${url}) is not on this PC or the private network.\n`
      + 'Questions and speech would leave your network. If that is really intended, set ALLOW_REMOTE=1.');
    process.exit(1);
  }
}

// ---- the address the phone uses away from this PC's Wi-Fi (optional) ------------------
let REMOTE_URL = '';
if (env.REMOTE_URL) {
  let u = null;
  try { u = new URL(env.REMOTE_URL); } catch { /* reported below */ }
  if (!u || !/^https?:$/.test(u.protocol)) { console.error(`Refusing to start: REMOTE_URL (${env.REMOTE_URL}) is not a web address.`); process.exit(1); }
  if (u.protocol !== 'https:' && !isLocalHost(u.hostname)) {
    console.error(`Refusing to start: REMOTE_URL (${env.REMOTE_URL}) must start with https://.\n`
      + 'Without it, questions and answers would cross the internet unencrypted.');
    process.exit(1);
  }
  REMOTE_URL = u.origin;
  ALLOWED_HOSTS.push(u.hostname);
}

// ---- bridge key ---------------------------------------------------------------------
const tokenFile = path.join(here, '.bridge-token');
let TOKEN = env.BRIDGE_TOKEN || '';
if (!TOKEN) {
  try { TOKEN = fs.readFileSync(tokenFile, 'utf8').trim(); } catch { /* first run */ }
  if (!TOKEN) { TOKEN = newToken(); fs.writeFileSync(tokenFile, TOKEN + '\n', { mode: 0o600 }); }
}

// ---- model server -------------------------------------------------------------------
const llmHeaders = LLM_API_KEY ? { Authorization: `Bearer ${LLM_API_KEY}` } : {};
const nativeBase = LLM_URL.replace(/\/v1$/, '');

async function llmFetch(url, init = {}, timeoutMs = 5000, cancel = null) {
  const signal = cancel ? AbortSignal.any([AbortSignal.timeout(timeoutMs), cancel]) : AbortSignal.timeout(timeoutMs);
  let r;
  try {
    r = await fetch(url, { ...init, headers: { ...llmHeaders, ...init.headers }, signal });
  } catch (e) {
    if (e.name === 'TimeoutError') throw new Error('The model took too long to answer.');
    if (cancel?.aborted) throw new Error('The question was cancelled.');
    throw new Error(`Can't reach the model server at ${LLM_URL}. Is LM Studio's server started?`);
  }
  if (r.status === 401 || r.status === 403) throw new Error('The model server asks for an API token. Put it in LLM_API_KEY.');
  return r;
}

async function chooseModel() {
  let native = null, openai = null;
  if (!LLM_MODEL) {
    const r = await llmFetch(`${nativeBase}/api/v1/models`);            // LM Studio's own list: has type and load state
    if (r.ok) native = await r.json().catch(() => null);
    if (!Array.isArray(native?.models)) {
      native = null;
      const r2 = await llmFetch(`${LLM_URL}/models`);                    // any OpenAI-compatible server
      if (r2.ok) openai = await r2.json().catch(() => null);
    }
  }
  return pickModel({ native, openai, wanted: LLM_MODEL });
}

/** Ask the model. With onProgress, the reply is streamed and onProgress({ thinking, answer })
 *  is called as it arrives. cancel is an AbortSignal: the phone went away, stop the model. */
let history = [], lastUsed = 0;
async function chat(text, { onProgress = null, cancel = null } = {}) {
  if (Date.now() - lastUsed > FORGET_AFTER_MS) history = [];              // forget an old conversation
  lastUsed = Date.now();
  const { id } = await chooseModel();
  history.push({ role: 'user', content: text });
  while (history.length > 10) history.shift();
  try {
    const r = await llmFetch(`${LLM_URL}/chat/completions`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: id, messages: [{ role: 'system', content: SYSTEM }, ...history], temperature: 0.3, max_tokens: MAX_TOKENS, stream: Boolean(onProgress) }),
    }, 180000, cancel);
    if (!r.ok) throw new Error(`The model server answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const streamed = onProgress && (r.headers.get('content-type') || '').includes('text/event-stream');
    let message;
    try { message = streamed ? await readChatStream(r.body, onProgress) : (await r.json()).choices?.[0]?.message; }
    catch (e) { throw new Error(cancel?.aborted ? 'The question was cancelled.' : e.name === 'TimeoutError' ? 'The model took too long to answer.' : 'The model server stopped in the middle of its reply.'); }
    const reply = cleanReply(message);
    history.push({ role: 'assistant', content: reply });
    return { reply, model: id };
  } catch (e) {
    history.pop();                                                        // don't keep a question that got no answer
    throw e;
  }
}

/** Have the model server load the chosen model now (LM Studio loads on first use),
 *  so that the first real question isn't the slow one. Sends a one-word request. */
export async function loadModel() {
  const { id } = await chooseModel();
  const r = await llmFetch(`${LLM_URL}/chat/completions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: id, messages: [{ role: 'user', content: 'Hi' }], max_tokens: 1, stream: false }),
  }, 300000);
  if (!r.ok) throw new Error(`The model server answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
  await r.arrayBuffer();
  return id;
}

// ---- speech-to-text -----------------------------------------------------------------
let asrPromise = null;
function builtInAsr() {
  return asrPromise ??= (async () => {
    let tf;
    try { tf = await import('@huggingface/transformers'); } catch {
      throw new Error('Built-in speech-to-text is not installed. Run "npm install" in the bridge folder, or set STT_URL or STT_CMD.');
    }
    tf.env.cacheDir = path.join(here, 'models');
    const load = () => tf.pipeline('automatic-speech-recognition', STT_MODEL, { dtype: 'q8' });
    tf.env.allowRemoteModels = false;                                     // use the copy on disk: no network at all
    let asr;
    try { asr = await load(); } catch {
      console.log(`Downloading the speech model ${STT_MODEL} from huggingface.co (one time, about 80 MB)...`);
      tf.env.allowRemoteModels = true;
      try { asr = await load(); } finally { tf.env.allowRemoteModels = false; }
    }
    await asr(new Float32Array(16000));                                   // warm up so the first question is not slow
    return asr;
  })().catch((e) => { asrPromise = null; throw e; });
}

async function transcribe(pcm) {
  if (STT_MODE === 'built-in') {
    const asr = await builtInAsr();
    const out = await asr(pcmToFloat32(pcm), { chunk_length_s: 30, ...(STT_LANGUAGE ? { language: STT_LANGUAGE } : {}) });
    return out.text ?? '';
  }
  const wav = wavFromPcm(pcm);
  if (STT_MODE === 'server') {
    const fd = new FormData();
    fd.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
    fd.append('model', STT_MODEL);
    let r;
    try {
      r = await fetch(`${STT_URL}/audio/transcriptions`, {
        method: 'POST', body: fd, signal: AbortSignal.timeout(60000),
        headers: env.STT_API_KEY ? { Authorization: `Bearer ${env.STT_API_KEY}` } : {},
      });
    } catch { throw new Error(`Can't reach the speech-to-text server at ${STT_URL}.`); }
    if (!r.ok) throw new Error(`The speech-to-text server answered ${r.status}.`);
    return (await r.json()).text ?? '';
  }
  const f = path.join(os.tmpdir(), `g2-${crypto.randomBytes(8).toString('hex')}.wav`);
  fs.writeFileSync(f, wav, { mode: 0o600 });
  const [cmd, ...args] = parseCommand(STT_CMD);
  return new Promise((res, rej) => execFile(cmd, [...args, f], { timeout: 60000 }, (e, out) => {
    fs.rmSync(f, { force: true });                                        // the recording never stays on disk
    e ? rej(new Error(`The speech-to-text command failed: ${e.message.split('\n')[0]}`)) : res(out);
  }));
}

// ---- status -------------------------------------------------------------------------
async function health() {
  const out = { ok: false, showThinking: SHOW_THINKING, llm: { url: LLM_URL, ok: false }, stt: { mode: STT_MODE, model: STT_MODE === 'command' ? undefined : STT_MODEL, ok: false } };
  try { const m = await chooseModel(); Object.assign(out.llm, { ok: true, model: m.id, loaded: m.loaded, note: m.note }); }
  catch (e) { out.llm.error = e.message; }
  try {
    if (STT_MODE === 'built-in') await builtInAsr();
    else if (STT_MODE === 'server') await fetch(STT_URL, { signal: AbortSignal.timeout(3000) });
    out.stt.ok = true;
  } catch (e) { out.stt.error = STT_MODE === 'server' ? `Can't reach the speech-to-text server at ${STT_URL}.` : e.message; }
  out.ok = out.llm.ok && out.stt.ok;
  return out;
}

// ---- the start page on this PC --------------------------------------------------------
let phoneSeenAt = 0;                       // when another device last used the bridge key
const targets = () => phoneTargets({ port: PORT, token: TOKEN, remoteUrl: REMOTE_URL });
const startPage = `http://localhost:${PORT}/k/${TOKEN}/`;

// ---- HTTP ---------------------------------------------------------------------------
const baseHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const send = (res, code, type, body, extra = {}) => { res.writeHead(code, { 'Content-Type': type, ...baseHeaders, ...extra }); res.end(body); };
const json = (res, code, obj) => send(res, code, 'application/json; charset=utf-8', JSON.stringify(obj));
const notFound = (res) => send(res, 404, 'text/plain', 'not found');

function readBody(req) {
  return new Promise((resolve, reject) => {
    const parts = []; let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('That recording is too long.'), { status: 413 })); req.destroy(); } else parts.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}

/** A reply sent to the app piece by piece, one JSON object per line:
 *  {heard}, then {thinking} and {answer} while the model works, then {done, heard, reply}. */
function liveResponse(res) {
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', ...baseHeaders });
  const write = (obj) => { if (!res.writableEnded) res.write(JSON.stringify(obj) + '\n'); };
  let lastAt = 0, lastLine = '';
  return {
    write,
    progress({ thinking, answer }) {                                     // a few updates a second are plenty
      if (Date.now() - lastAt < 300) return;
      const line = JSON.stringify(answer ? { answer } : { thinking: thinking.replace(/\s+/g, ' ').slice(-600) });
      if (line === lastLine) return;
      lastAt = Date.now(); lastLine = line;
      if (!res.writableEnded) res.write(line + '\n');
    },
    end(obj) { write(obj); res.end(); },
  };
}

const log = (line, text) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${line}${LOG_TEXT && text ? ` ${text}` : ''}`);

/** True for a browser on this PC itself. Used only to decide what a page shows: access
 *  always needs the bridge key, because a proxy or tunnel on this PC makes every visitor
 *  look local. */
function onThisPc(req) {
  return isLoopbackAddress(req.socket.remoteAddress)
    && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(String(req.headers.host).toLowerCase())
    && !req.headers['x-forwarded-for'] && !req.headers.forwarded;
}

async function api(req, res, route, query) {
  const t0 = Date.now();
  if (!onThisPc(req)) phoneSeenAt = Date.now();
  // The start page's "connect the phone" part. Only for a browser on this PC.
  if (req.method === 'GET' && route === 'pc' && onThisPc(req)) {
    return json(res, 200, { targets: (await targets()).map(({ label, step, kind }) => ({ label, step, kind })), phoneSeenAt });
  }
  if (req.method === 'GET' && route === 'qr.svg' && onThisPc(req)) {
    const target = (await targets())[Number(query.get('t')) || 0];
    return target ? send(res, 200, 'image/svg+xml', qrSvg(target.url)) : notFound(res);
  }
  if (req.method === 'GET' && (route === '' || route === 'index.html')) return send(res, 200, 'text/html; charset=utf-8', fs.readFileSync(path.join(here, 'app.html')));
  if (req.method === 'GET' && route === 'sdk.js') return send(res, 200, 'text/javascript; charset=utf-8', fs.readFileSync(sdkPath));
  if (req.method === 'GET' && route === 'health') return json(res, 200, await health());
  if (req.method === 'POST' && route === 'reset') { history = []; return json(res, 200, { ok: true }); }
  if (req.method === 'POST' && (route === 'ask-audio' || route === 'ask-text')) {
    const body = await readBody(req);
    let text = '', how = 'typed';
    if (route === 'ask-text') {
      try { text = String(JSON.parse(body.toString() || '{}').text ?? '').trim().slice(0, 4000); } catch { /* bad JSON */ }
      if (!text) return json(res, 400, { error: 'Type a question first.' });
    }
    // "?stream=1": send the model's thinking and answer as they arrive (the app's "show thinking" option)
    const live = query.get('stream') === '1' ? liveResponse(res) : null;
    const finish = (obj) => (live ? live.end({ done: true, ...obj }) : json(res, 200, obj));
    const gone = new AbortController();                                  // the phone left: stop the model
    res.on('close', () => { if (!res.writableEnded) gone.abort(); });
    if (route === 'ask-audio') {
      const { speech, seconds, peak } = hasSpeech(body);
      how = `audio ${seconds.toFixed(1)}s, level ${peak.toFixed(3)}`;
      const heardNothing = (why) => { log(`${how}: ${why}`); return finish({ heard: '', reply: "I didn't hear anything." }); };
      if (!speech) return heardNothing('no speech');
      text = cleanTranscript(await transcribe(body));
      if (!text) return heardNothing('no words recognised');
    }
    live?.write({ heard: text });
    const { reply, model } = await chat(text, { onProgress: live?.progress, cancel: gone.signal });
    log(`${route === 'ask-text' ? `typed ${text.length} chars` : `${how} -> ${text.length} chars`} -> ${model} -> ${reply.length} chars, ${Date.now() - t0} ms`, `| "${text}" -> "${reply}"`);
    return finish({ heard: text, reply });
  }
  notFound(res);
}

const server = http.createServer(async (req, res) => {
  try {
    if (!hostAllowed(req.headers.host, ALLOWED_HOSTS)) return send(res, 421, 'text/plain', 'wrong host');
    const { pathname, searchParams } = new URL(req.url, 'http://bridge');
    const m = pathname.match(/^\/k\/([^/]+)\/(.*)$/);
    if (m) return tokenOk(m[1], TOKEN) ? await api(req, res, m[2], searchParams) : notFound(res);
    const bare = pathname.match(/^\/k\/([^/]+)$/);                        // key without the final slash
    if (bare && tokenOk(bare[1], TOKEN)) return send(res, 302, 'text/plain', '', { Location: `/k/${TOKEN}/` });
    notFound(res);
  } catch (e) {
    log(`error: ${e.message}`);
    if (!res.headersSent) json(res, e.status || 500, { error: e.message });
    else if (!res.writableEnded) res.end(JSON.stringify({ error: e.message }) + '\n');   // a live reply that failed part-way
  }
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Is the bridge already running? Otherwise set PORT to another number.` : e.message);
  process.exit(1);
});

/** Resolves once the bridge is listening and has checked the model and speech-to-text. */
export const ready = new Promise((resolve) => {
  server.listen(PORT, HOST, async () => {
    const ways = await targets();
    console.log('\nG2 bridge is running.\n');
    console.log(`  Start page:     ${startPage}`);
    console.log('                  (on this PC; it shows the QR code for the phone)');
    ways.forEach((w, i) => console.log(`  ${i ? '               ' : 'For the phone: '} ${w.url}   [${w.label.split(':')[0]}]`));
    if (!ways.length) console.log('  For the phone:  no network connection found on this PC');
    const h = await health();
    console.log(`\n  Model server:   ${LLM_URL}: ${h.llm.ok ? `OK, will use "${h.llm.model}" (${h.llm.note})` : `NOT READY. ${h.llm.error}`}`);
    console.log(`  Speech-to-text: ${STT_MODE}${STT_MODE === 'command' ? '' : ` (${STT_MODEL})`}: ${h.stt.ok ? 'OK' : `NOT READY. ${h.stt.error}`}`);
    console.log(`  Privacy:        questions and replies are ${LOG_TEXT ? 'PRINTED BELOW because LOG_TEXT=1' : 'not logged or saved'}.`);
    console.log('                  Keep the addresses above private: they hold the key to this bridge.\n');
    resolve({ port: PORT, health: h, startPage, targets: ways });
  });
});
