// The speech model of "Hears better" in Settings, used only when the person chose it (it has a
// licence of its own; the standard one is Whisper, in server.mjs): SenseVoice Small, a model that hears English, Mandarin,
// Cantonese, Japanese and Korean, run on this computer by the same runtime the Whisper models
// use. It reads a whole recording in one go instead of writing it word by word, so it is quick
// enough to listen along while the person is still speaking. docs/tested.md has the
// measurements it was chosen by.
//
// Three parts: getting the model (once, from huggingface.co, checked before it is used), turning
// sound into the numbers the model reads (fbank), and turning the model's scores into text
// (readScores), where "My words" get their say.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// One fixed version of the model: a file that is not exactly this one is never downloaded. The version before it
// (c5b11673...) has the same size and wrote nothing at all on processors without VNNI, as many older laptops are.
// Where it works it stays; where it does not, "works" says so and server.mjs has this one fetched.
export const MODEL = {
  name: 'SenseVoice Small', folder: 'sensevoice-small', mb: 243, languages: ['zh', 'en', 'yue', 'ja', 'ko'],
  from: 'https://huggingface.co/istupakov/sensevoice-small-onnx/resolve/8c681e60a8db3775512a35ae84c2b84266ab826e/',
  files: [
    { name: 'vocab.txt', bytes: 315894, sha256: '55941f4d8b6cc97ff3381bf995f26b1710b242ac6f941ef211f744dad225c8d4' },
    { name: 'model.int8.onnx', bytes: 242918783, sha256: '4d3ff33a575e6a36af06fcd9746a68039d11022c18162ee51a9c83afb64aa2e5', before: 'c5b11673ad57425a38778bd532c634a949270d0b5383cbccc92dc29cc62a903a' },
  ],
};
/** Can the standard model hear these languages? An empty list means any language: it cannot. */
export const hearsAll = (languages) => languages.length > 0 && languages.every((l) => MODEL.languages.includes(l));

// ---- getting the model ----------------------------------------------------------------
/** Is the model on this computer? A file got its name only when it was complete and checked, so
 *  a look at the size is enough here. */
export const modelHere = (folder, model = MODEL) => model.files.every((f) => {
  try { return fs.statSync(path.join(folder, f.name)).size === f.bytes; } catch { return false; }
});

/** Take away files that are not the right ones, after a model that would not open (a fault of the
 *  disk, for example). Answers whether there were any: then it can be downloaded again. The version before is
 *  no damage: it goes only when it was silent here, and stays when it could not be opened this once (no room in the memory). */
export async function removeDamaged(folder, model = MODEL, { silent = false } = {}) {
  let any = false;
  for (const f of model.files) {
    const file = path.join(folder, f.name), sum = crypto.createHash('sha256');
    try { for await (const piece of fs.createReadStream(file)) sum.update(piece); } catch { continue; }
    const is = sum.digest('hex');
    if (is !== f.sha256 && (silent || is !== f.before)) { fs.rmSync(file, { force: true }); any = true; }
  }
  return any;
}

/** Download what is missing. progress(part) is called with 0 to 1. Throws what fetch or the
 *  disk said; the caller puts it in plain words. signal: ends it at once, also while nothing arrives. */
export async function fetchModel(folder, { model = MODEL, progress = () => {}, get = fetch, stalledMs = 60000, signal } = {}) {
  fs.mkdirSync(folder, { recursive: true });
  const all = model.files.reduce((n, f) => n + f.bytes, 0);
  let before = 0;
  for (const f of model.files) {
    const file = path.join(folder, f.name), part = `${file}.part`;
    let there = false;
    try { there = fs.statSync(file).size === f.bytes; } catch { /* not here yet */ }
    if (!there) {
      signal?.throwIfAborted();
      const out = await fs.promises.open(part, 'w');
      const stop = new AbortController();
      // a connection that goes quiet is given up, however long the whole download takes
      let quiet = setTimeout(() => stop.abort(new Error('fetch failed: the download stopped')), stalledMs);
      let failed = null;
      try {
        const r = await get(model.from + f.name, { signal: signal ? AbortSignal.any([stop.signal, signal]) : stop.signal });
        // a network's sign-in page (see isWebPage in lib.mjs)
        // a refusal with a page (403, 404) is still a refusal
        if (r.status === 511 || (r.ok && /^text\/html/i.test(r.headers?.get('content-type') ?? ''))) throw new Error('a web page arrived');
        if (!r.ok) throw new Error(r.status === 404 ? 'Could not locate file' : `${r.status} from the server`);
        const sum = crypto.createHash('sha256');
        let got = 0;
        for await (const piece of r.body) {
          quiet.refresh();
          got += piece.length;
          if (got > f.bytes) break;                                       // not the file that was asked for
          sum.update(piece);
          await out.writeFile(piece);
          progress((before + got) / all);
        }
        if (got !== f.bytes || sum.digest('hex') !== f.sha256) throw new Error('what arrived is not the speech model (a filter on the network may have changed it)');
      } catch (e) { failed = signal?.aborted ? signal.reason : stop.signal.aborted ? stop.signal.reason : e; } finally { clearTimeout(quiet); await out.close(); }
      if (failed) { fs.rmSync(part, { force: true }); throw failed; }
      fs.renameSync(part, file);
    }
    before += f.bytes;
  }
}

// The model was made for sentences, and loses words when it gets half a minute at once. A long
// recording is cut where it is quietest, and read a part at a time.
const LONGEST_PART = 12, SHORTEST_PART = 5;                               // seconds
/** Where to cut the sound that starts here: { at, pause }, pause: nobody spoke there. null: it is short enough. */
export function whereToCut(audio, start) {
  if (audio.length - start <= LONGEST_PART * RATE) return null;
  const slice = RATE * 0.03, levels = [];
  for (let at = start; at + slice <= start + LONGEST_PART * RATE; at += slice) {
    let sum = 0;
    for (let i = at; i < at + slice; i++) sum += audio[i] * audio[i];
    levels.push(Math.sqrt(sum / slice));
  }
  const width = 10, loud = [...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.95)];   // a third of a second
  let best = null;
  for (let i = Math.round(SHORTEST_PART / 0.03); i + width <= levels.length; i++) {
    const level = levels.slice(i, i + width).reduce((a, b) => a + b, 0) / width;
    if (!best || level < best.level) best = { level, i };
  }
  return { at: Math.round(start + (best.i + width / 2) * slice), pause: best.level < loud / 8 };
}

/** Open the model. Answers hear(audio, { languages, words, parts }) -> { text, language, ahead, until }:
 *  audio is 16 kHz sound as numbers from -1 to 1; until is the second at which the last word
 *  ended (0 when nothing was said). parts: a list that keeps what was read of a recording that
 *  goes on, so that the next look reads only what is new. */
export async function openModel(folder, ort) {
  const vocab = readVocab(fs.readFileSync(path.join(folder, 'vocab.txt'), 'utf8'));
  const session = await ort.InferenceSession.create(path.join(folder, 'model.int8.onnx'));
  const int = (n) => new ort.Tensor('int64', [BigInt(n)], [1]);
  const run = async (sound, language) => {
    const out = await session.run({
      features: new ort.Tensor('float32', sound.data, [1, sound.frames, BANDS]), features_lens: int(sound.frames),
      language: int(LANGUAGE_SLOT[language] ?? 0), textnorm: int(WITH_PUNCTUATION),
    });
    return { scores: out.logprobs.data, best: Array.from(out.token_ids.data, Number), size: out.logprobs.dims[2] };
  };
  async function part(audio, { languages, words }) {
    const sound = fbank(audio);
    if (sound.frames < 12) return { text: '', language: '', ahead: 0, until: 0 };
    let out = await run(sound, languages.length === 1 ? languages[0] : 'auto');
    let told = '';
    const heard = out, firstScore = (l) => heard.scores[vocab.tagId(l)];  // the first answer: once told a language, the model says that one
    // left to itself the model may take a short question for a language nobody here speaks:
    // then it is asked again, told the likeliest of the ones they do
    if (languages.length > 1 && !languages.includes(vocab.tag(out.best[0]))) {
      told = languages.reduce((a, b) => (firstScore(b) > firstScore(a) ? b : a));
      out = await run(sound, told);
    }
    const text = readScores(out, vocab, words);
    // how far the language is in front of the next one it could have been
    const language = languages.length === 1 ? languages[0] : told || vocab.tag(out.best[0]);
    return { ...text, language, ahead: languages.length > 1 ? firstScore(language) - Math.max(...languages.filter((l) => l !== language).map(firstScore)) : Infinity };
  }
  return {
    /** Does the model answer on this processor? It says a language for any sound, also for silence: one that
     *  says none hears nothing. The first run is slow, so this also makes the first question quick. */
    async works() { return Boolean((await part(new Float32Array(RATE), { languages: [], words: [] })).language); },
    close: () => session.release?.(),
    async hear(audio, { languages = [], words = [], parts = [] } = {}) {
      for (;;) {
        const start = parts.at(-1)?.end ?? 0, cut = whereToCut(audio, start);
        const read = await part(audio.subarray(start, cut?.at), { languages, words });
        if (read.until) read.until += start / RATE;
        // a sentence that goes on after the cut does not get a full stop there
        if (cut) { parts.push({ ...read, end: cut.at, text: cut.pause ? read.text : read.text.replace(/[.。]$/, '') }); continue; }
        const all = [...parts, read].filter((p) => p.until);              // not a full stop alone
        return {
          text: all.map((p) => p.text).join(' ').replace(noGaps, ''),
          until: Math.max(0, ...all.map((p) => p.until)), language: (all[0] ?? read).language, ahead: (all[0] ?? read).ahead,
        };
      }
    },
  };
}
const LANGUAGE_SLOT = { auto: 0, zh: 3, en: 4, yue: 7, ja: 11, ko: 12 };
const WITH_PUNCTUATION = 14;

// ---- from sound to numbers ----------------------------------------------------------------
// The loudness of 80 bands of pitch, a hundred times a second, computed as Kaldi does it (what
// the model was trained on): 25 ms pieces, Hamming window, 512-point Fourier transform.
export const BANDS = 80;
const N = 512, PIECE = 400, STEP = 160, RATE = 16000;
const window = Float64Array.from({ length: PIECE }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (PIECE - 1)));
const cos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / N));
const sin = Float64Array.from({ length: N / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / N));
const swapped = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 9; b++) r |= ((i >> b) & 1) << (8 - b); return r; });
const mel = (hz) => 1127 * Math.log(1 + hz / 700);
const bands = Array.from({ length: BANDS }, (_, b) => {
  const low = mel(20), step = (mel(RATE / 2) - low) / (BANDS + 1), from = low + b * step, mid = from + step, to = mid + step;
  const weights = [];
  for (let k = 0; k < N / 2; k++) {
    const m = mel((k * RATE) / N);
    if (m > from && m < to) weights.push([k, m <= mid ? (m - from) / step : (to - m) / step]);
  }
  return weights;
});
function fourier(re, im) {
  for (let i = 0; i < N; i++) { const j = swapped[i]; if (j > i) [re[i], re[j]] = [re[j], re[i]]; }
  for (let size = 2; size <= N; size *= 2) {
    const half = size / 2, turn = N / size;
    for (let i = 0; i < N; i += size) {
      for (let k = 0; k < half; k++) {
        const c = cos[k * turn], s = sin[k * turn], a = i + k, b = a + half;
        const x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  }
}
export function fbank(audio) {
  const frames = audio.length < PIECE ? 0 : 1 + Math.floor((audio.length - PIECE) / STEP);
  const data = new Float32Array(frames * BANDS), re = new Float64Array(N), im = new Float64Array(N), x = new Float64Array(PIECE);
  for (let t = 0; t < frames; t++) {
    let mean = 0;
    for (let i = 0; i < PIECE; i++) mean += x[i] = audio[t * STEP + i] * 32768;
    mean /= PIECE;
    re.fill(0); im.fill(0);
    for (let i = 0; i < PIECE; i++) x[i] -= mean;
    for (let i = PIECE - 1; i >= 0; i--) re[i] = (x[i] - 0.97 * x[Math.max(0, i - 1)]) * window[i];
    fourier(re, im);
    for (let b = 0; b < BANDS; b++) {
      let sum = 0;
      for (const [k, w] of bands[b]) sum += w * (re[k] * re[k] + im[k] * im[k]);
      data[t * BANDS + b] = Math.log(Math.max(sum, 1.1920928955078125e-7));
    }
  }
  return { data, frames };
}

// ---- from scores to text ----------------------------------------------------------------
// The model gives every piece of a word a score for each 60 ms. The likeliest piece at each
// moment, without repeats and pauses, is the text. The first four moments are not sound: they
// say which language it is, the mood, whether it is speech at all, and how it is written.
const SECONDS_EACH = 0.06, TAGS = 4, PAUSE = 0;

/** The pieces the model writes with. "▁" at the front of one stands for the space before a word. */
export function readVocab(text) {
  const pieces = text.split(/\r?\n/).filter(Boolean).map((l) => l.slice(0, l.lastIndexOf(' ')));
  const ids = new Map(pieces.map((p, i) => [p, i])), bySpelling = new Map();
  pieces.forEach((p, i) => {
    if (i === PAUSE || /^<.*>$/.test(p)) return;
    const key = plain(p);
    if (!bySpelling.has(key)) bySpelling.set(key, []);
    bySpelling.get(key).push(i);
  });
  return {
    pieces, bySpelling, nets: new Map(), longest: Math.max(...[...bySpelling.keys()].map((k) => k.length)),
    tag: (id) => pieces[id]?.match(/^<\|(.*)\|>$/)?.[1] ?? '', tagId: (tag) => ids.get(`<|${tag}|>`),
  };
}
/** How a word is compared: small letters, without accents. */
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
const CJK = '\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7a3\\uff00-\\uffef\\u3000-\\u303f';
const noGaps = new RegExp(`(?<=[${CJK}]) (?=[${CJK}])`, 'g');

/** The likeliest text, as the pieces it is written with: { id, from, to, text }, from and to being the
 *  moments a piece was heard. The model can write one word in several ways ("off", or "O" and "ff") and
 *  shares its belief among them. Taking the likeliest piece at each moment mixed them up: "O." for "off",
 *  "downown" for "down". So the chances of every way to write the same text are added up, and a word in
 *  Latin letters that is not one of the 7,000 the model has a piece of its own for counts half. */
const WAYS = 8, HARDLY = Math.log(0.001), SURE = Math.log(0.999), ENDS_WORD = /^(?:▁|[^\p{Script=Latin}'’])/u;
function likeliestText({ scores, best, size }, vocab) {
  const odd = (text) => {
    const word = text.match(/[\p{Script=Latin}'’]+$/u)?.[0];
    return !word || /^(?:a|i|i['’]m)$/.test(word) || (word.length > 1 && vocab.bySpelling.has(`▁${word}`)) ? 1 : 0.5;
  };
  // a way: the text so far and the piece that is sounding now (PAUSE: none); chance: of all the paths to it
  // together; one: the likeliest of these paths alone, and the pieces it took
  let ways = [{ text: '', last: PAUSE, chance: 1, one: 1, pieces: null }];
  const byText = (each, much) => { const all = new Map(); for (const w of each) all.set(w.text, (all.get(w.text) ?? 0) + much(w)); return all; };
  for (let t = TAGS; t < best.length; t++) {
    const row = t * size, next = new Map(), likely = [best[t]];
    if (scores[row + best[t]] < SURE) for (let id = 0; id < size; id++) if (scores[row + id] > HARDLY && id !== best[t]) likely.push(id);
    for (const way of ways) for (const id of likely) {
      const goesOn = id === way.last || id === PAUSE;
      const p = Math.exp(scores[row + id]) * (!goesOn && ENDS_WORD.test(vocab.pieces[id]) ? odd(way.text) : 1);
      const text = goesOn ? way.text : (way.text + vocab.pieces[id].toLowerCase()).replace(/^▁/, ''), key = `${id} ${text}`;   // "Down" and "down" are one text
      let to = next.get(key);
      if (!to) next.set(key, to = { text, last: id, chance: 0, one: 0, pieces: null });
      to.chance += way.chance * p;
      if (way.one * p <= to.one) continue;
      to.one = way.one * p;
      to.pieces = id === PAUSE ? way.pieces : goesOn ? { ...way.pieces, to: t } : { id, from: t, to: t, before: way.pieces };
    }
    const all = byText(next.values(), (w) => w.chance), most = Math.max(...all.values());
    const kept = new Set([...all].sort((a, b) => b[1] - a[1]).slice(0, WAYS).map(([text]) => text));
    ways = [...next.values()].filter((w) => kept.has(w.text)).map((w) => ({ ...w, chance: w.chance / most, one: w.one / most }));
  }
  const [text] = [...byText(ways, (w) => w.chance * odd(w.text))].reduce((a, b) => (b[1] > a[1] ? b : a));
  const heard = [];
  for (let p = ways.filter((w) => w.text === text).reduce((a, b) => (b.one > a.one ? b : a)).pieces; p; p = p.before) heard.unshift({ id: p.id, from: p.from, to: p.to, text: vocab.pieces[p.id] });
  return heard;
}

/** out: { scores, best, size } for one recording; words: [{ word, says }], the person's own.
 *  Answers { text, until }. */
export function readScores({ scores, best, size }, vocab, words = []) {
  if (['nospeech', 'BGM'].includes(vocab.tag(best[2])) && !best.slice(TAGS).some((id) => id !== PAUSE && !/^\W*$/u.test(vocab.pieces[id].replace(/\p{L}/gu, 'x')))) return { text: '', until: 0 };
  const heard = likeliestText({ scores, best, size }, vocab);
  const spoken = heard.filter((h) => !vocab.tag(h.id) && /[\p{L}\p{N}]/u.test(h.text));
  const until = spoken.length ? (spoken.at(-1).to + 1 - TAGS) * SECONDS_EACH : 0;
  const kept = words.length ? withWords(heard, { scores, best, size }, vocab, words) : heard;
  const text = kept.filter((h) => !vocab.tag(h.id)).map((h) => h.text).join('').replace(/▁/g, ' ').replace(/\s+/g, ' ').replace(noGaps, '')
    .replace(/([a-z]{3})(\d)/g, '$1 $2').replace(/(\d),(?=\d{4}\b)/g, '$1, ').trim();    // "December4,1982"
  return { text, until };
}

// "My words": names the model has never met come out as something that sounds alike. For each
// word the person gave, the scores are searched for a stretch where that word is nearly as
// likely as what was heard, and it is put there. Measured against the model's own best guess: the
// difference may be BONUS for each piece the word is written with, and no more, so a word that
// does not sound like what was said stays out of the text.
export const BONUS = 3.5;

function withWords(heard, out, vocab, words) {
  let line = heard;
  const found = [], closest = new Map();
  for (const w of words) {
    for (const says of [w.word, ...(w.says ?? [])]) {
      const hit = spot(out, vocab, says, closest);
      if (hit) found.push({ ...hit, word: w.word });
    }
  }
  // the surest first; a stretch is replaced once
  for (const hit of found.sort((a, b) => b.gain - a.gain)) {
    const next = putIn(line, hit, out, vocab);
    if (next) line = next;
  }
  return line;
}

/** Every way to write a word, kept for the next look: { steps, before, length }, or null. */
function spellings(vocab, word) {
  const spelled = plain(word).trim().split(/\s+/).map((part) => (/^[a-z0-9]/.test(part) ? `▁${part}` : part)).join('');
  // every way to write it with the model's pieces: a net from one letter to a later one
  const steps = [];                                                       // { at, end, id }
  const reach = new Set([0]);
  for (let at = 0; at < spelled.length; at++) {
    if (!reach.has(at)) continue;
    for (let end = at + 1; end <= Math.min(spelled.length, at + vocab.longest); end++) {
      const ids = vocab.bySpelling.get(spelled.slice(at, end));
      if (!ids) continue;
      reach.add(end);
      for (const id of ids) steps.push({ at, end, id });
    }
  }
  const before = steps.map((s) => steps.flatMap((p, i) => (p.end === s.at ? [i] : [])));
  const net = reach.has(spelled.length) ? { steps, before, length: spelled.length } : null;
  if (vocab.nets.size > 2000) vocab.nets.clear();
  vocab.nets.set(word, net);
  return net;
}
/** Where in the recording this word fits best: { gain, from, to, ids }, or null. */
function spot({ scores, best, size }, vocab, word, closest) {
  const net = vocab.nets.has(word) ? vocab.nets.get(word) : spellings(vocab, word);
  if (!net) return null;                                                  // it cannot be written with these pieces
  const { steps, before, length } = net;
  // most words are nowhere near what was said: seen from each piece's best moment, before anything is worked out in full
  const most = [0];
  for (const s of steps) {
    if (!closest.has(s.id)) { let c = -Infinity; for (let t = TAGS; t < best.length; t++) c = Math.max(c, scores[t * size + s.id] - scores[t * size + best[t]]); closest.set(s.id, c); }
    most[s.end] = Math.max(most[s.end] ?? -Infinity, most[s.at] + BONUS + closest.get(s.id));
  }
  if (!(most[length] > 0)) return null;
  let on = steps.map(() => null), off = steps.map(() => null), top = null;   // the best way to be in each step now, sounding it or pausing after it
  const better = (a, b) => (!a || (b && b.gain > a.gain) ? b : a);
  for (let t = TAGS; t < best.length; t++) {
    const lost = (id) => scores[t * size + id] - scores[t * size + best[t]];
    const pause = lost(PAUSE);
    const nowOn = steps.map((s, i) => {
      let from = on[i];                                                   // the same piece, longer
      let begin = s.at === 0 ? { gain: 0, from: t, ids: null } : null;
      for (const p of before[i]) { begin = better(begin, off[p]); if (steps[p].id !== s.id) begin = better(begin, on[p]); }
      if (begin) from = better(from, { gain: begin.gain + BONUS, from: begin.from, ids: { id: s.id, before: begin.ids } });
      return from && { ...from, gain: from.gain + lost(s.id) };
    });
    off = steps.map((_, i) => { const p = better(on[i], off[i]); return p && { ...p, gain: p.gain + pause }; });
    on = nowOn;
    steps.forEach((s, i) => { if (s.end === length && on[i]?.gain > 0 && (!top || on[i].gain > top.gain)) top = { ...on[i], to: t }; });
  }
  if (!top) return null;
  const ids = [];
  for (let i = top.ids; i; i = i.before) ids.unshift(i.id);
  return { ...top, ids };
}

/** The text with the word in it, or null when what is around it does not allow that: whole words
 *  are replaced, and the new text as a whole has to be nearly as likely as the old one. */
function putIn(line, hit, out, vocab) {
  const starts = (h) => !h || h.own || /^▁/.test(h.text) || !/^[\p{Script=Latin}\p{N}'’]/u.test(h.text);
  const inside = line.map((h, i) => (h.to >= hit.from && h.from <= hit.to ? i : -1)).filter((i) => i >= 0);
  if (inside.some((i) => line[i].own)) return null;
  let a = inside[0] ?? line.findIndex((h) => h.from > hit.to), b = (inside.at(-1) ?? a - 1) + 1;
  if (a < 0) a = b = line.length;
  while (a > 0 && !starts(line[a])) a--;
  while (b < line.length && !starts(line[b])) b++;
  const latin = /^[\p{Script=Latin}\p{N}]/u.test(hit.word);
  let pick = null;
  // the word may take in the word before or after it: "a leaky a" for "Aliyah"
  for (const [from, to] of [[a, b], [previous(a), b], [a, next(b)]]) {
    if (from < 0 || to > line.length || line.slice(from, to).some((h) => h.own || vocab.tag(h.id))) continue;
    // a full stop or a comma at the end stays
    let end = to; const mark = [];
    while (end > from && !/[\p{L}\p{N}]/u.test(line[end - 1].text)) mark.unshift(line[--end]);
    // and so does the "'s" of "Priya's"
    if (latin) for (const n of [1, 2]) if (end - n > from && /^['’]s$/i.test(line.slice(end - n, end).map((h) => h.text).join(''))) { mark.unshift(...line.slice(end - n, end)); end -= n; break; }
    const ids = [...line.slice(0, from), ...hit.ids.map((id) => ({ id })), ...mark, ...line.slice(to)].flatMap((h) => h.ids ?? [h.id]);
    const gain = likely(ids, out) + BONUS * hit.ids.length;
    if (gain > 0 && (!pick || gain > pick.gain)) {
      pick = { gain, line: [...line.slice(0, from), { own: true, ids: hit.ids, id: hit.ids[0], from: hit.from, to: hit.to, text: `${latin ? '▁' : ''}${hit.word}` }, ...mark, ...line.slice(to)] };
    }
  }
  return pick?.line ?? null;
  function previous(i) { if (i <= 0) return -1; i--; while (i > 0 && !starts(line[i])) i--; return i; }
  function next(i) { if (i >= line.length) return Infinity; i++; while (i < line.length && !starts(line[i])) i++; return i; }
}

/** How much less likely these pieces are, in this order, than the model's own best guess. */
function likely(ids, { scores, best, size }) {
  const n = ids.length * 2 + 1, id = (s) => (s % 2 ? ids[(s - 1) / 2] : PAUSE);
  let now = new Float64Array(n).fill(-Infinity);
  for (let t = TAGS; t < best.length; t++) {
    const was = now, top = scores[t * size + best[t]];
    now = new Float64Array(n).fill(-Infinity);
    for (let s = 0; s < n; s++) {
      let from = t === TAGS ? (s < 2 ? 0 : -Infinity) : was[s];
      if (t > TAGS && s > 0) from = Math.max(from, was[s - 1]);
      if (t > TAGS && s > 1 && s % 2 && id(s) !== id(s - 2)) from = Math.max(from, was[s - 2]);
      if (from > -Infinity) now[s] = from + scores[t * size + id(s)] - top;
    }
  }
  return Math.max(now[n - 1], now[n - 2] ?? -Infinity);
}
