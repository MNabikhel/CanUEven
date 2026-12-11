// G2 <-> local LLM bridge. No dependencies beyond Node 20+.
//
// Serves the glasses app page, turns microphone audio into text, and forwards
// the text to any OpenAI-compatible server (LM Studio by default).
//
// Environment:
//   PORT        port for this bridge (default 8787)
//   LLM_URL     OpenAI-compatible base URL (default http://localhost:1234/v1, LM Studio's default)
//   LLM_MODEL   model id to request (default: first model the server lists)
//   SYSTEM      system prompt (default: short answers that fit the glasses display)
//   STT_URL     optional OpenAI-compatible transcription base URL, e.g. a local
//               Whisper server: http://localhost:8000/v1 (uses /audio/transcriptions)
//   STT_CMD     optional command that reads a WAV path as its last argument and
//               prints the text (used when STT_URL is not set)
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const LLM_URL = (process.env.LLM_URL || 'http://localhost:1234/v1').replace(/\/$/, '');
const SYSTEM = process.env.SYSTEM || 'You answer on smart-glasses. Reply in at most 2 short sentences, plain text, no markdown.';
const STT_URL = process.env.STT_URL ? process.env.STT_URL.replace(/\/$/, '') : '';
const STT_CMD = process.env.STT_CMD || '';
const sdkPath = process.env.SDK_PATH || path.join(here, 'node_modules/@evenrealities/even_hub_sdk/dist/index.js');
const history = [];

function wavFromPcm(pcm, rate = 16000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function transcribe(pcm) {
  const wav = wavFromPcm(pcm);
  if (STT_URL) {
    const fd = new FormData();
    fd.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
    fd.append('model', process.env.STT_MODEL || 'whisper-1');
    const r = await fetch(`${STT_URL}/audio/transcriptions`, { method: 'POST', body: fd });
    if (!r.ok) throw new Error(`STT ${r.status}`);
    return (await r.json()).text?.trim() || '';
  }
  if (!STT_CMD) throw new Error('No speech-to-text set up (set STT_URL or STT_CMD)');
  const f = path.join(os.tmpdir(), `g2-${Date.now()}.wav`);
  fs.writeFileSync(f, wav);
  const [cmd, ...args] = STT_CMD.split(' ');
  return new Promise((res, rej) => execFile(cmd, [...args, f], { timeout: 60000 }, (e, out) => {
    fs.rmSync(f, { force: true });
    e ? rej(e) : res(out.trim());
  }));
}

let modelId = process.env.LLM_MODEL || '';
async function chat(text) {
  if (!modelId) {
    const m = await (await fetch(`${LLM_URL}/models`)).json();
    modelId = m.data?.[0]?.id;
    if (!modelId) throw new Error('LLM server lists no models; load one in LM Studio');
  }
  history.push({ role: 'user', content: text });
  while (history.length > 10) history.shift();
  const r = await fetch(`${LLM_URL}/chat/completions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: modelId, messages: [{ role: 'system', content: SYSTEM }, ...history], temperature: 0.3, max_tokens: 200, stream: false }),
  });
  if (!r.ok) throw new Error(`LLM ${r.status}: ${await r.text()}`);
  const reply = (await r.json()).choices?.[0]?.message?.content?.trim() || '(empty reply)';
  history.push({ role: 'assistant', content: reply });
  return reply;
}

const readBody = (req) => new Promise((res) => { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => res(Buffer.concat(b))); });
const send = (res, code, type, body) => { res.writeHead(code, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*' }); res.end(body); };

http.createServer(async (req, res) => {
  const t0 = Date.now();
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) return send(res, 200, 'text/html', fs.readFileSync(path.join(here, 'app.html')));
    if (req.method === 'GET' && req.url === '/sdk.js') return send(res, 200, 'text/javascript', fs.readFileSync(sdkPath));
    if (req.method === 'GET' && req.url === '/health') {
      const m = await (await fetch(`${LLM_URL}/models`)).json();
      return send(res, 200, 'application/json', JSON.stringify({ llm: LLM_URL, models: m.data?.map((x) => x.id) }));
    }
    if (req.method === 'POST' && req.url === '/ask-audio') {
      const pcm = await readBody(req);
      const text = await transcribe(pcm);
      console.log(`[stt] ${pcm.length} bytes -> "${text}"`);
      if (!text) return send(res, 200, 'application/json', JSON.stringify({ heard: '', reply: "I didn't catch that." }));
      const reply = await chat(text);
      console.log(`[llm] "${reply}" (${Date.now() - t0} ms)`);
      return send(res, 200, 'application/json', JSON.stringify({ heard: text, reply }));
    }
    if (req.method === 'POST' && req.url === '/ask-text') {
      const { text } = JSON.parse((await readBody(req)).toString() || '{}');
      const reply = await chat(text);
      console.log(`[llm] "${text}" -> "${reply}" (${Date.now() - t0} ms)`);
      return send(res, 200, 'application/json', JSON.stringify({ heard: text, reply }));
    }
    send(res, 404, 'text/plain', 'not found');
  } catch (e) {
    console.error('[error]', e.message);
    send(res, 500, 'application/json', JSON.stringify({ error: e.message }));
  }
}).listen(PORT, '0.0.0.0', () => console.log(`G2 bridge on :${PORT} -> ${LLM_URL}`));
