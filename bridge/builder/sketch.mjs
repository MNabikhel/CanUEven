// The first screen of an app, drawn while the model is still writing it. Before the code of a new app the model
// writes that screen as a few lines, one shape on each, and they are painted as they come: on the glasses
// (glasses/builder.js) and on the screen Apps (panel/builder.js).
//
// It is a part of the same answer to the same request. It is only ever painted: every line goes through the
// cleaning of any drawn app (glassapps/picture.mjs) and the rules for what can be read (drawing.mjs), and a line
// that fails is left out. Nothing of it is saved, and the app is read as if it were not there (prompt.mjs).
import { checkShapes } from '../glassapps/picture.mjs';
import { drawingProblems } from './drawing.mjs';

// ---- what the model is told ----
/** Stands before the examples, which show it. For a model on this computer everything about the sketch is at most
 *  600 characters, its one example included (test/sketch.test.mjs). */
export const SKETCH_RULE = `# The sketch of a new app

For a new app, never for a change or a correction, put a sketch of its first screen between USES and the code: the wearer sees it while you write. SKETCH: on a line, then 4 to 12 lines, each one shape of g.draw as strict JSON (made-up values, no sums), the hero first, then END on a line, as in the example.`;

/** The examples of examples.md by their name, and the sketch of each. */
const SKETCHES = {
  'Tea Timer': `{"text":"4:00","at":[170,130],"size":60,"bold":true,"align":"center"}
{"circle":[170,130,100],"line":15,"width":12}
{"icon":"cup","at":[330,86],"size":56}
{"text":"How long?","at":[302,160],"size":28}`,
  'Day Left': `{"text":"25 min","at":[30,52],"size":62,"bold":true}
{"text":"Coffee with Priya","at":[30,124],"size":30,"light":13}
{"text":"14:30   Room 2","at":[30,176],"size":22,"light":8}
{"path":[30,222,546,222],"line":4,"width":4}
{"box":[58,212,60,20],"round":5,"fill":15}
{"box":[240,212,90,20],"round":5,"fill":6}`,
  'Book Shelf': `{"text":"3","at":[30,52],"size":68,"bold":true}
{"text":"of 12 books","at":[84,58],"size":26,"light":11}
{"path":[24,229,552,229],"line":13,"width":5}
{"box":[40,130,30,96],"round":3,"line":11,"width":2}
{"box":[85,108,24,118],"round":3,"line":11,"width":2}
{"box":[122,138,34,88],"round":3,"line":11,"width":2}`,
  'Wine Points': `{"text":"The best first","at":[30,32],"size":24,"light":8}
{"text":"Rioja","at":[30,78],"size":24}
{"box":[330,69,112,18],"round":4,"fill":15}
{"text":"16","at":[546,78],"size":26,"bold":true,"align":"right"}`,
};
/** The examples with their sketches, each between the lines NAME, ABOUT and USES and the code. */
export const withSketches = (examples) => examples.replace(/^NAME: (.+)\n(?:(?:ABOUT|USES): .*\n)*(?=```js\n)/gm, (head, name) => (Object.hasOwn(SKETCHES, name) ? `${head}SKETCH:\n${SKETCHES[name]}\nEND\n` : head));

// ---- reading it, while the answer still arrives ----
const MOST = 12, LEAST = 2;                 // shapes; with fewer there is nothing to see yet
const LONGEST = 2000, MOST_LINES = 40;      // letters in a line; lines looked at, good or bad
const BEFORE = 20000;                       // letters that may stand before the block: after that none comes
const BEGINS = /^[\s*#>-]*SKETCH[\s*]*[:：][\s*]*$/i, ENDS = /^[\s*#>-]*END[\s*.]*$/i;
/** The code begins: nothing after it is a sketch. The marks of a code block can be taken off already (tidyForGlasses). */
const CODE = /^\s*(?:```[ \t]*(?:js|javascript|jsx|mjs)\b|app\s*\(|(?:const|let|var)\s+(?:[\w$]+\s*=|[[{])|(?:async\s+)?function\b[^(]*\(|class\s+[\w$]+[^\n]*\{)/;
/** The marks that open the code, with the sketch behind them: the two change places. */
const INSIDE = /^([ \t]*```[ \t]*(?:js|javascript|jsx|mjs)[ \t]*\r?\n)(\s*SKETCH[ \t]*[:：][ \t]*\r?\n(?:[ \t]*[{\[].*\r?\n)*[ \t]*END[ \t]*\r?\n)/m;

const leaves = (shapes) => shapes.reduce((n, s) => n + (s.group ? leaves(s.group) : 1), 0);
/** The shape on one line, cleaned, or null. */
function shapeOn(line) {
  if (line.length > LONGEST) return null;
  try {
    const raw = JSON.parse(line);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const { shapes, odd } = checkShapes([raw]);
    return shapes.length === 1 && !odd.length && leaves(shapes) && !(shapes[0].text !== undefined && !shapes[0].text.trim()) ? shapes[0] : null;
  } catch { return null; }                                                 // no JSON, or far too much of something
}
/** With one more shape, or null when it would spoil what is there. Something filled that would cover a text goes under it:
 *  the hero comes first, and its card after it. */
function joined(shapes, one) {
  if (leaves([...shapes, one]) > MOST) return null;
  const fits = (all) => { const p = drawingProblems(all); return !p.small && !p.off && !p.over && !p.hidden && !p.bright; };
  return [[...shapes, one], [one, ...shapes]].find(fits) ?? null;
}

/** A whole reply without its sketch, for the reader of the app: marks of a code block around the sketch would be taken for
 *  those of the code. Only lines that can be nothing else go, and none from where the code begins. */
export function withoutSketch(reply) {
  const lines = reply.replace(INSIDE, '$2$1').split('\n'), from = lines.findIndex((l) => l.length < LONGEST && (BEGINS.test(l) || CODE.test(l)));
  if (from < 0 || CODE.test(lines[from])) return reply;
  const marks = (l) => /^\s*```[ \t]*(?:json\w*)?\s*$/i.test(l ?? ''), shape = (l) => l !== undefined && /^\s*(?:$|[{}[\]"])/.test(l), around = marks(lines[from - 1]);
  let to = from + 1, open = around;
  if (!open && marks(lines[to]) && shape(lines[to + 1])) { open = true; to++; }
  const close = () => { if (open && marks(lines[to])) { open = false; to++; } };
  while (shape(lines[to])) to++;
  close();
  if (ENDS.test(lines[to] ?? '')) to++;
  close();
  lines.splice(around ? from - 1 : from, to - from + (around ? 1 : 0));
  return lines.join('\n');
}

/** Reads one answer as it grows. feed(answer): all of it so far, as often as it likes: only lines that have ended since the
 *  last time are looked at, and nothing at all once the sketch is over. now: { n, shapes, last } or null; n rises with every
 *  change, last is the place of the newest shape. n: where to go on counting, for another answer to the same wish. */
export function sketchReader(n = 0) {
  let from, looked, before, open, over, lines, shapes, last;
  const anew = () => { from = looked = lines = 0; before = ''; open = over = false; shapes = []; last = -1; };
  anew();
  function read(line) {
    if (over) return;
    if (CODE.test(line)) { over = true; return; }
    if (!open) { if (BEGINS.test(line)) open = true; return; }
    if (ENDS.test(line) || ++lines > MOST_LINES) { over = true; return; }
    const one = shapeOn(line.trim()), all = one && joined(shapes, one);
    if (!all) return;
    shapes = all; last = all.indexOf(one); n++;
  }
  return {
    feed(answer) {
      const text = String(answer ?? '');
      // another answer took the place of the one before: a request that was made again, or notes that turned out to be thinking
      if (from && (text.length < from || (!over && !text.startsWith(before, from - before.length)))) { if (shapes.length) n++; anew(); }
      if (over) return;
      if (looked > text.length) looked = from;
      for (let end; !over && (end = text.indexOf('\n', looked)) >= 0;) {
        for (const line of text.slice(from, end).split('\n')) read(line.length > LONGEST ? '' : line);
        from = looked = end + 1; before = text.slice(Math.max(0, from - 80), from);
        if (!open && from > BEFORE) over = true;
      }
      if (!over) { looked = text.length; if (!open && looked > BEFORE) over = true; }
    },
    get n() { return n; },
    get now() { return shapes.length < LEAST ? null : { n, shapes, last }; },
  };
}
/** The shapes in an answer so far; none when there are fewer than two. */
export function sketchFrom(answer) { const r = sketchReader(); r.feed(answer); return r.now?.shapes ?? []; }
