// node who.mjs <bridge dir> <out.json> [file of sentences, one per line]: which feature takes each sentence, and is a model asked.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [dir, out, file] = process.argv.slice(2), from = (p) => import(pathToFileURL(path.join(dir, p)).href);
const { FEATURES, featureFor } = await from('features/index.mjs'), { glassApps } = await from('features/glassapps.mjs'), { connectorsFor } = await from('connectors/index.mjs');
const talk = path.join(dir, 'test/fixtures/talk.jsonl');   // with claude/lane-talk in it; for another state copy that file there
const all = file ? fs.readFileSync(file, 'utf8').trim().split('\n').map((say) => ({ say, s: 'mine' })) : fs.readFileSync(talk, 'utf8').trim().split('\n').map(JSON.parse);
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'who-')), NEAR = { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: { questionsHere: true }, languages: [] };
let asked = 0;
const ctxOf = (text) => { const zh = /\p{Script=Han}/u.test(text), c = { text, zh, lang: zh ? 'zh' : 'en', cfg: NEAR, script: async (t) => t, encrypted: true, tools: true, typed: true, about: null, has: [], last: null, mark: '', zone: '', folder, appsFolder: folder, talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => { asked++; return 'NONE'; } }; c.later = () => c; return c; };
const { store } = glassApps(ctxOf('x'));
store.save('', { name: 'Push-ups', stays: false, hears: { en: ['add {number}', 'I did {number} (push-ups|more)'], zh: ['加{number}(个|次)'] } }, 'app({ start(g) { g.show("start"); }, said(g, words, found) { g.show("ok"); } });');
await connectorsFor(folder).addExample();
const rows = []; let slow = 0;
for (const x of all) { asked = 0; const t = performance.now(); let by = null, how; try { const hit = await featureFor(x.say, ctxOf(x.say)); by = hit?.feature.name ?? null; const a = hit?.asked; how = a && (a.both ? a.both.map((b) => b.question ? 'question' : b.feature?.name ?? 'tool').join('+') : JSON.stringify(a, (k, v) => (k === 'ctx' || typeof v === 'object' && v && ('store' in v || 'features' in v) ? undefined : v))?.slice(0, 160)); } catch (e) { by = `THROWS ${e.message}`; } const ms = performance.now() - t; slow = Math.max(slow, ms); rows.push({ s: x.s, say: x.say, want: x.want ?? null, by, how, asked, ms: Math.round(ms) }); }
fs.writeFileSync(out, JSON.stringify(rows)); console.log(`${rows.length} sentences, slowest ${Math.round(slow)} ms, a model asked for ${rows.filter((r) => r.asked).length}`); fs.rmSync(folder, { recursive: true, force: true }); process.exit(0);
