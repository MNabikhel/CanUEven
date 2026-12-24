// Example 2: listens, asks the model, and keeps a list.
app({
  start(g) { this.teas = g.load('teas', []); this.at = 0; this.draw(g); },
  draw(g) {
    const t = this.teas[this.at];
    if (!t) return g.show({ body: 'No teas yet.\nTap and say what you are drinking and whether you like it.', bottom: 'Tap: add one' });
    g.show({ top: `Tea ${this.at + 1} of ${this.teas.length}`, body: [t.said, '', t.short], bottom: 'Tap: add one   Swipe: others' });
  },
  async tap(g) {
    if (this.busy) return;
    this.busy = true;
    try {
      const said = await g.listen('Which tea, and how is it?');
      if (said) {
        g.show({ body: 'One moment...' });
        let short = '';
        try { short = await g.ask(`Give this tea note a title of at most four words: "${said}"`); } catch { short = '(no title)'; }
        this.teas.unshift({ said, short: short.split('\n')[0], at: g.now() });
        this.teas = this.teas.slice(0, 50);
        g.save('teas', this.teas);
        this.at = 0;
      }
      this.draw(g);
    } finally { this.busy = false; }
  },
  down(g) { this.at = Math.min(this.teas.length - 1, this.at + 1); this.draw(g); },
  up(g) { this.at = Math.max(0, this.at - 1); this.draw(g); },
});
