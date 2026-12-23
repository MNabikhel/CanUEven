// A loader hook: says in WARM_LOG when the converter of Chinese characters is loaded.
import fs from 'node:fs';

let log = '';
export const initialize = (file) => { log = file; };
export async function resolve(specifier, context, next) {
  if (specifier === 'opencc-js') fs.appendFileSync(log, 'converter\n');
  return next(specifier, context);
}
