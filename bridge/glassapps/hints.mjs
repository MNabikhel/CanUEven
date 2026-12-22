// What a hurried model gets wrong most, and the sentence that leads it to the repair. The engine's
// own messages are short ("not a function"), so the line of the app's code is looked at as well.
// A hint is made from the code and the kind of error only, never from what the app was working with.
const HAS = ['draw', 'show', 'ask', 'listen', 'use', 'has', 'save', 'load', 'now', 'lang', 'remind', 'time', 'home', 'close', 'parts'];
const MISSING = {
  localStorage: 'Use g.save(key, value) and g.load(key).', sessionStorage: 'Use g.save(key, value) and g.load(key).',
  fetch: 'There is no network. Use g.use with a connector, or g.ask.', XMLHttpRequest: 'There is no network. Use g.use with a connector, or g.ask.', axios: 'There is no network. Use g.use with a connector, or g.ask.',
  document: 'There is no web page. Use g.show({ top, body, bottom }).', window: 'There is no web page. Use g.show({ top, body, bottom }).', alert: 'Use g.show({ body: "..." }).', prompt: 'Use await g.listen("...") in tap(g).',
  require: 'Nothing can be loaded: write everything in this one file.', process: 'There is no Node.js here.', module: 'Leave module.exports out.', Buffer: 'There is no Node.js here.',
};
const AWAIT = 'await needs an async function: async tap(g) { ... }';
const ARROW = 'In a callback "this" is lost with function () { ... }: use an arrow function, () => { ... }.';

export function hintFor(message, code, line) {
  const at = String(code).split('\n')[line - 1] ?? '', m = String(message);
  const absent = m.match(/'?(\w+)'? is not defined/)?.[1];
  if (absent) return Object.hasOwn(MISSING, absent) ? MISSING[absent] : absent === 'await' ? AWAIT : '';
  // what the wearer said earlier comes by g.use, not by a call of its own
  if (/not a function/.test(m) && /\bg\.(?:memory|recall|remember)\b/.test(at)) return "Use await g.use('memory', 'lines', {}).";
  if (/not a function/.test(m)) {
    const wrong = [...at.matchAll(/\bg\.(\w+)\s*\(/g)].map((x) => x[1]).find((n) => !HAS.includes(n));
    if (wrong) return `g.${wrong} does not exist. g has: ${HAS.join(', ')}.`;
    if (/\bg\.lang\s*\(/.test(at)) return 'g.lang is a text, not a function.';
    if (/^\s*(?:const|let|var|function|class)\s+app\b/m.test(code)) return 'Do not name anything "app": that is the function that takes the app.';
    const own = at.match(/\bthis\.(\w+)\s*\(/)?.[1];
    if (own) return new RegExp(`(?:^|[\\s,{])(?:async\\s+)?${own}\\s*(?:\\(|:|=)`, 'm').test(String(code).replaceAll(`this.${own}`, '')) ? ARROW : `There is no ${own}(...) in the app.`;
  }
  const read = m.match(/cannot (?:read|set) property '(\w+)' of (?:undefined|null)/)?.[1];
  if (read && HAS.includes(read) && new RegExp(`\\bg\\.${read}\\b`).test(at)) return 'g is missing here. Hand it on: draw(g) { ... }, and call it with this.draw(g).';
  if (read && new RegExp(`\\bthis\\.${read}\\b`).test(at)) return ARROW;
  if (/^SyntaxError/.test(m)) {
    if (/\bawait\b/.test(at)) return AWAIT;
    if (/expecting '}'/.test(m)) return 'Is there a comma after the part before it?';
    if (/\b(?:import|export)\b/.test(at)) return 'Leave import and export out: the file only calls app({ ... }).';
  }
  return '';
}

/** The code as it was meant: a model often puts it between ``` marks, with a sentence around it, or adds import and export. */
export function tidyCode(code) {
  let s = String(code).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const fence = s.search(/^\s*```/m), begins = s.search(/\bapp\s*\(/);
  if (fence >= 0 && (begins < 0 || fence < begins)) {
    const blocks = [...s.matchAll(/^\s*```[^\n]*\n([^]*?)(?:^\s*```|(?![^]))/gm)].map((m) => m[1]).filter((b) => /\bapp\s*\(/.test(b));
    if (blocks.length) s = blocks.sort((a, b) => b.length - a.length)[0];
  }
  // each stays a line, so that the lines in an error are the lines of the file
  return s.replace(/^import\s[^\n;]*?from\s*['"][^'"\n]*['"];?[ \t]*$/gm, '').replace(/^export\s+default\s+(?=app\s*\()/gm, '').replace(/^export\s+default\s+app\s*;?[ \t]*$/gm, '').replace(/^module\.exports\s*=\s*app\s*;?[ \t]*$/gm, '');
}
