// node hear.mjs in.jsonl pcmdir out.jsonl [better] : what the real speech model makes of each recording, through the real bridge
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
const B = process.env.BRIDGE || '/home/user/CanUEven/bridge', { cleanEnv } = await import(`${B}/test/helpers.mjs`), { freePort } = await import(`${B}/test/fixtures/port.mjs`);
const [, , inn, dir, out, better] = process.argv, S = path.dirname(process.argv[1]), data = `${S}/hear-${better ? 'better' : 'base'}`, port = await freePort();
fs.mkdirSync(data, { recursive: true });
const rows = fs.readFileSync(inn, 'utf8').trim().split('\n').map(JSON.parse), done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : []);
const b = spawn(process.execPath, [`${B}/server.mjs`], { env: cleanEnv({ DATA_DIR: data, SETTINGS_FILE: `${data}/s.env`, HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: 'test-key-0123456789abcdefghijklmn', LLM_URL: 'http://127.0.0.1:9/v1', START_LM_STUDIO: '0', ...(better ? { BETTER_HEARING: '1' } : {}) }), stdio: ['ignore', fs.openSync(`${data}/log`, 'a'), 'inherit'] });
const url = `http://127.0.0.1:${port}/k/test-key-0123456789abcdefghijklmn/`;
for (;;) { try { const h = await (await fetch(`${url}health`)).json(); if (h.stt?.ok) break; } catch {} await new Promise((r) => setTimeout(r, 1000)); }
const t0 = Date.now(); let n = 0;
for (const r of rows) { if (done.has(r.id) || !fs.existsSync(`${dir}/${r.id}.pcm`)) continue;
  const text = await (await fetch(`${url}ask-audio?stream=live`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: fs.readFileSync(`${dir}/${r.id}.pcm`) })).text(); let heard = '';
  for (const l of text.split('\n')) { try { const j = JSON.parse(l.replace(/^data: /, '')); if (j.heard) heard ||= j.heard; } catch {} }
  fs.appendFileSync(out, `${JSON.stringify({ id: r.id, text: r.text, heard, ...(heard ? {} : { raw: text.slice(0, 200) }) })}\n`); n++; }
console.log(n, Date.now() - t0, 'ms'); b.kill();
