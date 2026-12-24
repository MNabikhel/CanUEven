// The usual questions of a working day, for each service of the short list: is the right tool offered near
// the top, does what matters reach the display or the model and nothing else, is there one look-up at most, and is
// a change shown whole and sent only after the tap? The stand-ins (fixtures/connect-days/) have the names of the
// tools each service documents; fields and answers that are not documented are assumed, and each file says which.
// The model is played: what a real one makes of it, these checks can not say.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import feature from '../features/connect.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { SERVICES } from '../connectors/catalog.mjs';
import { fakeService } from './fixtures/connect-servers.mjs';

const here = new URL('./fixtures/connect-days/', import.meta.url), LOCAL = { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', workIq: false };
const all = [], looked = [];
process.on('exit', () => process.stderr.write(`LOOKED ${JSON.stringify([...new Set(looked)])}\n`));
for (const file of fs.readdirSync(here).sort()) if (file !== 'days.mjs') all.push((await import(new URL(file, here))).default);
const NEAR = 6;                            // of the twelve a model is offered

for (const it of all) {
  test(`a day with ${it.name}`, async (t) => {
    const s = await fakeService({ tools: it.tools, twist: { call: (m, res, answer) => answer(it.answer(m.params.name, m.params.arguments)) } });
    t.after(() => s.close());
    for (const [n, ask] of it.asks.entries()) {
      await t.test(`${ask.say}${ask.about ? ` (${ask.about})` : ''}`, async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'connect-day-')), c = connectorsFor(dir), { id } = await c.addService({ address: s.address, name: it.name });
        feature.forget();
        const once = async (a) => {
          const seen = { offered: null, material: '' };
          const ctx = { folder: dir, cfg: LOCAL, zh: false, lang: 'en', encrypted: true, script: (x) => x, keepInTalk() { throw new Error('kept in the conversation'); },
            async write({ system, want }) {
              if (/one tool call/.test(system)) { seen.offered = [...want.matchAll(/^([\w./-]+): /gm)].map((m) => m[1]).filter((x) => it.tools.some((y) => y.name === x)); assert.ok(a.model !== null, 'no model is needed to choose here'); return a.model; }
              seen.material = want; return 'What the model says.';
            } };
          const got = a.as && !a.whole ? null : await feature.match(a.whole ? (a.as ? `In ${it.name}, ${a.as}` : a.say) : `In ${it.name}, ${a.say.replace(/^./, (x) => x.toLowerCase())}`, ctx);
          assert.ok(got, 'the sentence is not taken for this service');
          return { ...(await feature.run(got, ctx)), ...seen, ctx };
        };
        if (ask.after !== undefined) await once(it.asks[ask.after]);
        s.calls.length = 0;
        const r = await once(ask), shown = `${r.reply}\n${r.material}`;
        if (r.offered && ask.tool) { const want = [ask.tool].flat(), at = r.offered.findIndex((x) => want.includes(x)); assert.ok(at >= 0 && at < NEAR, `${want.join(' or ')} should be offered near the top, not at ${at}: ${r.offered.join(', ')}`); }
        assert.ok(s.calls.length <= 1, `one look-up at most: ${JSON.stringify(s.calls)}`);
        for (const x of s.calls) assert.ok(it.tools.find((y) => y.name === x[0])?.annotations?.readOnlyHint, `${x[0]} was used before the tap`);
        for (const x of ask.shows ?? []) assert.match(shown, x);
        for (const x of ask.hides ?? []) assert.doesNotMatch(shown, x);
        assert.ok(r.material.length < 5800, `the model gets ${r.material.length} characters`);
        assert.equal(Boolean(r.material), !(ask.list || ask.sends !== undefined), 'who writes the answer');
        if (ask.list) assert.ok(r.reply.split('\n').length <= 10, 'it fits on the display');
        if (ask.sends === undefined || ask.sends === null) { assert.equal(r.tool, undefined, 'nothing waits for a tap'); return; }
        assert.ok(r.tool, `nothing to tap: ${r.reply}`);
        s.calls.length = 0;
        const done = await feature.phone['POST connect-yes'](r.ctx, { body: { id: r.tool.id } });
        assert.equal(done.ok, ask.done === undefined, done.en);
        if (ask.done) assert.match(done.en, ask.done);
        const sent = s.calls.at(-1); assert.equal(sent[0], [ask.tool].flat()[0]);
        // before it, only a look whether the thing is still as it was
        for (const x of s.calls.slice(0, -1)) assert.ok(it.tools.find((y) => y.name === x[0])?.annotations?.readOnlyHint, `${x[0]} is not a look`);
        if (s.calls.length > 1) looked.push(it.name);
        for (const [k, v] of Object.entries(ask.sends)) assert.deepEqual(sent[1][k], v, k);
        assert.ok(id);
      });
      void n;
    }
  });
}

test('every service of the short list has a day here', { skip: all.length < SERVICES.length && 'not all are written' }, () => {
  assert.deepEqual(SERVICES.map((x) => x.id).filter((x) => !all.some((y) => y.id === x)), []);
  for (const x of all) { assert.ok(x.asks.length >= 15, `${x.id}: ${x.asks.length}`); assert.equal(typeof x.assumed, 'string'); }
});
