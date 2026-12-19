// Passed to a bridge started by the tests ("node --import <this file> server.mjs"), so that
// it loads the stand-in speech library instead of the real one. Never used outside the tests.
import { register } from 'node:module';

const fake = new URL('./fake-transformers.mjs', import.meta.url).href;
const hooks = `export async function resolve(specifier, context, next) {
  return specifier === '@huggingface/transformers' ? { url: ${JSON.stringify(fake)}, shortCircuit: true } : next(specifier, context);
}`;
register(`data:text/javascript,${encodeURIComponent(hooks)}`);
