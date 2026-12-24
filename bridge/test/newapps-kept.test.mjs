// What a person says to one of the eight newer included apps stays on this computer: in that app's own file and
// nowhere else, printed nowhere, asked of no model (test/fixtures/watch.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

// [app, what is said into it, the made-up word that stands for something private]
const CASES = [
  ['paper-kites', 'Quastelhof owes me the budget by Thursday', 'Quastelhof'],
  ['big-climb', '31 quastelhofs by Thursday', 'Quastelhof'],
  ['money-tank', ['four hundred a month', 'spent eight on Quastelhof'], 'Quastelhof'],
  ['fridge-shelf', 'Quastelhof sauce', 'Quastelhof'],
  ['fair-split', 'Quastelhof paid twelve for milk', 'Quastelhof'],
  ['coffee-round', 'Quastelhof, tea with milk', 'Quastelhof'],
];

for (const [id, said, mark] of CASES) {
  test(`${id}: what is said stays in the app's own file`, async (t) => {
    const w = await watched(t, { marks: [mark] });
    const post = (route, body) => w.post(`do/${route}`, body, { headers: { 'Content-Type': 'application/json' } });
    let view = (await post('app-open', { id, lang: 'en' })).json.view;
    for (const words of [said].flat()) {
      // what a tap leads to differs: touch until the app listens (a touch answers with the screen it led to)
      for (const touch of ['tap', 'tap', 'down', 'tap', 'up', 'tap']) {
        if (view.hear) break;
        view = (await post('app-touch', { s: view.id, n: view.n, what: touch, lang: 'en' })).json;
      }
      assert.ok(view.hear, `${id} never listened: ${view.lines.join(' / ')}`);
      view = (await post('app-sound', { s: view.id, hear: view.hear, words, lang: 'en' })).json;
    }
    // some ask for one more tap before they keep it
    for (let i = 0; i < 50 && !w.files(mark).length; i += 1) { await new Promise((r) => setTimeout(r, 100)); if (i === 10) await post('app-touch', { s: view.id, what: 'tap', lang: 'en' }); }
    assert.ok(w.files(mark).length, `${id} kept nothing of what was said`);
    w.stays(mark, { in: [`apps/${id}/data.json`], model: false });
  });
}
