// Can a drawn screen be read? The model never sees what it drew, so what a person would see at once is worked
// out here: letters over letters, words that run off the edge, letters too small, large bright areas. Letters are
// measured roughly and to the model's advantage, since each device has a font of its own.
const W = 576, FLOOR = 256, SMALLEST = 18, DAZZLES = 24000, BRIGHT = 9;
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
    return [];
  });
}
const share = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const short = (t) => `"${[...String(t)].slice(0, 30).join('')}"`;

/** What is wrong with the look of one picture: { small, off, over, bright }, each a sentence or missing. */
export function drawingProblems(shapes) {
  const all = flat(shapes), out = {}, texts = all.map((t, i) => ({ ...t, i })).filter((t) => t.kind === 'text' && t.s.text.trim() && (t.s.light ?? 15) > 0);
  for (const t of texts) {
    if ((t.s.size ?? 24) * t.k < SMALLEST - 0.5) out.small ??= `The text ${short(t.s.text)} has size ${Math.round((t.s.size ?? 24) * t.k)}: use 18 or more, smaller letters cannot be read.`;
    if (t.turned) continue;
    const side = t.x < -8 ? 'left' : t.x + t.w > W + 8 ? 'right' : t.y < -4 ? 'upper' : '';
    if (side) out.off ??= `The text ${short(t.s.text)} runs over the ${side} edge of the picture. Give it room (with lines), a smaller size or another place.`;
  }
  for (const [n, a] of texts.entries()) for (const b of texts.slice(n + 1)) {
    if (out.over || a.turned || b.turned || a.y > FLOOR || share(a, b) < 0.22 * Math.min(a.w * a.h, b.w * b.h)) continue;
    // something filled that was painted in between, over the first of the two, has cleared the place
    if (!all.slice(a.i + 1, b.i).some((c) => c.kind !== 'text' && c.s.fill !== undefined && share(a, c) > 0.8 * share(a, b))) out.over = `The texts ${short(a.s.text)} and ${short(b.s.text)} are drawn over each other. Leave more room between them, also when they are longer than in this example.`;
  }
  const large = all.find((s) => s.kind !== 'text' && (s.s.fill ?? 0) > BRIGHT && s.w * s.h * (s.kind === 'circle' ? 0.785 : 1) > DAZZLES);
  if (large) out.bright = `A ${large.kind} of ${Math.round(large.w)} x ${Math.round(large.h)} is filled with brightness ${large.s.fill}, which dazzles. Fill large areas with 1 to 4.`;
  return out;
}
