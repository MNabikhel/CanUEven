// Turns a file the owner adds into plain text, in a program of its own. The file can be damaged or
// made to do harm (a small file that unpacks to a huge one, a loop), and a question must not wait
// for it: that program gets a limited time and limited memory, and is stopped when it goes over. (A thread would
// not do: a file that uses up the memory there takes the whole bridge down with it.)
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readPdf } from './pdf.mjs';
import { readWord } from './word.mjs';
import { takeApart } from './find.mjs';
import { decodeText, plainMarkdown, unwrapped } from './plain.mjs';

export const MOST_TEXT = 2_000_000;        // characters in one paper: about 800 pages
const PAGE = '\f';                         // stands between the pages of a PDF, in the file that is kept

const SAY = {
  password: 'It is locked with a password. Open it yourself, save a copy without the password, and add that copy.',
  oldWord: 'It is in the old Word format (.doc). Open it in Word, save it as .docx, and add that.',
  broken: 'It could not be read: the file is damaged, or it is not the kind of file its name says. If it opens in its own program, save a new copy there and add that.',
  tooBig: 'There is too much in it to read. Add the part you need as a file of its own.',
  tooLong: `It is longer than about ${Math.round(MOST_TEXT / 2500)} pages. Split it and add the parts you need.`,
  notText: 'This kind of file has no text that CanUEven can read. It reads PDF, Word (.docx), Markdown and plain text.',
  scanned: 'Its pages are pictures of text (a scan), and CanUEven cannot read pictures. Look in your scanner’s program for “searchable PDF” or “text recognition” and scan it again with that, or type the lines you need under Paste text.',
  unreadable: 'Its letters are stored in a way that cannot be turned back into text. Copy the text out of it in your PDF reader and paste it here.',
  empty: 'There is no text in it.',
  slow: 'Reading it took too long, so it was stopped. Add the part you need as a file of its own.',
};
const refuse = (what) => Object.assign(new Error(SAY[what] ?? SAY.broken), { say: SAY[what] ? what : 'broken', status: 400 });

const clean = (t) => t.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000e-\u001f\u007f\ufeff]/g, '').replace(/\u00a0/g, ' ').split('\n').map((l) => l.trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
const some = (list) => (list.length > 6 ? `${list.slice(0, 6).join(', ')} and ${list.length - 6} more` : list.join(', '));

/** { kind, text, pages, note } of a file. Throws an error whose message is for the owner. */
export function readFile(name, bytes) {
  try { return readAny(name, bytes); } catch (e) { throw refuse(e.say); }   // whatever went wrong inside: a sentence with what to do
}
function readAny(name, bytes) {
  const buf = Buffer.from(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.length), end = name.toLowerCase().match(/\.([a-z0-9]{1,8})$/)?.[1] ?? '';
  let kind = 'text', text = '', pages = 0, note = '';
  if (buf.subarray(0, 1024).includes('%PDF-')) {
    const got = readPdf(buf), missing = [...got.empty, ...got.unreadable].sort((a, b) => a - b);
    kind = 'pdf'; pages = got.pages.length; text = got.pages.map(clean).join(PAGE);
    if (!text.replaceAll(PAGE, '').trim()) throw refuse(got.unreadable.length ? 'unreadable' : got.empty.length ? 'scanned' : 'empty');
    if (missing.length) note = `${missing.length === 1 ? 'Page' : 'Pages'} ${some(missing)} of ${pages} could not be read (${got.unreadable.length ? 'unusual letters or ' : ''}pictures of text).`;
    if (got.partly.length) note += `${note ? ' ' : ''}Some letters on ${got.partly.length === 1 ? 'page' : 'pages'} ${some(got.partly)} could not be read. They are shown as [?].`;
    if (got.damaged.length) note += `${note ? ' ' : ''}${got.damaged.length === 1 ? 'Page' : 'Pages'} ${some(got.damaged)} ${got.damaged.length === 1 ? 'is' : 'are'} damaged, and part of the text may be missing.`;
  } else if (buf.subarray(0, 2).equals(Buffer.from('PK')) || (buf.length > 8 && buf.readUInt32BE(0) === 0xd0cf11e0)) {
    if (/^(xlsx?|pptx?|zip|odt|ods|epub|pages|numbers|key)$/.test(end)) throw refuse('notText');
    kind = 'word'; text = clean(readWord(buf));
  } else {
    if (/^(pdf|docx?|rtf|png|jpe?g|gif|heic|html?)$/.test(end)) throw refuse(end === 'pdf' || end === 'docx' || end === 'doc' ? 'broken' : 'notText');
    const got = decodeText(buf);
    if (got === null) throw refuse('notText');
    kind = /^(md|markdown|mdown)$/.test(end) ? 'markdown' : 'text';
    text = clean(kind === 'markdown' ? plainMarkdown(clean(got)) : unwrapped(clean(got)));
  }
  if (!text) throw refuse('empty');
  if (text.length > MOST_TEXT) throw refuse('tooLong');
  return { kind, text, pages, note };
}
/** Pasted text: Markdown marks are taken out, as many programs copy them along. */
export function readPasted(text) {
  const plain = clean(/(^|\n)#{1,6} |\*\*\S|\]\(http|(^|\n)\|.*\|/.test(text) ? plainMarkdown(clean(String(text))) : unwrapped(clean(String(text))));
  if (!plain) throw refuse('empty');
  if (plain.length > MOST_TEXT) throw refuse('tooLong');
  return { kind: 'pasted', text: plain, pages: 0, note: '' };
}

/** The same as readFile (or readPasted, for a text), in a program that is stopped after a while. */
export function readApart(name, bytes, { ms = 45000, mb = 700, pasted = false } = {}) {
  return new Promise((resolve, reject) => {
    // it gets none of the environment, for it needs no key (Windows cannot start a program without SystemRoot)
    const env = process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {};
    const child = fork(fileURLToPath(import.meta.url), [PART], { env, execArgv: [`--max-old-space-size=${mb}`], serialization: 'advanced', stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true });
    let done = false;
    const end = (fn, v) => { if (done) return; done = true; clearTimeout(timer); child.kill('SIGKILL'); fn(v); };
    const timer = setTimeout(() => end(reject, refuse('slow')), ms);
    child.on('message', (m) => (m.ok ? end(resolve, m.ok) : end(reject, refuse(m.say))));
    child.on('error', () => end(reject, refuse('broken')));
    child.on('exit', () => end(reject, refuse('tooBig')));                 // it answers before it ends, unless the memory ran out
    child.send({ name, bytes, pasted }, () => { /* a file that cannot be sent ends with 'exit' or the time */ });
  });
}
const PART = 'read-one-paper';
if (process.argv[2] === PART && process.send) process.once('message', ({ name, bytes, pasted }) => {
  let answer;
  try {
    const ok = pasted ? readPasted(bytes) : readFile(name, bytes), t0 = Date.now();
    takeApart({ id: '', name, text: ok.text });                            // the bridge does this again at a question, where nothing may take long
    answer = Date.now() - t0 > 8000 ? { say: 'tooBig' } : { ok };
  } catch (e) { answer = { say: e.say }; }
  process.send(answer);
});
