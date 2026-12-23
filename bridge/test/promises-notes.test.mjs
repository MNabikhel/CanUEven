// docs/security.md, on who reads what you kept: a note is read by a model on this very computer when a question needs it,
// never by a model on another computer; cards, talks and your own words by no model. (A cloud service: promises-off.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { mayTell } from '../assistant/run.mjs';

const MARKS = ['Kirschkern', 'Zitronenfink', 'Rednerpilz', 'Nachtigallo'];
const JSON_TYPE = { 'Content-Type': 'application/json' }, GLASSES = { 'X-Tools': Buffer.from('{}').toString('base64') };
const sent = (w, from) => async (route, body) => { const r = await w.post(route, JSON.stringify(body ?? {}), { from, headers: JSON_TYPE }); assert.equal(r.status, 200, `${route}: ${r.text}`); return r.json; };
const say = (w, text) => w.ask(text, { headers: GLASSES });
const KEPT = async (w) => {
  const pc = sent(w, 'computer');
  await pc('pc/kept-switch', { on: true });
  const id = (await say(w, 'Remember that the Berlin hotel is called Kirschkern')).tool.id;
  await sent(w, 'phone')('do/kept-yes', { id });
  await pc('pc/cards-save', { title: 'Berlin words', text: 'Zitronenfink = a bird in Berlin' });
  await pc('pc/stage-save', { title: 'Berlin talk', kind: 'points', text: '- Rednerpilz about Berlin' });
  await pc('pc/words', { add: 'Nachtigallo', heard: 'nightingale oh' });
};
const ASKED = ['Find everything about the Berlin trip', 'What do I have about Berlin?', 'What did I keep about Berlin, and what should I pack?'];

test('a model on this computer may read a note, and no card, talk or word of yours', async (t) => {
  const w = await watched(t, { marks: MARKS });
  await KEPT(w);
  for (const q of ASKED) assert.match(JSON.stringify(await say(w, q)), /\w/);
  assert.equal(w.model.got('Kirschkern'), true, 'the note that fits is read: the page says it may be');
  for (const m of MARKS.slice(1)) assert.equal(w.model.got(m), false, m);
});

// Another computer of yours cannot be stood up here, so the rule that decides is asked itself.
test('a model on another computer, and a cloud service, may not be told a note or a paper', () => {
  const to = (llmUrl, cloud = false) => ({ folder: '', cfg: { llmUrl, provider: { cloud } } });
  for (const of of [{ id: 'own:notes' }, { id: 'own:papers' }]) {
    assert.equal(mayTell({ of }, to('http://127.0.0.1:1234/v1')), true);
    for (const there of ['http://192.168.1.5:1234/v1', 'http://10.0.0.7:1234/v1', 'http://my-pc.local:1234/v1', 'https://llm.example.com/v1']) assert.equal(mayTell({ of }, to(there)), false, there);
    assert.equal(mayTell({ of }, to('http://127.0.0.1:1234/v1', true)), false, 'a cloud service');
  }
});
