// What the real speech library holds (Whisper, the standard model): after many questions, after the model is
// dropped, and after it is released. Needs MEASURE_MODELS, a folder that holds Xenova/whisper-base.
//   node --expose-gc test/measure/week/speech-memory.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

process.env.ORT_DISABLE_TELEMETRY = '1';
const bridge = new URL('../../../bridge/', import.meta.url);
const tf = await import(pathToFileURL(createRequire(new URL('server.mjs', bridge)).resolve('@huggingface/transformers')).href);
tf.env.cacheDir = path.resolve(process.env.MEASURE_MODELS);
tf.env.allowRemoteModels = false;
const rss = async () => { for (let i = 0; i < 6; i++) { globalThis.gc(); await new Promise((r) => { setTimeout(r, 50); }); } return Math.round(process.memoryUsage().rss / 1048576); };
const load = () => tf.pipeline('automatic-speech-recognition', 'Xenova/whisper-base', { dtype: 'q8' });
const sound = (s) => Float32Array.from({ length: Math.round(s * 16000) }, (_, i) => 0.2 * Math.sin(i / 7) * (Math.floor(i / 1600) % 3 ? 1 : 0.05));
console.log('library loaded', await rss(), 'MB');
let asr = await load();
console.log('model loaded', await rss());
const asks = Number(process.env.N || 60);
for (let i = 1; i <= asks; i++) {
  await asr(sound(1 + (i * 7) % 28), { language: 'en', chunk_length_s: 30 });
  if (i % Number(process.env.EVERY || 20) === 0) console.log(`after ${i} recordings`, await rss());
  if (process.memoryUsage().rss > 3e9) { console.log("stopping: over 3 GB after", i); process.exit(1); }
}
if (process.env.HOW === 'release') await asr.dispose();
asr = null;
console.log(process.env.HOW === 'release' ? 'released' : 'dropped, not released', await rss());
for (let i = 0; i < 4; i++) { const again = await load(); await again(sound(3), { language: 'en' }); if (process.env.HOW === 'release') await again.dispose(); }
console.log('after 4 more loads', await rss());
