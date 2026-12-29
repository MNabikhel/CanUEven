// Every locked box starts the engine for apps anew, in a thread of its own (glassapps/box-worker.mjs), and Node.js makes
// it ready to run each time: most of what a box costs, and a check file opens up to a thousand. Node.js does that work once
// for as long as somebody in the same process holds on to the engine, so it is held here. The boxes themselves are the
// same: each still has its own thread, its own memory and its own limits. A file with many boxes imports this.
import fs from 'node:fs';
import { createRequire } from 'node:module';

export const engine = new WebAssembly.Module(fs.readFileSync(createRequire(import.meta.url).resolve('@jitl/quickjs-wasmfile-release-sync/wasm')));
