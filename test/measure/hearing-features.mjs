// Are the numbers whisperFeatures works out the same as the library's own? Needs no speech model and no spoken
// voice: the sound is made here. Prints how many recordings differ and ends with an error if one does.
//   node test/measure/hearing-features.mjs
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const B = new URL('../../', import.meta.url).href;
const tf = await import(pathToFileURL(createRequire(B + 'bridge/server.mjs').resolve('@huggingface/transformers')).href.replace('.cjs', '.mjs'));
const { whisperFeatures } = await import(B + 'bridge/lib.mjs');
const extractor = new tf.WhisperFeatureExtractor({ feature_size: 80, sampling_rate: 16000, hop_length: 160, chunk_length: 30, n_fft: 400, n_samples: 480000, nb_max_frames: 3000 });
let seed = 5; const random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const all = Float32Array.from({ length: 480000 }, (_, i) => Math.sin(i / 7) * 0.2 * Math.sin(i / 3000) + (random() - 0.5) * 0.1);
// every length up to 3.75 s in small steps, then up to 30 s in larger ones, silence, and noise alone
const cases = [['silence 2 s', new Float32Array(32000)], ['noise 2 s', Float32Array.from({ length: 32000 }, () => (random() - 0.5) * 0.02)]];
for (let n = 401; n < 480000; n += n < 60000 ? 997 : 17011) cases.push([`${n} samples`, all.subarray(0, n)]);
cases.push(['30 s', all]);
let bad = 0;
for (const [name, audio] of cases) {
  const theirs = (await extractor(audio)).input_features, ours = await whisperFeatures(extractor, audio);
  let differ = theirs.dims.join() === ours.dims.join() ? 0 : theirs.data.length, most = 0;
  for (let i = 0; i < theirs.data.length && differ < theirs.data.length; i++) if (theirs.data[i] !== ours.data[i]) { differ++; most = Math.max(most, Math.abs(theirs.data[i] - ours.data[i])); }
  if (differ) { bad++; console.log('DIFFERENT', name, differ, 'numbers, by at most', most); }
}
console.log('recordings', cases.length, 'different', bad);
if (bad) process.exitCode = 1;
