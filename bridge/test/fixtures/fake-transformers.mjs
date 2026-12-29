// Stands in for the speech library (@huggingface/transformers) in the tests, so the built-in
// speech path runs without downloading a model. Only the parts the bridge uses are here.
// It is loaded by fake-transformers-hook.mjs, which the tests pass to the bridge they start.
//
// Set by the test, in the bridge's environment:
//   FAKE_ASR_LOG       file that gets one JSON line per call (what was asked, never the sound)
//   FAKE_ASR_LANG      the language the stand-in "hears" most likely (default en)
//   FAKE_ASR_FAIL      "always": loading the model fails; "offline": it fails while downloads
//                      are not allowed (as when no copy is on disk yet); "no-internet": no copy on
//                      disk, and the download fails as it does with no connection ("fetch failed");
//                      "missing": the library cannot be loaded at all, as when it was not installed;
//                      "files": it opens the files in the models folder, and only a download brings
//                      the ones that are not there; "fetch": as "files", and they are really asked of
//                      huggingface.co with the bridge's own fetch (fixtures/network.mjs says where that leads); "memory": its files are right, but there is no room for them
//   FAKE_ASR_REFUSE    a file that no download brings, as when huggingface.co refuses that one. As the library
//                      does, the stand-in goes on without generation_config.json
//   FAKE_ASR_DELAY_MS  loading the model takes this long
//   FAKE_ASR_DOWNLOAD_MS  a download (a load while downloads are allowed) takes this long
import fs from 'node:fs';
import path from 'node:path';

if (process.env.FAKE_ASR_FAIL === 'missing') {
  throw Object.assign(new Error("Cannot find package '@huggingface/transformers'"), { code: 'ERR_MODULE_NOT_FOUND' });
}

// the standard model's files, with their real sizes (empty inside)
const BYTES = { 'onnx/encoder_model_quantized.onnx': 23200850, 'onnx/decoder_model_merged_quantized.onnx': 53707539 };
const JSONS = ['config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json'];
function bring(folder, names) {
  for (const name of names) {
    const file = path.join(folder, name);
    if (name !== process.env.FAKE_ASR_REFUSE && !fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, '{}');
      if (BYTES[name]) fs.truncateSync(file, BYTES[name]);
    }
  }
}
/** As the library does it: each file with env.fetch, and an error for one that does not come. */
async function fetchFiles(folder, name) {
  await Promise.all([...JSONS, ...Object.keys(BYTES)].filter((file) => !fs.existsSync(path.join(folder, file))).map(async (file) => {
    const url = `https://huggingface.co/${name}/resolve/main/${file}`, r = await env.fetch(url, { headers: new Headers() });
    if (r.status !== 200) throw new Error(`${r.status === 403 ? 'Forbidden access to file' : `Error (${r.status}) occurred while trying to load file`}: "${url}".`);
    const body = Buffer.from(await r.arrayBuffer());
    fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
    fs.writeFileSync(path.join(folder, file), body);
    if (BYTES[file]) fs.truncateSync(path.join(folder, file), BYTES[file]);
  }));
}
function openFiles(folder, download) {
  const all = [...Object.keys(BYTES), ...JSONS];
  if (download) bring(folder, all);
  for (const name of all) {
    const file = path.join(folder, name);
    if (name === 'generation_config.json' && !fs.existsSync(file)) continue;   // optional to the library
    if (BYTES[name] ? fs.statSync(file).size !== BYTES[name] : !JSON.parse(fs.readFileSync(file, 'utf8'))) throw new Error(`Load model from ${file} failed:Protobuf parsing failed.`);
  }
}

const LANGS = { '<|en|>': 1, '<|zh|>': 2, '<|de|>': 3 };

function record(entry) {
  if (process.env.FAKE_ASR_LOG) fs.appendFileSync(process.env.FAKE_ASR_LOG, JSON.stringify(entry) + '\n');
}

// The model counts as already on this computer, unless the test says otherwise: its small files are there
// (the large ones only where a test needs them: they are 77 MB).
let cache = '';
export const env = {
  get cacheDir() { return cache; },
  set cacheDir(dir) {
    cache = dir;
    if (!['files', 'fetch', 'offline', 'no-internet'].includes(process.env.FAKE_ASR_FAIL)) bring(path.join(dir, 'Xenova/whisper-base'), JSONS);
  },
};

export class Tensor {
  constructor(type, data, dims) { Object.assign(this, { type, data, dims }); }
}

export async function pipeline(task, name, opts) {
  record({ call: 'pipeline', task, name, opts, allowRemoteModels: env.allowRemoteModels, cacheDir: env.cacheDir });
  const wait = Number(process.env.FAKE_ASR_DELAY_MS || 0);
  if (wait) await new Promise((r) => setTimeout(r, wait));
  const fetching = Number(process.env.FAKE_ASR_DOWNLOAD_MS || 0);
  if (fetching && env.allowRemoteModels) await new Promise((r) => setTimeout(r, fetching));
  const fail = process.env.FAKE_ASR_FAIL;
  if (fail === 'always' || ((fail === 'offline' || fail === 'no-internet') && !env.allowRemoteModels)) throw new Error(`could not load ${name}`);
  if (fail === 'fetch' && env.allowRemoteModels) await fetchFiles(path.join(env.cacheDir, name), name);
  if (fail === 'files' || fail === 'fetch') openFiles(path.join(env.cacheDir, name), fail === 'files' && env.allowRemoteModels);
  if (fail === 'memory') throw new Error(`Load model from ${path.join(env.cacheDir, name, 'onnx')} failed:bad allocation`);
  if (fail === 'no-internet') throw new TypeError('fetch failed');
  if (!['files', 'fetch'].includes(fail) && env.allowRemoteModels) bring(path.join(env.cacheDir, name), JSONS);

  // the library's own way: it reads the sound itself (the bridge takes it for more than Whisper takes at once)
  const asr = async (audio, options) => {
    record({ call: 'asr', samples: audio.length, options });
    return { text: 'hello' };
  };
  // Whisper in its two halves. 'read' is the first half, which turns the sound into what the words are written from:
  // it is written down each time it runs, so a test can count it. The stand-in's numbers hold the length of the sound.
  // As in the library, it stands in sessions.model and hands out more than is used, unless it is told what is wanted.
  asr.model = async (inputs) => {
    // Asked for the first word, the model scores every token; the language marks are among them.
    written(inputs.input_features, inputs.encoder_outputs);
    record({ call: 'model', decoder_input_ids: inputs.decoder_input_ids?.dims });
    const scores = new Float32Array(Object.keys(LANGS).length + 1).fill(1);
    scores[LANGS[`<|${process.env.FAKE_ASR_LANG || 'en'}|>`] ?? 0] = 5;
    return { logits: { data: scores } };
  };
  const half = { outputNames: ['last_hidden_state', 'encoder_attentions.0', 'encoder_attentions.1'], run: (features, outputs = half.outputNames) => {
    const samples = features.data[0];
    record({ call: 'read', samples, outputs });
    return { samples };
  } };
  asr.model.sessions = { model: half };
  const read = (features) => half.run(features);
  // as in the library: generate() passes on only what forward_params names, and reads the sound itself without it
  const written = (features, encoded) => encoded ?? read(features);
  asr.model.config = { model_type: /whisper/i.test(name) ? 'whisper' : 'other' };
  asr.model.forward_params = ['input_features', 'decoder_input_ids'];
  asr.model.generation_config = { is_multilingual: true, lang_to_id: LANGS };
  asr.model._prepare_encoder_decoder_kwargs_for_generation = async ({ model_inputs }) => ({ ...model_inputs, encoder_outputs: read(model_inputs.input_features) });
  const extractor = async (audio, { max_length = 480000 } = {}) => {
    const frames = Math.floor(Math.min(audio.length > max_length ? audio.length : max_length, 480000) / 160);
    const data = new Float32Array(80 * frames);
    data[0] = audio.length;
    return { input_features: new Tensor('float32', data, [1, 80, frames]) };
  };
  extractor.config = { hop_length: 160, n_samples: 480000, nb_max_frames: 3000 };
  asr.processor = async (audio) => extractor(audio);
  asr.processor.feature_extractor = extractor;
  // told some names first, it writes down what it was told; a token is one character
  const tokens = (text) => [...text].map((c) => BigInt(c.codePointAt(0) + 100));
  asr.model.generate = async ({ input_features, inputs, encoder_outputs, decoder_input_ids: ids, language }) => {
    const { samples } = written(input_features ?? inputs, asr.model.forward_params.includes('encoder_outputs') ? encoder_outputs : null);
    if (!ids) {
      record({ call: 'asr', samples, options: language ? { language } : {} });
      return { tolist: () => [tokens('hello')] };
    }
    record({ call: 'generate', told: ids.filter((t) => t >= 100).map((t) => String.fromCodePoint(t - 100)).join('') });
    return { tolist: () => [[...ids, ...tokens('hello Priya')]] };
  };
  const decode = (ids) => ids.map(Number).filter((t) => t >= 100).map((t) => String.fromCodePoint(t - 100)).join('');
  asr.tokenizer = {
    convert_tokens_to_ids: () => [0], encode: (text) => [...text].map((c) => c.codePointAt(0) + 100), decode,
    _decode_asr: ([{ tokens: ids }]) => [decode(ids), {}],
  };
  return asr;
}
