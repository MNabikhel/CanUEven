// The standard speech model, before and after it came to read each question once (commit 47d5d13) and, later, to
// be opened so that it does nothing twice (openQuick in server.mjs): the same
// recordings must give the same text and language, and the same certainty to within 0.01. hear() is taken as text from server.mjs, "before"
// from git and "after" from the working tree, and each gets a model of its own. Needs espeak-ng, ffmpeg and
// MEASURE_MODELS (a folder with Xenova/whisper-base). A computer voice, so it says nothing about real voices.
//   node test/measure/hearing-same.mjs [en zh de fr other names mixed long]      compare; all groups when none is named
//   BEFORE=<commit> node test/measure/hearing-same.mjs ...                 with that version instead
//   node test/measure/hearing-same.mjs time [runs]                         how long each takes (measure alone)
import { createRequire } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import os from 'node:os';
const B = fileURLToPath(new URL('../../', import.meta.url));
const tf = await import(pathToFileURL(createRequire(B + 'bridge/server.mjs').resolve('@huggingface/transformers')).href.replace('.cjs', '.mjs'));
const { spoken, median } = await import('./rig.mjs'); const { likeliest, whisperFeatures, pcmToFloat32 } = await import('../../bridge/lib.mjs');
tf.env.cacheDir = process.env.MEASURE_MODELS; tf.env.allowRemoteModels = false;

const fn = (src, name) => { const i = src.search(new RegExp(`^(async )?function ${name}\\(`, 'm')); return i < 0 ? '' : src.slice(i, src.indexOf('\n}\n', i) + 3); };
async function hearer(src) {
  const i = src.indexOf('    async hear(audio, {'), hear = src.slice(i, src.indexOf('\n    },\n', i) + 7);
  const quick = fn(src, 'openQuick');                                     // each side opens the model as its own server does
  const asr = quick ? await new Function(`${quick}\nreturn openQuick;`)()(tf, 'Xenova/whisper-base') : await tf.pipeline('automatic-speech-recognition', 'Xenova/whisper-base', { dtype: 'q8' });
  const made = new Function('tf', 'asr', 'likeliest', 'whisperFeatures', `const NAMES_HELP=['en'],MOST_NAME_TOKENS=100;\n${fn(src, 'withNames')}${fn(src, 'languageGuess')}${fn(src, 'readOnce')}\nreturn {${hear}};`)(tf, asr, likeliest, whisperFeatures);
  await made.hear(new Float32Array(16000), { languages: ['en', 'zh'] });
  return made;
}
const before = await hearer(execFileSync('git', ['-C', B, 'show', `${process.env.BEFORE || '47d5d13^'}:bridge/server.mjs`], { encoding: 'utf8', maxBuffer: 1 << 28 }));
const after = await hearer(fs.readFileSync(B + 'bridge/server.mjs', 'utf8'));

const EN = ['What time is it?', 'Set a timer for ten minutes.', 'What is the capital of France, and how many people live there?', 'Call Priya and tell Siobhan that the meeting moved to Thursday at half past three.', 'I would like to know which rivers run through the city, what the weather is like in spring, and what I should pack for a week. Is it easy to get around by train?'];
// Chinese is said from pinyin: the dictionary some systems ship with espeak-ng cannot read the characters.
const ZH = ['xian4 zai4 ji3 dian3', 'fa3 guo2 de5 shou3 du1 shi4 na3 li3', 'bang1 wo3 she4 yi2 ge4 shi2 fen1 zhong1 de5 ji4 shi2 qi4, ran2 hou4 gao4 su4 wo3 ming2 tian1 de5 tian1 qi4 zen3 me5 yang4', 'wo3 xiang3 zhi1 dao4 zhe4 ge4 cheng2 shi4 you3 na3 xie1 he2 liu2, chun1 tian1 de5 tian1 qi4 zen3 me5 yang4, zuo4 huo3 che1 fang1 bian4 ma5'];
const PINYIN = 'cmn-latn-pinyin';
const DE = ['Wie spät ist es?', 'Stelle einen Wecker auf zehn Minuten.', 'Was ist die Hauptstadt von Frankreich, und wie viele Menschen leben dort?', 'Ich möchte wissen, welche Flüsse durch die Stadt fließen und wie das Wetter im Frühling ist.'];
const FR = ['Quelle heure est-il ?', 'Mets un minuteur de dix minutes.', 'Quelle est la capitale de la France, et combien de personnes y vivent ?', 'Je voudrais savoir quelles rivières traversent la ville et quel temps il fait au printemps.'];
const W = [{ word: 'Priya' }, { word: 'Siobhan' }, { word: '杨幼萍' }];
const LONG = EN.join(' ') + ' And please say how much a good dinner costs near the station, for two people with one bottle of wine. Thank you very much for all of your help today.';

/** The same sound, softer, with noise on it (the same noise each time). */
const noisy = (pcm, gain, noise = 800) => { const out = Buffer.from(pcm); let s = 7; for (let i = 0; i < out.length; i += 2) { s = (s * 1103515245 + 12345) & 0x7fffffff; out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(out.readInt16LE(i) * gain + (s / 0x7fffffff - 0.5) * 2 * noise))), i); } return out; };
const hum = (seconds, size) => { const out = Buffer.alloc(seconds * 32000); for (let i = 0; i < out.length; i += 2) out.writeInt16LE(Math.round(Math.sin(i / 2 * 2 * Math.PI * 100 / 16000) * size), i); return out; };

const groups = {
  en() { const out = []; for (const v of ['en-us', 'en-gb', 'en-us+f3']) for (const s of EN) out.push([`${v} ${s.slice(0, 20)}`, spoken(s, v), { languages: ['en', 'zh'] }]); for (const s of EN.slice(0, 3)) out.push([`en only ${s.slice(0, 20)}`, spoken(s), { languages: ['en'] }]); return out; },
  zh() { const out = []; for (const v of [PINYIN, `${PINYIN}+f2`]) for (const s of ZH) { out.push([`${v} ${s.slice(0, 8)}`, spoken(s, v), { languages: ['en', 'zh'] }]); out.push([`${v}, zh only ${s.slice(0, 8)}`, spoken(s, v), { languages: ['zh'] }]); } return out; },
  de() { const out = []; for (const s of DE) for (const v of ['de', 'de+f2']) out.push([`${v} ${s.slice(0, 16)}`, spoken(s, v), { languages: ['de', 'en'] }], [`${v}, de only ${s.slice(0, 16)}`, spoken(s, v), { languages: ['de'] }]); return out; },
  fr() { const out = []; for (const s of FR) for (const v of ['fr-fr', 'fr-fr+f2']) out.push([`${v} ${s.slice(0, 16)}`, spoken(s, v), { languages: ['fr', 'en'] }], [`${v}, fr only ${s.slice(0, 16)}`, spoken(s, v), { languages: ['fr'] }]); return out; },
  other() {
    const out = [];
    for (const [name, pcm] of [['silence 0.3 s', Buffer.alloc(9600)], ['silence 2 s', Buffer.alloc(64000)], ['silence 12 s', Buffer.alloc(384000)], ['noise 1 s', noisy(Buffer.alloc(32000), 1)], ['noise 4 s', noisy(Buffer.alloc(128000), 1)], ['loud noise 3 s', noisy(Buffer.alloc(96000), 1, 9000)], ['noise 20 s', noisy(Buffer.alloc(640000), 1)], ['hum 3 s', hum(3, 3000)]])
      for (const languages of [['en', 'zh'], ['en'], ['zh'], []]) out.push([`${name} [${languages}]`, pcm, { languages }]);
    for (const [name, s, v] of [['any language, en', EN[1], 'en-us'], ['any language, zh', ZH[1], PINYIN], ['any language, de', DE[1], 'de'], ['any language, fr', FR[1], 'fr-fr']]) out.push([name, spoken(s, v), { languages: [] }]);
    for (const s of EN.slice(1, 3)) out.push([`noisy ${s.slice(0, 9)}`, noisy(spoken(s), 0.5), { languages: ['en', 'zh'] }], [`soft ${s.slice(0, 9)}`, noisy(spoken(s), 0.05), { languages: ['en', 'zh'] }], [`very noisy ${s.slice(0, 9)}`, noisy(spoken(s), 0.3, 6000), { languages: ['en', 'zh'] }]);
    out.push(['odd length', spoken(EN[1]).subarray(0, 32862), { languages: ['en', 'zh'] }], ['cut off', spoken(EN[0]).subarray(0, 9600), { languages: ['en', 'zh'] }]);
    return out;
  },
  names() { const out = []; for (const s of [EN[0], EN[3], EN[4]]) out.push([`names ${s.slice(0, 12)}`, spoken(s), { languages: ['en', 'zh'], words: W }], [`names, en only ${s.slice(0, 12)}`, spoken(s), { languages: ['en'], words: W }]); out.push(['names, zh speech', spoken(ZH[2], PINYIN), { languages: ['en', 'zh'], words: W }], ['names, silence', Buffer.alloc(64000), { languages: ['en'], words: W }]); return out; },
  mixed() { const out = [], quiet = Buffer.alloc(16000); for (const [name, ...parts] of [['en then zh', spoken(EN[1]), spoken(ZH[1], PINYIN)], ['zh then en', spoken(ZH[2], PINYIN), spoken(EN[2])], ['en, zh, en, zh', spoken(EN[0]), spoken(ZH[0], PINYIN), spoken(EN[3]), spoken(ZH[3], PINYIN)], ['de then en', spoken(DE[1], 'de'), spoken(EN[1])]]) { const pcm = Buffer.concat(parts.flatMap((p) => [p, quiet])); for (const languages of [['en', 'zh'], ['en'], ['zh'], []]) out.push([`${name} [${languages}]`, pcm, { languages }], [`${name}, noisy [${languages}]`, noisy(pcm, 0.5, 1500), { languages }]); } return out; },
  long() { const l = spoken(LONG), three = Buffer.concat([l, l, l]); return [12, 20, 28, 29.95, 30, 30.9, 33].map((s) => [`${s} s`, three.subarray(0, Math.round(s * 16000) * 2), { languages: ['en', 'zh'] }]); },
};

/** How certain the language is, may differ in its last digits since the model is opened another way; words and language may not. */
const near = (a, b) => Object.is(a, b) || Math.abs(a - b) < 0.01;
const timed = async (h, x, o) => { const q = performance.now(); const r = await h.hear(x, o); return [performance.now() - q, r]; };
if (process.argv[2] === 'time') {
  // which of the two goes first changes each run, so neither always has the warmer computer
  const runs = Number(process.argv[3] || 5), l = spoken(LONG);
  const cut = (s) => Buffer.concat([l, l, l]).subarray(0, s * 32000);
  const cases = [['en, 0.9 s', spoken(EN[0]), ['en', 'zh']], ['en, 1.8 s', spoken(EN[1]), ['en', 'zh']], ['en, 3.6 s', spoken(EN[2]), ['en', 'zh']], ['en, 4.6 s', spoken(EN[3]), ['en', 'zh']], ['zh, 2 s', spoken(ZH[1], PINYIN), ['en', 'zh']], ['English only, 3.6 s', spoken(EN[2]), ['en']], ['English only, with My words', spoken(EN[3]), ['en']], ['en, 12 s', cut(12), ['en', 'zh']], ['en, 33 s', cut(33), ['en', 'zh']]];
  console.log(`processors ${os.availableParallelism()}, load ${os.loadavg()[0].toFixed(1)}, ${runs} runs each, ms`);
  for (const [name, pcm, languages] of cases) {
    const x = pcmToFloat32(pcm), o = { languages, words: name.includes('words') ? W : [] }, ms = { before: [], after: [] };
    for (let i = 0; i < runs; i++) for (const who of i % 2 ? ['after', 'before'] : ['before', 'after']) ms[who].push((await timed(who === 'before' ? before : after, x, o))[0]);
    const range = (v) => `${Math.round(median(v))} (${Math.round(Math.min(...v))}-${Math.round(Math.max(...v))})`;
    console.log(`${name.padEnd(30)} ${(x.length / 16000).toFixed(1).padStart(5)} s   before ${range(ms.before).padEnd(18)} after ${range(ms.after)}`);
  }
} else {
  const own = (await tf.pipeline('automatic-speech-recognition', 'Xenova/whisper-base', { dtype: 'q8' })).processor;
  let bad = 0, count = 0;
  for (const group of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(groups)) for (const [name, pcm, o] of groups[group]()) {
    const x = pcmToFloat32(pcm);
    const theirs = (await own(x)).input_features, ours = await whisperFeatures(own.feature_extractor, x);
    const numbers = theirs.dims.join() === ours.dims.join() && Buffer.compare(Buffer.from(theirs.data.buffer), Buffer.from(ours.data.buffer)) === 0;
    const [, was] = await timed(before, x, o), [, is] = await timed(after, x, o);
    const ok = numbers && was.text === is.text && was.language === is.language && near(was.ahead, is.ahead) && was.until === is.until;
    count++; if (!ok) bad++;
    console.log(ok ? 'same     ' : 'DIFFERENT', name, `${(x.length / 16000).toFixed(1)}s`, is.language, Number(is.ahead).toFixed(3), JSON.stringify(is.text).slice(0, 80), ok ? '' : `numbers same: ${numbers}, before: ${JSON.stringify(was)} ${was.ahead}`);
  }
  console.log('recordings', count, 'different', bad);
  if (bad) process.exitCode = 1;
}
