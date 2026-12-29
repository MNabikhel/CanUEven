// Stands in for the program that runs the standard speech model (onnxruntime-node), so the checks
// need no model. It "hears" the words of FAKE_SPEECH, one in each half second of sound, however the
// sound is. The words have to be in the list of fake-model.mjs.
//   FAKE_SPEECH         the words, for example "set a timer" (default "hello")
//   FAKE_SPEECH_LOG     file that gets one line for each look: the seconds of sound, the language asked for
//   FAKE_SPEECH_SLOW    how long one look takes, in milliseconds
//   FAKE_SPEECH_NO_ROOM "1": there is no room in the memory, no model can be opened
//   FAKE_SPEECH_MISSING "1": the program cannot be loaded, as when it was not installed
import fs from 'node:fs';
import { PIECES } from './fake-model.mjs';

if (process.env.FAKE_SPEECH_MISSING === '1') throw Object.assign(new Error("Cannot find package 'onnxruntime-node'"), { code: 'ERR_MODULE_NOT_FOUND' });

// The real one sends reports to its maker unless this is set before it is loaded.
if (import.meta.url.endsWith('?in-the-bridge') && process.env.ORT_DISABLE_TELEMETRY !== '1') throw new Error('the speech library would send reports');

const said = (process.env.FAKE_SPEECH || 'hello').split(' ');
export class Tensor { constructor(type, data, dims) { Object.assign(this, { type, data, dims }); } }
export const InferenceSession = {
  async create(file) {
    if (process.env.FAKE_SPEECH_NO_ROOM === '1') throw new Error('Failed to allocate memory');
    if (file && !fs.readFileSync(file, 'utf8').startsWith('a made-up')) throw new Error('Load model failed: Protobuf parsing failed.');
    const mute = Boolean(file) && fs.readFileSync(file, 'utf8').includes('mute');   // it opens and says nothing, as the older model does on some processors
    return {
      async run({ features_lens, language }) {
        if (process.env.FAKE_SPEECH_SLOW) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_SPEECH_SLOW)));
        const seconds = Number(features_lens.data[0]) / 100, moments = Math.ceil(seconds / 0.06) + 4;
        if (process.env.FAKE_SPEECH_LOG) fs.appendFileSync(process.env.FAKE_SPEECH_LOG, `${seconds.toFixed(1)} ${language.data[0]}\n`);
        const best = Array(moments).fill(0);
        if (!mute) best.splice(0, 4, 2, 7, 7, 8);
        if (!mute) said.forEach((w, i) => { const t = 4 + Math.round((i * 0.5 + 0.3) / 0.06); if (t < moments) best[t] = PIECES.indexOf(`▁${w}`); });
        const scores = new Float32Array(moments * PIECES.length).fill(-20);
        best.forEach((id, t) => { scores[t * PIECES.length + id] = 0; });
        return { logprobs: { data: scores, dims: [1, moments, PIECES.length] }, token_ids: { data: BigInt64Array.from(best, BigInt) } };
      },
    };
  },
};
