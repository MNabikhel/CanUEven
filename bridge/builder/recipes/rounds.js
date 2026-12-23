const FIELDS = {};
// Rounds of work and rest. Everything is worked out from the kept moment it began, so it goes on while the app is
// covered or closed. There is no tick: a timer of its own wakes at each full second since the start, and a start, a
// "go on" and a "next" begin a second of their own, so each number stands for one second and a part changes on time.
const WORDS = {
  en: { work: 'WORK', rest: 'REST', paused: 'PAUSED', done: 'DONE', round: 'Round {a} of {n}', inWork: 'Round {a} of {n}, work', inRest: 'Round {a} of {n}, rest', rounds: '{n} rounds', all: 'All {n} rounds', plan: '{w} work, {r} rest', only: '{w} each', left: '{t} left',
    start: 'Tap: start', pause: 'Tap: pause', goOn: 'Tap: go on', next: 'Up: next', finish: 'Up: finish', again: 'Down: start again', once: 'Tap: once more', s: '{s} s', m: '{m} min', ms: '{m}:{ss} min' },
  zh: { work: '练', rest: '休息', paused: '暂停', done: '完成', round: '第{a}组，共{n}组', inWork: '第{a}组，共{n}组，练', inRest: '第{a}组，共{n}组，休息', rounds: '共{n}组', all: '{n}组全部练完', plan: '练{w}，休息{r}', only: '每组{w}', left: '还剩{t}',
    start: '轻点：开始', pause: '轻点：暂停', goOn: '轻点：继续', next: '上滑：下一段', finish: '上滑：结束', again: '下滑：重新开始', once: '轻点：再来一次', s: '{s}秒', m: '{m}分钟', ms: '{m}分{s}秒' },
  'zh-Hant': { work: '練', rest: '休息', paused: '暫停', done: '完成', round: '第{a}組，共{n}組', inWork: '第{a}組，共{n}組，練', inRest: '第{a}組，共{n}組，休息', rounds: '共{n}組', all: '{n}組全部練完', plan: '練{w}，休息{r}', only: '每組{w}', left: '還剩{t}',
    start: '輕點：開始', pause: '輕點：暫停', goOn: '輕點：繼續', next: '上滑：下一段', finish: '上滑：結束', again: '下滑：重新開始', once: '輕點：再來一次', s: '{s}秒', m: '{m}分鐘', ms: '{m}分{s}秒' },
};
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const NOW = [FIELDS.work, FIELDS.rest, FIELDS.rounds];
const SHOW_END = 60000, OLD_PAUSE = 12 * 3600000;          // an end is still shown for a minute; a pause of half a day is given up

// ---- where it stands: sec are the full seconds since the start, [w, r, n] the lengths and the number of rounds
const total = ([w, r, n]) => n * w + (n - 1) * r;             // no rest after the last round
function placeAt(sec, of) {
  const [w, r, n] = of;
  if (sec >= total(of)) return { over: true, round: n - 1 };
  const round = Math.floor(sec / (w + r)), gone = sec - round * (w + r), rest = gone >= w;
  return { over: false, round, rest, gone: rest ? gone - w : gone, long: rest ? r : w, next: rest ? (round + 1) * (w + r) : round === n - 1 ? total(of) : round * (w + r) + w };
}
/** The same place when the lengths were changed on the way: the same round and part, as far into it as before. */
function moved(sec, from, to) {
  const p = placeAt(sec, from), [w, r] = to;
  return Math.min(total(to), p.round * (w + r) + (p.rest ? w + Math.min(p.gone, r) : Math.min(p.gone, w)));
}

const whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
const wide = (c) => (/[\u2e80-\u9fff\uff00-\uffef]/.test(c) ? 1 : /[MWmw@%]/.test(c) ? 0.9 : /[A-Z]/.test(c) ? 0.68 : /[ iljtfrI.,:;'!|()]/.test(c) ? 0.34 : 0.57);
const lengthOf = (s, size) => [...s].reduce((n, c) => n + wide(c), 0) * size;
const X = 232, ROOM = 328;

app({
  start(g) {
    this.w = WORDS[g.lang] ?? WORDS.en;
    this.began = 0; this.paused = 0; this.sec = 0;            // began 0: not started. paused: the moment of the pause, or 0
    this.read(g);
    this.look(g, true);
  },
  read(g) {
    const k = g.load('kept'), now = +g.now();
    if (k?.v !== 1 || !Number.isFinite(k.began) || !Number.isFinite(k.paused) || k.began <= 0 || k.paused < 0) return;
    const of = Array.isArray(k.of) && whole(k.of[0], 1, 3600) && whole(k.of[1], 0, 3600) && whole(k.of[2], 1, 99) ? k.of.slice(0, 3) : NOW;
    const gone = (k.paused || now) - k.began, end = total(of) * 1000, same = of.every((v, i) => v === NOW[i]);
    if (gone < -5000 || (k.paused ? gone >= end || now - k.paused > OLD_PAUSE : gone >= end + (same ? SHOW_END : 0))) return;
    this.began = k.began; this.paused = k.paused;
    if (same) return;
    const sec = Math.max(0, gone / 1000);
    this.began += Math.round((sec - moved(sec, of, NOW)) * 1000);
    this.keep(g);
  },
  keep(g) { g.save('kept', { v: 1, began: this.began, paused: this.paused, of: NOW }); },
  gone(g) { return this.began ? Math.max(0, (this.paused || +g.now()) - this.began) : 0; },

  /** Draws, and wakes at the next full second. ahead: this picture comes in the middle of a second, and the glasses take no
   *  other for a second. So it shows the coming one already, and from then on every number is on time. */
  look(g, ahead = false) {
    clearTimeout(this.timer);
    // a clock that was set back takes the start with it: the rounds go on from where they were
    const now = +g.now();
    if (this.began && !this.paused && now < this.seen - 2000) { this.began -= this.seen - now; this.keep(g); }
    this.seen = now;
    const gone = this.gone(g), runs = this.began && !this.paused;
    this.sec = Math.floor((gone + 40) / 1000);                  // a timer may ring a moment early
    if (ahead && runs && gone > 40 && gone % 1000 > 40) this.sec++;
    const place = this.place = placeAt(this.sec, NOW);
    this.draw(g, place);
    // when nothing runs, only the time of day changes
    const due = runs && !place.over ? this.began + (this.sec + 1) * 1000 : (Math.floor(+g.now() / 60000) + 1) * 60000;
    this.timer = setTimeout(() => this.look(g, +g.now() - due > 300), Math.max(100, due - +g.now()));
  },
  /** Goes on from this full second, which begins now. */
  from(g, sec, runs = true) {
    const now = +g.now();
    this.began = now - sec * 1000; this.paused = runs ? 0 : now;
    this.keep(g); this.look(g);
  },
  /** What the wearer sees, or what the clock says when the picture is late. */
  here(g) { return Math.max(this.sec, Math.floor(this.gone(g) / 1000)); },

  tap(g) {
    if (!this.began || this.place.over) return this.from(g, 0);
    this.from(g, this.here(g), Boolean(this.paused));
  },
  up(g) {
    if (!this.began || this.place.over) return;
    this.from(g, placeAt(this.here(g), NOW).next ?? total(NOW), !this.paused);
  },
  down(g) { if (this.began && !this.place.over) this.from(g, 0); },

  long(s) { const m = Math.floor(s / 60); return fill(s < 60 ? this.w.s : s % 60 ? this.w.ms : this.w.m, { m, s: s % 60, ss: String(s % 60).padStart(2, '0') }); },
  draw(g, p) {
    const w = this.w, [work, rest, n] = NOW, ready = !this.began, still = ready || p.over, o = { a: p.round + 1, n };
    const left = p.over ? 0 : p.long - p.gone, clock = p.long > 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
    const light = this.paused && !p.over ? 4 : p.rest ? 4 : 15, width = p.rest ? 3 : 8;
    const shapes = [{ text: g.time(g.now()), at: [560, 20], size: 20, align: 'right', light: 4 }, { circle: [108, 138, 88], line: 1, width }];
    if (p.over) shapes.push({ circle: [108, 138, 88], line: 15, width: 8 }, { icon: 'check', at: [108, 138], size: 96, light: 15, width: 8 });
    else shapes.push({ arc: [108, 138, 88, 0, (360 * left) / p.long], line: light, width }, { text: clock, at: [108, 141], size: 60, bold: true, align: 'center', light: 15, room: 152 });

    const name = String(FIELDS.name ?? ''), plan = ready ? (rest ? fill(w.plan, { w: this.long(work), r: this.long(rest) }) : fill(w.only, { w: this.long(work) })) : '';
    if (ready) {
      const large = lengthOf(name, 36) <= ROOM * 0.96, two = lengthOf(plan, 24) > ROOM;
      shapes.push({ text: name, at: [X, large ? 88 : 80], size: large ? 36 : 24, bold: true, light: 15, room: ROOM, lines: 2 });
      shapes.push({ text: fill(w.rounds, o), at: [X, two ? 128 : 136], size: 24, light: 4, room: ROOM }, { text: plan, at: [X, two ? 172 : 170], size: 24, light: 4, room: ROOM, lines: 2 });
    } else {
      const two = lengthOf(name, 24) > ROOM * 0.96, word = p.over ? w.done : this.paused ? w.paused : p.rest ? w.rest : w.work;
      shapes.push({ text: name, at: [X, two ? 61 : 72], size: 24, light: 4, room: ROOM, lines: 2 });
      shapes.push({ text: word, at: [X, two ? 131 : 122], size: 60, bold: !p.rest || Boolean(this.paused), light: 15, room: ROOM });
      shapes.push({ text: fill(p.over ? w.all : this.paused ? (p.rest ? w.inRest : w.inWork) : w.round, o), at: [X, two ? 180 : 174], size: 24, light: 4, room: ROOM });
    }
    // one mark for each round: done, now, still to come
    const gap = n > 15 ? 4 : 6, each = (ROOM - (n - 1) * gap) / n;
    const high = n > 15 ? 14 : 8;
    for (let i = 0; i < n; i++) shapes.push({ box: [X + i * (each + gap), 214 - high / 2, each, high], round: Math.min(4, each / 2), fill: ready ? 1 : p.over || i < p.round ? 4 : i === p.round ? 15 : 1 });

    const bottom = ready ? w.start : p.over ? w.once : [this.paused ? w.goOn : w.pause, p.next >= total(NOW) ? w.finish : w.next, w.again].join('   ');
    const words = ready ? `${name}\n${fill(w.rounds, o)}, ${plan}` : p.over ? `${w.done}\n${fill(w.all, o)}` : `${this.paused ? w.paused : p.rest ? w.rest : w.work}, ${fill(w.left, { t: this.long(left) })}\n${fill(w.round, o)}`;
    g.draw({ shapes, bottom, words: still || g.lang === 'en' ? words : words.replace(', ', '，') });
  },
});
