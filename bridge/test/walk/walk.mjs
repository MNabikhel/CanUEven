// One person lives a day with the glasses, by hand: see README.md in this folder.
// node walk.mjs NAME start '{"at":"08:40","events":[...],"lang":"en"}'   then: node walk.mjs NAME COMMAND [ARG]
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { days } from './retire.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), [name, cmd, ...args] = process.argv.slice(2), dir = path.join(days, name);
if (cmd !== 'start' && fs.existsSync(path.join(dir, 'stopped'))) { console.log(`${name} was stopped (only two people of one walker run at a time, for memory). Start a new one.`); process.exit(1); }
if (cmd === 'stop') fs.writeFileSync(path.join(dir, 'stopped'), '');
if (cmd === 'start') {
  const { retire } = await import('./retire.mjs'), went = await retire(name.replace(/-?\d+[a-z]?$/, ''), 1); if (went.length) console.log(`(stopped to save memory: ${went.join(', ')})`);
  if (fs.existsSync(dir)) { console.log(`"${name}" exists already: take another name`); process.exit(1); }
  fs.mkdirSync(dir, { recursive: true });
  const o = { at: '09:00', root: process.env.WALK_ROOT ?? path.resolve(here, '../../..'), dir, ...JSON.parse(args[0] ?? '{}') }, log = fs.openSync(path.join(dir, 'daemon.log'), 'w');
  const p = spawn(process.execPath, [path.join(here, 'daemon.mjs'), JSON.stringify(o)], { detached: true, stdio: ['ignore', log, log] }); p.unref();
  for (let i = 0; i < 900 && !fs.existsSync(path.join(dir, 'port')); i++) { if (p.exitCode !== null) break; await new Promise((r) => setTimeout(r, 100)); }
  if (!fs.existsSync(path.join(dir, 'port'))) { console.log('did not start:\n', fs.readFileSync(path.join(dir, 'daemon.log'), 'utf8').slice(-2000)); process.exit(1); }
  process.argv.splice(3, process.argv.length, 'see'); 
}
const [, , , c2, ...a2] = process.argv, port = fs.readFileSync(path.join(dir, 'port'), 'utf8');
process.stdout.write(await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: JSON.stringify([c2, ...a2]) }).then((r) => r.text()));
process.exit(0);
