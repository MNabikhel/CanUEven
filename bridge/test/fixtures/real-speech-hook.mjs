// Passed to a bridge started by the tests ("node --import <this file> server.mjs"): the real speech library,
// which gets its files from the address in SPEECH_FROM instead of huggingface.co, on a disk that takes none of
// them. DISK: "full" (ENOSPC when it writes) or "refused" (EACCES when it makes the file).
import fs from 'node:fs';
import { register } from 'node:module';

const real = import.meta.resolve('@huggingface/transformers');
const from = `export * from ${JSON.stringify(real)}; import { env } from ${JSON.stringify(real)}; env.remoteHost = process.env.SPEECH_FROM;`;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(specifier, context, next) {
  return specifier === '@huggingface/transformers' && context.parentURL?.endsWith('/server.mjs') ? { url: ${JSON.stringify(`data:text/javascript,${encodeURIComponent(from)}`)}, shortCircuit: true } : next(specifier, context);
}`)}`);

const { open, write, writev } = fs, half = new Set(), failed = (code, call) => Object.assign(new Error(`${code}: made up, ${call}`), { code, syscall: call });
fs.open = (file, ...rest) => {
  if (!/\.tmp\./.test(String(file))) return open(file, ...rest);
  const done = rest.pop();
  if (process.env.DISK === 'refused') return process.nextTick(done, failed('EACCES', 'open'));
  open(file, ...rest, (e, fd) => { if (!e) half.add(fd); done(e, fd); });
};
fs.write = (fd, ...rest) => (half.has(fd) ? process.nextTick(rest.at(-1), failed('ENOSPC', 'write')) : write(fd, ...rest));
fs.writev = (fd, ...rest) => (half.has(fd) ? process.nextTick(rest.at(-1), failed('ENOSPC', 'write')) : writev(fd, ...rest));
