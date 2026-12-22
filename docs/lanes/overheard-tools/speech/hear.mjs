// hear.mjs <whisper-base|sensevoice> <port> <set.json> <wav folder> <out.json> [sounds] : the real bridge
// (server.mjs, default settings: en,zh and simplified characters) hears each recording through captions-hear.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { cleanEnv } from '/home/user/CanUEven/bridge/test/helpers.mjs';
const [by, port, set, dir, out, sounds = 'clean,room'] = process.argv.slice(2);
const S = path.resolve(import.meta.dirname, '..'), data = path.join(S, 'models', by), token = 'made-up-key-for-the-speech-lane-0123456789';
fs.mkdirSync(data, { recursive: true });
const child = spawn(process.execPath, ['server.mjs'], { cwd: '/home/user/CanUEven/bridge', stdio: ['ignore', 'pipe', 'pipe'], env: cleanEnv({
  DATA_DIR: data, BRIDGE_TOKEN: token, PORT: port, HOST: '127.0.0.1', NODE_USE_ENV_PROXY: '1', NO_PROXY: '127.0.0.1,localhost', START_LM_STUDIO: '0', OPEN_BROWSER: '0', APP_WINDOW: '0', OWN_WINDOW: '0',
  LLM_URL: 'http://127.0.0.1:9/v1', ...(by === 'sensevoice' ? { BETTER_HEARING: '1' } : {}) }) });
let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
const end = (code) => { child.kill(); fs.writeFileSync(`${out}.log`, log.replaceAll(token, 'KEY')); process.exit(code); };
const post = async (b) => { const r = await fetch(`http://127.0.0.1:${port}/k/${token}/do/captions-hear`, { method: 'POST', body: b, headers: { 'content-type': 'application/octet-stream' } }); const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${t}`); return JSON.parse(t); };
const pcm = (id, s) => fs.readFileSync(path.join(dir, `${id}.${s}.wav`)).subarray(44);
const items = JSON.parse(fs.readFileSync(set)).asked, first = pcm(items[0].id, sounds.split(',')[0]);
const file = by === 'sensevoice' ? 'sensevoice-small/model.int8.onnx' : 'Xenova/whisper-base/onnx/decoder_model_merged_quantized.onnx';
let why = ''; const began = Date.now();
for (;;) { if (child.exitCode !== null || Date.now() - began > 400000) { console.log('did not start', why, log.slice(-1500).replaceAll(token, 'KEY')); end(1); }
  try { await post(first); if (fs.existsSync(path.join(data, 'models', file))) break; } catch (e) { why = String(e.message); } await new Promise((r) => setTimeout(r, 1000)); }
const heard = {}, t0 = Date.now(); let n = 0, sec = 0;
for (const it of items) for (const s of sounds.split(',')) {
  const b = pcm(it.id, s); sec += b.length / 32000;
  let r; try { r = await post(b); } catch (e) { console.log(it.id, s, 'failed:', e.message.slice(0, 100)); continue; }
  (heard[it.id] ??= []).push({ by, sound: s, text: r.text, lang: r.lang });
  if (++n === 10) console.log(`10 recordings in ${((Date.now() - t0) / 1000).toFixed(1)} s, all ${items.length * sounds.split(',').length} would take ${((Date.now() - t0) / 10000 * items.length * sounds.split(',').length).toFixed(0)} s`);
}
fs.writeFileSync(out, JSON.stringify(heard, null, 1)); console.log(by, n, 'forms', sec.toFixed(0), 's of sound in', ((Date.now() - t0) / 1000).toFixed(0), 's'); end(0);
