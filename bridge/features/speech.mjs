// "My words": names and words the glasses should hear correctly, from the screen My things. The
// speech-to-text looks for them in every question (speech.mjs, server.mjs). They are kept as plain
// text, one on each line, in the folder for what the person asks to keep:
//
//   Priya
//   Siobhan = shivawn, chiffon
//
// What follows "=" is what was heard instead, for a word that is not written as it sounds.
// A line that begins with # is the person's own note, and stays.
import path from 'node:path';
import { plainSaveError, readLines, writeText, removeFile } from '../lib.mjs';

export const MOST_WORDS = 200, LONGEST_WORD = 40;
const FILE = 'my-words.txt';

const tidy = (v) => String(v ?? '').replace(/[\p{C}=,;\n\r]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** One line of the file: { word, says }, or null. */
export function readLine(line) {
  const [word, ...says] = String(line).split(/[=,]/).map(tidy);
  return word && !word.startsWith('#') ? { word, says: says.filter(Boolean) } : null;
}
const written = ({ word, says }) => `${word}${says.length ? ` = ${says.join(', ')}` : ''}`;

const problem = (message) => Object.assign(new Error(message), { status: 500 });
/** The lines of the file, none when there is no file yet. Throws a plain sentence for one that is there and cannot
 *  be read, so that it is never written over with an empty list. */
function linesOf(folder, tries) {
  const file = path.join(folder, FILE);
  try { return readLines(file, tries).split(/\r?\n/); } catch (e) {
    if (e.code === 'ENOENT') return [];
    if (e.code === 'DAMAGED') throw problem(`The file with your names and words is damaged: ${file}. Nothing was changed in it. Move it somewhere else to start again with an empty list.`);
    throw problem(`The file with your names and words cannot be opened: ${file}. Close other programs that use it, then try again.`);
  }
}
export const readWords = (folder, tries) => linesOf(folder, tries).map(readLine).filter(Boolean);
/** For hearing. A question is answered without them when the file cannot be read: the list on My things says what is wrong. */
export function wordsToHear(folder) { try { return readWords(folder, 0).slice(0, MOST_WORDS); } catch { return []; } }
function saveWords(folder, words, notes) {
  const file = path.join(folder, FILE);
  if (!words.length && !notes.length) return removeFile(file);
  try { writeText(file, [...notes, ...words.map(written)].join('\n') + '\n'); } catch (e) { throw problem(plainSaveError(e, folder)); }
}

const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
// Only whole words are put right, in every script that has spaces between words. (Korean has them too, but
// joins small words to a name.)
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const edge = (ch) => (/[\p{L}\p{N}\p{M}]/u.test(ch) && !NO_SPACES.test(ch) ? ['(?<![\\p{L}\\p{N}\\p{M}])', '(?![\\p{L}\\p{N}\\p{M}])'] : ['', '']);
/** The text with each word written the person's way: "canueven" and "can you even" as CanUEven. */
export function putRight(text, words) {
  let out = String(text ?? '');
  // the longest first, so that "can you" does not spoil "can you even"
  const pairs = words.flatMap(({ word, says }) => [word, ...says].map((heard) => ({ heard, word }))).sort((a, b) => b.heard.length - a.heard.length);
  for (const { heard, word } of pairs) {
    out = out.replace(new RegExp(`${edge(heard[0])[0]}${escaped(heard)}${edge(heard.at(-1))[1]}`, 'giu'), () => word);
  }
  return out;
}

const fail = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const view = (folder) => ({ words: readWords(folder), most: MOST_WORDS });

export default {
  name: 'speech',
  held(ctx) {
    let n; try { n = readWords(ctx.folder, 0).length; } catch { return { en: 'On disk: names and words you added. The file cannot be read: see My things.', zh: '电脑上：你添加的名字和词语。文件无法读取，请看“我的内容”。' }; }
    return n ? { en: `On disk: ${n} ${n === 1 ? 'name or word' : 'names and words'} you added. Delete under My things.`, zh: `电脑上：你添加的 ${n} 个名字或词语。可在“我的内容”里删除。`, few: { en: `${n} ${n === 1 ? 'name or word' : 'names and words'}`, zh: `${n} 个名字或词语`, at: 'My things' } } : null;
  },
  pc: {
    'GET words': (ctx) => view(ctx.folder),
    /** { add: 'Priya', heard: 'prayer' }, { remove: 'Priya' } or { removeAll: true }, with `words` for those the window showed */
    'POST words'(ctx, { body }) {
      const shown = Array.isArray(body?.words) ? body.words.map(String) : null;     // a word added since then stays
      const lines = body?.removeAll === true && !shown ? [] : linesOf(ctx.folder), notes = lines.filter((l) => l.trim().startsWith('#'));
      let words = lines.map(readLine).filter(Boolean);
      if (body?.removeAll === true) words = shown ? words.filter((w) => !shown.includes(w.word)) : [];
      else if (body?.remove !== undefined) words = words.filter((w) => w.word !== String(body.remove));
      else {
        const word = tidy(body?.add);
        const says = String(body?.heard ?? '').split(/[,;]/).map(tidy).filter((s) => s && !same(s, word));
        if (!/[\p{L}\p{N}]/u.test(word)) fail('Type a name or a word first.');
        if ([word, ...says].some((s) => s.length > LONGEST_WORD)) fail(`Keep it under ${LONGEST_WORD} characters: a name or a word, not a sentence.`);
        // one letter or a stray "a" would be replaced all over every question
        const short = says.find((s) => !/[\p{L}\p{N}]/u.test(s) || [...s].length < (NO_SPACES.test(s) ? 2 : 3));
        if (short) fail(`"${short}" is too short. Give at least three letters (two Chinese characters), or other questions would change too.`);
        if (word.startsWith('#')) fail('A word cannot start with #.');
        // a word that is there already keeps what it had
        const together = (had) => [...had, ...says.filter((s) => !had.some((h) => same(h, s)))];
        const at = words.findIndex((w) => same(w.word, word));
        if (says.length > 5 || (at >= 0 && together(words[at].says).length > 5)) fail('There is room for five wrong spellings of one word. To start over with this word, remove it first.');
        if (at >= 0) words[at] = { word, says: together(words[at].says) };
        else if (words.length >= MOST_WORDS) fail(`There is room for ${MOST_WORDS} words. Remove one you no longer need first.`);
        else words.push({ word, says });
      }
      saveWords(ctx.folder, words, notes);
      return view(ctx.folder);
    },
  },
};
