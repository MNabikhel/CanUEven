// Passed to a bridge started by the tests ("node --import <this file> server.mjs"): the standard
// speech model is a tiny made-up one, fetched from the address in FAKE_SPEECH_FROM instead of
// huggingface.co, and the program that runs it is a stand-in. The rest of speech.mjs is the real one.
import { register } from 'node:module';

const real = new URL('../../speech.mjs', import.meta.url).href;
const runtime = new URL('./fake-runtime.mjs?in-the-bridge', import.meta.url).href;
const model = new URL('./fake-model.mjs', import.meta.url).href;
const standIn = `export * from ${JSON.stringify(real)};
import { MODEL as real } from ${JSON.stringify(real)};
import { FILES } from ${JSON.stringify(model)};
export const MODEL = { ...real, from: process.env.FAKE_SPEECH_FROM, files: FILES };`;
const hooks = `export async function resolve(specifier, context, next) {
  if (specifier === 'onnxruntime-node') return { url: ${JSON.stringify(runtime)}, shortCircuit: true };
  if (specifier === './speech.mjs' && context.parentURL?.endsWith('/server.mjs')) return { url: ${JSON.stringify(`data:text/javascript,${encodeURIComponent(standIn)}`)}, shortCircuit: true };
  return next(specifier, context);
}`;
register(`data:text/javascript,${encodeURIComponent(hooks)}`);
