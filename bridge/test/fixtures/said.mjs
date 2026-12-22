// Every text in a piece of JavaScript: what stands in quotes, and what stands in backticks with a made-up value in
// each ${...}. For the checks that see to it that nothing a person reads is without its Chinese words.
export function textsIn(code, value = '7') {
  const said = [];
  let i = 0, before = '';                                                  // the last sign that was code: after one of these a / begins a pattern
  const read = (end) => {
    while (i < code.length) {
      const c = code[i];
      if (c === end && end) { i++; return; }
      if (c === '/' && code[i + 1] === '/') { i = code.indexOf('\n', i); if (i < 0) i = code.length; continue; }
      if (c === '/' && code[i + 1] === '*') { i = code.indexOf('*/', i) + 2; continue; }
      if (c === '/' && /^$|[(,=:[!&|?{};>\n]/.test(before)) { let set = false; for (i++; code[i] !== '/' || set; i++) { if (code[i] === '\\') i++; else if (code[i] === '[') set = true; else if (code[i] === ']') set = false; } i++; before = '/'; continue; }
      if (c === "'" || c === '"') { let s = ''; for (i++; code[i] !== c; i++) s += code[i] === '\\' ? sign() : code[i]; i++; said.push(s); before = c; continue; }
      if (c === '`') { let s = ''; for (i++; code[i] !== '`';) { if (code[i] === '\\') { s += sign(); i++; } else if (code.startsWith('${', i)) { i += 2; before = ''; read('}'); s += value; } else s += code[i++]; } i++; said.push(s); before = c; continue; }
      i++;
      if (!/\s/.test(c)) before = c;
      if (c === '{') { read('}'); before = '}'; }
    }
  };
  const sign = () => { i++; return { n: '\n', t: '\t' }[code[i]] ?? code[i]; };
  read('');
  return said.map((s) => s.replace(/\s+/g, ' ').trim());
}
/** Those a person reads: they begin with a capital letter or a value, and have a word in them. */
export const sentencesIn = (code, value) => [...new Set(textsIn(code, value))].filter((s) => /^["(]?(?:[A-Z]|\d+ )/.test(s) && /[a-z]{2}/.test(s));
