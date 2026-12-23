// From a touch to the changed picture, in the tools, the list of apps and the apps that came with CanUEven.
//   node test/measure/touches.mjs [tools|apps|list] [only these, a comma between them]
import fs from 'node:fs';
import path from 'node:path';
import { alone, standInModel, startBridge, openGlasses, sleep, table, BRIDGE } from './rig.mjs';

const what = process.argv[2] ?? 'tools', only = process.argv[3]?.split(',');
const row = (name, step, s) => ({ name, step, 'first change ms': s.first, 'all there ms': s.last, calls: s.calls, pages: s.pages, pictures: s.pictures, raw: s.raw, wire: s.wire });
const TOOLS = {
  answer: ['Tell me about Paris', ['down', 'up', 'double']],
  timer: ['Set a timer for ten minutes', ['wait', 'tap', 'tap', 'double']],
  list: ['Shopping list with milk, eggs, bread, tea and rice', ['tap', 'down', 'tap', 'double']],
  focus: ['Focus for 25 minutes', ['wait', 'tap', 'double']],
  breathe: ['Help me breathe', ['wait', 'double']],
  help: ['What can you do?', ['down', 'down', 'tap', 'double']],
  clock: ['What time is it?', ['double']],
  write: ['How do you write 你好', ['tap', 'down', 'double']],
};
await alone();
const model = await standInModel(), bridge = await startBridge({ llm: model.url, env: { STT_CMD: 'true' } });   // no speech model: nothing is said here
if (what === 'list') {                                                       // 60 apps
  const from = path.join(BRIDGE, 'glassapps', 'included', 'score'), dir = path.join(bridge.dir, 'apps', 'glasses');
  for (let i = 1; i <= 41; i++) { const to = path.join(dir, `own-app-${i}`); fs.cpSync(from, to, { recursive: true }); const f = path.join(to, 'about.json'); fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), name: `Own app number ${i}` })); }
}
const g = await openGlasses(bridge.base), rows = [];
const doing = async (name, step) => { if (step === 'wait') { await g.still(300, 3000); await g.clear(); const from = await g.page.evaluate(() => performance.now()); await sleep(10000); const { sum } = await import('./rig.mjs'); return row(name, '10 s of waiting', { ...sum(await g.calls(), from), first: 0, last: 0 }); } return row(name, step, await g.touch(step, 600)); };
try {
  if (what === 'tools') for (const [name, [say, steps]] of Object.entries(TOOLS)) {
    if (only && !only.includes(name)) continue;
    rows.push(row(name, `asked: ${say}`, await g.ask(say, 600)));
    for (const step of steps) { await sleep(450); rows.push(await doing(name, step)); }
    if (!await g.page.evaluate(() => document.getElementById('st').textContent === 'Ready.')) await g.do('double');
  } else if (what === 'list') {
    rows.push(row('list of 60', 'asked: Show my apps', await g.ask('Show my apps', 600)));
    for (const step of ['down', 'down', 'up', 'double']) { await sleep(450); rows.push(await doing('list of 60', step)); }
  } else {
    const all = fs.readdirSync(path.join(BRIDGE, 'glassapps', 'included')).filter((n) => !only || only.includes(n));
    for (const id of all) {
      const { name } = JSON.parse(fs.readFileSync(path.join(BRIDGE, 'glassapps', 'included', id, 'about.json'), 'utf8'));
      rows.push(row(name, 'opened', await g.ask(`Open ${name}`, 600)));
      for (const step of ['tap', 'down', 'double']) { await sleep(450); rows.push(await doing(name, step)); }
      await sleep(450); await g.do('double'); await g.still(300);
    }
  }
  table(rows);
  if (g.errors.length) console.log('errors on the page', g.errors);
} finally { await g.close(); await bridge.stop(); model.close(); }
