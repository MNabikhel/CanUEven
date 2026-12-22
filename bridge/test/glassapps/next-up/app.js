// Example 1: reads a connector, counts down, and reminds.
app({
  events: [],
  async start(g) { await this.load(g); },
  async load(g) {
    this.busy = true;
    g.show({ body: 'Looking at your calendar...' });
    try {
      const { events } = await g.use('calendar', 'events', { days: 2, most: 10 });
      this.events = events.filter((e) => !e.allDay);
      this.at = g.now();
      g.remind(null);
      for (const e of this.events.slice(0, 2)) if (e.start - g.now() > 5 * 60000) g.remind(e.start - 5 * 60000, `${e.title} in 5 minutes${e.where ? `, ${e.where}` : ''}`);
      this.busy = false;
      this.draw(g);
    } catch (error) {
      this.events = [];
      g.show({ body: error.message, bottom: 'Tap: try again' });
    }
    this.busy = false;
  },
  left(ms) {
    const m = Math.ceil(ms / 60000);
    return ms <= 0 ? 'now' : m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h ${m % 60} min`;
  },
  draw(g) {
    const next = this.events.filter((e) => e.end > g.now()).slice(0, 2);
    if (!next.length) return g.show({ body: 'Nothing more today or tomorrow.', bottom: 'Tap: look again' });
    g.show({ body: next.flatMap((e, i) => [...(i ? [''] : []), `${this.left(e.start - g.now())}: ${e.title}`, `${e.time}${e.where ? `, ${e.where}` : ''}`]), bottom: 'Tap: look again   Double tap: close' });
  },
  tick(g) { if (!this.busy && this.events.length) this.draw(g); },
  tap(g) { if (!this.busy) return this.load(g); },
});
