// Every screen that test/screens paints, checked without a browser: each text box is on the display, its lines fit in
// it, and no two boxes lie on each other. The same scenes are painted by test/screens/render.mjs to be looked at.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { endLongTimers } from './helpers.mjs';

endLongTimers(after);

// a stand-in for the phone's canvas, so the tools draw their pictures: of what is painted only the width of words is asked
const context = new Proxy({ font: '', canvas: {}, measureText(t) { const px = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 24); return { width: [...String(t)].reduce((n, c) => n + (c > '\u2e7f' ? px : px * 0.56), 0) }; }, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => context }), getElementById: () => null };
{ const kept = new Map(); globalThis.localStorage ??= { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) }; }
globalThis.Path2D ??= class { constructor() { return new Proxy({}, { get: () => () => {} }); } };
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const real = globalThis.fetch;
globalThis.fetch = async (u, ...more) => (typeof u === 'string' && u.startsWith('/') ? { ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(root, u), 'utf8')), text: async () => fs.readFileSync(path.join(root, u), 'utf8') } : real(u, ...more));

const { layout } = await import('./screens/frame.mjs');
const { pixelsOf } = await import('../glasses/text.js');
const scenes = fs.readdirSync(path.join(root, 'test', 'screens', 'scenes')).filter((f) => f.endsWith('.mjs'));

/** The lines of a text in a box as wide as this, broken as the display breaks them: by the dots of the letters. */
function lines(text, wide) {
  let n = 0;
  for (const hard of text.split('\n')) n += Math.max(1, Math.ceil(pixelsOf(hard) / (wide + 8)));
  return n;
}

for (const file of scenes) {
  test(`screens of ${file}: every text is on the display, in its box, and on nothing else`, async () => {
    const list = [];
    const { default: make } = await import(`./screens/scenes/${file}`);
    await make({ add: (id, lang, frame) => list.push({ id, lang, frame }) });
    assert.ok(list.length > 20, `${list.length} screens`);
    const bad = [];
    for (const { id, lang, frame } of list) {
      if (!frame) { bad.push(`${id} ${lang}: no frame`); continue; }
      const { texts, pictures } = layout(frame), say = (w) => bad.push(`${id} ${lang}: ${w}`);
      for (const t of [...texts, ...pictures]) if (t.x < 0 || t.y < 0 || t.x + t.w > 576 || t.y + t.h > 288) say(`off the display: ${t.x},${t.y},${t.w},${t.h}`);
      // a long message on its own scrolls (app.html): the scenes that have one say so in their id
      for (const t of texts) if (t.text.trim() && lines(t.text.replace(/\n+$/, ''), t.w) * 27 > t.h + 2 && !/speech-intel|scroll/.test(id)) say(`does not fit its box of ${t.h}: ${JSON.stringify(t.text.slice(0, 70))}`);
      // a box can be higher than its words (an answer's text and the line under it): what counts is where words stand
      const shown = texts.filter((t) => t.text.trim() && !t.under).map((t) => ({ ...t, h: Math.min(t.h, lines(t.text.replace(/\n+$/, ''), t.w) * 27 + 2) }));
      shown.forEach((a, i) => shown.slice(i + 1).forEach((b) => { if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h - 2 && b.y < a.y + a.h - 2) say(`${a.name} lies on ${b.name}`); }));
    }
    assert.deepEqual(bad, []);
  });
}
