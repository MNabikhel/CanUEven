// For checks that build apps and are not about the trial run itself (builder/check.mjs runs a new app some twenty times, a
// second or more of computing). The stand-in for the model writes the same few apps again and again: with this, each is really
// tried once, and the very same trial after that has the same outcome (trial-once.mjs says which ones can be remembered).
//   node --import <this file> server.mjs                                            for a bridge; TRIALS_DIR: shared by several of them
//   import './fixtures/trials-once.mjs';  await import('../builder/maker.mjs')      in a check file: what is imported with "import ... from" is loaded too early
// The checks of the trial (glassapps, builder) and of what is made by talking (real-day) go without it.
import * as module from 'node:module';
import './engine.mjs';                                 // and each box that does run starts sooner

const once = new URL('./trial-once.mjs', import.meta.url).href;
const stands = (specifier, by) => specifier === '../glassapps/trial.mjs' && /\/builder\/(?:maker|check)\.mjs$/.test(by ?? '');
if (module.registerHooks) module.registerHooks({ resolve: (specifier, context, next) => (stands(specifier, context.parentURL) ? { url: once, shortCircuit: true } : next(specifier, context)) });
// Node.js before 22.15: the same, in a thread of its own
else module.register(`data:text/javascript,${encodeURIComponent(`const stands = ${stands};
export async function resolve(specifier, context, next) { return stands(specifier, context.parentURL) ? { url: ${JSON.stringify(once)}, shortCircuit: true } : next(specifier, context); }`)}`);
