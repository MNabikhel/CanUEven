// A start that has everything already: until the page answers, and until everything is ready.
//   MEASURE_MODELS=<folder> node test/measure/start.mjs [standard|better|none] [times] [script]
import { alone, standInModel, startBridge, median, table } from './rig.mjs';

const which = process.argv[2] ?? 'standard', times = Number(process.argv[3] ?? 5), script = process.argv[4] ?? 'app/launch.mjs';
await alone();
const model = await standInModel(), rows = [];
try {
  for (let i = 0; i < times; i++) {
    const b = await startBridge({ llm: model.url, script, env: which === 'none' ? { STT_CMD: 'true' } : which === 'better' ? { BETTER_HEARING: '1' } : {} });
    rows.push({ 'page answers': Math.round(b.answersMs), 'all ready': Math.round(b.readyMs) }); await b.stop();
  }
  table(rows); table([Object.fromEntries(Object.keys(rows[0]).map((k) => [k, median(rows.map((r) => r[k]))]))]);
} finally { model.close(); }
