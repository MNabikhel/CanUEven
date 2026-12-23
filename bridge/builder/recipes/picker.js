const FIELDS = {};
// Picks one of two to twelve. The choices lie as cards round the question; a tap lights three of them, a second
// apart, and the third stays and grows large. Every choice is as likely as the others, but none comes three times running.
const WORDS = {
  en: { pick: 'Tap: pick one', again: 'Tap: pick again', running: 'Picking...', comma: ', ' },
  zh: { pick: '轻点：抽一个', again: '轻点：再抽一次', running: '正在抽……', comma: '、' },
  'zh-Hant': { pick: '輕點：抽一個', again: '輕點：再抽一次', running: '正在抽……', comma: '、' },
};
const NAME = String(FIELDS.name ?? ''), CHOICES = FIELDS.choices ?? [], STEP = 1000;
const any = (list) => list[Math.floor(Math.random() * list.length)];

// ---- how long words are, roughly and rather too long: each phone has letters of its own
const wide = (c) => (/[\u2e80-\u9fff\uff00-\uffef]/.test(c) ? 1 : /[MWmw@%]/.test(c) ? 0.92 : /[A-Z]/.test(c) ? 0.7 : /[ iljtfrI.,:;'!|()]/.test(c) ? 0.32 : 0.57);
const lengthOf = (s, size) => [...s].reduce((n, c) => n + wide(c), 0) * size;
/** Into how many lines it is broken. A word that is wider than a line counts as far too many. */
function linesIn(text, size, room) {
  let lines = 1, line = 0;
  for (const piece of text.match(/[\u2e80-\u9fff\uff00-\uffef]|\s+|[^\s\u2e80-\u9fff\uff00-\uffef]+/g) ?? []) {
    const long = lengthOf(piece, size);
    if (long > room) return 99;
    if (piece.trim() && line + long > room) { lines++; line = 0; }
    if (piece.trim() || line) line += long;
  }
  return lines;
}
/** Words that need more lines than there are, or are wider than a line, are divided with a hyphen, never pressed together or cut off. */
function broken(text, size, room, most) {
  if (linesIn(text, size, room) <= most) return text;
  let out = '', line = 0;
  const all = [...text];
  all.forEach((c, i) => {
    const long = lengthOf(c, size), inWord = /[^\s\u2e80-\u9fff\uff00-\uffef]/;
    if (line + long > room - size * 0.5) { out += inWord.test(c) && inWord.test(all[i - 1] ?? '') ? '- ' : ' '; line = 0; }
    out += c; line += long;
  });
  return out;
}

/** The narrowest room that needs no more lines, so that the last line is not a single sign. */
function snug(text, size, room) {
  const lines = linesIn(text, size, room);
  while (lines < 4 && linesIn(text, size, room - size / 2) === lines) room -= size / 2;
  return lines === 1 ? room + size : room;
}

// ---- where the cards lie: { cards: [[x, y, w, h]], title: [x, y, room, high] or null, size }
const TOP = 38, HIGH = 212, GAP = 8, INSET = 4;
const wideOf = (n) => (544 - (n - 1) * GAP) / n, highOf = (n) => (HIGH - (n - 1) * GAP) / n;
/** n cards next to each other in the middle. */
const row = (n, y, w, h) => Array.from({ length: n }, (_, i) => [288 - (n * w + (n - 1) * GAP) / 2 + i * (w + GAP), y, w, h]);
/** Clockwise round the middle, from the top left. */
function round(n) {
  if (n === 2) { const w = wideOf(3); return { cards: [[16, TOP, w, HIGH], [560 - w, TOP, w, HIGH]], title: [288, TOP + HIGH / 2, w - 8, HIGH] }; }
  const rows = n > 10 ? 4 : 3, sides = n > 6 ? rows - 2 : 0, above = Math.ceil((n - 2 * sides) / 2), below = n - 2 * sides - above;
  const w = wideOf(above), h = highOf(rows), y = (i) => TOP + i * (h + GAP), beside = Array.from({ length: sides }, (_, i) => y(i + 1));
  const cards = [...row(above, y(0), w, h), ...beside.map((at) => [560 - w, at, w, h]), ...row(below, y(rows - 1), w, h).reverse(), ...beside.map((at) => [16, at, w, h]).reverse()];
  return { cards, title: [288, TOP + HIGH / 2, sides ? 544 - 2 * w - 12 : 528, HIGH - 2 * h - 2 * GAP] };
}
/** Many long ones leave no middle: three columns, and with four rows no place for the question. */
function columns(n) {
  const rows = Math.ceil(n / 3), top = rows > 3 ? TOP : 68, h = (TOP + HIGH - top - (rows - 1) * 6) / rows;
  const cards = Array.from({ length: rows }, (_, r) => row(Math.min(3, n - r * 3), top + r * (h + 6), wideOf(3), h)).flat();
  return { cards, title: rows > 3 ? null : [288, 50, 528, 30] };
}
const linesFor = (h, size) => Math.max(1, Math.min(3, Math.floor((h - 2 - size) / (size * 1.22)) + 1));
const fits = (cards, size) => cards.every(([, , w, h], i) => linesIn(CHOICES[i], size, w - 2 * INSET) <= linesFor(h, size));
function layout() {
  const a = round(CHOICES.length), size = [36, 24, 20].find((s) => fits(a.cards, s));
  return { ...(size || CHOICES.length < 9 ? a : columns(CHOICES.length)), size: size ?? 20 };
}

app({
  start(g) {
    this.w = WORDS[g.lang] ?? WORDS.en; this.place = layout();
    const k = g.load('kept');
    this.last = k?.v === 1 && Array.isArray(k.last) ? k.last.filter((t) => typeof t === 'string').slice(-3) : [];
    this.view = 'rest'; this.lit = -1;
    this.look(g);
  },
  look(g) {
    clearTimeout(this.timer);
    this.draw(g);
    if (this.view === 'moves') this.timer = setTimeout(() => this.next(g), STEP);
    else this.timer = setTimeout(() => this.look(g), 60000 - (+g.now() % 60000) + 50);      // only the time of day changes
  },
  tap(g) {
    if (this.view === 'moves') return;                              // it is on its way
    const [a, b] = this.last.slice(-2), all = CHOICES.map((_, i) => i), free = all.filter((i) => a !== b || CHOICES[i] !== b);
    const win = any(free.length ? free : all), second = any(all.filter((i) => i !== win)), first = any(all.filter((i) => i !== second && (all.length < 3 || i !== win)));
    this.order = [first, second, win]; this.step = 0;
    this.view = 'moves'; this.lit = first;
    this.look(g);
  },
  next(g) {
    if (++this.step < 3) this.lit = this.order[this.step];
    else { this.view = 'won'; this.last = [...this.last, CHOICES[this.lit]].slice(-3); g.save('kept', { v: 1, last: this.last }); }
    this.look(g);
  },
  draw(g) {
    const w = this.w, shapes = [{ text: g.time(g.now()), at: [560, 20], size: 20, align: 'right', light: 4 }];
    if (this.view === 'won') {
      const one = CHOICES[this.lit], size = [96, 60, 36].find((s) => linesIn(one, s, 496) <= (s === 96 ? 1 : 2)) ?? 36;
      const text = broken(one, size, 496, 2);
      shapes.push({ text: NAME, at: [288, 56], size: 24, align: 'center', light: 4, room: 528 });
      shapes.push({ box: [18, 82, 540, 166], round: 16, line: 15, width: 3, fill: 1 }, { text, at: [288, 167], size, bold: true, align: 'center', light: 15, room: Math.min(500, snug(text, size, 496)), lines: 2 });
      g.draw({ shapes, bottom: w.again, words: `${NAME}\n${one}` });
      return;
    }
    const { cards, title, size } = this.place;
    const moves = this.view === 'moves';
    if (title) {
      const [x, y, room, high] = title, large = [36, 24].find((v) => linesIn(NAME, v * 1.05, room - 16) <= linesFor(high, v)) ?? 20;
      shapes.push({ text: NAME, at: [x, y], size: large, bold: true, align: 'center', light: moves ? 4 : 15, room: Math.min(room, snug(NAME, large * 1.05, room)), lines: linesFor(high + 8, large) });
    }
    cards.forEach(([x, y, wd, h], i) => {
      const on = i === this.lit, room = wd - 2 * INSET, lines = linesFor(h, size);
      shapes.push({ box: [x, y, wd, h], round: 10, fill: 1, ...(on ? { line: 15, width: 3 } : {}) });
      const text = broken(CHOICES[i], size, room, lines);
      shapes.push({ text, at: [x + wd / 2, y + h / 2 + 1], size, bold: on, align: 'center', light: on || !moves ? 15 : 4, room: Math.min(room, snug(text, size, room)), lines });
    });
    g.draw({ shapes, ...(moves ? {} : { bottom: w.pick }), words: moves ? `${w.running}\n${CHOICES[this.lit]}` : `${NAME}\n${CHOICES.join(w.comma)}` });
  },
});
