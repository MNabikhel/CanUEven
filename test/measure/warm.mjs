// Is the warm-up of the standard speech model worth its time? Loads it, warms it up (or not), then hears one question three times.
//   MEASURE_MODELS=<folder> node test/measure/warm.mjs <full|one|none>
// full: as server.mjs does; one: one word at most; none: no warm-up. Needs espeak-ng and ffmpeg.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spoken, BRIDGE } from './rig.mjs';

const how = process.argv[2] ?? 'full', pcm = spoken('What is the capital of France?'), sound = Float32Array.from({ length: pcm.length >> 1 }, (_, i) => pcm.readInt16LE(i * 2) / 32768), out = {};
let last = performance.now();
const lap = (name) => { const now = performance.now(); out[name] = Math.round(now - last); last = now; };
const tf = await import(pathToFileURL(path.join(BRIDGE, 'node_modules/@huggingface/transformers/dist/transformers.node.mjs'))); lap('import');
tf.env.cacheDir = process.env.MEASURE_MODELS; tf.env.allowRemoteModels = false;
const asr = await tf.pipeline('automatic-speech-recognition', 'Xenova/whisper-base', { dtype: 'q8' }); lap('load');
if (how !== 'none') await asr(new Float32Array(16000), { language: 'en', ...(how === 'one' ? { max_new_tokens: 1 } : {}) });
lap('warm-up');
for (const time of ['first', 'second', 'third']) { await asr(sound, { chunk_length_s: 30, language: 'en' }); lap(time); }
console.log(how, JSON.stringify(out));
