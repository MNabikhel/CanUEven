// Hearing: the speech model of "Hears better" (speech.mjs), listening while the person speaks
// (listening.mjs, glasses/live.js), sending after a pause, and "My words". The bridge that is
// started here is the real one, with a made-up model and a stand-in for the program that runs it
// (fixtures/fake-speech-hook.mjs). How well the real model hears is not checked here:
// docs/tested.md has the measurements.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, held, fullDisk, utf16 } from './helpers.mjs';
import { fbank, BANDS, readVocab, readScores, fetchModel, modelHere, removeDamaged, whereToCut, openModel, hearsAll, MODEL } from '../speech.mjs';
import { makeListening, finished, steady, soFar } from '../listening.mjs';
import { makeLive } from '../glasses/live.js';
import speech, { readLine, readWords, putRight, MOST_WORDS } from '../features/speech.mjs';
import * as feature from '../features/speech.mjs';
import { FILES } from './fixtures/fake-model.mjs';
import { Tensor, InferenceSession } from './fixtures/fake-runtime.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-hearing-test-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Loud and quiet in turn, as speech is; then quiet. */
const sound = (seconds, quiet = 0) => {
  const b = Buffer.alloc(Math.round((seconds + quiet) * 16000) * 2);
  for (let i = 0; i < seconds * 16000; i++) b.writeInt16LE(Math.floor(i / 2400) % 3 === 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  return b;
};

// ---- the model's files -------------------------------------------------------------------
const files = http.createServer((req, res) => {
  const f = FILES.find((x) => req.url === `/${x.name}`), way = files.way;
  files.asked.push(req.url);
  if (way === 'refused') { res.writeHead(403); return res.end(); }
  if (!f) { res.writeHead(404); return res.end(); }
  if (way === 'other') return res.end('x'.repeat(f.bytes));
  if (way === 'cut') { res.writeHead(200, { 'Content-Length': f.bytes }); res.write(f.text.slice(0, 5)); return setTimeout(() => res.destroy(), 30); }
  if (way === 'stalls') { res.writeHead(200); res.write(f.text.slice(0, 5)); return; }
  if (way === 'silent') { files.begin = () => { res.writeHead(200); res.write(f.text.slice(0, 5)); files.held.push(() => res.end(f.text.slice(5))); }; return; }
  if (way === 'held') return files.held.push(() => res.end(f.text));   // until the check lets go: a busy computer changes nothing
  res.end(f.text);
});
files.asked = []; files.held = []; files.way = '';
files.letGo = () => { files.way = ''; for (const send of files.held.splice(0)) send(); };
await new Promise((r) => files.listen(0, '127.0.0.1', r));
const FROM = `http://127.0.0.1:${files.address().port}/`;
const tiny = { files: FILES, from: FROM };

test('the speech model is used only when every byte is the expected one, and a broken download leaves nothing behind', async () => {
  const folder = path.join(tmp, 'fetch');
  for (const [way, why] of [['other', /not the speech model/], ['refused', /403/], ['cut', /./], ['stalls', /download stopped/]]) {
    files.way = way;
    await assert.rejects(fetchModel(folder, { model: tiny, stalledMs: 200 }), why, way);
    assert.equal(modelHere(folder, tiny), false, way);
    assert.deepEqual(fs.readdirSync(folder), [], `${way}: no half file stays`);
  }
  files.way = '';
  const parts = [];
  await fetchModel(folder, { model: tiny, progress: (p) => parts.push(p) });
  assert.equal(modelHere(folder, tiny), true);
  assert.equal(parts.at(-1), 1);
  files.asked = [];
  await fetchModel(folder, { model: tiny });
  assert.deepEqual(files.asked, [], 'what is here is not fetched again');
});

test('a damaged file is found and taken away, a good one stays', async () => {
  const folder = path.join(tmp, 'damaged');
  await fetchModel(folder, { model: tiny });
  assert.equal(await removeDamaged(folder, tiny), false);
  fs.writeFileSync(path.join(folder, FILES[1].name), 'A'.repeat(FILES[1].bytes));
  assert.equal(modelHere(folder, tiny), true, 'its size is right');
  assert.equal(await removeDamaged(folder, tiny), true);
  assert.deepEqual(fs.readdirSync(folder), [FILES[0].name]);
});

test('the model is one fixed version, and is used for the languages it hears', () => {
  assert.match(MODEL.from, /^https:\/\/huggingface\.co\/[^/]+\/[^/]+\/resolve\/[0-9a-f]{40}\/$/);
  for (const f of MODEL.files) assert.match(f.sha256, /^[0-9a-f]{64}$/);
  for (const l of [['en', 'zh'], ['en'], ['yue'], ['ja', 'ko']]) assert.equal(hearsAll(l), true, l.join());
  for (const l of [[], ['de'], ['en', 'fr']]) assert.equal(hearsAll(l), false, l.join());
});

// ---- from sound to text ----------------------------------------------------------------------
test('sound becomes one row of 80 numbers for each 10 ms, with a tone in the band of its pitch', () => {
  const tone = (hz) => Float32Array.from({ length: 16000 }, (_, i) => Math.sin((2 * Math.PI * hz * i) / 16000) / 2);
  assert.equal(fbank(tone(440)).frames, 98);
  assert.equal(fbank(new Float32Array(100)).frames, 0, 'too short for one piece');
  const loudest = (hz) => { const { data } = fbank(tone(hz)); const row = data.slice(50 * BANDS, 51 * BANDS); return row.indexOf(Math.max(...row)); };
  // the middle of band b lies at an even step on the scale of pitch from 20 to 8000 Hz
  const mel = (hz) => 1127 * Math.log(1 + hz / 700), band = (hz) => (mel(hz) - mel(20)) / ((mel(8000) - mel(20)) / 81) - 1;
  for (const hz of [300, 1000, 3000, 6000]) assert.ok(Math.abs(loudest(hz) - band(hz)) <= 1, `${hz} Hz is in band ${loudest(hz)}, expected about ${band(hz).toFixed(1)}`);
});

test('a long recording is cut where it is quietest and read in parts, and a look at more of it reads only what is new', async () => {
  const loud = (seconds) => Float32Array.from({ length: seconds * 16000 }, (_, i) => Math.sin(i / 5) / 4), audio = loud(20);
  audio.fill(0, 8 * 16000, 8.6 * 16000);
  assert.equal(whereToCut(audio.subarray(0, 12 * 16000), 0), null);
  const cut = whereToCut(audio, 0);
  assert.ok(cut.pause && cut.at > 8 * 16000 && cut.at < 8.6 * 16000, JSON.stringify(cut));
  assert.deepEqual(whereToCut(audio.subarray(0, 13 * 16000), 0), cut, 'the same place, however much more there is');
  assert.equal(whereToCut(loud(20), 0).pause, false);
  const read = [], folder = path.join(tmp, 'long');
  await fetchModel(folder, { model: tiny });
  const m = await openModel(folder, { Tensor, InferenceSession: { create: async () => { const s = await InferenceSession.create(); return { run: (x) => { read.push(Number(x.features_lens.data[0]) / 100); return s.run(x); } }; } } });
  const parts = [];
  assert.equal((await m.hear(audio.subarray(0, 13 * 16000), { languages: ['en'], parts })).text, 'hello hello');
  const all = await m.hear(audio, { languages: ['en'], parts });
  assert.equal(all.text, 'hello hello');
  assert.ok(all.until > 8.3 && all.until < 9.5, `the time counts from the beginning: ${all.until}`);
  assert.deepEqual(read.map(Math.round), [8, 5, 12], 'the first part was read once');
});

const PIECES = ['<blk>', '<|en|>', '<|zh|>', '<|Speech|>', '<|nospeech|>', '<|withitn|>', '.', ',', '▁call', '▁pre', '▁pri', 'ya', 'a', '▁to', '▁day', '▁a', '乔', '桥', '布', '斯', '▁december', '4', '1982', 'O', 'ff', 'off', 'D', 'own', 'down', '▁off', '▁p', 'r', 'i', 'y', "'", 's'];
const vocab = readVocab(PIECES.map((p, i) => `${p} ${i}`).join('\n'));
/** What the model would answer: each moment is a piece, or { piece: score } for close calls. */
function heard(...moments) {
  const all = ['<|en|>', '<|Speech|>', '<|Speech|>', '<|withitn|>', ...moments];
  const scores = new Float32Array(all.length * PIECES.length).fill(-25), best = [];
  all.forEach((m, t) => {
    const of = typeof m === 'string' ? { [m]: 0 } : m;
    for (const [p, v] of Object.entries(of)) scores[t * PIECES.length + PIECES.indexOf(p)] = v;
    best.push(PIECES.indexOf(Object.entries(of).sort((a, b) => b[1] - a[1])[0][0]));
  });
  return { scores, best, size: PIECES.length };
}
const _ = '<blk>';
test('the likeliest pieces become text: repeats once, pauses out, and the moment of the last word', () => {
  assert.deepEqual(readScores(heard(_, '▁call', '▁call', _, 'a', _, 'a', _, '.', _, _), vocab), { text: 'callaa.', until: 7 * 0.06 });
  assert.equal(readScores(heard('乔', _, '布', '斯'), vocab).text, '乔布斯');
  assert.equal(readScores(heard('▁december', '4', ',', '1982'), vocab).text, 'december 4, 1982');
  assert.deepEqual(readScores(heard(_, _, '.', _), vocab), { text: '.', until: 0 }, 'a full stop alone is not speech');
  const none = heard(_, _, '.'); none.best[2] = PIECES.indexOf('<|nospeech|>');
  assert.equal(readScores(none, vocab).text, '');
});

test('one word that can be written in several ways is not cut short or doubled: "off" is not "O.", "down" is not "downown"', () => {
  const p = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.log(v)]));
  // as the model answered people who said just this word: its belief is shared between "off" and "O" with "ff"
  assert.equal(readScores(heard(_, p({ O: 0.55, off: 0.41 }), _, p({ [_]: 0.67, ff: 0.33 }), p({ [_]: 0.9, ff: 0.05 }), '.'), vocab).text, 'off.');
  assert.equal(readScores(heard(_, p({ down: 0.54, D: 0.45 }), _, p({ own: 0.82, [_]: 0.18 }), _, '.'), vocab).text, 'Down.');
  // a real word is put before one that is none, when both are nearly as likely; not when the other is clearly said
  assert.equal(readScores(heard(_, 'off', _, p({ ff: 0.55, [_]: 0.45 }), _, '.'), vocab).text, 'off.');
  assert.equal(readScores(heard(_, 'off', _, p({ ff: 0.8, [_]: 0.2 }), _, '.'), vocab).text, 'offff.');
  // and what is clear stays as it was
  assert.equal(readScores(heard(_, p({ O: 0.97, off: 0.02 }), _, p({ [_]: 0.97, ff: 0.02 }), '.'), vocab).text, 'O.');
});

test('My words: a name the model nearly heard is put in, one that was not said is not', () => {
  const words = [{ word: 'Priya', says: [] }];
  const close = heard('▁call', _, { '▁pre': -0.1, '▁pri': -2.5 }, { a: -0.3, ya: -1.5 }, _, '▁to', '▁day', '.');
  assert.equal(readScores(close, vocab).text, 'call prea to day.');
  assert.equal(readScores(close, vocab, words).text, 'call Priya to day.');
  // the same words, clearly heard
  const clear = heard('▁call', _, '▁pre', 'a', _, '▁to', '▁day', '.');
  assert.equal(readScores(clear, vocab, words).text, 'call prea to day.');
  // written with other pieces, and a word of its own only: "a" after it is not swallowed
  assert.equal(readScores(heard('▁call', _, { '▁pre': -0.1, '▁p': -2 }, { a: -0.3, r: -2 }, { [_]: 0, i: -2 }, { [_]: 0, ya: -2 }, '▁a', '▁day'), vocab, words).text, 'call Priya a day');
  assert.equal(readScores(heard('▁call', _, { '▁pre': -0.1, '▁pri': -2.5 }, { a: -0.3, ya: -1.5 }, "'", 's', '▁day', '.'), vocab, words).text, "call Priya's day.");
  // Chinese: another character with the same sound
  assert.equal(readScores(heard({ 桥: -0.2, 乔: -2 }, _, '布', '斯'), vocab, [{ word: '乔布斯', says: [] }]).text, '乔布斯');
  assert.equal(readScores(heard('▁call'), vocab, [{ word: 'ωμ', says: [] }]).text, 'call', 'a word it has no letters for');
  assert.equal(readScores(heard(_), vocab, words).text, '');
});

// ---- My words: the list ----------------------------------------------------------------------
test('My words are read from plain lines, and put right in any text', () => {
  assert.deepEqual(readLine('Siobhan = shivawn, chiffon'), { word: 'Siobhan', says: ['shivawn', 'chiffon'] });
  for (const l of ['', '  ', '# a note', '= x']) assert.equal(readLine(l), null, l);
  const words = [{ word: 'Siobhan', says: ['shivawn', 'she won'] }, { word: 'CanUEven', says: ['can you even'] }, { word: '乔布斯', says: ['桥布斯'] }, { word: 'C$1', says: ['see dollar'] }];
  assert.equal(putRight('Ask Shivawn, or shivawns, if can you  even start.', words), 'Ask Siobhan, or shivawns, if CanUEven start.');
  assert.equal(putRight('She won.', words), 'Siobhan.');
  assert.equal(putRight('she wondered', words), 'she wondered');
  assert.equal(putRight('打电话给桥布斯吧', words), '打电话给乔布斯吧');
  assert.equal(putRight('see dollar', words), 'C$1');
  assert.equal(putRight('can you even hear', [{ word: 'Kan Yu', says: ['can you'] }, ...words]), 'CanUEven hear', 'the longest first');
  // other alphabets: whole words there, too
  assert.equal(putRight('квартира, Банан и план, ира', [{ word: 'Ира', says: [] }, { word: 'Аня', says: ['ан'] }]), 'квартира, Банан и план, Ира');
  assert.equal(putRight('Καλημέρα', [{ word: 'Μέρα', says: [] }]), 'Καλημέρα');
  assert.equal(putRight('रामायण', [{ word: 'राम', says: ['रा'] }]), 'रामायण');
  assert.equal(putRight(undefined, words), '');
});

test('My words can be added, put right, removed one by one or all at once, and stay in one plain file', () => {
  const ctx = { folder: path.join(tmp, 'words') }, post = (body) => speech.pc['POST words'](ctx, { body });
  assert.deepEqual(speech.pc['GET words'](ctx).words, []);
  post({ add: ' Priya ' }); post({ add: 'Siobhan', heard: 'shivawn; chiffon' });
  post({ add: 'priya', heard: 'prayer' });
  assert.equal(fs.readFileSync(path.join(ctx.folder, 'my-words.txt'), 'utf8'), 'priya = prayer\nSiobhan = shivawn, chiffon\n');
  for (const bad of [{ add: '' }, { add: '?!' }, { add: 'x'.repeat(41) }, { add: 'Al', heard: 'a' }, { add: '德', heard: '的' }, { add: 'Аня', heard: 'ан' }, { add: 'x', heard: 'aaa,bbb,ccc,ddd,eee,fff' }, { add: '#x' }, {}, null]) assert.throws(() => post(bad), (e) => e.status === 400, JSON.stringify(bad));
  post({ add: 'Siobhan', heard: 'Chiffon, chevron' });
  assert.deepEqual(readWords(ctx.folder)[1].says, ['shivawn', 'chiffon', 'chevron'], 'what it had stays');
  assert.equal(post({ add: 'a\nb = c' }).words.at(-1).word, 'a b c', 'one line stays one line');
  assert.deepEqual(post({ remove: 'priya' }).words.map((w) => w.word), ['Siobhan', 'a b c']);
  // a window that is behind takes away what it showed, not a word added since
  assert.deepEqual(post({ removeAll: true, words: ['Siobhan'] }).words.map((w) => w.word), ['a b c']);
  assert.deepEqual(post({ removeAll: true }).words, []);
  assert.equal(fs.existsSync(path.join(ctx.folder, 'my-words.txt')), false, 'nothing is left of it');
  for (let i = 0; i < MOST_WORDS; i++) post({ add: `word${i}` });
  assert.throws(() => post({ add: 'one more' }), /room for 200/);
  assert.equal(readWords(ctx.folder).length, MOST_WORDS);
});

test('My words: a file that is there and cannot be read is said, never written over, and stops no question', (t) => {
  const ctx = { folder: path.join(tmp, 'words-held') }, file = path.join(ctx.folder, 'my-words.txt'), post = (body) => speech.pc['POST words'](ctx, { body }), all = 'Priya = prayer\nZed\n';
  fs.mkdirSync(ctx.folder); fs.writeFileSync(file, all);
  const free = held(t, file), closed = (e) => e.status === 500 && /cannot be opened: .*my-words\.txt\. Close other programs that use it, then try again\.$/.test(e.message);
  assert.throws(() => speech.pc['GET words'](ctx), closed); assert.throws(() => post({ add: 'Nova' }), closed);
  assert.match(speech.held(ctx).en, /cannot be read/); assert.deepEqual(feature.wordsToHear(ctx.folder), [], 'a question goes on without them');
  free(); assert.equal(fs.readFileSync(file, 'utf8'), all);
  const soon = held(t, file, { times: 2, code: 'EBUSY' }); assert.deepEqual(post({ add: 'Nova' }).words.map((w) => w.word), ['Priya', 'Zed', 'Nova'], 'busy for a moment only'); soon();
  assert.deepEqual(feature.wordsToHear(ctx.folder).map((w) => w.word), ['Priya', 'Zed', 'Nova']);
});
test('My words: a file from a Windows editor is read, a damaged one is left alone, and what a person wrote in it stays', () => {
  const ctx = { folder: path.join(tmp, 'words-kinds') }, file = path.join(ctx.folder, 'my-words.txt'), post = (body) => speech.pc['POST words'](ctx, { body }), text = () => fs.readFileSync(file, 'utf8');
  fs.mkdirSync(ctx.folder); fs.writeFileSync(file, utf16('Priya = prayer\r\n周小川\r\n'));
  post({ add: 'Nova' }); assert.equal(text(), 'Priya = prayer\n周小川\nNova\n');
  fs.writeFileSync(file, 'Priya\n\0\0\0\0'); assert.throws(() => post({ add: 'Nova' }), /is damaged: .* Nothing was changed/); assert.equal(text(), 'Priya\n\0\0\0\0');
  fs.writeFileSync(file, Buffer.alloc(30)); assert.deepEqual(post({ add: 'Nova' }).words, [{ word: 'Nova', says: [] }], 'zero bytes only: there is nothing to lose');
  fs.writeFileSync(file, `# my family\n${Array.from({ length: MOST_WORDS + 2 }, (_, i) => `word${i}`).join('\n')}\n`);
  post({ remove: 'word0' }); assert.match(text(), /^# my family\nword1\n/); assert.match(text(), new RegExp(`\nword${MOST_WORDS + 1}\n$`), 'more than fit were not thrown away');
  post({ removeAll: true }); assert.equal(fs.existsSync(file), false);
});
test('My words: a full disk is said in plain words, and nothing half-written stays', (t) => {
  const ctx = { folder: path.join(tmp, 'words-full') }, post = (body) => speech.pc['POST words'](ctx, { body });
  post({ add: 'Priya' }); const free = fullDisk(t);
  assert.throws(() => post({ add: 'Zed' }), { status: 500, message: 'The disk is full. Free some space, then try again.' }); free();
  assert.deepEqual(fs.readdirSync(ctx.folder), ['my-words.txt']); assert.deepEqual(readWords(ctx.folder).map((w) => w.word), ['Priya']);
});

// ---- listening along --------------------------------------------------------------------------
const ID = 'a'.repeat(24), OTHER = 'b'.repeat(24);
test('a recording comes in pieces: each counts once, a gap or an unknown one is refused, and nothing stays after it', async () => {
  const seen = [];
  const l = makeListening({ most: 32000 * 5, hear: async (pcm) => { seen.push(pcm.length); return { text: 'so far', whole: 'So far.', until: 0.5 }; } });
  const all = sound(2);
  assert.equal((await l.more(ID, 0, all.subarray(0, 32000))).got, 32000);
  assert.deepEqual(await l.more(ID, 16000, all.subarray(16000, 48000)), { got: 48000, text: 'so far', pause: 1, quiet: 0 }, 'a piece sent twice');
  assert.equal((await l.more(ID, 60000, all.subarray(60000))).got, 0, 'something is missing before it');
  assert.equal((await l.more(OTHER, 100, all)).got, 0, 'the beginning is not here');
  assert.deepEqual(seen, [32000, 48000]);
  assert.deepEqual((await l.take(ID, 48000, all.subarray(48000))).pcm, all);
  assert.equal(l.size, 0);
  assert.equal(await l.take(ID, 0, all), null, 'asked once only');
  assert.equal((await l.more(ID, 0, all)).over, true, 'a late piece does not open it again');
  assert.equal(l.size, 0);
  await assert.rejects(l.more(OTHER, 0, Buffer.alloc(32000 * 6)), (e) => e.status === 413);
  assert.equal(l.size, 0);
});

test('a recording is forgotten when the phone goes quiet, when it is called off, and when too many are open', async () => {
  const l = makeListening({ most: 1e6, idleMs: 40, hear: async () => null });
  await l.more(ID, 0, sound(1));
  assert.equal(l.size, 1);
  await sleep(90);
  assert.equal(l.size, 0);
  let answer; const slow = makeListening({ most: 1e6, hear: () => new Promise((r) => { answer = r; }) });
  const waiting = slow.more(ID, 0, sound(1));
  await sleep(5); slow.drop(ID); answer({ text: 'secret', whole: 'secret', until: 1 });
  assert.deepEqual(await waiting, { got: 0, text: '', pause: 0, over: true }, 'called off while it was read');
  const many = makeListening({ most: 1e6, hear: async () => null });
  for (let i = 0; i < 9; i++) await many.more(String(i).repeat(24), 0, sound(1));
  assert.equal(many.size, 4);
  many.clear(); assert.equal(many.size, 0);
});

test('at the tap the text is ready when only quiet came after the last look, and the sound is read again when not', async () => {
  const hears = (until) => makeListening({ most: 1e6, hear: async () => ({ text: 'what time is it', whole: 'What time is it?', until }) });
  const take = async (until, rest) => { const l = hears(until), first = sound(2, 0.5); await l.more(ID, 0, first); return (await l.take(ID, first.length, rest)).text; };
  assert.equal(await take(2, Buffer.alloc(16000)), 'What time is it?');
  assert.equal(await take(2, Buffer.alloc(0)), 'What time is it?');
  assert.equal(await take(2, sound(0.5)), '', 'more was said');
  assert.equal(await take(2.4, Buffer.alloc(16000)), '', 'the last look ended in the middle of a word');
  const soft = sound(0.5); for (let i = 0; i < soft.length; i += 2) soft.writeInt16LE(Math.round(soft.readInt16LE(i) / 11), i);
  assert.equal(await take(2, soft), '', 'more was said, softly');
  const l = hears(2); assert.equal((await l.take(ID, 0, sound(1))).text, '', 'never looked at');
  // the tap comes while a look is under way that heard all of it
  let answer; const slow = makeListening({ most: 1e6, hear: () => new Promise((r) => { answer = r; }) });
  const more = slow.more(ID, 0, sound(2, 0.5)); await sleep(5);
  const taken = slow.take(ID, 80000, Buffer.alloc(3200)); answer({ text: 'yes', whole: 'Yes.', until: 2 });
  assert.equal((await taken).text, 'Yes.'); await more; assert.equal(slow.size, 0);
});

test('how long it has been quiet is told next to how long no word was said', async () => {
  const l = makeListening({ most: 1e6, hear: async () => ({ text: 'a', whole: 'A', until: 1 }) });
  const humming = await l.more(ID, 0, sound(3));
  assert.ok(humming.pause === 2 && humming.quiet < 0.3, JSON.stringify(humming));
  const quiet = await l.more(OTHER, 0, sound(1, 2));
  assert.ok(quiet.quiet > 1.8, JSON.stringify(quiet));
});

test('the first guess at half a word is not shown until there is a second word or a pause', () => {
  for (const t of ['我', 'All', "I'd", 'What的']) { assert.equal(steady(t, 0.1), false, t); assert.equal(steady(t, 0.6), true, t); }
  for (const t of ['我的', 'What is', 'Où est']) assert.equal(steady(t, 0), true, t);
});

test('the person has finished after a pause, later when the sentence is not', () => {
  for (const t of ['What time is it', 'What time is it?', 'Help', '现在几点', '给我讲个故事。']) { assert.equal(finished(t, 2.1), true, t); assert.equal(finished(t, 1.8), false, t); }
  for (const t of ['What is the', 'Remind me to...', 'Where is', '我想', '帮我把', 'and um,']) { assert.equal(finished(t, 2.1), false, t); assert.equal(finished(t, 3.6), true, t); }
  // "uuuh", humming, or a noisy place: no word, and not quiet either
  assert.equal(finished('Tell me a story', 2.1, 0), false); assert.equal(finished('Tell me a story', 4.1, 0), true);
  for (const t of ['Hello.', 'So', 'Um', 'Okay...', '你好']) assert.equal(finished(t, 20), false, `${t} alone is never sent by itself`);
  for (const t of ['', '...', undefined]) assert.equal(finished(t, 20), false);
  assert.equal(soFar('What time.'), 'What time'); assert.equal(soFar('几点。'), '几点'); assert.equal(soFar('Is it?'), 'Is it?');
});

/** The page's side, with a computer that is a function. */
async function livePage(answer, pieces = 4, first = () => ({ got: 0 })) {
  const posts = [], said = [], asked = [];
  const live = makeLive({ gapMs: 5, onHeard: (r) => said.push(r), post: async (route, body) => {
    if (!body.length && route.startsWith('hear?')) { asked.push(route); return first(); }          // before any sound: does the computer listen along?
    posts.push({ route, body: Buffer.from(body) }); return answer(posts.length, new URLSearchParams(route.split('?')[1]), body); } });
  live.start();
  const all = sound(1);
  for (let i = 0; i < pieces; i++) { live.sound(new Uint8Array(all.subarray((i * all.length) / pieces, ((i + 1) * all.length) / pieces))); await sleep(25); }
  return { live, posts, said, all, asked };
}
test('page: the sound is sent as it comes, and at the end only what is missing', async () => {
  let have = 0;
  const { live, posts, said, all } = await livePage((n, q, body) => { assert.equal(Number(q.get('from')), have); have += body.length; return { got: have, text: `${n}` }; });
  live.sound(new Uint8Array([1, 2, 3, 4]));
  const { query, rest, whole } = live.stop();
  assert.ok(posts.length >= 2 && said.length === posts.length);
  assert.match(query, new RegExp(`^id=[0-9a-f]{24}&from=${have}$`));
  assert.deepEqual([...rest], [...all.subarray(have), 1, 2, 3, 4]);
  assert.equal(whole.length, all.length + 4);
  const n = posts.length; await sleep(30); assert.equal(posts.length, n, 'nothing is sent after the end');
});
test('page: when the computer does not listen along or cannot be reached, the display is told that a pause sends nothing, and the question goes whole', async () => {
  const off = await livePage(() => assert.fail(), 4, () => ({ off: true }));
  const gone = await livePage(() => assert.fail(), 8, () => { throw new Error('no'); });
  assert.equal(off.asked.length, 1, 'asked once');
  assert.deepEqual([off.posts, gone.posts], [[], []], 'and no sound was sent');
  const lost = await livePage(() => { throw new Error('no'); }, 8);
  const restarted = await livePage((n) => ({ got: n === 1 ? 8000 : 0, text: '' }), 2);
  for (const { said } of [off, gone, lost]) assert.deepEqual(said, [{ text: '', auto: false }]);
  for (const { live, all } of [off, gone, lost, restarted]) {
    const { query, rest } = live.stop();
    assert.equal(query, ''); assert.deepEqual(Buffer.from(rest), all);
  }
});
test('page: after a moment without a connection, and after the computer threw the recording away, it goes on listening along', async () => {
  const back = await livePage((n, q, b) => { if (n < 4) throw new Error('no'); return { got: Number(q.get('from')) + b.length, text: 'back' }; }, 12);
  assert.equal(back.said.at(-1).text, 'back'); back.live.stop();
  const ids = new Set();
  const saved = await livePage((n, q, b) => { ids.add(q.get('id')); return n === 2 ? { over: true } : { got: Number(q.get('from')) + b.length, text: `${n}` }; }, 8);
  assert.equal(saved.asked.length, 2, 'asked again before the whole of it is sent');
  assert.equal(ids.size, 2, 'a new recording for the computer, once');
  assert.equal(new URLSearchParams(saved.posts[2].route.split('?')[1]).get('from'), '0', 'from the beginning');
  assert.match(saved.live.stop().query, new RegExp([...ids][1]));
});
test('page: "the person has finished" does not count when they went on speaking meanwhile', async () => {
  for (const [more, done] of [[sound(0.3), false], [Buffer.alloc(9600), true]]) {
    const said = []; let answer;
    const live = makeLive({ gapMs: 5, onHeard: (r) => said.push(r), post: (route, body) => (body.length ? new Promise((r) => { answer = r; }) : Promise.resolve({ got: 0 })) });
    live.start(); live.sound(new Uint8Array(sound(1))); await sleep(30);
    live.sound(new Uint8Array(more)); answer({ got: 32000, text: 'a b', auto: true, done: true }); await sleep(5);
    assert.equal(Boolean(said[0].done), done); live.stop();
  }
});
test('page: a recording that is called off is forgotten on the computer too', async () => {
  const { live, posts } = await livePage((n, q, b) => ({ got: Number(q.get('from')) + b.length, text: '' }));
  live.drop(); await sleep(5);
  assert.match(posts.at(-1).route, /^hear\/forget\?id=[0-9a-f]{24}$/);
  assert.equal(posts.at(-1).body.length, 0);
});

// ---- the real bridge --------------------------------------------------------------------------
const KEY = 'test-key-0123456789abcdefghijklmn';
const lm = http.createServer((req, res) => {
  let body = ''; req.on('data', (d) => { body += d; });
  req.on('end', () => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/v1/models') return res.end(JSON.stringify({ models: [{ type: 'llm', key: 'google/gemma-3-1b', loaded_instances: [{ id: 'google/gemma-3-1b' }] }] }));
    res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Hi.' } }] }));
  });
});
await new Promise((r) => lm.listen(0, '127.0.0.1', r));
const started = [];
async function bridge(env = {}, { model = true, whisper = false } = {}) {
  const port = await freePort(), dir = path.join(tmp, String(port)), looks = path.join(dir, 'looks');
  fs.mkdirSync(path.join(dir, 'models', 'sensevoice-small'), { recursive: true });
  if (model) for (const f of FILES) fs.writeFileSync(path.join(dir, 'models', 'sensevoice-small', f.name), f.text);
  if (whisper) { const old = path.join(dir, 'models', 'Xenova', 'whisper-base', 'onnx'); fs.mkdirSync(old, { recursive: true }); fs.writeFileSync(path.join(old, 'decoder_model_merged_quantized.onnx'), 'x'); }
  if (env.FAKE_SPEECH_DAMAGED) fs.writeFileSync(path.join(dir, 'models', 'sensevoice-small', FILES[1].name), 'A'.repeat(FILES[1].bytes));
  if (env.FAKE_SPEECH_MUTE) fs.writeFileSync(path.join(dir, 'models', 'sensevoice-small', FILES[1].name), 'a made-up mute!');
  const hook = (name) => ['--import', pathToFileURL(path.join(here, 'fixtures', name)).href];
  const child = spawn(process.execPath, [...hook('fake-speech-hook.mjs'), ...hook('fake-transformers-hook.mjs'), path.join(here, '..', 'server.mjs')], {
    env: cleanEnv({ SETTINGS_FILE: path.join(dir, '.env'), DATA_DIR: dir, HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${lm.address().port}/v1`,
      BETTER_HEARING: '1', FAKE_SPEECH_FROM: FROM, FAKE_SPEECH_LOG: looks, ...env }),
  });
  const b = { port, dir, log: '', looks: () => { try { return fs.readFileSync(looks, 'utf8').trim().split('\n'); } catch { return []; } } };
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { b.log += d; });
  started.push(child);
  b.call = async (method, route, body, headers = {}) => {
    const r = await fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, { method, body: body && !Buffer.isBuffer(body) ? JSON.stringify(body) : body, headers: body && !Buffer.isBuffer(body) ? { 'Content-Type': 'application/json', ...headers } : headers });
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, text, json };
  };
  for (let i = 0; i < 150; i++) { if (/Privacy:/.test(b.log)) return b; await sleep(50); }
  throw new Error(`the bridge did not start:\n${b.log}`);
}
after(() => { for (const c of started) c.kill(); files.close(); files.closeAllConnections(); lm.close(); lm.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('bridge: the words come back while the person speaks, the text is ready at the tap, and no word reaches the log', async () => {
  const b = await bridge({ FAKE_SPEECH: 'what is the secret' });
  const h = (await b.call('GET', 'health')).json.stt;
  assert.deepEqual([h.ok, h.model, h.sendAfterPause], [true, 'SenseVoice Small', false], JSON.stringify(h));
  const all = sound(2, 2), texts = [];
  let sent = 0;
  for (const to of [32000, 64000, 112000]) {
    const r = (await b.call('POST', `hear?id=${ID}&from=${sent}`, all.subarray(sent, to))).json;
    assert.equal(r.done, undefined, 'never sent by itself unless that was chosen');
    sent = r.got; texts.push(r.text); await sleep(60);
  }
  assert.deepEqual(texts, ['what is', 'what is the secret', 'what is the secret']);
  const looks = b.looks().length;
  const r = (await b.call('POST', `ask-audio?id=${ID}&from=${sent}`, all.subarray(sent))).json;
  assert.deepEqual(r, { heard: 'what is the secret', reply: 'Hi.' });
  assert.equal(b.looks().length, looks, 'nothing had to be read again');
  assert.deepEqual((await b.call('POST', `ask-audio?id=${ID}&from=${sent}`, all.subarray(sent))).json, { resend: true }, 'it is gone from memory');
  assert.equal((await b.call('POST', 'ask-audio', all)).json.heard, 'what is the secret', 'sent whole, as before');
  assert.doesNotMatch(b.log, /secret/);
  for (const bad of ['hear?id=x&from=0', `hear?id=${OTHER}&from=-1`, `hear?id=${OTHER}&from=x`, 'hear', `ask-audio?id=${OTHER}&from=NaN`, `ask-audio?id=${OTHER}&from=-5`]) assert.equal((await b.call('POST', bad, all)).status, 400, bad);
  assert.equal((await b.call('POST', `hear?id=${OTHER}&from=0`, Buffer.alloc(32000 * 32))).status, 413);
});

test('bridge: a question called off while the computer was still looking at the sound is not asked', async () => {
  const b = await bridge({ FAKE_SPEECH: 'what is the secret', FAKE_SPEECH_SLOW: '1500' });
  const all = sound(2), before = b.looks().length;
  const look = b.call('POST', `hear?id=${ID}&from=0`, all.subarray(0, 64000)).catch(() => {});
  await sleep(300);
  const stop = new AbortController();
  const asking = fetch(`http://127.0.0.1:${b.port}/k/${KEY}/ask-audio?id=${ID}&from=64000&stream=live`, { method: 'POST', body: all.subarray(64000), signal: stop.signal }).then((r) => r.text()).catch(() => {});
  await sleep(300); stop.abort(); await asking; await look;
  await sleep(4000);
  assert.ok(b.looks().length > before, 'it was listened to');
  assert.doesNotMatch(b.log, /gemma-3-1b ->/, 'and nothing was asked of the model');
});

test('bridge: with "send when I stop speaking" the pause is told, and My words are used', async () => {
  const b = await bridge({ FAKE_SPEECH: 'call shivawn', SEND_AFTER_PAUSE: '1' });
  assert.equal((await b.call('GET', 'health')).json.stt.sendAfterPause, true);
  assert.equal((await b.call('POST', 'pc/words', { add: 'Siobhan', heard: 'shivawn' })).status, 200);
  const all = sound(1, 3);
  const first = (await b.call('POST', `hear?id=${ID}&from=0`, all.subarray(0, 48000))).json;
  assert.deepEqual(first, { got: 48000, text: 'call Siobhan', auto: true });
  await sleep(60);
  assert.deepEqual((await b.call('POST', `hear?id=${ID}&from=48000`, all.subarray(48000))).json, { got: 128000, text: 'call Siobhan', auto: true, done: true });
  assert.deepEqual((await b.call('POST', `hear/forget?id=${ID}`, Buffer.alloc(0))).json, {});
  assert.deepEqual((await b.call('POST', `ask-audio?id=${ID}&from=128000`, Buffer.alloc(0))).json, { resend: true });
  // another web page, and another device, cannot see or change the words
  assert.equal((await b.call('POST', 'pc/words', { removeAll: true }, { Origin: 'http://evil.example' })).status, 403);
  // the setting is on the Settings screen
  assert.equal((await b.call('GET', 'settings')).json.sendAfterPause, true);
  assert.equal((await b.call('POST', 'settings', { sendAfterPause: false })).json.sendAfterPause, false);
  assert.doesNotMatch(fs.readFileSync(path.join(b.dir, '.env'), 'utf8'), /SEND_AFTER_PAUSE/);
});

test('bridge: saving a setting or "New conversation" throws away a recording under way, and the display learns of the setting at once', async () => {
  const b = await bridge();
  const all = sound(1);
  for (const [route, body] of [['settings', { sendAfterPause: true }], ['reset', {}]]) {
    const id = crypto.randomBytes(12).toString('hex');
    assert.equal((await b.call('POST', `hear?id=${id}&from=0`, all)).json.got, all.length);
    assert.equal((await b.call('POST', route, body)).status, 200);
    assert.deepEqual((await b.call('POST', `hear?id=${id}&from=${all.length}`, all)).json, { over: true }, route);
  }
  assert.equal((await b.call('POST', `hear?id=${ID}&from=0`, all)).json.auto, true);
});

test('bridge: a pause is promised only when it will send', async () => {
  const [german, server] = await Promise.all([bridge({ SEND_AFTER_PAUSE: '1', STT_LANGUAGE: 'de' }), bridge({ SEND_AFTER_PAUSE: '1', STT_CMD: 'x' })]);
  for (const b of [german, server]) {
    assert.equal((await b.call('GET', 'health')).json.stt.sendAfterPause, false);
    assert.deepEqual((await b.call('POST', `hear?id=${ID}&from=0`, sound(1))).json, { off: true });
  }
});

test('bridge: with Work IQ on, no sound is taken over an unencrypted connection', async () => {
  const b = await bridge({ WORK_IQ: '1' }), looks = b.looks().length;
  const wifi = (route, body) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: b.port, path: `/k/${KEY}/${route}`, method: 'POST', headers: { Host: `192.168.1.20:${b.port}` } }, (res) => { let t = ''; res.on('data', (d) => { t += d; }); res.on('end', () => resolve(JSON.parse(t))); });
    req.on('error', reject); req.end(body);
  });
  assert.deepEqual(await wifi(`hear?id=${ID}&from=0`, sound(1)), { off: true });
  assert.equal((await wifi('ask-audio', sound(1))).heard, '');
  assert.equal(b.looks().length, looks, 'nobody listened to it');
  const own = await b.call('POST', `hear?id=${OTHER}&from=0`, sound(1));
  assert.equal(own.json.got, 32000, 'on this computer itself it works');
});

test('bridge: the interpreter hears with the better model where that knows both languages, and with Whisper where it does not', async () => {
  const b = await bridge({ FAKE_SPEECH: 'what is' }), looks = b.looks().length;
  const zh = (await b.call('POST', 'do/interpret-hear?mine=en&them=zh', sound(1))).json;
  assert.deepEqual(zh, { heard: 'what is', side: 'me' });
  assert.equal(b.looks().length, looks + 1, 'one look says the words and the language');
  assert.equal((await b.call('POST', 'do/interpret-hear?mine=en&them=de', sound(1))).json.heard, 'hello', 'the stand-in for Whisper');
  assert.equal(b.looks().length, looks + 1);
});

const ready = async (b, what) => { for (let i = 0; i < 150; i++) { if (what((await b.call('GET', 'health')).json.stt)) return; await sleep(20); } assert.fail(`${JSON.stringify((await b.call('GET', 'health')).json.stt)}\n${b.log}`); };
test('bridge: without the choice in Settings nothing of the other model is fetched and no sound is taken early; chosen and taken back, it works both ways', async () => {
  const asked = files.asked.length, b = await bridge({ BETTER_HEARING: '', SEND_AFTER_PAUSE: '1' }, { model: false, whisper: true });
  assert.equal((await b.call('GET', 'settings')).json.betterHearing, false);
  const before = (await b.call('GET', 'health')).json.stt;
  assert.deepEqual([before.ok, before.model, before.sendAfterPause, before.note], [true, 'Xenova/whisper-base', false, undefined]);
  assert.deepEqual((await b.call('POST', `hear?id=${ID}&from=0`, Buffer.alloc(0))).json, { off: true });
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.equal(files.asked.length, asked, 'nothing was fetched');
  assert.equal((await b.call('POST', 'settings', { betterHearing: true })).json.betterHearing, true);
  await ready(b, (stt) => stt.ok && !stt.note);
  assert.ok(files.asked.length > asked);
  assert.deepEqual((await b.call('POST', `hear?id=${ID}&from=0`, Buffer.alloc(0))).json, { got: 0 }, 'asked first, it says yes');
  assert.equal((await b.call('POST', `hear?id=${OTHER}&from=0`, sound(1))).json.auto, true);
  await b.call('POST', 'settings', { betterHearing: false });
  const looks = b.looks().length;
  assert.deepEqual((await b.call('POST', `hear?id=${ID}&from=0`, Buffer.alloc(0))).json, { off: true });
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.equal(b.looks().length, looks, 'the standard model hears again');
  assert.doesNotMatch(fs.readFileSync(path.join(b.dir, '.env'), 'utf8'), /BETTER_HEARING/);
});

test('bridge: once the other model is chosen and here, the standard one is let go, and is opened again only when needed', async () => {
  const log = path.join(tmp, 'opened.jsonl');
  const b = await bridge({ BETTER_HEARING: '', FAKE_ASR_LOG: log }, { model: false, whisper: true });
  const opened = () => fs.readFileSync(log, 'utf8').split('\n').filter((l) => l.includes('"call":"pipeline"')).length;
  const choose = async (betterHearing) => { await b.call('POST', 'settings', { betterHearing }); await ready(b, (stt) => stt.ok && !stt.note); };
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.equal(opened(), 1);
  await choose(true);
  for (let k = 0; k < 2; k++) assert.equal((await b.call('POST', 'do/interpret-hear?mine=en&them=de', sound(1))).json.heard, 'hello');
  assert.equal(opened(), 2, 'it was let go, and for German it is opened once and kept');
  await choose(false);
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.equal(opened(), 2, 'still there: it is the chosen one now');
  await choose(true);
  await choose(false);
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.equal(opened(), 3);
});

test('bridge: the standard model that is still being opened when the better one is here is not opened a second time', async () => {
  const log = path.join(tmp, 'opening.jsonl');
  const b = await bridge({ BETTER_HEARING: '', FAKE_ASR_LOG: log, FAKE_ASR_DELAY_MS: '1500' }, { model: true, whisper: true });
  const opened = () => fs.readFileSync(log, 'utf8').split('\n').filter((l) => l.includes('"call":"pipeline"')).length;
  const choose = (betterHearing) => b.call('POST', 'settings', { betterHearing });
  const better = async () => { await choose(true); await ready(b, (stt) => stt.ok && stt.model === 'SenseVoice Small'); };
  assert.equal(opened(), 1, 'at the start');
  await better();                                                         // let go
  await choose(false);
  const opening = b.call('GET', 'health');                                 // the screen's look opens it again: it takes a while
  for (let i = 0; i < 200 && opened() < 2; i++) await sleep(10);
  await better();
  assert.equal((await b.call('POST', 'do/interpret-hear?mine=en&them=de', sound(1))).json.heard, 'hello');
  await opening;
  assert.equal(opened(), 2);
});

test('bridge: a choice that is taken back stops its download, and can be made again', async () => {
  files.way = 'held';
  const b = await bridge({ BETTER_HEARING: '' }, { model: false, whisper: true });
  await b.call('POST', 'settings', { betterHearing: true });
  await ready(b, (stt) => /is being downloaded/.test(stt.note));
  await b.call('POST', 'settings', { betterHearing: false });
  for (let i = 0; i < 100 && !/was stopped/.test(b.log); i++) await sleep(30);
  assert.match(b.log, /The download of the speech model was stopped/); assert.doesNotMatch(b.log, /NOT READY/);
  assert.ok(FILES.some((f) => !fs.existsSync(path.join(b.dir, 'models', 'sensevoice-small', f.name))), 'not all of it is here');
  files.letGo();
  await b.call('POST', 'settings', { betterHearing: true });
  await ready(b, (stt) => stt.ok && !stt.note);
});

test('bridge: Whisper is told My words before an English question, and only then', async () => {
  const b = await bridge({ BETTER_HEARING: '', FAKE_ASR_LOG: path.join(tmp, 'told.jsonl') }), calls = () => fs.readFileSync(path.join(tmp, 'told.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((c) => c.call === 'generate');
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello'); assert.equal(calls().length, 0, 'no words: as before');
  for (const add of ['Priya', '杨幼萍', 'Siobhan', ...Array.from({ length: 30 }, (_, i) => `Name number ${i}`)]) await b.call('POST', 'pc/words', { add });
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello Priya');
  assert.match(calls()[0].told, /^ Priya, Siobhan, Name number 0,/); assert.ok(calls()[0].told.length <= 100, 'a long list is cut');
  await b.call('POST', 'settings', { language: 'zh' });
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello'); assert.equal(calls().length, 1);
});

test('bridge: a damaged model is downloaded again by itself', async () => {
  const b = await bridge({ FAKE_SPEECH_DAMAGED: '1' });
  for (let i = 0; i < 400 && !(await b.call('GET', 'health')).json.stt.ok; i++) await sleep(50);
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.match(b.log, /could not be opened[\s\S]*Downloading the speech model/);
});

test('bridge: a model that opens but hears nothing on this processor is fetched again, and the standard one hears meanwhile', async () => {
  assert.equal('a made-up mute!'.length, FILES[1].bytes, 'as big as the right one, as in real life');
  files.asked = []; files.way = 'held';
  const b = await bridge({ FAKE_SPEECH_MUTE: '1' }, { whisper: true });
  await ready(b, (stt) => /is being downloaded/.test(stt.note));
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  files.letGo();
  await ready(b, (stt) => stt.ok && stt.model === 'SenseVoice Small' && !stt.note);
  assert.deepEqual(files.asked, [`/${FILES[1].name}`], 'once, and only the file that is not the right one');
  const looks = b.looks().length;
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.ok(b.looks().length > looks, 'the better one hears');
});

test('bridge: the model of the version before stays when it cannot be opened this once, and nothing is downloaded', async () => {
  files.asked = []; files.way = 'refused';
  const b = await bridge({ FAKE_SPEECH_MUTE: '1', FAKE_SPEECH_NO_ROOM: '1' }), file = path.join(b.dir, 'models', 'sensevoice-small', FILES[1].name);
  for (let i = 0; i < 200 && !/could not be opened/.test(b.log); i++) await sleep(50);
  assert.match(b.log, /could not be opened/);
  await sleep(300); files.way = '';
  assert.equal(fs.readFileSync(file, 'utf8'), 'a made-up mute!');
  assert.deepEqual(files.asked, []);
  // only when it was silent is it taken away; a damaged file always is
  assert.equal(await removeDamaged(path.dirname(file), tiny), false);
  assert.equal(await removeDamaged(path.dirname(file), tiny, { silent: true }), true);
  assert.deepEqual(fs.readdirSync(path.dirname(file)), [FILES[0].name]);
});

test('bridge: the model is downloaded once; meanwhile the status says so, or the standard model does the work', async () => {
  files.way = 'held';
  const [fresh, older] = await Promise.all([bridge({}, { model: false }), bridge({}, { model: false, whisper: true })]);
  const h = (await fresh.call('GET', 'health')).json.stt;
  assert.deepEqual([h.ok, h.loading], [false, true]);
  assert.match(h.error, /Getting the speech model ready \(a one-time download of about 243 MB/);
  const told = (await fresh.call('POST', 'ask-audio', sound(1))).json;
  assert.match(told.error, /^Getting the speech model ready/, 'told at once'); assert.equal(told.soon, true, 'marked as on its way, so that Home is not told of a failure');
  assert.deepEqual((await fresh.call('POST', `hear?id=${ID}&from=0`, sound(1))).json, { off: true }, 'nobody waits for a download while speaking');
  const o = (await older.call('GET', 'health')).json.stt;
  assert.equal(o.ok, true, JSON.stringify(o));
  assert.match(o.note, /is being downloaded \(once, about 243 MB.*Until it is here, the standard one is used/);
  assert.equal((await older.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.deepEqual(older.looks(), [], 'the standard model heard it');
  files.letGo();
  for (const b of [fresh, older]) for (let i = 0; i < 100 && !/Speech-to-text: ready/.test(b.log); i++) await sleep(50);
  assert.equal((await older.call('GET', 'health')).json.stt.note, undefined);
  assert.equal((await older.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.ok(older.looks().length >= 2, 'the new model heard it');
});

test('bridge: a network that said no is not asked again for a question, only when "Hears better" is chosen anew', async () => {
  files.way = 'refused';
  const [b, older] = await Promise.all([bridge({}, { model: false }), bridge({}, { model: false, whisper: true })]);
  for (const x of [b, older]) for (let i = 0; i < 100 && !/NOT READY/.test(x.log); i++) await sleep(20);
  const asked = files.asked.length;
  for (let i = 0; i < 2; i++) assert.match((await b.call('POST', 'ask-audio', sound(1))).json.error, /the download was refused .*Once it is allowed, press Try again in Settings, under Hearing\./);
  assert.equal((await older.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  await b.call('POST', 'settings', { sendAfterPause: true });
  assert.equal(files.asked.length, asked, 'neither a question nor another setting asks that network again');
  files.way = '';
  for (const betterHearing of [false, true]) await older.call('POST', 'settings', { betterHearing });
  for (let i = 0; i < 100 && !/Speech-to-text: ready/.test(older.log); i++) await sleep(50);
  assert.equal((await older.call('GET', 'health')).json.stt.note, undefined, 'chosen anew, it is fetched');
});
test('bridge: "Set it up for me" switches it on, saves it and fetches it with one press, and "Try again" asks a network that said no once more', async () => {
  const b = await bridge({ BETTER_HEARING: '' }, { model: false, whisper: true });
  const better = async () => { const s = (await b.call('GET', 'settings')).json; return [s.betterHearing, s.better]; };
  files.asked = [];
  assert.deepEqual(await better(), [false, { name: 'SenseVoice Small', here: false }]);
  await b.call('POST', 'settings', { chinese: 'traditional' });
  assert.deepEqual(files.asked, [], 'nothing is fetched without the press');
  files.way = 'refused';
  const said = (await b.call('POST', 'settings', { setUpHearing: true })).json;
  assert.deepEqual([said.betterHearing, said.chinese], [true, 'traditional'], 'the rest stays as it was');
  assert.match(fs.readFileSync(path.join(b.dir, '.env'), 'utf8'), /^BETTER_HEARING=1$/m);
  await ready(b, (stt) => stt.failed);
  assert.equal(files.asked.length, 1);
  assert.match((await b.call('GET', 'health')).json.stt.note, /refused .*press Try again in Settings, under Hearing/);
  await b.call('POST', 'settings', { betterHearing: true });
  assert.equal(files.asked.length, 1, 'an ordinary Save is no press');
  files.way = '';
  await b.call('POST', 'settings', { setUpHearing: true });
  await ready(b, (stt) => stt.ok && !stt.note);
  assert.equal((await b.call('GET', 'health')).json.stt.failed, undefined);
  assert.deepEqual(await better(), [true, { name: 'SenseVoice Small', here: true }]);
});
test('bridge: after a download that failed a question is told why, not that it is on its way; what does arrive is said', async () => {
  files.way = 'cut';
  const b = await bridge({}, { model: false });
  for (let i = 0; i < 100 && !/NOT READY/.test(b.log); i++) await sleep(20);
  files.way = 'silent';                                                   // asked again, and nobody answers
  const asked = files.asked.length;
  assert.match((await b.call('POST', 'ask-audio', sound(1))).json.error, /^The speech model \(about 243 MB\) is downloaded once from huggingface\.co, and that did not work/);
  assert.equal(files.asked.length, asked + 1, 'the question did try again');
  files.way = 'held';
  files.begin();                                                          // now the first bytes come
  for (let i = 0; i < 100 && !files.held.length; i++) await sleep(20);
  assert.match((await b.call('POST', 'ask-audio', sound(1))).json.error, /^Getting the speech model ready/);
  files.letGo();
  for (let i = 0; i < 100 && !/Speech-to-text: ready/.test(b.log); i++) await sleep(50);
  assert.equal((await b.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
});
test('bridge: a download that is refused is said in plain words, and a missing part too', async () => {
  files.way = 'refused';
  const [refused, older, missing] = await Promise.all([bridge({}, { model: false }), bridge({}, { model: false, whisper: true }), bridge({ FAKE_SPEECH_MISSING: '1' })]);
  for (let i = 0; i < 100 && !/NOT READY/.test(refused.log); i++) await sleep(20);
  assert.match((await refused.call('GET', 'health')).json.stt.error, /^The speech model \(about 243 MB\) is downloaded once from huggingface\.co, and that did not work: the download was refused \(a company network may block it\)/);
  const asked = files.asked.length;
  await refused.call('GET', 'health');
  assert.equal(files.asked.length, asked, 'not tried at every look');
  const o = (await older.call('GET', 'health')).json.stt;
  assert.equal(o.ok, true, JSON.stringify(o)); assert.match(o.note, /^The standard speech model is used\. .*refused/);
  assert.equal((await older.call('POST', 'ask-audio', sound(1))).json.heard, 'hello');
  assert.match((await missing.call('GET', 'health')).json.stt.error, /^The speech-to-text part of CanUEven is missing/);
  files.way = '';
});
