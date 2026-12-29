// Keeps at most N running people for each walker; stops those that were used longest ago. Only people of this driver.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
// outside the repository: pictures and logs of a day never get committed
export const days = process.env.WALK_DAYS ?? path.join(os.tmpdir(), 'canueven-walk');
fs.mkdirSync(days, { recursive: true });
export async function retire(prefix = '', most = 2) {
  const groups = {}, out = [];
  for (const n of fs.readdirSync(days)) { const d = path.join(days, n); if (!fs.statSync(d).isDirectory() || !fs.existsSync(path.join(d, 'port')) || fs.existsSync(path.join(d, 'stopped'))) continue; const g = n.replace(/-?\d+[a-z]?$/, ''); if (prefix && g !== prefix) continue; const log = path.join(d, 'day.log'); (groups[g] ??= []).push({ n, d, used: fs.existsSync(log) ? fs.statSync(log).mtimeMs : fs.statSync(d).mtimeMs }); }
  for (const list of Object.values(groups)) for (const p of list.sort((a, b) => b.used - a.used).slice(most)) { fs.writeFileSync(path.join(p.d, 'stopped'), ''); await fetch(`http://127.0.0.1:${fs.readFileSync(path.join(p.d, 'port'), 'utf8')}/`, { method: 'POST', body: '["stop"]', signal: AbortSignal.timeout(8000) }).catch(() => {}); out.push(p.n); }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('stopped:', (await retire('', Number(process.argv[2] ?? 2))).join(' '));
