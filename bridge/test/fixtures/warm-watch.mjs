// Loaded before the bridge under test: writes down in WARM_LOG when the converter of Chinese characters is
// loaded, and when the rules for a clock time are built (features/timers.mjs builds them as they are used).
import fs from 'node:fs';
import { register } from 'node:module';

const log = process.env.WARM_LOG;
register('./warm-hook.mjs', import.meta.url, { data: log });
let told = false;
globalThis.RegExp = new Proxy(RegExp, {
  construct(real, args, made) {
    if (!told && String(args[0]).includes('wake me')) { told = true; fs.appendFileSync(log, 'rules\n'); }
    return Reflect.construct(real, args, made === globalThis.RegExp ? real : made);
  },
});
