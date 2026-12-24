# Four complete answers

The wish: "a tea timer, I choose the minutes"

NAME: Tea Timer
ABOUT: Counts down the minutes your tea needs, on a ring that empties
```js
const MIN = 60000;
app({
  start(g) {
    this.minutes = g.load('minutes', 4);
    this.end = g.load('end', 0);                       // still running when the app is opened again
    if (this.end && g.now() - this.end > 10 * MIN) this.end = 0;
    this.draw(g);
  },
  draw(g) {
    const zh = g.lang !== 'en', left = this.end ? this.end - g.now() : this.minutes * MIN, done = this.end && left <= 0;
    const part = Math.max(0, Math.min(1, left / (this.minutes * MIN))), s = Math.max(0, Math.ceil(left / 1000));
    const time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const say = done ? (zh ? '茶好了' : 'Your tea is ready') : this.end ? (zh ? '泡茶中' : 'Tea is brewing') : zh ? '泡几分钟？' : 'How long?';
    g.draw({
      shapes: [
        { circle: [170, 130, 100], line: 3, width: 12 },
        part > 0 && { arc: [170, 130, 100, 0, 360 * part], line: 15, width: 12 },
        done ? { icon: 'check', at: [170, 130], size: 100 } : { text: time, at: [170, 130], size: 60, bold: true, align: 'center' },
        { icon: 'cup', at: [330, 86], size: 56, light: 8 },
        { text: say, at: [302, 160], size: 28, light: 12, room: 260, lines: 2 },
      ],
      bottom: done ? (zh ? '轻点：再泡一杯' : 'Tap: another cup') : this.end ? (zh ? '轻点：停止' : 'Tap: stop') : zh ? '轻点：开始   滑动：分钟' : 'Tap: start   Swipe: minutes',
      words: done ? say : `${say} ${time}`,
    });
  },
  tap(g) {
    g.remind(null);
    if (this.end) this.end = 0;
    else {
      this.end = g.now().getTime() + this.minutes * MIN;
      g.remind(this.end, g.lang === 'en' ? 'Your tea is ready' : '茶好了');
    }
    g.save('end', this.end);
    this.draw(g);
  },
  change(g, by) {
    if (this.end) return;
    this.minutes = (this.minutes + by + 14) % 15 + 1;   // 1 to 15, and round again
    g.save('minutes', this.minutes);
    this.draw(g);
  },
  up(g) { this.change(g, 1); },
  down(g) { this.change(g, -1); },
  tick(g) { if (this.end) this.draw(g); },
});
```

The wish: "what is left of my day in my calendar"

NAME: Day Left
ABOUT: The rest of today as a line, with your next event and how soon it starts
USES: calendar | events | to show what is still to come today
```js
const MIN = 60000;
app({
  async start(g) {
    this.at = 0;
    await this.look(g);
  },
  async look(g) {
    if (this.busy) return;
    this.busy = true;
    if (!this.events) g.show({ top: 'Your day', body: 'Looking in your calendar...', bottom: 'One moment' });
    try {
      const { events } = await g.use('calendar', 'events', { days: 1 });
      this.events = events.filter((e) => !e.allDay && e.end > g.now());
      this.problem = '';
    } catch (error) { this.problem = error.message; }
    this.looked = g.now().getTime();
    this.busy = false;
    this.draw(g);
  },
  soon(g, e) {
    const min = Math.ceil((e.start - g.now()) / MIN);
    return min <= 0 ? 'now' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
  },
  draw(g) {
    if (this.problem && !this.events) { g.show({ top: 'Your day', body: this.problem, bottom: 'Tap: try again' }); return; }
    const list = this.events = this.events.filter((e) => e.end > g.now());
    if (!list.length) {
      g.draw({ shapes: [{ icon: 'moon', at: [288, 96], size: 110 }, { text: 'Nothing more today', at: [288, 200], size: 34, align: 'center' }], bottom: 'Tap: look again', words: 'Nothing more today' });
      return;
    }
    this.at %= list.length;
    const e = list[this.at], clock = (t) => new Date(t).toLocaleTimeString(g.lang, { hour: 'numeric', minute: '2-digit' });
    // the line: from now to midnight, or a little further when something ends later
    const now = g.now().getTime(), night = new Date(now).setHours(24, 0, 0, 0), to = Math.max(night, ...list.map((x) => x.end));
    const x = (t) => 30 + 516 * Math.max(0, Math.min(1, (t - now) / (to - now)));
    g.draw({
      shapes: [
        { text: this.soon(g, e), at: [30, 52], size: 62, bold: true, room: 516 },
        { text: e.title, at: [30, 124], size: 30, light: 13, room: 516, lines: 2 },
        { text: [clock(e.start), e.where].filter(Boolean).join('   '), at: [30, 176], size: 22, light: 8, room: 516 },
        { path: [30, 222, 546, 222], line: 4, width: 4 },
        list.map((o, i) => ({ box: [x(o.start), 212, Math.max(6, x(o.end) - x(o.start)), 20], round: 5, fill: i === this.at ? 15 : 6 })),
        { circle: [30, 222, 6], fill: 15 },
      ],
      bottom: list.length > 1 ? 'Tap: look again   Swipe: next event' : 'Tap: look again',
      words: `${e.title}, ${this.soon(g, e)}`,
    });
  },
  async tap(g) { await this.look(g); },
  move(g, by) {
    if (!this.events?.length) return;
    this.at = (this.at + by + this.events.length) % this.events.length;
    this.draw(g);
  },
  up(g) { this.move(g, -1); },
  down(g) { this.move(g, 1); },
  async tick(g) {
    if (this.busy || !this.events) return;
    if (g.now() - this.looked > 5 * MIN) await this.look(g);
    else if (this.drawn !== g.now().getMinutes()) { this.drawn = g.now().getMinutes(); this.draw(g); }
  },
});
```

The wish: "count the books I read this year, I want to read twelve"

NAME: Book Shelf
ABOUT: Every book you finish stands on the shelf, twelve for the year
```js
const GOAL = 12, TALL = [96, 118, 88, 110, 124, 92, 114, 100, 120, 90, 106, 116], WIDE = [30, 24, 34, 26, 30, 36, 24, 32, 28, 34, 26, 30];
app({
  start(g) { this.fall = 0; this.look(g); this.draw(g); },
  look(g) {                                     // each year has its own shelf, also when the year changes while it is open
    const year = g.now().getFullYear();
    if (year !== this.year) { this.year = year; this.read = g.load(`read ${year}`, 0); }
  },
  book(i) {                                     // an outline with a thin band: filled books would glare
    const x = 36 + (i % GOAL) * 42 + (38 - WIDE[i % GOAL]) / 2, lift = i === this.read - 1 ? this.fall : 0, y = 226 - TALL[i % GOAL] - lift, w = WIDE[i % GOAL];
    return [{ box: [x, y, w, TALL[i % GOAL]], round: 3, line: lift ? 15 : 11, width: 2, fill: 1 }, { path: [x + 5, y + 18, x + w - 5, y + 18], line: lift ? 15 : 6, width: 3 }];
  },
  draw(g) {
    const n = this.read, shelf = n ? n - Math.floor((n - 1) / GOAL) * GOAL : 0, first = n - shelf;      // more than twelve: a new shelf
    g.draw({
      shapes: [
        { text: String(n), at: [30, 52], size: 68, bold: true },
        { text: n < GOAL ? `of ${GOAL} books in ${this.year}` : `books in ${this.year}. Goal reached!`, at: [n > 9 ? 124 : 84, 58], size: 26, light: 11, room: 420 },
        { path: [24, 229, 552, 229], line: 13, width: 5 },
        Array.from({ length: shelf }, (_, i) => this.book(first + i)),
      ],
      bottom: n ? 'Tap: one more book   Swipe: take one off' : 'Tap: one more book',
      words: `${n} of ${GOAL} books in ${this.year}`,
    });
  },
  add(g, by) {
    this.look(g);
    if (this.read + by < 0) return;
    this.read += by; g.save(`read ${this.year}`, this.read);
    this.fall = by > 0 ? 24 : 0;                // the new book is still in the air: tick() puts it down
    this.draw(g);
  },
  tap(g) { this.add(g, 1); },
  up(g) { this.add(g, -1); },
  down(g) { this.add(g, -1); },
  tick(g) { if (this.fall) { this.fall = 0; this.draw(g); } },
});
```

The wish: "the wines I taste, I say the name and my points"

NAME: Wine Points
ABOUT: Say a wine and your points out of twenty, and see your best ones as bars
```js
const ROWS = 4;
app({
  start(g) { this.wines = g.load('wines', []); this.at = -1; this.say = ''; this.draw(g); },      // at: the chosen wine, -1 for none
  draw(g) {
    const list = this.wines, first = Math.max(0, this.at - ROWS + 1), newest = Math.max(0, ...list.map((w) => w.when));
    g.draw({
      shapes: [
        !list.length && [                       // the picture as it will be, still empty
          [78, 126, 174, 222].map((y) => ({ box: [330, y - 9, 140, 18], round: 4, line: 3, width: 2 })),
          { icon: 'cup', at: [160, 90], size: 80, light: 8 }, { text: this.say || 'Say a wine and your points', at: [30, 186], size: 26, room: 280, lines: 3 }],
        list.length > 0 && { text: this.say || (this.at >= 0 ? list[this.at].name : 'The best first'), at: [30, 32], size: 24, light: this.say || this.at >= 0 ? 15 : 8, room: 516 },
        list.slice(first, first + ROWS).map((w, i) => {
          const y = 78 + i * 48, on = first + i === this.at;
          return [
            on && { box: [18, y - 23, 540, 46], round: 8, line: 15, width: 2 },
            { text: w.name, at: [30, y], size: 24, light: on || w.when === newest ? 15 : 9, room: 280 },
            { box: [330, y - 9, 140, 18], round: 4, fill: 2 }, w.points > 0 && { box: [330, y - 9, 7 * w.points, 18], round: 4, fill: on ? 15 : 8 },
            { text: String(w.points), at: [546, y], size: 26, bold: true, align: 'right' },
          ];
        }),
      ],
      bottom: this.at >= 0 ? 'Tap: take it off   Swipe: choose' : `Tap: say a wine${this.before ? '   Swipe up: undo' : list.length ? '   Swipe down: choose' : ''}`,
      words: this.say || (list.length ? `Best: ${list[0].name}, ${list[0].points}` : 'No wines yet'),
    });
  },
  change(g, wines, say) {                       // every change goes through here, so every one can be taken back
    this.before = this.wines; this.at = -1; this.say = say;
    this.wines = wines.sort((a, b) => b.points - a.points); g.save('wines', this.wines);
    this.draw(g);
  },
  async add(g) {
    let said = '';
    try { said = await g.listen('The wine and your points\nLike: Rioja, sixteen'); } catch (error) { this.say = error.message; return this.draw(g); }
    const { words, numbers, instead } = g.parts(said), points = numbers.at(-1), last = [...this.wines].sort((a, b) => b.when - a.when)[0];
    const name = words || (instead && last ? last.name : '');        // "no, seventeen": the last wine gets other points
    if (!name || !(points >= 0 && points <= 20)) { this.say = said ? `Heard "${said}". Say a wine and 0 to 20.` : 'I did not hear anything.'; return this.draw(g); }
    const others = this.wines.filter((w) => !(instead && w === last) && w.name.toLowerCase() !== name.toLowerCase());
    this.change(g, [...others, { name, points, when: g.now().getTime() }], `${name}: ${points} points`);
  },
  async tap(g) {
    if (this.at < 0) return this.add(g);
    const gone = this.wines[this.at];
    this.change(g, this.wines.filter((w) => w !== gone), `${gone.name} is off the list`);
  },
  up(g) {
    if (this.at < 0 && this.before) { this.wines = this.before; this.before = null; g.save('wines', this.wines); this.say = 'Taken back'; } else if (this.at >= 0) { this.at--; this.say = ''; }
    this.draw(g);
  },
  down(g) { if (this.wines.length) { this.at = Math.min(this.at + 1, this.wines.length - 1); this.say = ''; } this.draw(g); },
});
```
