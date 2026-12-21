// "My words": names and words the glasses should hear correctly, from the screen My things. The
// speech-to-text looks for them in every question (speech.mjs, server.mjs). They are kept as plain
// text, one on each line, in the folder for what the person asks to keep:
//
//   Priya
//   Siobhan = shivawn, chiffon
//
// What follows "=" is what was heard instead, for a word that is not written as it sounds.
import fs from 'node:fs';
import path from 'node:path';

export const MOST_WORDS = 200, LONGEST_WORD = 40;
const FILE = 'my-words.txt';

const tidy = (v) => String(v ?? '').replace(/[\p{C}=,;\n\r]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** One line of the file: { word, says }, or null. */
export function readLine(line) {
  const [word, ...says] = String(line).split(/[=,]/).map(tidy);
  return word && !word.startsWith('#') ? { word, says: says.filter(Boolean) } : null;
}
const written = ({ word, says }) => `${word}${says.length ? ` = ${says.join(', ')}` : ''}`;

export function readWords(folder) {
  try {
    return fs.readFileSync(path.join(folder, FILE), 'utf8').replace(/^\ufeff/, '').split(/\r?\n/).map(readLine).filter(Boolean).slice(0, MOST_WORDS);
  } catch { return []; }                                                  // no file: no words yet
}
function saveWords(folder, words) {
  const file = path.join(folder, FILE);
  if (!words.length) { fs.rmSync(file, { force: true }); return; }
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(`${file}.new`, words.map(written).join('\n') + '\n', { mode: 0o600 });
  fs.renameSync(`${file}.new`, file);
}

const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const edge = (ch) => (/[\p{Script=Latin}\p{N}]/u.test(ch) ? ['(?<![\\p{L}\\p{N}])', '(?![\\p{L}\\p{N}])'] : ['', '']);
/** The text with each word written the person's way: "canueven" and "can you even" as CanUEven. */
export function putRight(text, words) {
  let out = String(text ?? '');
  for (const { word, says } of words) {
    for (const heard of [word, ...says]) {
      out = out.replace(new RegExp(`${edge(heard[0])[0]}${escaped(heard)}${edge(heard.at(-1))[1]}`, 'giu'), () => word);
    }
  }
  return out;
}

const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const view = (folder) => ({ words: readWords(folder), most: MOST_WORDS });

export default {
  name: 'speech',
  pc: {
    'GET words': (ctx) => view(ctx.folder),
    /** { add: 'Priya', heard: 'prayer' }, { remove: 'Priya' } or { removeAll: true } */
    'POST words'(ctx, { body }) {
      let words = readWords(ctx.folder);
      if (body?.removeAll === true) words = [];
      else if (body?.remove !== undefined) words = words.filter((w) => w.word !== String(body.remove));
      else {
        const word = tidy(body?.add);
        const says = String(body?.heard ?? '').split(/[,;]/).map(tidy).filter((s) => s && !same(s, word));
        if (!/[\p{L}\p{N}]/u.test(word)) fail('Type a name or a word first.');
        if ([word, ...says].some((s) => s.length > LONGEST_WORD)) fail(`Keep it under ${LONGEST_WORD} characters: a name or a word, not a sentence.`);
        // one letter or a stray "a" would be replaced all over every question
        const short = says.find((s) => !/[\p{L}\p{N}]/u.test(s) || (/^[\p{Script=Latin}\p{N}]+$/u.test(s) && s.length < 3));
        if (short) fail(`"${short}" is too short to put right: it would be changed in other questions too.`);
        if (word.startsWith('#')) fail('A word cannot start with #.');
        const at = words.findIndex((w) => same(w.word, word));
        if (at >= 0) words[at] = { word, says: says.length ? says : words[at].says };
        else if (words.length >= MOST_WORDS) fail(`There is room for ${MOST_WORDS} words. Remove one you no longer need first.`);
        else words.push({ word, says });
      }
      saveWords(ctx.folder, words);
      return view(ctx.folder);
    },
  },
};
