// As much of a page as the screens in panel/ need to be drawn and pressed in a check: elements inside elements, what is
// focused, and the few selectors those files use ("#id", "tag", ".class", "[data-x=y]", "[data-x]", one inside another,
// or several with a comma).
const camel = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());

export function fakePage() {
  const page = { activeElement: null };
  /** As a browser: what is switched off, hidden or taken off the page cannot have the keyboard, and does not get it back. */
  const drops = (e) => { if (page.activeElement && e.contains(page.activeElement)) page.activeElement = null; };
  class El {
    constructor(tag) { Object.assign(this, { tag, childNodes: [], parentElement: null, dataset: {}, attrs: {}, on: {}, style: {}, value: '', className: '', id: '', words: '' }); }
    get hidden() { return Boolean(this.isHidden); }
    set hidden(on) { this.isHidden = on; if (on) drops(this); }
    get disabled() { return Boolean(this.isOff); }
    set disabled(on) { this.isOff = on; if (on) drops(this); }
    get children() { return this.childNodes.filter((n) => n instanceof El); }
    get firstChild() { return this.childNodes[0]; }
    get lastChild() { return this.childNodes.at(-1); }
    get firstElementChild() { return this.children[0] ?? null; }
    get classList() {
      const names = () => this.className.split(' ').filter(Boolean), set = (all) => { this.className = all.join(' '); };
      return { contains: (n) => names().includes(n), add: (n) => set([...new Set([...names(), n])]), remove: (n) => set(names().filter((x) => x !== n)),
        toggle: (n, on = !names().includes(n)) => set(on ? [...new Set([...names(), n])] : names().filter((x) => x !== n)) };
    }
    after(...all) { const p = this.parentElement; all.forEach((n) => n.remove?.()); p.childNodes.splice(p.childNodes.indexOf(this) + 1, 0, ...all); for (const n of all) if (n instanceof El) n.parentElement = p; }
    replaceWith(...all) { this.after(...all); this.remove(); }
    select() {}
    setSelectionRange(from, to) { this.selectionStart = from; this.selectionEnd = to; }
    get textContent() { return this.words + this.childNodes.map((n) => (n instanceof El ? n.textContent : n)).join(' '); }
    set textContent(text) { this.replaceChildren(); this.words = String(text); }
    append(...all) { for (const n of all) { if (n instanceof El) { n.remove(); n.parentElement = this; } this.childNodes.push(n); } }
    remove() { const p = this.parentElement; if (p) drops(this); if (p) p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentElement = null; }
    replaceChildren(...all) { for (const n of this.children) { drops(n); n.parentElement = null; } this.childNodes = []; this.append(...all); }
    contains(n) { for (let e = n; e; e = e.parentElement) if (e === this) return true; return false; }
    fits(one) {
      const checked = one.endsWith(':checked');
      const m = /^([\w-]*)(?:#([\w-]+))?(?:\.([\w-]+))?(?:\[([\w-]+)(?:="?([^"\]]*)"?)?\])?$/.exec(checked ? one.slice(0, -8) : one);
      if (!m) throw new Error(`fixtures/dom.mjs does not know ${one}`);
      const [, tag, id, name, attr, is] = m, has = attr?.startsWith('data-') ? this.dataset[camel(attr.slice(5))] : this.attrs[attr] ?? (attr === 'for' ? this.htmlFor : attr === 'value' ? this.value : undefined);
      return (!checked || this.checked) && (!tag || tag === this.tag) && (!id || id === this.id) && (!name || this.className.split(' ').includes(name)) && (!attr || (has !== undefined && (is === undefined || has === is)));
    }
    querySelectorAll(what) {
      if (what.includes(',')) return what.split(',').flatMap((one) => this.querySelectorAll(one));
      const inside = (e) => e.children.flatMap((k) => [k, ...inside(k)]);
      let from = [this];
      for (const one of what.trim().split(/\s+/)) from = [...new Set(from.flatMap(inside))].filter((e) => e.fits(one));
      return from;
    }
    querySelector(what) { return this.querySelectorAll(what)[0] ?? null; }
    closest(what) { for (let e = this; e; e = e.parentElement) if (e.fits(what)) return e; return null; }
    setAttribute(name, value) { this.attrs[name] = String(value); }
    addEventListener(type, run) { (this.on[type] ??= []).push(run); }
    focus() { if (this.disabled) return; for (let e = this; e; e = e.parentElement) if (e.hidden) return; page.activeElement = this; }
    scrollIntoView() {}
    /** What a person does with it. */
    say(type, more = {}) { const event = { target: this, preventDefault() {}, ...more }; this[`on${type}`]?.(event); for (const run of this.on[type] ?? []) run(event); }
    press(more) {
      if (this.tag === 'summary') { const d = this.parentElement; d.open = !d.open; d.say('toggle'); }           // as a browser does
      this.say('click', more);
    }
  }
  page.createElement = (tag) => new El(tag);
  /** Can a person see it: it is on the page, and nothing around it is hidden. */
  page.seen = (e, box) => {
    for (let x = e; x; x = x.parentElement) {
      if (x.hidden || (x.parentElement?.tag === 'details' && !x.parentElement.open && x.tag !== 'summary')) return false;
      if (x === box) return true;
    }
    return false;
  };
  return page;
}
