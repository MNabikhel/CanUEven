// A loader hook: says in WARM_LOG when the converter of Chinese characters is loaded, and each time one is made ("made cn tw").
import fs from 'node:fs';

let log = '';
export const initialize = (file) => { log = file; };
export async function resolve(specifier, context, next) {
  if (specifier !== 'opencc-js') return next(specifier, context);
  fs.appendFileSync(log, 'converter\n');
  const { url } = await next(specifier, context);
  const code = `import fs from 'node:fs'; import * as real from ${JSON.stringify(url)};
    export const Converter = (how) => { fs.appendFileSync(${JSON.stringify(log)}, 'made ' + how.from + ' ' + how.to + '\\n'); return real.Converter(how); };`;
  return { url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true };
}
