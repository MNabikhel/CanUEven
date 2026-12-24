// From the last spoken word to the first word of the answer on the display.
//   MEASURE_MODELS=<folder with the speech models> node test/measure/ask.mjs [standard|better] [times]
import { alone, standInModel, startBridge, openGlasses, spoken, speak, sleep, median, table } from './rig.mjs';

const which = process.argv[2] ?? 'standard', times = Number(process.argv[3] ?? 5), TAP_MS = 400;   // a person taps this long after the last word
await alone();
const model = await standInModel(), bridge = await startBridge({ llm: model.url, env: { STT_LANGUAGE: process.env.LANGS ?? 'en,zh', ...(which === 'better' ? { BETTER_HEARING: '1' } : {}) } });
const g = await openGlasses(bridge.base);
const sound = spoken(process.env.SAY ?? 'What is the capital of France, and how many people live there?'), rows = [];
try {
  for (let i = 0; i < times; i++) {
    const { said, asked, calls, parts, heard, first, shown } = await speak(g, sound, TAP_MS);
    const whole = calls.filter((c) => c.text?.includes('million people')).at(0);
    rows.push({ 'tap to send': Math.round(asked.at - said.tap), 'sent bytes': asked.sent, hearing: Math.round(heard.at - asked.at), 'to first token': Math.round(first.at - heard.at), 'token to display': Math.round(shown.end - first.at), 'tap to first word': Math.round(shown.end - said.tap), 'last word to first word': Math.round(shown.end - said.last), 'whole answer after its end': Math.round(whole.end - parts.at(-1).at),
      calls: calls.filter((c) => c.at >= said.tap && c.method !== 'audioControl').length, wire: calls.filter((c) => c.at >= said.tap).reduce((n, c) => n + c.wire, 0), heard: heard.heard.slice(0, 70) });
    await sleep(200);
  }
  table(rows);
  table([Object.fromEntries(Object.keys(rows[0]).filter((k) => k !== 'heard').map((k) => [k, Math.round(median(rows.map((r) => r[k])))]))]);
  if (g.errors.length) console.log('errors on the page', g.errors);
} finally { await g.close(); await bridge.stop(); model.close(); }
