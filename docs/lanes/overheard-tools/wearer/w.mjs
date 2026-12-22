// helpers for the wearer
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const API = 'http://127.0.0.1:9903/api'; export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const touch = (a) => fetch(`${API}/input`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: { tap: 'click', double: 'double_click' }[a] ?? a }) }).then((r) => r.text());
export const console_ = async () => (await (await fetch(`${API}/console`)).json()).entries.filter((e) => e.message.includes('[app]'));
export const last = async () => (await console_()).at(-1)?.id ?? -1;
export const shown = async (from = -1) => (await console_()).filter((e) => e.id > from).map((e) => ({ t: e.ts, id: e.id, m: e.message.replace('[app] ', '') }));
export const until = async (re, from = -1, ms = 30000) => { const end = Date.now() + ms; for (;;) { const x = (await shown(from)).find((e) => re.test(e.m)); if (x) return x; if (Date.now() > end) return null; await wait(100); } };
export async function shot(name) { await wait(700); fs.writeFileSync('run/s.png', Buffer.from(await (await fetch(`${API}/screenshot/glasses`)).arrayBuffer())); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=black:s=576x288', '-i', 'run/s.png', '-filter_complex', 'overlay', '-frames:v', '1', `shots/${name}.png`]); }
export const type = (t) => fetch('http://127.0.0.1:9902/typed', { method: 'PUT', body: t });
export const slow = (o) => fetch('http://127.0.0.1:9902/slow', { method: 'PUT', body: JSON.stringify(o) });
export const words = (on) => fetch('http://127.0.0.1:9902/words', { method: 'PUT', body: on ? '1' : '0' });
/** plays recordings one after the other; comes back when the sound is over (whole: false = at once) */
export async function play(...files) { const pcm = Buffer.concat(files.map((f) => fs.readFileSync(f.includes('/') ? f : `wav/${f}.wav`).subarray(44))); fs.writeFileSync('run/q.tmp', pcm); fs.renameSync('run/q.tmp', 'run/queue.pcm'); while (fs.existsSync('run/queue.pcm')) await wait(30); const at = Date.now(); await wait(pcm.length / 32 + 300); return at + pcm.length / 32; }
export const dump = async (from) => { for (const e of await shown(from)) console.log(e.id, e.t % 1e6, e.m.slice(0, 600)); };
