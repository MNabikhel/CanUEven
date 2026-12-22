import { start } from './trial.mjs'; const w = await start(); const p = w.page();
for (const t of process.argv.slice(2)) { const r = await w.say(p, t); console.log('>', t, '\n', JSON.stringify({ ...r, asked: r.asked.length }).slice(0, 700), '\n', p.text.slice(0, 300)); }
w.stop(); process.exit(0);
