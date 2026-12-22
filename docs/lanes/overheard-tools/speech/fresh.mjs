// a second fresh download with the library as server.mjs calls it, watching each request
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const tf = await import(pathToFileURL('/home/user/CanUEven/bridge/node_modules/@huggingface/transformers/dist/transformers.node.mjs'));
const f = globalThis.fetch; const w = async (u, o) => { try { const r = await f(u, o); console.log(r.status, o?.method ?? 'GET', String(u).slice(-70)); return r; } catch (e) { console.log('ERR', e.message, e.cause?.code, String(u).slice(-70)); throw e; } };
globalThis.fetch = w; if (tf.env.fetch) tf.env.fetch = w;
tf.env.cacheDir = process.argv[2];
const a = await tf.pipeline('automatic-speech-recognition', 'Xenova/whisper-base', { dtype: 'q8' });
console.log('lang_to_id', Boolean(a.model.generation_config?.lang_to_id), Object.keys(a.model.generation_config ?? {}).length);
