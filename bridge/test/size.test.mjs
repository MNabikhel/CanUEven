// Bigger letters: what is said for it (features/size.mjs), the pages and the picture (glasses/big.js),
// and the page of app.html that draws them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sizeRequest } from '../features/size.mjs';
import { featureFor } from '../features/index.mjs';
import { bigPages, bigScreen, letters, BIG_LINES } from '../glasses/big.js';
import { newCard, cardPages, cardScreen } from '../glasses/card.js';
import { pieces } from '../glasses/display.js';
import { wideOf } from '../glasses/pick.js';
import { L } from '../glasses/lens.js';
import { runPage } from './page.mjs';

test('asking for bigger, smaller and normal letters', () => {
  for (const said of ['Bigger letters.', 'bigger letters please', 'Can you make it bigger?', 'make the text larger', "I can't read that", 'I can’t read this.', 'The letters are too small', 'large print',
    '大一点的字', '字大一点', '把字体放大', '放大字体', '字太小了', '我看不清', '看不清楚', '請把字放大一點', '字體大一點']) assert.equal(sizeRequest(said)?.big, true, said);
  for (const said of ['smaller letters', 'make it smaller', 'normal letters', 'Back to normal letters.', 'normal size', 'regular text please', '字小一点', '缩小字体', '字太大了', '恢复正常字体', '正常大小的字', '恢復正常字體']) assert.equal(sizeRequest(said)?.big, false, said);
  for (const said of ['how do I read bigger books', 'make me a bigger sandwich', 'a bigger list', 'what are capital letters', 'write letters to a bigger company', "I can't read music", 'is it bigger', 'bigger', '大一点', '字是谁发明的', '']) assert.equal(sizeRequest(said), null, said);
});

test('the computer answers in one true sentence, and the AI is not asked', async () => {
  const ctx = { tools: true, zh: false, script: (s) => s };
  const found = await featureFor('bigger letters', ctx);
  assert.equal(found.feature.name, 'size');
  const out = await found.feature.run(found.asked, ctx);
  assert.deepEqual(out.tool, { kind: 'letters', big: true, most: 'These are the biggest letters.' });
  assert.match(out.reply, /There is no button for this: say "normal letters"/);
  const writing = await featureFor('make the writing bigger', ctx), told = await writing.feature.run(writing.asked, ctx);
  assert.equal(told.tool.again, undefined);                                 // the sentence is shown, not an earlier answer
  const cannot = await featureFor("I can't read that", ctx);
  assert.equal((await cannot.feature.run(cannot.asked, ctx)).tool.again, true);
  assert.match(out.reply, /Other screens stay as they are/);
  const plain = await found.feature.run(found.asked, { ...ctx, tools: false });
  assert.equal(plain.tool, undefined);
  assert.match(plain.reply, /not connected/);
  // over an app "make it bigger" changes the app, over a picture "I can't read this" is about the picture
  assert.equal(found.feature.match('make it bigger', { about: { kind: 'app' } }), null);
  assert.equal(found.feature.match('smaller text', { maker: { current: () => ({ open: true }) } }), null);
  assert.equal(found.feature.match("I can't read this", { about: { kind: 'photo' } }), null);
});

test('big pages keep every word, fit their lines and the display', () => {
  const answer = `${'Water boils at a lower temperature high up, because the air presses less on it. '.repeat(6)}\n\nhttps://example.org/${'a'.repeat(90)}\n${'水在高处沸点较低，因为气压低。'.repeat(8)}`;
  const pages = bigPages(answer);
  assert.equal(pages.join('').replace(/\s/g, ''), answer.replace(/\s/g, ''));
  for (const page of pages) {
    const lines = page.split('\n');
    assert.ok(lines.length <= BIG_LINES, page);
    for (const line of lines) assert.ok(wideOf(line, L.size.title) <= L.wide, line);
    const screen = bigScreen({ top: 'why', main: page, bottom: '1/9   Swipe' });
    assert.ok(screen.pictures.flatMap(pieces).length <= 4);
    for (const p of screen.pictures) assert.ok(p.x + p.w <= 576 && p.y + p.h <= L.foot);
  }
  const card = { ...newCard('why'), parts: [answer], writing: false };
  const normal = cardPages(card).length;
  letters.big = true;
  try {
    assert.ok(cardPages(card).length > normal);
    assert.equal(cardScreen(card).main, pages[0]);
  } finally { letters.big = false; }
});

const LONG = 'Water boils at a lower temperature high up, because the air presses less on it. '.repeat(8).trim();
const said = (heard, done) => [[{ heard, lang: 'en' }, 0], [{ done: true, heard, lang: 'en', ...done }, 0]];
const steps = async (page) => {
  const ask = async (n) => {
    await page.until('start', () => page.fetched('health'));
    await page.wait(200);
    page.tap();
    await page.until('mic', () => page.calls('audioControl').filter((c) => c.data.isOpen).length === n);
    await page.wait(30);
    page.audio(Array(3200).fill(1));
    page.tap();
  };
  const pictures = () => page.calls('updateImageRawData').filter((c) => c.data.containerName?.startsWith('image')).length;
  await ask(1);
  await page.until('the answer', () => page.drawn().some((s) => s.includes('Water boils')));
  await page.wait(100);
  page.opts.before = pictures();
  await ask(2);
  await page.until('big letters', () => page.calls('rebuildPageContainer').some((c) => c.data.textObject.some((t) => t.containerName === 'text2')));
  await page.until('their pictures', () => pictures() >= page.opts.before + 4);
  await page.until('kept', () => page.calls('setLocalStorage').some((c) => JSON.stringify(c.data).includes('canueven-letters')));
};

test('glasses: "bigger letters" after an answer draws that answer large and keeps the choice', async () => {
  const r = await runPage({ paints: true, steps, asks: [said('why', { reply: LONG, turn: 't1' }), said("I can't read that", { reply: 'Answers on the glasses are now in bigger letters.', tool: { kind: 'letters', big: true, again: true } })] });
  const page = r.calls.filter((c) => c.method === 'rebuildPageContainer' && c.data.textObject.some((t) => t.containerName === 'text2')).at(-1).data;
  assert.equal(page.imageObject.length, 4);
  assert.match(page.textObject.find((t) => t.containerName === 'text2').content, /^Water boils/);
  assert.match(page.textObject.find((t) => t.containerName === 'text3').content, /^1\/\d/);
});

test('glasses: "I can\'t read that" once more, with the big letters on, leaves the answer there and says so in a few words', async () => {
  const tool = { kind: 'letters', big: true, again: true, most: 'These are the biggest letters.' }, reply = 'Answers on the glasses are now in bigger letters. There is no button for this.';
  const again = async (page) => {                                           // runs in the page: nothing from out here is known there
    const ask = async (n) => {
      await page.until('start', () => page.fetched('health'));
      await page.wait(300); page.tap();
      await page.until('mic', () => page.calls('audioControl').filter((c) => c.data.isOpen).length === n);
      await page.wait(30); page.audio(Array(3200).fill(1)); page.tap();
    };
    const big = () => page.calls('rebuildPageContainer').filter((c) => c.data.textObject.some((t) => t.containerName === 'text2'));
    await ask(1); await page.until('the answer', () => page.drawn().some((s) => s.includes('Water boils')));
    await ask(2); await page.until('big letters', () => big().length);
    await ask(3); await page.until('the remark', () => page.calls('rebuildPageContainer').some((c) => JSON.stringify(c.data).includes('These are the biggest letters.')));
  };
  const r = await runPage({ paints: true, steps: again, asks: [said('why', { reply: LONG, turn: 't1' }), said("I can't read that", { reply, tool }), said("I can't read that", { reply, tool })] });
  assert.ok(!JSON.stringify(r.calls).includes('There is no button for this'), 'never the long sentence in small letters');
  const page = r.calls.filter((c) => c.method === 'rebuildPageContainer').at(-1).data, text = JSON.stringify(page.textObject);
  assert.match(text, /These are the biggest letters\./); assert.match(page.textObject.find((t) => t.containerName === 'text2').content, /^Water boils/);
});
