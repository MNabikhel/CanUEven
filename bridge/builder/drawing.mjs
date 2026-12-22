// Can a drawn screen be read? The model never sees what it drew, so what a person would see at once is worked
// out here: letters over letters, words that run off the edge, letters too small, large bright areas. Letters are
// measured roughly and to the model's advantage, since each device has a font of its own.
const W = 576, FLOOR = 256, SMALLEST = 18, DAZZLES = 24000, BRIGHT = 9, DIM = 8;
const wide = (c) => (/[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(c) ? 1 : /[iljtfrI.,:;'!| ()[\]]/.test(c) ? 0.27 : /[mwMW@%]/.test(c) ? 0.8 : /[A-Z]/.test(c) ? 0.62 : 0.52);
const lengthOf = (text, size) => [...String(text)].reduce((n, c) => n + wide(c), 0) * size;

/** Everything on the picture with the place it really has: { kind, x, y, w, h (the box around it), s }. */
function flat(shapes, dx = 0, dy = 0, k = 1, turned = false) {
  return shapes.flatMap((s) => {
    if (s.group) return flat(s.group, dx + (s.at?.[0] ?? 0) * k, dy + (s.at?.[1] ?? 0) * k, k * (s.scale ?? 1), turned || Boolean((s.turn ?? 0) % 360));
    const at = (x, y, w, h, kind) => [{ kind, x: dx + x * k, y: dy + y * k, w: w * k, h: h * k, s, k, turned }];
    if (s.text !== undefined && s.at) {
      const size = s.size ?? 24, all = lengthOf(s.text, size), w = s.room ? Math.min(all, s.room) : all, lines = s.room ? Math.min(s.lines ?? 1, Math.ceil(all / s.room) || 1) : 1, h = size * (0.72 + (lines - 1) * 1.22);
      return at(s.at[0] - (s.align === 'center' ? w / 2 : s.align === 'right' ? w : 0), s.at[1] - h / 2, w, h, 'text');
    }
    if (s.box) return at(...s.box, 'box');
    if (s.circle) return at(s.circle[0] - s.circle[2], s.circle[1] - s.circle[2], 2 * s.circle[2], 2 * s.circle[2], 'circle');
    if (s.arc) return at(s.arc[0] - s.arc[2], s.arc[1] - s.arc[2], 2 * s.arc[2], 2 * s.arc[2], 'arc');
    if (s.area?.length) { const xs = s.area.filter((_, i) => i % 2 === 0), ys = s.area.filter((_, i) => i % 2), x = Math.min(...xs), y = Math.min(...ys); return at(x, y, Math.max(...xs) - x, Math.max(...ys) - y, 'area'); }
    return [];
  });
}
/** How bright a shape is filled, as paint.js does it; undefined: not at all. */
const fillOf = ({ kind, s }) => s.fill ?? (kind === 'area' && s.line === undefined ? 15 : undefined);
/** The part of the box around a shape that it fills. */
const partOf = ({ kind, s }) => {
  if (kind === 'circle') return 0.785;
  if (kind === 'arc') return 0.785 * Math.min(1, Math.abs((s.arc[4] ?? 360) - (s.arc[3] ?? 0)) / 360);
  if (kind !== 'area') return 1;
  let sum = 0; const p = s.area, xs = p.filter((_, i) => i % 2 === 0), ys = p.filter((_, i) => i % 2);
  xs.forEach((x, i) => { const j = (i + 1) % xs.length; sum += x * ys[j] - xs[j] * ys[i]; });
  return Math.min(1, Math.abs(sum) / 2 / ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) || 1));
};
const share = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const short = (t) => `"${[...String(t)].slice(0, 30).join('')}"`;

/** What is wrong with the look of one picture: { small, off, over, hidden, dim, bright }, each a sentence or missing. */
export function drawingProblems(shapes) {
  const all = flat(shapes), out = {}, texts = all.map((t, i) => ({ ...t, i })).filter((t) => t.kind === 'text' && t.s.text.trim() && (t.s.light ?? 15) > 0);
  for (const t of texts) {
    if ((t.s.size ?? 24) * t.k < SMALLEST - 0.5) out.small ??= `The text ${short(t.s.text)} has size ${Math.round((t.s.size ?? 24) * t.k)}: use 18 or more, smaller letters cannot be read.`;
    if (t.turned) continue;
    const side = t.x < -8 ? 'left' : t.x + t.w > W + 8 ? 'right' : t.y < -4 ? 'upper' : '';
    if (!side && t.y + t.h > 266 && t.y + t.h / 2 <= FLOOR) out.off ??= `The text ${short(t.s.text)} reaches into the bottom line, which begins at y 256. Put it higher or make it smaller.`;
    if (side) out.off ??= `The text ${short(t.s.text)} runs over the ${side} edge of the picture. Give it room (with lines), a smaller size or another place.`;
  }
  // plain boxes and circles only: what lies under the corner of an odd shape cannot be told from the box around it
  const solid = all.map((c, i) => ({ ...c, i })).filter((c) => ['box', 'circle'].includes(c.kind) && !c.turned && !c.s.turn && fillOf(c) !== undefined);
  for (const t of texts.filter((t) => !t.turned)) {
    const size = t.w * t.h, on = solid.filter((c) => share(t, c) > 0.9 * size), over = on.find((c) => c.i > t.i), under = on.filter((c) => c.i < t.i).at(-1);
    // cleared on purpose when another text is painted there afterwards
    if (over && !texts.some((b) => b.i > over.i && (b.s.text === t.s.text || share(t, b) > 0))) out.hidden ??= `The text ${short(t.s.text)} is covered by a filled ${over.kind} that is drawn after it. Draw the ${over.kind} first.`;
    else if (under && !over && fillOf(under) > 0 && Math.abs(fillOf(under) - (t.s.light ?? 15)) < 3) out.hidden ??= `The text ${short(t.s.text)} has nearly the brightness of the filled ${under.kind} under it and cannot be read. Make the fill 1 to 3, or the text light: 0.`;
  }
  for (const [n, a] of texts.entries()) for (const b of texts.slice(n + 1)) {
    if (out.over || a.s.text === b.s.text || a.turned || b.turned || a.y > FLOOR || share(a, b) < 0.22 * Math.min(a.w * a.h, b.w * b.h)) continue;
    // something filled that was painted in between, over the first of the two, has cleared the place
    if (!all.slice(a.i + 1, b.i).some((c) => c.kind !== 'text' && fillOf(c) !== undefined && share(a, c) > 0.8 * share(a, b))) out.over = `The texts ${short(a.s.text)} and ${short(b.s.text)} are drawn over each other. Leave more room between them, also when they are longer than in this example.`;
  }
  // icons and lines count too, so this looks at every shape and not only at those with a box above
  const lightOf = (s) => (s.group ? Math.max(0, ...s.group.map(lightOf)) : s.text !== undefined || s.icon !== undefined ? s.light ?? 15 : Math.max(s.fill ?? 0, s.line ?? (s.fill === undefined ? 15 : 0)));
  const brightest = Math.max(0, ...shapes.map(lightOf));
  if (shapes.length && brightest < DIM) out.dim = `Nothing on the picture is brighter than ${brightest}, which is too dim to see through the glasses in daylight. Draw what matters most with 12 to 15.`;
  const large = all.find((s) => s.kind !== 'text' && (fillOf(s) ?? 0) > BRIGHT && s.w * s.h * partOf(s) > DAZZLES);
  if (large) out.bright = `The ${large.kind} of ${Math.round(large.w)} x ${Math.round(large.h)} is filled with brightness ${fillOf(large)}, which dazzles: large filled areas look much brighter on the glasses than thin lines. Draw it as an outline, or fill it with 1 or 2.`;
  return out;
}
