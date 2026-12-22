// Example 3: changes something through a connector, with a yes each time.
app({
  async start(g) { this.at = 0; await this.load(g); },
  async load(g) {
    g.show({ body: 'One moment...' });
    this.todos = (await g.use('example', 'todos')).todos;
    this.at = Math.min(this.at, Math.max(0, this.todos.length - 1));
    this.draw(g);
  },
  draw(g, note = '') {
    if (!this.todos.length) return g.show({ body: 'All done.' });
    g.show({ top: note || `To do: ${this.todos.length}`, body: this.todos.map((t, i) => `${i === this.at ? '> ' : '   '}${t.text}`), bottom: 'Tap: done   Swipe: choose' });
  },
  up(g) { this.at = Math.max(0, this.at - 1); this.draw(g); },
  down(g) { this.at = Math.min(this.todos.length - 1, this.at + 1); this.draw(g); },
  async tap(g) {
    if (this.busy || !this.todos?.length) return;
    this.busy = true;
    try { await g.use('example', 'finish_todo', { id: this.todos[this.at].id }); await this.load(g); }
    catch (error) { this.draw(g, error.code === 'said-no' ? 'Left as it was' : error.message); }
    this.busy = false;
  },
});
