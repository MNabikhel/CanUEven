import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP, nearest } from '../chat/map.mjs';
import { apart, mender } from '../chat/alike.mjs';
import { walkTo } from '../chat/walk-to.mjs';
import { PLACES } from '../panel/chat-places.js';
import { MARKS } from '../panel/chat-page.js';

// controls that need no entry, each with why
const SKIP = { '#hearing-why': 'only leads down to the reason on the same screen; there is nothing to set or to press for',
  '#for-it-copy': 'copies the words that stand above it, and is there only while the network stops the speech model' };

const html = fs.readFileSync(new URL('../panel.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

// the name the map knows a control by
function controls() {
  const found = [];
  for (const m of html.matchAll(/<(button|input|select|textarea|summary)\b[^>]*>/g)) {
    const [tag, kind] = m, id = attr(tag, 'id'), go = attr(tag, 'data-go');
    let key = id ? `#${id}` : '';
    if (attr(tag, 'type') === 'radio') key = `name=${attr(tag, 'name')}`;
    else if (!key && go) {
      // the same button stands in several places: inside a part with an id, that part is named too
      const part = [...html.slice(0, m.index).matchAll(/id="(fix-settings|cannot|try-home)"/g)].at(-1)?.[1];
      key = attr(tag, 'class') === 'go' || attr(tag, 'id') ? `go=${go}` : `go=${go}:${part}`;
    } else if (!key && kind === 'summary') {
      const details = [...html.slice(0, m.index).matchAll(/<details\b[^>]*>/g)].at(-1)[0];
      const words = /^\s*<span>([^<&]*)/.exec(html.slice(m.index + tag.length))?.[1];
      key = attr(details, 'id') ? `summary:#${attr(details, 'id')}` : `summary:${words.trim().replace(/ /g, '-')}`;
    } else if (!key && /\bshow-code\b/.test(attr(tag, 'class') ?? '')) key = 'text:show-code';
    else if (!key && html.slice(0, m.index).lastIndexOf('id="own-back"') > html.slice(0, m.index).lastIndexOf('</p>')) key = 'text:own-back';
    found.push(key || tag);
  }
  return found;
}

test('every control of the page is in the map', () => {
  const known = new Set(MAP.flatMap((e) => e.controls)), all = controls();
  assert.ok(all.length > 60);
  assert.deepEqual(all.filter((c) => !known.has(c) && !Object.hasOwn(SKIP, c)), []);
});

test('every entry has a place with a mark, words in both languages and what it does', () => {
  for (const e of MAP.filter((x) => x.place)) {
    assert.ok(Object.hasOwn(PLACES, e.place) && Object.hasOwn(MARKS, e.place), e.place);
    assert.ok(e.en.length + e.zh.length >= 2 && e.en[0] && e.zh[0] && e.does, e.place);
    assert.ok(e.zh.every((w) => /[\u3400-\u9fff]/.test(w)), e.place);
  }
});

test('everyday words find the control', () => {
  const WISHES = [["I don't want it to hear me", 'privacy'], ['show me the other AI', 'answers.from'], ['why is it slow', 'answers.think'], ['make the writing bigger', ''],
    ['connect my calendar', 'connect.calendar'], ['帮我连日历', 'connect.calendar'], ['add my to-do list', 'connect.add'], ['find my desktop icon', 'window.shortcut'],
    ['open settings', 'go.settings'], ['我想换个AI', 'answers.from'], ['为什么这么慢', 'answers.think'], ['check the key', 'answers.key-check']];
  for (const [said, place] of WISHES) assert.equal(walkTo(said)?.place, place, said);
});

test('badly typed words still find the control, and only offer it', () => {
  for (const [typed, place] of [['delet my notes', 'things.notes'], ['wen is my next meetng', 'connect.calendar'], ['swich to chinees', 'page.language'], ['opne my push up app', 'apps.list'], ['howdoi conectmy phone', 'home.connect']]) {
    assert.ok(nearest(typed).some((e) => e.place === place), `${typed}: ${nearest(typed).map((e) => e.place)}`);
  }
  assert.equal(apart('lsit', 'list'), 1); assert.equal(apart('biger', 'bigger'), 1); assert.equal(apart('cat', 'house'), 3);
  const mend = mender(['shopping list', 'set up the calendar']);
  assert.equal(mend('Shoping lsit, calend'), 'shopping list, calendar'); assert.equal(mend('setupthe calendar'), 'set up the calendar'); assert.equal(mend('zzzz qq'), 'zzzz qq');
});

test('an ordinary question gets no buttons from a word put right', () => {
  for (const asked of ['why is the sky blue', 'where do I begin with gardening', 'how do I charge a customer', 'what is a fair rent increase']) assert.deepEqual(nearest(asked), [], asked);
});
