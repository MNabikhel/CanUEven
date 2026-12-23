// "Walk me through closing the shop" with the wearer's own paper or note (features/walk.mjs, papers/cut.mjs,
// glasses/steps.js): the right paper is found, what is shown is cut from it and nothing is left out, a warning stands
// with its step, the place is kept, and no model but one on this computer reads a word. Every paper here is made up.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PAPERS, NOT_WALKS } from './fixtures/instructions.mjs';
import walk, { walkRequest, readStarts, onScreens, WHERE_RULES } from '../features/walk.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import papersFeature, { listPapers } from '../features/papers.mjs';
import { aboutStep } from '../features/steps.mjs';
import { makeTools } from '../glasses/index.js';
import { LINES, wrapDots } from '../glasses/text.js';

const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const HERE = { provider: {}, llmUrl: 'http://127.0.0.1:1234/v1' }, CLOUD = { provider: { cloud: true }, llmUrl: 'https://example.com/v1' };
/** A folder with these papers and notes in it, and what a feature is given. asked: what was sent to the model. */
function own({ papers = [], notes = [], model = null, cfg = HERE, ...more } = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-walk-')), asked = []; dirs.push(folder);
  if (papers.length) fs.mkdirSync(path.join(folder, 'papers'));
  papers.forEach((p, i) => fs.writeFileSync(path.join(folder, 'papers', `${(i + 1).toString(16).padStart(12, '0')}.txt`), `${JSON.stringify({ name: p.name, title: p.title ?? '', kind: 'text', pages: 1, note: p.note2 ?? '', added: i + 1, chars: p.text.length })}\n${p.text}`));
  if (notes.length) fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, ...(more.encryptedOnly ? { encryptedOnly: true } : {}), items: notes.map((text, i) => ({ id: `n${i}`, at: Date.UTC(2026, 11, 3, 12), kind: 'said', text })) }));
  return { folder, cfg, lang: 'en', zh: false, encrypted: false, asked, script: async (t) => t, write: async (o) => { asked.push(o); if (model === null) throw new Error('no model'); return typeof model === 'function' ? model(o) : model; }, ...more };
}
const zhOf = (s) => /[\u4e00-\u9fff]/.test(s);
async function ask(ctx, text) { const c = Object.assign(ctx, { text, zh: zhOf(text), lang: zhOf(text) ? 'zh' : 'en' }), got = await walk.match(text, c); return got && { got, ...(await walk.run(got, c)) }; }
const flat = (s) => String(s).replace(/\s+/g, '');
/** The steps as they are shown, put together again from their screens: [text]. */
const shown = (tool) => { const out = []; for (const s of tool.steps) if (s.n) out[s.n - 1] = (out[s.n - 1] ?? '') + s.text; return out; };
/** Said to the glasses and kept: a note, not a paper on My things. */
const SPOKEN = /^(?:Note 3|语音笔记)/;
/** A step without what may stand around it: the warning beside it, the paper's own number, a comma at its end. */
const bare = (step, p) => (p.warnings ?? []).reduce((s, w) => (p.steps.some((x) => x.includes(w.text)) ? s : s.replace(flat(w.text), '')), flat(step)).replace(/^\d+\.(?=\D)/, '').replace(/[,，]+$/, '');
const onlyOnce = PAPERS.filter((p, i) => PAPERS.findIndex((q) => q.name === p.name) === i);

test('what is asked: a walk through something, where they were, and nothing else', () => {
  for (const [said, topic, more = {}] of [['Walk me through closing the shop', 'closing the shop'], ['Walk me through my closing checklist', 'my closing checklist', { own: true }], ['Go through my closing checklist', 'my closing checklist', { own: true }],
    ['Walk me through closing the shop from my papers', 'closing the shop', { source: 'papers' }], ['带我一步一步做打烊检查', '打烊检查'], ['继续我的打烊清单', '打烊清单', { goOn: true }], ['continue with my closing checklist', 'my closing checklist', { goOn: true }]]) {
    const got = walkRequest(said); assert.ok(got, said); assert.equal(got.topic, topic, said);
    for (const [k, v] of Object.entries(more)) assert.equal(got[k], v, `${said}: ${k}`);
  }
  for (const said of ['Where was I?', 'where were we', 'What step was I on?', 'where did I stop', '我做到哪了？', '刚才到哪一步了']) assert.deepEqual(walkRequest(said), { where: true }, said);
  for (const said of ['', 'walk me through it', 'Where was I born?', 'Where was Mozart born', 'What is a checklist?', '哪里有步行街']) assert.equal(walkRequest(said), null, said);
});

test('every way of asking finds its paper and its part of it, among all the others', async (t) => {
  const wrong = [];
  // two papers are about closing a shop; each is tried with the ones about other things
  for (const p of PAPERS) {
    const others = onlyOnce.filter((q) => q.name !== p.name && !(['closing the shop', '关店', '關店'].some((w) => p.ask.join().includes(w)) && /closing-note|Note 3|语音|關店|手册|handbook|kitchen|后厨/.test(q.name)));
    const said0 = SPOKEN.test(p.name), ctx = own({ papers: said0 ? others : [...others, p], notes: said0 ? [p.text] : [] });
    for (const said of p.ask) {
      const got = await ask(ctx, said), f = got?.got.found;
      if (said0 ? f?.source.kind !== 'note' : f?.source.name !== p.name) { wrong.push(`${said} -> ${f?.source.name ?? got?.reply ?? 'nothing'} instead of ${p.name}`); continue; }
      if (p.section && f.source.text.slice(f.from, f.to).trim().split('\n')[0].trim() !== p.section && !flat(f.source.text.slice(Math.max(0, f.from - 40), f.from + 40)).includes(flat(p.section))) wrong.push(`${said} -> not the part "${p.section}"`);
      if (p.steps === null) { if (got.tool?.kind !== 'papers' || !got.tool.note) wrong.push(`${said} -> steps where nobody can tell`); continue; }
      if (got.tool?.kind !== 'steps') { wrong.push(`${said} -> no steps: ${got.reply.slice(0, 60)}`); continue; }
      const s = shown(got.tool);
      if (s.length !== p.steps.length || s.some((x, i) => bare(x, p) !== bare(p.steps[i], p))) wrong.push(`${said} -> ${s.length} steps for ${p.steps.length}: ${JSON.stringify(s.find((x, i) => bare(x, p) !== bare(p.steps[i] ?? '', p)) ?? '').slice(0, 160)}`);
    }
    t.diagnostic(p.name);
  }
  assert.deepEqual(wrong, []);
});

test('a warning is on the display with the step it belongs to, whole', async () => {
  const wrong = [];
  for (const p of PAPERS.filter((q) => q.steps && q.warnings?.length)) {
    const { tool } = await ask(own(SPOKEN.test(p.name) ? { notes: [p.text] } : { papers: [p] }), p.ask[0]), at = tool.steps;
    for (const { text, with: beside } of p.warnings) {
      const near = beside.some((n) => flat(at.filter((s, i) => s.n === n || (n === 1 && s.where === 'before') || (n === tool.of && s.where === 'after')).map((s) => s.text).join('')).includes(flat(text)));
      if (!near) wrong.push(`${p.name}: ${text}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('no number of the part asked for is lost, whatever is shown beside the steps', async () => {
  for (const p of PAPERS.filter((q) => q.steps && !q.section)) {
    const { tool } = await ask(own(SPOKEN.test(p.name) ? { notes: [p.text] } : { papers: [p] }), p.ask[0]), all = tool.steps.map((s) => s.text).join('\n');
    for (const step of p.steps) for (const n of step.match(/\d+(?:[.,:]\d+)*/g) ?? []) assert.ok(all.includes(n), `${p.name}: ${n}`);
  }
});

test('ordinary questions stay questions, with every paper there', async () => {
  const ctx = own({ papers: onlyOnce, notes: ['To close the shop first lock the door, then set the alarm'] }), got = [];
  const talk = new URL('./fixtures/talk.jsonl', import.meta.url), more = fs.existsSync(talk) ? fs.readFileSync(talk, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => l.s === 'question').map((l) => l.say) : [];
  for (const said of [...NOT_WALKS, ...more, 'Where was the first shop opened?', 'How do I make plum jam?', '红烧肉怎么做？']) if (await walk.match(said, Object.assign(ctx, { text: said, zh: zhOf(said) }))) got.push(said);
  assert.deepEqual(got, []);
});

const LIST = { name: 'closing.docx', text: 'Closing the shop\n\n1. Lock the front door.\n2. Boil the cloths for 8 minutes.\nWarning: the pot is hot.\n3. Set the alarm. The code is 4471.' };

test('from the question to the glasses: the paper wins over the AI, and an app or a timer keeps its words', async () => {
  const ctx = own({ papers: [LIST] }), f = async (text) => featureFor(text, Object.assign(ctx, { text, zh: zhOf(text) }));
  assert.equal((await f('Walk me through closing the shop'))?.feature.name, 'walk');
  assert.equal((await f('Walk me through changing a tyre'))?.feature.name, 'steps', 'what stands in no paper: the AI writes the steps and says so');
  assert.equal((await f('set a timer for five minutes'))?.feature.name, 'basics');
  assert.equal((await f('What does my closing paper say about the alarm?'))?.feature.name, 'papers');
  assert.equal((await f('next step'))?.feature.name, 'steps');
});

test('a checklist of theirs that is nowhere is said to be nowhere, and nothing is made up', async () => {
  const ctx = own({ papers: [LIST] });
  assert.match((await ask(ctx, 'Walk me through my allotment checklist')).reply, /no paper or note of yours/);
  assert.match((await ask(ctx, '带我一步一步做我的盘点清单')).reply, /没有这个/);
  assert.equal(await ask(ctx, 'Walk me through the French Revolution'), null);
});

test('two papers that fit as well: it asks which', async () => {
  const got = await ask(own({ papers: [LIST, { ...LIST, name: 'closing (2).docx', text: LIST.text.replace('8 minutes', '9 minutes') }] }), 'Walk me through closing the shop');
  assert.equal(got.tool, undefined); assert.match(got.reply, /This could be closing/); assert.match(got.reply, /closing \(2\)\.docx/);
});

test('a kept note is walked through too, and not over an open connection when it may not', async () => {
  const notes = ['to close the shop first count the till then lock the back door then set the alarm'];
  const got = await ask(own({ notes }), 'Walk me through closing the shop');
  assert.equal(got.tool.of, 3); assert.match(got.tool.mark, /^from: your note/); assert.match(got.reply, /set the alarm/);
  assert.equal(await ask(own({ notes, encryptedOnly: true }), 'Walk me through closing the shop'), null);
  assert.equal((await ask(own({ notes, encryptedOnly: true, encrypted: true }), 'Walk me through closing the shop')).tool.of, 3);
  assert.equal(await ask(own({ notes: ['The shop closes at six on Sundays'] }), 'Walk me through closing the shop'), null, 'a note that is no list');
});

// ---- the model -----------------------------------------------------------------------------------
const PROSE = { name: 'evening.txt', text: 'Evening round\n\nThe lamps in the hall are switched off at the wall.\nIt takes the caretaker about two minutes.\nThe windows on the north side are shut.\nThe key goes back on hook 7.\nNobody is left inside.' };
test('where there is no clear list, a model on this computer says only where a step begins', async () => {
  const plain = await ask(own({ papers: [PROSE] }), 'Walk me through the evening round');
  assert.equal(plain.tool.kind, 'papers', 'without one the passage itself is shown'); assert.match(plain.tool.note, /cannot tell surely/); assert.ok(plain.tool.places[0].text.includes('hook 7'));
  const ctx = own({ papers: [PROSE], model: ({ want }) => want.split('\n').filter((l) => /lamps|windows|key/.test(l)).map((l) => parseInt(l, 10)).join(', ') });
  const { tool } = await ask(ctx, 'Walk me through the evening round');
  assert.equal(tool.kind, 'steps'); assert.match(tool.mark, /cut into steps by the AI/); assert.equal(tool.of, 3); assert.equal(ctx.asked[0].system, WHERE_RULES);
  assert.ok(flat(tool.steps.map((s) => s.text).join('')).includes(flat('off at the wall. It takes the caretaker about two minutes.')), 'word for word');
  for (const reply of ['NONE', '1, 2, 99', '3, 2, 1', 'Lock the door, then leave', '1. Lock the door\n2. Leave', '']) assert.equal((await ask(own({ papers: [PROSE], model: reply }), 'Walk me through the evening round')).tool.kind, 'papers', reply);
});
test('the numbers a model may say', () => {
  assert.deepEqual(readStarts('2, 3, 5', 6), [1, 2, 4]); assert.deepEqual(readStarts('Lines: 1，3。', 3), [0, 2]);
  for (const s of ['2', '0, 1', '2, 2', '5, 7', 'two, three', '1, 2 and lock the door', 'NONE', null]) assert.equal(readStarts(s, 6), null, String(s));
});
test('a model that is not on this computer never gets a word of it, neither for the steps nor for a question about one', async () => {
  for (const cfg of [CLOUD, { provider: {}, llmUrl: 'http://192.168.1.20:1234/v1' }]) {
    const ctx = own({ papers: [PROSE, LIST], cfg, model: '2, 3, 4' });
    assert.equal((await ask(ctx, 'Walk me through the evening round')).tool.kind, 'papers');
    const { tool } = await ask(ctx, 'Walk me through closing the shop');
    ctx.about = { kind: 'steps', walk: tool.walk, title: tool.title, need: [], steps: [], at: 3 };
    const about = async (text) => aboutStep.match(text, Object.assign(ctx, { text, zh: false }));
    const found = await about('what is the alarm code'); assert.equal(found.do, 'found'); assert.match((await aboutStep.run(found, ctx)).reply, /4471/);
    assert.equal(await about('who won the world cup in 1998'), null, 'the ordinary way, and nothing of the paper goes with it');
    assert.deepEqual(await about('next'), { do: 'go', by: 1 });
    assert.deepEqual(ctx.asked, []);
  }
});
test('a question about a step is answered by the model here, from the paper, and marked', async () => {
  const ctx = own({ papers: [LIST], model: 'The code is 4471.' }), { tool } = await ask(ctx, 'Walk me through closing the shop');
  Object.assign(ctx, { about: { kind: 'steps', walk: tool.walk, title: tool.title, need: [], steps: [], at: 3 }, text: 'which code was it' });
  const got = await aboutStep.run(await aboutStep.match(ctx.text, ctx), ctx);
  assert.match(ctx.asked[0].system, /The code is 4471\.\s+<- they are on this step/); assert.match(got.tool.mark, /not your paper/); assert.equal(got.tool.do, 'answer');
  fs.rmSync(path.join(ctx.folder, 'papers'), { recursive: true });
  assert.match((await aboutStep.run({ do: 'ask' }, ctx)).reply, /not here any more/); assert.equal(ctx.asked.length, 1);
});

// ---- the place --------------------------------------------------------------------------------------
test('where was I: the place is kept while CanUEven runs, for the paper as it is now', async () => {
  walk.forget('everything');
  const ctx = own({ papers: [LIST] }), at = (tool, n, done = false) => walk.phone['POST walk-at'](ctx, { body: { walk: tool.walk, at: n, done } });
  assert.equal(await ask(ctx, 'Where was I?'), null, 'nothing was begun');
  const { tool } = await ask(ctx, 'Walk me through closing the shop'); at(tool, 2);
  const again = await ask(ctx, 'Where was I?'); assert.deepEqual([again.tool.do, again.tool.at, again.tool.of], ['again', 2, 3]);
  assert.equal((await ask(ctx, 'continue with my closing checklist')).tool.at, 2);
  assert.equal((await ask(ctx, 'Walk me through closing the shop')).tool.at, undefined, 'asked anew, it begins at the beginning');
  at(tool, 4, true); assert.match((await ask(ctx, 'Where was I?')).reply, /finished it/);
  at(tool, 2);
  const file = path.join(ctx.folder, 'papers', '000000000001.txt'); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('8 minutes', '9 minutes'));
  assert.match((await ask(ctx, 'Where was I?')).reply, /changed/);
  await ask(ctx, 'Walk me through closing the shop'); walk.forget('everything'); assert.equal(await ask(ctx, 'Where was I?'), null);
  assert.deepEqual(walk.phone['POST walk-at'](ctx, { body: { walk: '__proto__', at: 1 } }), { ok: true });
});

// ---- on the display ---------------------------------------------------------------------------------
test('a long step goes over several screens and not a letter is lost', () => {
  for (const p of PAPERS) for (const s of [p.text, ...(p.steps ?? [])]) {
    const parts = onScreens(s.replace(/\f/g, '\n')); assert.equal(flat(parts.join('')), flat(s), p.name);
    for (const part of parts) assert.ok(part.split('\n').flatMap((l) => wrapDots(l, 440, 99)).length <= 6, part);
  }
});
function setUp(more = {}) {
  const got = { drawn: [], said: [], posts: [], t: 1_000_000 };
  got.tools = makeTools({ draw: (s) => got.drawn.push(s), say: (s) => got.said.push(s), home: () => {}, now: () => got.t, post: async (name, body) => { got.posts.push([name, body]); return { ok: true }; }, ...more });
  Object.defineProperty(got, 'screen', { get: () => { const s = got.drawn.at(-1); return typeof s === 'string' ? s : s.words; } });
  return got;
}
test('on the glasses: one step at a time, its source, its warning, its timer, back and forth, and the end', async () => {
  const { tool } = await ask(own({ papers: [LIST] }), 'Walk me through closing the shop'), g = setUp(), { tools } = g;
  tools.take({ ...tool, lang: 'en' });
  assert.match(g.screen, /^1 of 3 {3}Closing the shop/); assert.match(g.screen, /Lock the front door\./); assert.match(g.screen, /from: closing\.docx/); assert.doesNotMatch(g.screen, /written by|can be wrong/);
  tools.down(); assert.match(g.screen, /Boil the cloths for 8 minutes\.[\s\S]*Warning: the pot is hot\./);
  tools.down(); assert.match(g.screen, /Start a timer for 8 min\?/); tools.tap(); assert.match(g.screen, /Timer: 8:00 left/);
  tools.down(); assert.match(g.screen, /^3 of 3[\s\S]*The code is 4471\./); tools.up(); assert.match(g.screen, /^2 of 3/);
  tools.take({ kind: 'steps', do: 'go', to: 3, lang: 'en' }); assert.match(g.screen, /^3 of 3/);
  tools.take({ kind: 'steps', do: 'go', to: 7, lang: 'en' }); assert.match(g.said.at(-1) ?? g.screen, /There is no step 7/);
  tools.take({ kind: 'steps', do: 'show', lang: 'en' });
  tools.down(); assert.match(g.screen, /last step/); assert.deepEqual(g.posts.at(-1), ['walk-at', { walk: tool.walk, at: 4, done: true }]);
});
test('no screen of any paper is higher than the display, in words or as a picture', async () => {
  for (const canPaint of [false, true]) for (const p of PAPERS.filter((q) => q.steps)) {
    const { tool } = await ask(own(SPOKEN.test(p.name) ? { notes: [p.text] } : { papers: [p] }), p.ask[0]), g = setUp(); g.tools.take({ ...tool, lang: tool.lang ?? 'en' });
    for (let i = 0; i < tool.steps.length; i++) {
      g.tools.take({ kind: 'steps', do: 'show', lang: 'en' });
      const lines = g.screen.split('\n'); assert.ok(lines.length <= LINES, `${p.name}: ${g.screen}`);
      if (!/Start a timer/.test(g.screen)) assert.ok(flat(g.screen).includes(flat(tool.steps[i].text)), `${p.name} ${i + 1}: ${tool.steps[i].text}\n---\n${g.screen}`);
      g.tools.down(); if (/Start a timer/.test(g.screen)) g.tools.down();
    }
  }
});
test('a page that was loaded anew gets the steps again, at the place', async () => {
  walk.forget('everything');
  const ctx = own({ papers: [LIST] }), { tool } = await ask(ctx, 'Walk me through closing the shop'); walk.phone['POST walk-at'](ctx, { body: { walk: tool.walk, at: 3 } });
  const g = setUp(); g.tools.take({ ...(await ask(ctx, 'Where was I?')).tool, lang: 'en' }); assert.match(g.screen, /^3 of 3/);
  assert.equal(JSON.stringify(g.tools.about?.() ?? '').includes('Lock the front'), false, 'the steps do not travel with every question');
});

test('a paper that could not be read whole says so before the first step', async () => {
  const { tool } = await ask(own({ papers: [{ ...LIST, note2: 'Page 2 is a picture.' }] }), 'Walk me through closing the shop');
  assert.match(tool.steps[0].text, /Not all of this paper could be read/); assert.equal(tool.steps[0].where, 'before');
});

test('the feature is on the list right before the steps of the AI', () => {
  const names = FEATURES.map((f) => f.name); assert.equal(names.indexOf('walk'), names.indexOf('steps') - 1); assert.ok(listPapers && papersFeature);
});

// ---- as a wearer met them ----------------------------------------------------------------------
test('under an answer, the step to go back to is the one they are on', async () => {
  const { tool } = await ask(own({ papers: [{ name: 'closing.txt', text: `Closing the shop\n\nDo this every evening.\n\n${LIST.text.split('\n\n')[1]}` }] }), 'Walk me through closing the shop'), g = setUp();
  g.tools.take({ ...tool, lang: 'en' });
  const answer = () => g.tools.take({ kind: 'steps', do: 'answer', ask: 'which code', answer: 'That one.', lang: 'en' });
  assert.match(g.screen, /^Before step 1/); answer(); assert.match(g.screen, /Tap: back to the steps/);
  g.tools.tap(); g.tools.down(); g.tools.down(); assert.match(g.screen, /^2 of 3/); answer(); assert.match(g.screen, /Tap: back to step 2/);
});

test('"continue with my checklist" goes on from the place, and never to the AI when the paper is gone', async () => {
  walk.forget('everything');
  const ctx = own({ papers: [{ name: 'closing.txt', text: 'Marigold Bakery\n\nClosing the shop\n\n1. Lock the door.\n2. Count the till.\n3. Set the alarm.\n\nOpening the shop\n\n1. Unlock.\n2. Lights on.' }] });
  const { tool } = await ask(ctx, 'Walk me through closing the shop');
  walk.phone['POST walk-at'](ctx, { body: { walk: tool.walk, at: 2 } });
  const on = await ask(ctx, 'continue with my closing checklist');
  assert.deepEqual([on.tool.do, on.tool.at, on.tool.walk], ['again', 2, tool.walk]);
  fs.rmSync(path.join(ctx.folder, 'papers'), { recursive: true });
  assert.match((await ask(ctx, 'continue with my closing checklist')).reply, /no paper or note of yours|not here any more/);
  assert.equal(await walk.match('go back to my car', Object.assign(own({ papers: [{ name: 'car.txt', text: LIST.text }] }), { text: 'go back to my car', zh: false })), null);
});

test('in Traditional characters the line that says where it is from is in them too, and the file keeps its name', async () => {
  const ctx = own({ papers: [{ name: '打烊检查.txt', note2: 'x', text: '打烊检查\n\n一、关灯。\n二、锁门。' }], script: async (t) => t.replaceAll('来', '來').replaceAll('检', '檢') });
  const { tool } = await ask(ctx, '带我一步一步做打烊检查');
  assert.equal(tool.mark, '來自：打烊检查.txt');
  assert.equal(tool.steps.at(-1).text, '锁门。', 'the words of the paper are not converted');
});

test('before the first step no step is marked as theirs, and a question about the paper is not logged', async () => {
  const ctx = own({ papers: [{ name: 'closing.txt', text: 'Closing the shop\n\nDo this every evening.\n\n1. Lock the door.\n2. Set the alarm.' }], model: 'Yes.' }), { tool } = await ask(ctx, 'Walk me through closing the shop');
  Object.assign(ctx, { about: { kind: 'steps', walk: tool.walk, title: tool.title, need: [], steps: [], at: 1 }, text: 'is this every day' });
  await aboutStep.run({ do: 'ask' }, ctx);
  assert.doesNotMatch(ctx.asked[0].system, /<- they are on this step/);
  assert.equal(aboutStep.secret({ do: 'ask' }, ctx), true);
  assert.equal(aboutStep.secret({ do: 'ask' }, { about: { kind: 'steps', steps: [] } }), false);
});

test('"where was I?" is about the walk gone back to last, also before the first swipe there', async () => {
  walk.forget('everything');
  const ctx = own({ papers: [LIST, { name: 'fish.txt', text: 'Feeding the fish\n\n1. Turn off the pump.\n2. Add the flakes.' }] });
  const at = async (said, n) => { const { tool } = await ask(ctx, said); walk.phone['POST walk-at'](ctx, { body: { walk: tool.walk, at: n } }); return tool; };
  const shop = await at('Walk me through closing the shop', 2);
  await at('Walk me through feeding the fish', 2);
  assert.equal((await ask(ctx, 'continue with my closing checklist')).tool.walk, shop.walk);
  assert.equal((await ask(ctx, 'Where was I?')).tool.walk, shop.walk);
});
