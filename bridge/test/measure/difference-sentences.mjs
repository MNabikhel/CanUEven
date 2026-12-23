// The sentences difference.mjs sends: everything quoted in the checks and in the lanes' notes, and the readers' cases.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), docs = path.join(bridge, '..', 'docs');
// said first and in every state (difference-readers.txt, one a line)
const readers = () => { try { return fs.readFileSync(new URL('difference-readers.txt', import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')); } catch { return []; } };
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])).sort() : []);
const like = (s) => {
  if (s.length < 2 || s.length > 160 || /[{}<>=;\\`|\[\]_$#*]|\.(mjs|js|json|md|env|html)\b|https?:|\/\w|\n|\$\{/.test(s)) return false;
  if (/\p{Script=Han}/u.test(s)) return (s.match(/\p{Script=Han}/gu).length >= 2);
  return /^[A-Za-z0-9'"]/.test(s) && /^[\p{L}\p{N} ,.'’?!:%€£°&()+-]+$/u.test(s) && s.split(/\s+/).length >= 2;
};
export function sentences() {
  const found = new Set(), first = readers();
  const sources = [...walk(path.join(bridge, 'test')).filter((f) => /\.(mjs|json|jsonl)$/.test(f) && !f.includes('measure')), ...walk(docs).filter((f) => f.endsWith('.md')), ...walk(path.join(bridge, 'test', 'measure')).filter((f) => /\.json(l)?$/.test(f))];
  for (const f of sources) {
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(/'((?:[^'\\\n]|\\.){2,160})'|"((?:[^"\\\n]|\\.){2,160})"|`([^`\n]{2,160})`|“([^”\n]{2,160})”|「([^」\n]{2,160})」/g)) {
      const s = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]).replace(/\\(['"])/g, '$1').trim();
      if (like(s)) found.add(s);
    }
  }
  // an even spread of languages and files when only a part is taken: in the order of a made-up number of each
  const n = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) >>> 0, 7);
  // what a person would say to have something done, or ask, comes before the other quoted words
  const asked = /^(please |can you |could you |ok(ay)?,? |hey )?(set|start|stop|cancel|delete|remove|clear|add|put|take|make|remind|show|open|close|pause|resume|undo|what|how|when|where|who|is|are|do|does|did|i|we|my|the last|count|wake|time|translate|read|forget|never|scratch|no|don't|shorter|longer|more|next|back|repeat|give|tell|help|turn|change|move|call|buy|find|look|note|write|send)\b/i;
  const askedZh = /提醒|计时|定时|闹钟|取消|删|清空|加|列|清单|停|暂停|继续|撤销|算了|几点|多久|打开|关|记|叫我|帮我|给我|别|不要|什么|怎么|多少|吗/;
  const rank = (s) => (s.length <= 90 && (asked.test(s) || askedZh.test(s)) ? 0 : 1);
  return { first, lines: [...new Set([...first, ...[...found].sort((a, b) => rank(a) - rank(b) || n(a) - n(b) || (a < b ? -1 : 1))])] };
}
