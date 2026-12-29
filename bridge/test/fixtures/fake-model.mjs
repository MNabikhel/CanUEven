// The files of the made-up speech model that the checks use (see fake-runtime.mjs): a few lines of text.
import crypto from 'node:crypto';

const WORDS = ['hello', 'what', 'is', 'the', 'secret', 'call', 'shivawn'];
export const PIECES = ['<blk>', '<|zh|>', '<|en|>', '<|yue|>', '<|ja|>', '<|ko|>', '<|nospeech|>', '<|Speech|>', '<|withitn|>', '.', ...WORDS.map((w) => `▁${w}`)];
const file = (name, text) => ({ name, text, bytes: Buffer.byteLength(text), sha256: crypto.createHash('sha256').update(text).digest('hex') });
export const FILES = [file('vocab.txt', PIECES.map((p, i) => `${p} ${i}`).join('\n') + '\n'), { ...file('model.int8.onnx', 'a made-up model'), before: file('', 'a made-up mute!').sha256 }];
