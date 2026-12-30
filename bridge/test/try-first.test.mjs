// The first minutes, in a real browser: an empty folder, no AI, no glasses. From opening the page to a painted timer with
// one press, then to an app of one's own that counts. Nothing leaves the computer meanwhile. Where no browser is (GitHub's
// computers have none), this file says so and checks nothing.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { watched, KEY } from './fixtures/watch.mjs';
import { phone } from './fixtures/listener.mjs';
import { savedCode } from '../sealed.mjs';
import { ZH, FORMS } from '../glasses/phone.js';
import { wordsIn } from '../glasses/language.js';

const NONE = { env: { LLM_URL: 'http://127.0.0.1:1/v1' } };
let browser = null, why = false;
try { browser = await createRequire(import.meta.url)('playwright').chromium.launch(); } catch (e) { why = `NOT CHECKED: no browser is here (${e.message.split('\n')[0]})`; }
test.after(() => browser?.close());

/** The page of this bridge, opened as the start file does. page.away: what it asked of any other address. */
async function opened(t, w, { width = 1200, height = 800, locale = 'en-GB', at = '' } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, locale });
  t.after(() => page.close());
  page.setDefaultTimeout(15000); page.away = []; page.faults = [];
  page.on('request', (r) => { if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).host !== `localhost:${w.port}`) page.away.push(r.url()); });
  page.on('pageerror', (e) => page.faults.push(e.message));
  await page.goto(`http://localhost:${w.port}/k/${KEY}/panel${at}`);
  return page;
}
const words = (page) => page.locator('#lens').textContent();
/** How much light the painted display has: a picture is there, not only its words. */
const light = (page) => page.evaluate(() => { const c = document.querySelector('#glasses .lens canvas'); if (!c?.getClientRects().length) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 1; i < d.length; i += 4) if (d[i] > 60) n++; return n; });
const until = async (what, is) => { for (const end = Date.now() + 15000; ;) { if (await is()) return; assert.ok(Date.now() < end, `not so: ${what}`); await new Promise((r) => setTimeout(r, 50)); } };
const blue = (page) => page.locator('.btn.next:visible, .chat-next:visible').allTextContents();

// each with a program and a page of its own, and most of the time they wait
describe('the first minutes', { concurrency: 3 }, () => {
test('an empty folder and no AI: one press paints a running timer, the next makes an app that counts', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w);
  const sentence = page.locator('#home-sentences button');
  await sentence.first().waitFor();
  assert.equal(await page.locator('#headline').textContent(), 'Try it now');
  assert.deepEqual(await sentence.allTextContents(), ['Set a timer for ten minutes', 'Make me an app that counts my push-ups', 'Shopping list with milk and eggs']);
  await until('something is painted at rest', async () => await light(page) > 500);
  assert.deepEqual(await blue(page), ['Set a timer for ten minutes'], 'one blue button');
  assert.equal(await page.locator('#where-from').isVisible(), false);
  assert.deepEqual(await page.locator('#home-ways button').allTextContents(), ['Show the code for the phone', 'Choose an AI']);

  await sentence.first().click();
  await until('the timer runs', async () => /Timer[\s\S]*Tap: pause/.test(await words(page)));
  await until('the timer is painted', async () => await light(page) > 2000);
  assert.deepEqual(await page.locator('#home-ways button').allTextContents(), ['I have the glasses: connect them', 'Ask it anything: choose an AI']);
  assert.deepEqual(await blue(page), ['Make me an app that counts my push-ups']);

  await sentence.nth(1).click();
  await until('the app is there', async () => /Push-Ups[\s\S]*0 today/.test(await words(page)));
  await page.locator('#t-tap').click();
  await until('it counts', async () => /1 today/.test(await words(page)));
  // the same sentence once more opens that app; it makes no second one
  await sentence.first().click(); await until('two timers now', async () => /2 timers/.test(await words(page)));
  await sentence.nth(1).click(); await until('the same app', async () => /1 today/.test(await words(page)));
  const { apps } = (await w.get('pc/own-apps', { from: 'computer' })).json;
  assert.deepEqual(apps.filter((a) => !a.included).map((a) => a.name), ['Push-Ups']);

  await sentence.nth(2).click();
  await until('the list', async () => /milk[\s\S]*eggs/.test(await words(page)));
  assert.equal(await page.evaluate(() => document.querySelector('.screen:not([hidden])').id), 'home', 'all of it on Home');
  assert.deepEqual(page.away, []); assert.deepEqual(page.faults, []);
  assert.deepEqual(w.connections().filter((c) => c.outside), []);
});

test('what needs an AI brings the choice of one forward, and says why; the code for the phone is one press away', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w, { width: 390 });
  await page.locator('#home-sentences button').first().waitFor();
  await page.locator('#home-ai').click();
  assert.equal(await page.locator('#way-local').isVisible(), true); assert.equal(await page.locator('#way-key').isVisible(), true);
  assert.equal(await page.locator('#home-why').isVisible(), false, 'nobody asked for one');
  await page.locator('#home-ai').click(); assert.equal(await page.locator('#where-from').isVisible(), false);
  // this bridge answers on this computer only, and that is what the code's button then says
  await page.locator('#home-code').click();
  assert.match(await page.locator('#home-no-code').textContent(), /accepts no connections from other devices/);
  assert.equal(await page.locator('#cannot').isVisible(), true);
  // typed in the page's own field, as where the chat is missing
  await page.evaluate(() => { document.getElementById('q').value = 'Why is the sky blue?'; document.getElementById('ask').click(); });
  await until('the choice came forward', () => page.locator('#where-from').isVisible());
  assert.match(await page.locator('#home-why').textContent(), /^That needs an AI, and none is chosen yet\./);
  assert.match(await words(page), /That needs an AI/);
  assert.equal(await page.locator('#cannot').isVisible(), false, 'one of the two at a time');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'nothing sideways');
  // the display goes along to Try it, and back
  await page.evaluate(() => { location.hash = '#try'; }); await page.reload();
  await until('the display stands on Try it', () => page.locator('#try #glasses').isVisible());
  assert.deepEqual(page.faults, []);
});

test('by keyboard, and in Chinese: the first Tab stop after the menu is the first sentence, and Enter runs it', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w, { locale: 'zh-CN' });
  await page.locator('#home-sentences button').first().waitFor();
  assert.equal(await page.locator('#headline').textContent(), '现在就试试');
  await page.locator('#headline').focus();
  const on = () => page.evaluate(() => document.activeElement.textContent);
  for (let i = 0; i < 25 && !/十分钟计时/.test(await on()); i++) await page.keyboard.press('Tab');
  assert.equal(await on(), '十分钟计时');
  await page.keyboard.press('Enter');
  await until('the timer', async () => /计时[\s\S]*轻点：暂停/.test(await words(page)));
  assert.equal(await on(), '十分钟计时', 'the keyboard stays where it was');
  await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
  await until('the app', async () => /俯卧撑[\s\S]*今天0/.test(await words(page)));
  await page.locator('#home-code').click(); await until('why there is no code', () => page.locator('#home-no-code').isVisible());
  assert.equal(await page.locator('#home-code').textContent(), '收起'); assert.equal(await page.locator('#home-code').getAttribute('aria-controls'), 'home-no-code');
});

test('on Apps the field is there without an AI: a simple app is made, and another one leads to the choice', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w, { at: '#apps' }), field = page.locator('#app-want');
  await field.waitFor();
  assert.match(await page.locator('#build-simple').textContent(), /without an AI/);
  await field.focus();
  await until('ideas that need no AI', async () => /A countdown to Christmas/.test(await page.locator('#app-ideas-list').textContent()));
  await field.fill('Count my push-ups'); await page.keyboard.press('Enter');
  await until('it is made', async () => /Push-Ups is ready/.test(await page.locator('#app-now').textContent()));
  await page.reload(); await field.waitFor();
  await field.fill('An app that tracks my time per project'); await page.keyboard.press('Enter');
  await page.locator('#app-now [data-act="ai"]').click();
  await until('Home with the choice', () => page.locator('#where-from').isVisible());
  assert.equal(await page.locator('#way-key').isVisible(), true);
  assert.deepEqual(page.away, []); assert.deepEqual(page.faults, []);
});

/** Is it on the screen, above the line at the foot? */
const seen = (page, selector) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(), foot = document.querySelector('#chat').getBoundingClientRect().top; return r.height > 0 && r.top >= 0 && r.bottom <= foot + 1; }, selector);
const type = async (page, text) => { const line = page.locator('#chat').locator('textarea, input').first(); await line.fill(text); await line.press('Enter'); };
/** Sums on the line at the foot, each once the one before is answered: an Enter meanwhile would stop that one. */
const sums = async (page, ...these) => { for (const [a, b] of these) { await type(page, `${a} times ${b}`); await until(`${a} times ${b}`, async () => `${await words(page)} ${await page.locator('#chat').textContent()}`.includes(String(a * b)) && !(await page.locator('#chat').getByText('Stop', { exact: true }).count())); } };
/** Holds back what is asked from now on. on: it was sent and waits; go: let it through. */
const holds = async (page) => { let go, on = false; const held = new Promise((r) => { go = r; }); await page.route('**/ask-text*', async (r) => { on = true; await held; await r.continue(); }); return { go: () => go(), on: () => on }; };
const open_ = (page) => page.evaluate(() => document.querySelector('.screen:not([hidden])').id);

test('a free question on the line at the foot stays on Home and brings the choice of an AI; a sum stands on the display', { skip: why }, async (t) => {
  const w = await watched(t, NONE);
  for (const text of ['who won the world cup in 1998?', 'tell me a joke', 'quiz me on capitals']) {
    const page = await opened(t, w); await page.locator('#home-sentences button').first().waitFor();
    await type(page, text);
    await until(`the choice: ${text}`, async () => await page.locator('#home-why').isVisible() && seen(page, '#home-why'));
    assert.match(await page.locator('#chat').textContent(), /That needs an AI, and none is chosen yet\./, text);
    assert.doesNotMatch(await page.locator('#chat').textContent(), /Is it one of these|Is this what you meant/, text); assert.equal(await open_(page), 'home', text);
  }
  const page = await opened(t, w); await page.locator('#home-sentences button').first().waitFor();
  await type(page, 'what do I do with the code for my glasses?'); await until('help', async () => /Scan/.test(await page.locator('#chat').textContent())); assert.equal(await page.locator('#home-why').isVisible(), false);
  await type(page, '12 times 13'); await until('the sum', async () => /156/.test(await words(page)));
});

test('the sentences are in view on a low window; a double click starts one timer of ten minutes; the keyboard keeps its place', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w, { width: 1366, height: 650 });
  await page.locator('#home-sentences button').first().waitFor(); await until('the foot is there', () => page.locator('#chat').isVisible());
  // (while the page builds itself the foot is one line taller for a moment, half a second on a slow computer)
  await until('sentence 1 in view', () => seen(page, '#home-sentences li:nth-child(1) button')); await page.waitForTimeout(700);
  for (const nth of [1, 2, 3]) assert.ok(await seen(page, `#home-sentences li:nth-child(${nth}) button`), `sentence ${nth}`);
  const box = await page.locator('#home-sentences button').first().boundingBox();
  await page.mouse.dblclick(box.x + 30, box.y + 20, { delay: 40 });
  await until('the timer', async () => /Tap: pause/.test(await words(page))); await page.waitForTimeout(700);
  assert.match(await words(page), /^Timer\s+(?:10:00|9:5\d)\n/);
  await page.locator('#t-close').focus(); await page.keyboard.press('Enter'); await until('closed', () => page.locator('#tool-row').isHidden());
  assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY');
});

test('from Try it, Home opens at the choice, without the note that sent one there; the same wish makes one app', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w, { at: '#try' });
  await until('Try it', async () => await open_(page) === 'try'); await page.locator('#said-first button').first().waitFor();
  await page.evaluate(() => { document.querySelector('#q').value = 'why is the sky blue?'; document.querySelector('#ask').click(); });
  await page.locator('#try-home button').click();
  await until('the choice is in view', async () => await open_(page) === 'home' && await page.locator('#home-why').isVisible() && seen(page, '#home-why'));
  assert.equal(await page.locator('#try-note').isVisible(), false);
  const wish = 'Make me an app that counts my push-ups';
  await page.locator('#home-sentences button').nth(1).click(); await until('the app', async () => /0 today/.test(await words(page)));
  await page.locator('#menu [data-go="try"]').click(); await page.locator('#more-to-say summary').click();
  await page.locator('#said-first button, #sayings-list button', { hasText: wish }).first().click(); await page.waitForTimeout(800);
  assert.deepEqual((await w.get('pc/own-apps', { from: 'computer' })).json.apps.filter((a) => !a.included).map((a) => a.name), ['Push-Ups']);
});

test('LM Studio that was never opened: Home and Try it are as without one, with the one step it needs', { skip: why }, async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'unopened-')); t.after(() => fs.rmSync(home, { recursive: true, force: true })); fs.mkdirSync(path.join(home, '.lmstudio'));
  const w = await watched(t, { env: { ...NONE.env, HOME: home, USERPROFILE: home } }), page = await opened(t, w);
  await page.locator('#home-sentences button').first().waitFor(); await until('the step', () => page.locator('#lm-unopened').isVisible());
  const health = (await w.get('health', { from: 'computer' })).json; assert.ok(health.llm.none);
  await page.locator('#menu [data-go="try"]').click(); await page.locator('#more-to-say summary').click();
  assert.doesNotMatch(await page.locator('#try').textContent(), /changing a tyre/);
});

test('two sentences pressed at once are both done; CanUEven stopped and back again is painted, not only written', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w); await page.locator('#home-sentences button').first().waitFor();
  await page.evaluate(() => { const all = document.querySelectorAll('#home-sentences button'); all[0].click(); all[2].click(); });
  await until('the list, after the timer', async () => /milk[\s\S]*eggs/.test(await words(page)));
  assert.equal(await page.locator('#try-note').isVisible(), false);
  await page.locator('#t-close').click();
  const painted = () => page.evaluate(() => document.querySelector('#lens-picture').toDataURL());
  await page.route('**/ask-text*', (r) => r.abort());
  await page.locator('#home-sentences button').first().click(); await page.route('**/health*', (r) => r.abort()); await until('stopped', async () => /CanUEven has stopped/.test(await words(page)));
  const stopped = await painted(); await page.unroute('**/ask-text*'); await page.unroute('**/health*');
  await until('back again', async () => /running again/.test(await words(page))); await until('painted too, once the display is in sight again', async () => await page.locator('#lens-picture').isVisible() && await painted() !== stopped);
});

test('on Home: words for an open app reach it, thanks brings no choice, and a sentence pressed after a refusal is seen', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w, { height: 720 }); await page.locator('#home-sentences button').first().waitFor();
  await type(page, 'Open Promises'); await until('it asks', async () => /Tap: talk/.test(await words(page)));
  await type(page, 'send Anna the report by Friday'); await until('the app has it', async () => /Anna/.test(await words(page))); assert.equal(await page.locator('#home-why').isVisible(), false);
  await type(page, 'Thank you'); await until('a word back', async () => /You're welcome\./.test(await page.locator('#chat').textContent())); assert.equal(await page.locator('#where-from').isVisible(), false);
  await type(page, 'who was Napoleon'); await until('the choice', async () => await page.locator('#home-why').isVisible() && seen(page, '#home-why'));
  await page.evaluate(() => document.querySelector('#home-sentences button').click()); await until('the timer', async () => /Timer/.test(await words(page)));
  await until('the display is in view', () => seen(page, '#glasses .lens'));
  assert.deepEqual(page.faults, []);
});

test('pressed quickly, all three sentences are done; whoever goes to Settings meanwhile stays there', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w); await page.locator('#home-sentences button').first().waitFor();
  // each is shown when it is done; which of them comes last depends on how busy the computer is
  await page.evaluate(() => { const lens = document.querySelector('#lens'), seen = (window.seenOnLens = []); new MutationObserver(() => seen.push(lens.textContent)).observe(lens, { childList: true, characterData: true, subtree: true }); });
  await page.evaluate(() => { for (const b of document.querySelectorAll('#home-sentences button')) b.click(); });
  for (const [what, want] of [['the timer', /^Timer\s+(?:10:00|9:5\d)/], ['the list', /milk[\s\S]*eggs/], ['the app', /Push-Ups\s+0 today/]]) await until(what, async () => (await page.evaluate(() => window.seenOnLens)).some((s) => want.test(s)));
  assert.deepEqual((await w.get('pc/own-apps', { from: 'computer' })).json.apps.filter((a) => !a.included).map((a) => a.name), ['Push-Ups']);
  const late = await holds(page);
  await page.evaluate(() => { const all = document.querySelectorAll('#home-sentences button'); all[0].click(); all[2].click(); });
  await until('on its way', late.on); await page.locator('#menu [data-go="settings"]').click(); late.go(); await page.waitForTimeout(1500); assert.equal(await open_(page), 'settings');
});

test('three sentences pressed quickly are done in that order, also when the first look at the apps comes back late', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w); await page.locator('#home-sentences button').first().waitFor();
  let looks = 0; await page.route('**/pc/own-apps*', async (r) => { const wait = [900, 450, 0][looks++] ?? 0; await new Promise((ok) => setTimeout(ok, wait)); await r.continue(); });
  const asked = []; page.on('request', (r) => { if (/ask-text/.test(r.url())) asked.push(JSON.parse(r.postData()).text); });
  const pressed = await page.evaluate(() => { const all = [...document.querySelectorAll('#home-sentences button')]; for (const b of all) b.click(); return all.length; });
  await until('all are asked', () => asked.length === pressed);
  assert.match(asked[0], /timer/i); assert.match(asked[1], /push-ups/i); assert.match(asked[2], /milk/i);
  await until('the list, last', async () => /milk[\s\S]*eggs/.test(await words(page)));
});

test('a sentence was pressed, and before it is even asked one goes to Settings or forgets the conversation: one stays there, and nothing comes back', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w); await page.locator('#home-sentences button').first().waitFor();
  const slow = async () => { let looked = 0; await page.route('**/pc/own-apps*', async (r) => { looked++; await new Promise((ok) => { setTimeout(ok, 700); }); await r.continue(); }); return () => looked > 0; };
  await sums(page, [12, 12], [12, 13]); await page.locator('#chat').getByText('Earlier', { exact: true }).click();
  let looking = await slow(); await page.evaluate(() => document.querySelectorAll('#home-sentences button')[2].click()); await until('it is looked up', looking);
  await page.locator('#chat').getByText('Forget it now', { exact: true }).click(); await page.waitForTimeout(2000); assert.doesNotMatch(await words(page), /milk/, 'forgotten');
  await page.unroute('**/pc/own-apps*'); looking = await slow(); await page.evaluate(() => document.querySelectorAll('#home-sentences button')[0].click()); await until('it is looked up', looking);
  await page.locator('#menu [data-go="settings"]').click(); await page.waitForTimeout(2000); assert.equal(await open_(page), 'settings');
  assert.deepEqual(page.faults, []);
});

test('forgetting the conversation: a late answer is thrown away, and a timer or an app that is open stays', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w); await page.locator('#home-sentences button').first().waitFor();
  const forget = async () => { await sums(page, [12, 12], [12, 13]); await page.locator('#chat').getByText('Earlier', { exact: true }).click(); };
  await forget(); const late = await holds(page);
  await page.evaluate(() => document.querySelectorAll('#home-sentences button')[2].click()); await until('on its way', late.on);
  await page.locator('#chat').getByText('Forget it now', { exact: true }).click(); await until('empty', async () => !/156/.test(await words(page)));
  await type(page, 'set a timer for nine minutes'); await until('the timer', async () => /Timer\s+(?:9:00|8:5\d)/.test(await words(page)));
  late.go(); await page.waitForTimeout(1500); assert.match(await words(page), /Timer\s+(?:9:00|8:5\d)/, 'the old answer changes nothing');
  await page.unroute('**/ask-text*'); await page.locator('#home-sentences button').nth(1).click(); await until('the app', async () => /0 today/.test(await words(page)));
  const id = (await w.get('pc/own-apps', { from: 'computer' })).json.apps.find((a) => a.name === 'Push-Ups').id;
  await page.goto(`${page.url().split('#')[0]}#app-${id}`); await page.reload(); await until('its own screen', async () => /0 today/.test(await words(page)));
  await sums(page, [12, 14], [12, 15]); const at = page.url();
  await page.evaluate(() => { const b = [...document.querySelectorAll('#chat button')].find((x) => x.textContent === 'Earlier'); b?.click(); }); await page.waitForTimeout(300);
  const had = await page.evaluate(() => { const b = [...document.querySelectorAll('#chat button')].find((x) => x.textContent === 'Forget it now'); b?.click(); return Boolean(b); });
  await page.waitForTimeout(700); assert.ok(had, 'it was forgotten'); assert.equal(page.url(), at, 'the app stays on its screen');
  assert.deepEqual(page.faults, []);
});

test('Apps without an AI: its first line in Chinese, a game for the computer is refused in plain words, and the choice comes into view', { skip: why }, async (t) => {
  const w = await watched(t, NONE), zh = await opened(t, w, { at: '#apps', locale: 'zh-CN' });
  await until('Chinese', async () => /^说出你想要什么，就会/.test(await zh.locator('#apps-lead').textContent()));
  // also for whoever is faster than the page's first look at what is there
  const page = await browser.newPage(); t.after(() => page.close()); page.setDefaultTimeout(15000); let slow = true;
  await page.route('**/health*', async (r) => { if (slow) await new Promise((ok) => setTimeout(ok, 2500)); await r.continue(); });
  await page.goto(`http://localhost:${w.port}/k/${KEY}/panel#apps`); await until('the page is alive', () => page.evaluate(() => typeof document.querySelector('#app-want').onkeydown === 'function'));
  await page.locator('#app-want').fill('a chess game against me'); await page.locator('#app-want').press('Enter');
  await until('refused', async () => /This app needs an AI, so nothing was built\./.test(await page.locator('#wish').textContent() + await page.locator('#apps').textContent()));
  assert.doesNotMatch(await page.locator('#apps').textContent(), /it is being built for this computer/);
  slow = false; await page.locator('#app-want').click(); await page.locator('#build-line').getByText('Choose an AI', { exact: true }).click();
  await until('Home', async () => await open_(page) === 'home'); await page.waitForTimeout(600);
  assert.ok(await page.evaluate(() => { const r = document.querySelector('#way-local').getBoundingClientRect(), foot = document.querySelector('#chat').getBoundingClientRect().top; return r.top >= 0 && r.top < foot - 100; }), 'the choice is in view');
});

test('an AI came and went again: Home begins closed, without a sentence about an old question', { skip: why }, async (t) => {
  const w = await watched(t, NONE), page = await opened(t, w); await page.locator('#home-sentences button').first().waitFor();
  await type(page, 'tell me a joke'); await until('the choice', () => page.locator('#home-why').isVisible());
  await page.route('**/health*', async (r) => { const got = await r.fetch(), all = await got.json(); await r.fulfill({ response: got, json: { ...all, llm: { ok: true, model: 'made-up', loaded: true } } }); });
  await until('an AI answers', async () => !await page.locator('#home-try').isVisible());
  await page.unroute('**/health*'); await until('it is gone', () => page.locator('#home-try').isVisible());
  assert.equal(await page.locator('#home-why').isVisible(), false); assert.equal(await page.locator('#where-from').isVisible(), false);
});

test('a typed "no" to "Delete this app?" closes the question, so that no tap after it deletes; at both widths and in Chinese', { skip: why }, async (t) => {
  await Promise.all([[1200, 'en-GB', 'Make me an app that counts my push-ups', 'delete push-ups', 'no', /Delete this app\?/, /Push-Ups/], [390, 'zh-CN', '给我做一个数俯卧撑的应用', '删除俯卧撑', '不要', /要删除这个应用吗/, /俯卧撑/]].map(async ([width, locale, wish, order, no, asks, kept]) => {
    const w = await watched(t, NONE), page = await opened(t, w, { width, locale }), field = page.locator('#chat').getByRole('textbox');
    await page.locator('#home-sentences button').first().waitFor();
    const say = async (text) => { await field.fill(text); await field.press('Enter'); };
    await say(wish); await until('the app', async () => kept.test(await words(page)));
    await say(order); await until('the question', async () => asks.test(await words(page)));
    await say(no); await until('the answer', async () => /Nothing was done|什么都没有做/.test(await page.locator('.chat-big').textContent()));
    await until('the question is gone', async () => !asks.test(await words(page)));
    if (await page.locator('#t-tap').isVisible()) await page.locator('#t-tap').click();
    await new Promise((r) => setTimeout(r, 1500));
    const { apps } = (await w.get('pc/own-apps', { from: 'computer' })).json;
    assert.equal(apps.filter((a) => !a.included).length, 1, 'the app is still there');
    // and a yes by tap still deletes
    await say(order); await until('the question again', async () => asks.test(await words(page)));
    await new Promise((r) => setTimeout(r, 1500)); await page.locator('#t-tap').click();
    await until('deleted', async () => /is deleted|已删除/.test(await words(page)));
    assert.deepEqual(page.faults, []);
  }));
});

test('on Home: once a sentence worked, nothing says any more that an AI is needed; own words leave the display in view', { skip: why }, async (t) => {
  await Promise.all([1200, 390].map(async (width) => {
    const w = await watched(t, NONE), page = await opened(t, w, { width }), field = page.locator('#chat').getByRole('textbox');
    const say = async (text) => { await field.fill(text); await field.press('Enter'); };
    await page.locator('#home-sentences button').first().waitFor();
    for (const next of [() => page.locator('#home-sentences button').first().click(), () => say('set a tea timer for five minutes')]) {
      await say('Why is the sky blue?'); await page.locator('#home-why').waitFor();
      await next(); await until('a timer', async () => /Tap: /.test(await words(page)));
      await until('the old line is gone', async () => !await page.locator('#home-why').isVisible() && await page.locator('.chat-big', { hasText: 'needs an AI' }).count() === 0);
      assert.equal(await page.locator('#where-from').isVisible(), false, 'nor does its choice stay open');
    }
    // a long list: the words under the display leave room for it
    await say('Shopping list with milk, eggs, bread, butter, tea, rice, salt, oil, jam, nuts, beans and corn');
    await until('the list', async () => /milk/.test(await words(page)));
    await until('both are in view', () => page.evaluate(() => { const d = document.querySelector('#glasses .lens canvas').getBoundingClientRect(), c = document.querySelector('#chat').getBoundingClientRect(); return d.top >= 0 && d.bottom <= c.top + 1; }));
    assert.equal(await page.locator('#home-sentences .btn').nth(1).evaluate((b) => getComputedStyle(b).textAlign), 'center');
  }));
});

test('a typed "no" also leaves a list that was to be deleted, and an offer: no tap after it does them', { skip: why }, async (t) => {
  await Promise.all([
    ['en-GB', 'shopping list with milk and eggs', 'delete the whole list', /Delete Shopping list\?/, 'no thanks', /milk[\s\S]*eggs/],
    ['zh-CN', '购物清单：牛奶和鸡蛋', '删除整个清单', /要(?:删除|清空)|删除.*？/, '不要', /牛奶[\s\S]*鸡蛋/],
    ['en-GB', 'set an oven timer for ten minutes', 'Can I add 5 minutes to the oven timer?', /Did you mean/, 'no', /10:00|9:\d\d/],
  ].map(async ([locale, first, order, asks, no, still]) => {
    const w = await watched(t, NONE), page = await opened(t, w, { locale }), field = page.locator('#chat').getByRole('textbox');
    await page.locator('#home-sentences button').first().waitFor();
    const say = async (text) => { await field.fill(text); await field.press('Enter'); };
    await say(first); await until(first, async () => still.test(await words(page)));
    await say(order); await until(`the question: ${order}`, async () => asks.test(await words(page)));
    await say(no); await until('it is closed', async () => !asks.test(await words(page)));
    assert.match(await page.locator('.chat-big').textContent(), /Nothing was done|什么都没有做/);
    if (await page.locator('#t-tap').isVisible()) await page.locator('#t-tap').click();
    await new Promise((r) => setTimeout(r, 1200));
    // what was there is there, and as it was
    await say(/oven/.test(first) ? 'show my timers' : locale === 'zh-CN' ? '打开购物清单' : 'show my shopping list');
    await until(`still there: ${first}`, async () => still.test(await words(page)));
  }));
});

test('after an update a phone with its old code: Home says so in sight, opens the code there, and both go once it was scanned', { skip: why }, async (t) => {
  await Promise.all([[1200, 850], [1366, 650], [390, 800]].map(async ([width, height]) => {
    const w = await watched(t, { env: { REMOTE_URL: 'https://pc.example.test' } });                            // an address, so that there is a code to show
    const seen = (glasses, asked) => w.post('do/seen', { page: 'abcd1234', glasses, asked }, { headers: { 'Content-Type': 'application/json' } });      // as an old phone does it: in the open
    await seen('refused', '');
    const page = await opened(t, w, { width, height }), line = page.locator('#scan-again'), code = page.locator('#connect');
    const inSight = (what) => what.evaluate((e) => { const r = e.getBoundingClientRect(), c = document.querySelector('#chat')?.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= (c?.height ? c.top : innerHeight); });
    for (const [state, glasses, asked] of [['glasses', 'refused', ''], ['question', 'glasses', ''], ['daily', 'glasses', 'answered']]) {
      await seen(glasses, asked); await page.locator(`#home[data-state="${state}"]`).waitFor(); await line.waitFor();
      assert.ok(await inSight(line), `${state}, ${width} wide: seen without scrolling`);
      assert.equal(await page.locator('.show-code:visible').count(), 1, `${state}: one button for the code`);
      assert.equal(await page.locator('#facts').isVisible(), false, `${state}: nothing further down says it too`);
    }
    await page.locator('#scan-code').click(); await code.waitFor();
    assert.ok(await inSight(page.locator('#qr')), `${width} wide: the code is in sight`);
    assert.equal(await line.evaluate((e) => e.nextElementSibling.id), 'connect', 'right under the line');
    if (width === 390) {
      await (await phone(w.port, savedCode(path.join(w.dir, '.bridge-seal'), KEY))).json('health');
      await line.waitFor({ state: 'hidden' }); assert.equal(await code.isVisible(), false, 'it was scanned');
      assert.equal(await page.locator('#works-code').isVisible(), true, 'and is a press away, as before');
    }
    assert.deepEqual(page.faults, []);
  }));
});

test('the same while no AI is chosen: Home asks for the scan, with one button for the code and one blue button', { skip: why }, async (t) => {
  for (const [width, height] of [[1200, 850], [390, 800]]) {
    const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1', REMOTE_URL: 'https://pc.example.test' } }), page = await opened(t, w, { width, height }), line = page.locator('#scan-again'), code = page.locator('#connect');
    const button = page.locator('#home-code, .show-code').locator('visible=true'), blue = page.locator('#home .btn.next').locator('visible=true');
    await page.locator('#home-code').waitFor(); assert.equal(await line.isVisible(), false); assert.equal(await button.count(), 1);
    await w.post('do/seen', { page: 'abcd1234', glasses: 'glasses', asked: '' }, { headers: { 'Content-Type': 'application/json' } });      // an old phone, in the open
    await line.waitFor(); assert.equal(await page.locator('#home').getAttribute('data-state'), 'try first');
    assert.equal(await button.count(), 1); assert.equal(await blue.count(), 1); assert.equal(await blue.getAttribute('id'), 'scan-code');
    await page.locator('#scan-code').click(); await code.waitFor(); assert.equal(await line.evaluate((e) => e.nextElementSibling.id), 'connect', 'right under the line');
    await (await phone(w.port, savedCode(path.join(w.dir, '.bridge-seal'), KEY))).json('health');
    await line.waitFor({ state: 'hidden' }); assert.equal(await code.isVisible(), false, 'it was scanned'); await page.locator('#home-code').waitFor(); assert.equal(await button.count(), 1);
    assert.deepEqual(page.faults, []);
  }
});

test('a computer that lets nobody run LM Studio\'s command-line tool: Home and the chat say what to do, without a button that can only fail', { skip: why || (process.platform === 'win32' && 'NOT CHECKED: Windows has no file that may not be run') }, async (t) => {
  const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1' }, before: (dir) => { const bin = path.join(dir, '..', 'home', '.lmstudio', 'bin'); fs.mkdirSync(bin, { recursive: true }); fs.writeFileSync(path.join(bin, 'lms'), '#!/bin/sh\nexit 0\n', { mode: 0o644 }); } });
  const page = await opened(t, w), start = page.locator('#start-lm'), other = page.locator('#fix-instead');
  await start.click(); await until('it was refused', async () => /did not let CanUEven run LM Studio's command-line tool/.test(await page.locator('#lead').textContent()));
  await until('the button is gone', async () => !(await start.isVisible())); assert.equal(await page.locator('#start-lm-help').isVisible(), false); assert.ok(await other.isVisible());
  const chat = async (text, language) => (await w.post('chat/say', { text, language }, { from: 'pc', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${w.port}`, 'Sec-Fetch-Site': 'same-origin' } })).text;
  for (const [text, language, says, button] of [['who built the Eiffel Tower?', 'en', /did not let CanUEven run/, /answers come from/i], ['how do i start the server', 'en', /Developer tab/, /answers come from/i], ['怎么启动服务器', 'zh', /Developer/, /回答/]]) {
    const got = await chat(text, language); assert.match(got, says, text); for (const once of ['did not let CanUEven run', '不允许 CanUEven 运行']) assert.ok(got.trim().split('\n').every((l) => (JSON.parse(l).line?.text ?? '').split(once).length < 3), `${text}: said twice`); assert.doesNotMatch(got, /Start LM Studio's server|I can start it|启动 LM Studio (?:的)?服务器|我可以启动/, `${text}: ${got}`); assert.match(got, button, `${text}: ${got}`);
  }
  assert.deepEqual(page.faults, []);
});

test('LM Studio is off or cannot be started: Home also leads to where Claude or ChatGPT is chosen', { skip: why }, async (t) => {
  const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1' } });
  for (const [width, height, locale, words] of [[1200, 800, 'en-GB', 'Use Claude or ChatGPT instead'], [390, 800, 'zh-TW', '改用 Claude 或 ChatGPT']]) {
    const page = await opened(t, w, { width, height, locale }), link = page.locator('#fix-instead'); let startWhy = '';
    await page.route(/\/health(\?|$)/, async (r) => { const got = await r.fetch(), h = await got.json(); delete h.llm.none; await r.fulfill({ response: got, json: h }); });
    await page.route(/\/lmstudio$/, async (r) => r.fulfill({ json: { inUse: true, server: false, missing: false, unopened: false, starting: false, startWhy } }));
    for (startWhy of ['', "LM Studio didn't start its server. This computer did not let CanUEven run it."]) {
      await page.reload(); await page.locator('#home[data-state="fault"]').waitFor(); await page.locator('#start-lm').waitFor(); assert.ok(await link.isVisible(), startWhy || 'it is only off');
    }
    assert.equal((await link.textContent()).trim(), words);
    await link.click(); await page.locator('#settings input[value="anthropic"]').waitFor(); assert.ok(await page.locator('#from-title').isVisible());
    assert.deepEqual(page.faults, []);
  }
});

test('what rings or arrives is seen on every screen, once: a timer and a text from the glasses', { skip: why }, async (t) => {
  const w = await watched(t, {}), text = (words) => w.ask(`put on my computer: ${words}`);
  await text('an old one');
  const page = await opened(t, w), line = page.locator('.chat-news'), field = page.locator('#chat').getByRole('textbox'), go = (name) => page.locator(`#menu [data-go="${name}"]`).click();
  const titles = await page.evaluate(() => { window.titles = [document.title]; new MutationObserver(() => window.titles.push(document.title)).observe(document.querySelector('title'), { childList: true }); return window.titles; });
  await page.locator('#desk').getByText('an old one').waitFor();
  await field.fill('set a pasta timer for 3 seconds'); await field.press('Enter'); await until('it runs', async () => /Pasta/i.test(await words(page)));
  assert.equal(await page.title(), titles[0], 'what waited already is no news');
  await go('settings'); await line.waitFor(); assert.match(await line.textContent(), /^Time's up: Pasta\s*OK$/); assert.notEqual(await page.title(), titles[0]);
  for (const name of ['home', 'apps', 'things', 'connectors']) { await go(name); assert.equal(await line.isVisible(), true, name); }
  await go('try'); await line.waitFor({ state: 'hidden' }); assert.match(await words(page), /Time's up/); assert.equal(await page.title(), titles[0]);
  await go('settings'); await line.waitFor(); await line.getByRole('button').click(); await line.waitFor({ state: 'hidden' });
  assert.doesNotMatch(await words(page), /Time's up/, 'stopped'); assert.equal(await page.title(), titles[0]);

  await text('call the plumber'); await line.waitFor(); assert.match(await line.textContent(), /^A text came from your glasses\s*Show it$/);
  await line.getByRole('button').click(); await line.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.querySelector('.screen:not([hidden])').id), 'home'); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'From your glasses');
  await text('and the baker'); await page.locator('#desk').getByText('and the baker').waitFor(); assert.equal(await line.isVisible(), false, 'Home shows it itself');
  assert.deepEqual([...new Set(await page.evaluate(() => window.titles))].sort(), ['CanUEven', '● CanUEven'].sort(), 'never the words');
  assert.deepEqual(page.faults, []);
});

test('the end of a focus round and of its rest is told on every screen, and the next round begins only on Try it', { skip: why }, async (t) => {
  const w = await watched(t, {});
  for (const [locale, start, rested, ready] of [['en-GB', 'start a focus session', /^Round 1 is done\. Time to rest\.\s*OK$/, /^The rest is over\.\s*Show it$/], ['zh-CN', '开始专注', /^第 1 轮完成，休息一下。\s*知道了$/, /^休息结束。/]]) {
    const page = await opened(t, w, { locale }), line = page.locator('.chat-news'), field = page.locator('#chat').getByRole('textbox'), go = (name) => page.locator(`#menu [data-go="${name}"]`).click(), title = await page.title();
    await page.evaluate(() => { const real = Date.now.bind(Date); window.later = 0; Date.now = () => real() + window.later; });
    const later = (minutes) => page.evaluate((m) => { window.later += m * 60000; }, minutes);
    await field.fill(start); await field.press('Enter'); await until('it runs', async () => /25/.test(await words(page)));
    await go('settings'); await page.waitForTimeout(1200); assert.equal(await line.isVisible(), false, 'a round that runs is no news');
    await later(25); await line.waitFor(); assert.match(await line.textContent(), rested); assert.equal(await page.title(), `● ${title}`);
    await page.waitForTimeout(1500);                                                   // a touch in the first moment is meant for the screen before
    await line.getByRole('button').click(); await line.waitFor({ state: 'hidden' }); assert.equal(await page.title(), title);
    await page.waitForTimeout(600); await later(5); await line.waitFor(); assert.match(await line.textContent(), ready);      // not the second half of a double click
    await line.getByRole('button').click(); await line.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => document.querySelector('.screen:not([hidden])').id), 'try'); assert.match(await words(page), /start round 2|开始第 2 轮/, 'it has not begun by itself');
    assert.deepEqual(page.faults, []);
  }
});

test("Home begins with the one-time sign-in at Even's site until an Even app has opened the code, also after a restart; the phone's camera does not end it", { skip: why }, async (t) => {
  const env = { REMOTE_URL: 'https://pc.example.test' };                                                  // an address, so that there is a code to show
  const w = await watched(t, { env }), page = await opened(t, w), steps = page.locator('#connect ol.numbers > li:visible');
  const seen = async (glasses, name) => (await phone(w.port, savedCode(path.join(w.dir, '.bridge-seal'), KEY))).json('do/seen', { page: name, glasses, asked: '' });      // it scans the code of that moment
  const heard = () => page.locator('#connect ol.numbers').ariaSnapshot();                                      // what a screen reader is given
  await page.locator('#connect').waitFor();
  assert.deepEqual((await steps.allTextContents()).map((x) => x.split(' ').slice(0, 3).join(' ')), ['Once: sign in', 'Give the phone', 'In the Even']);
  assert.equal(await steps.first().textContent(), 'Once: sign in at hub.evenrealities.com with your Even account, then close the Even app fully and open it again.');
  assert.equal((await heard()).match(/- listitem/g).length, 3);
  const link = steps.first().getByRole('link'); assert.equal(await link.getAttribute('href'), 'https://hub.evenrealities.com');
  for (let i = 0; i < 25 && !await link.evaluate((e) => e === document.activeElement); i++) await page.keyboard.press('Tab');
  assert.ok(await link.evaluate((e) => e === document.activeElement), 'the link is reached with Tab');

  await seen('browser', 'camera12');
  await until('the camera opened it', async () => /ordinary browser/.test(await page.locator('#lead').textContent())); assert.equal(await steps.count(), 3, 'a camera needs no sign-in');
  await seen('glasses', 'evenapp1');
  await page.locator('#glass-code button').click(); await page.locator('#connect').waitFor();
  assert.equal(await steps.count(), 2); assert.equal((await heard()).match(/- listitem/g).length, 2); assert.doesNotMatch(await heard(), /sign in/i);

  // the program starts again and knows of no phone; this page does. How far the phone got is said late: nothing is shown and then taken back
  await w.stop(); await watched(t, { env, dir: w.dir, port: w.port });
  await page.route('**/pc/setup', async (r) => { await new Promise((go) => { setTimeout(go, 1200); }); await r.continue().catch(() => {}); });
  await page.reload(); await page.locator('#connect').waitFor(); assert.equal(await steps.count(), 2);
  assert.equal((await (await page.request.get(`http://localhost:${w.port}/k/${KEY}/pc/setup`)).json()).met, false, 'the program itself has forgotten it');
  const other = await browser.newPage(); t.after(() => other.close());                                         // where nothing is known: three from the first moment
  await other.route('**/pc/setup', async (r) => { await new Promise((go) => { setTimeout(go, 1200); }); await r.continue().catch(() => {}); });
  await other.goto(page.url()); await other.locator('#connect').waitFor(); assert.equal(await other.locator('#connect ol.numbers > li:visible').count(), 3);
  assert.deepEqual(page.faults, []);
});

test('a double click on OK stops what rings and presses nothing that slides under the pointer; "Show it" shows the text also from the open conversation', { skip: why }, async (t) => {
  const w = await watched(t, {}), text = (words) => w.ask(`put on my computer: ${words}`), page = await opened(t, w), chat = page.locator('#chat'), line = page.locator('.chat-news'), field = chat.getByRole('textbox');
  const say = async (words) => { await field.fill(words); await field.press('Enter'); }, notes = async () => (await (await page.request.get(`http://localhost:${w.port}/k/${KEY}/pc/kept`)).json()).on;
  await say('set a pasta timer for 3 seconds'); await until('it runs', async () => /Pasta/i.test(await words(page)));
  await page.locator('#menu [data-go="settings"]').click(); await say('remember that the door code word is blue');
  const keep = chat.getByRole('button', { name: 'Turn on and keep' }); await keep.waitFor(); await line.waitFor();
  const ok = await line.getByRole('button').boundingBox(), x = ok.x + ok.width / 2, y = ok.y + ok.height / 2;
  await new Promise((r) => { setTimeout(r, 900); });                                                          // a press in the first moment does nothing
  await page.mouse.click(x, y); await line.waitFor({ state: 'hidden' });
  const under = await keep.boundingBox(); assert.ok(y > under.y && y < under.y + under.height && x > under.x && x < under.x + under.width, 'the button did come down to the pointer');
  await page.mouse.click(x, y, { clickCount: 2 }); await page.waitForTimeout(700); assert.equal(await notes(), false, 'nothing was switched on or kept');
  await page.mouse.click(x, y); await until('a press of its own does count', notes);

  for (const words of ['one', 'two', 'three']) await text(words);
  await page.locator('#menu [data-go="home"]').click(); await page.locator('#desk').getByText('three').waitFor(); await page.locator('#menu [data-go="settings"]').click();
  for (const words of ['tell me about bread', 'tell me about salt']) { await say(words); await chat.getByRole('button', { name: 'Stop' }).waitFor({ state: 'hidden' }); }
  await chat.getByRole('button', { name: 'Earlier' }).click(); await page.locator('.chat-heading').waitFor();
  await text('four'); await line.waitFor(); await line.getByRole('button').click();
  await line.waitFor({ state: 'hidden' }); const head = await page.locator('#desk h2').boundingBox(); assert.ok(head.y >= 0 && head.y < 700, `the card is in sight: ${head.y}`);
  assert.deepEqual(page.faults, []);
});

test('no AI yet, and the code is scanned: Home says that the glasses are connected and closes the code once, not the one opened for a second phone', { skip: why }, async (t) => {
  for (const [width, height] of [[1200, 800], [390, 800]]) {
    const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1', REMOTE_URL: 'https://pc.example.test' } }), page = await opened(t, w, { width, height });
    const title = page.locator('#headline'), lead = page.locator('#lead'), code = page.locator('#connect'), button = page.locator('#home-code');
    const even = await phone(w.port, savedCode(path.join(w.dir, '.bridge-seal'), KEY)), seen = (glasses) => even.json('do/seen', { page: 'evenapp1', glasses, asked: '' });
    const inSight = (what) => what.evaluate((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; });
    await page.locator('#home-sentences button').first().click();
    await until('the timer', async () => /Timer/.test(await words(page))); assert.equal(await button.textContent(), 'I have the glasses: connect them');
    await new Promise((r) => setTimeout(r, 400));                                                              // the page goes to the display by itself first: nobody presses faster
    await button.click(); await code.waitFor(); await page.locator('#qr').scrollIntoViewIfNeeded();
    // the phone's camera opened it: the code is still needed, and Home says where to scan it
    await seen('browser'); await until('the camera', async () => /tap Scan QR there/.test(await lead.textContent())); assert.ok(await code.isVisible());

    await seen('glasses'); await until('Home notices', async () => await title.textContent() === 'Your glasses are connected');
    assert.equal(await lead.textContent(), 'Timers and lists work already. For questions, choose an AI.');
    assert.equal(await code.isVisible(), false, 'it was scanned'); await until(`${width} wide: the title is in sight`, () => inSight(title));
    assert.equal(await button.textContent(), 'Show the code for the phone', 'nobody has to connect them again'); assert.equal(await button.getAttribute('aria-expanded'), 'false');
    assert.match(await words(page), /Timer/, 'the display to try stays'); assert.ok(await page.locator('#home-ai').isVisible());

    // for a second phone: it stays, also when the first one reports again or loses its glasses for a moment
    await button.click(); await code.waitFor();
    const asked = () => page.waitForResponse((r) => r.url().endsWith('/pc/setup'));
    for (const glasses of ['glasses', 'lost', 'glasses']) { await seen(glasses); await asked(); await asked(); assert.ok(await code.isVisible(), glasses); }
    assert.deepEqual(page.faults, []);
  }
});

test('the code closes by itself also after a choice in its list or its help, and stays while Home still asks for the scan', { skip: why }, async (t) => {
  const focus = (page) => page.evaluate(() => document.activeElement.id);
  for (const last of ['#way', '#no-connect summary']) {
    const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1', REMOTE_URL: 'https://pc.example.test' } }), page = await opened(t, w), code = page.locator('#connect'), title = page.locator('#headline');
    await page.route('**/pc', async (r) => { const got = await r.fetch(), pc = await got.json(); if (pc.targets?.length === 1) pc.targets.push({ ...pc.targets[0], label: 'Another way: 192.0.2.2' }); await r.fulfill({ response: got, json: pc }); });      // two ways in, on every computer
    await page.locator('#home-code').click(); await code.waitFor();
    if (last === '#way') { await page.locator(last).waitFor(); await page.locator(last).focus(); await page.locator(last).selectOption({ index: 1 }); assert.equal(await focus(page), 'way'); } else await page.locator(last).click();
    await (await phone(w.port, savedCode(path.join(w.dir, '.bridge-seal'), KEY))).json('do/seen', { page: 'evenapp1', glasses: 'glasses', asked: '' });
    await until('Home notices', async () => await title.textContent() === 'Your glasses are connected');
    assert.equal(await code.isVisible(), false, `${last}: it was scanned`); assert.equal(await page.locator('#home-code').textContent(), 'Show the code for the phone');
    assert.equal(await focus(page), 'headline', `${last}: the keyboard goes on from the title`);
    await until(`${last}: the title is in sight`, () => title.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
    assert.deepEqual(page.faults, []);
  }
  // a phone with its old code: its glasses come back, and it still has to scan
  const w = await watched(t, { env: { REMOTE_URL: 'https://pc.example.test' } }), seen = (glasses) => w.post('do/seen', { page: 'abcd1234', glasses, asked: '' }, { headers: { 'Content-Type': 'application/json' } });
  await seen('lost');
  const page = await opened(t, w), code = page.locator('#connect');
  await page.locator('#scan-code').click(); await code.waitFor();
  await seen('glasses'); await page.locator('#home[data-state="question"]').waitFor();
  assert.ok(await page.locator('#scan-again').isVisible()); assert.ok(await code.isVisible(), 'Home still asks for the scan');
  await (await phone(w.port, savedCode(path.join(w.dir, '.bridge-seal'), KEY))).json('health');
  await page.locator('#scan-again').waitFor({ state: 'hidden' }); assert.equal(await code.isVisible(), false, 'now it was scanned');
});

/** A made-up LM Studio with no model, which downloads one when it is asked to. */
async function emptyLm(t) {
  const lm = { models: [], job: null }, server = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const out = (o, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/api/v1/models') return out({ models: lm.models });
    if (req.url === '/api/v1/models/download') { lm.wants = JSON.parse(body).model; return out(lm.job = { job_id: 'j', status: 'downloading', total_size_bytes: 64457 }); }
    if (req.url.includes('/download/status/')) return out(lm.job);
    if (req.url === '/api/v1/chat') { await lm.held; lm.models[0].loaded_instances = [{ id: lm.models[0].key, config: { context_length: 16384 } }]; return out({ output: [], stats: {} }); }
    return out({ error: 'not found' }, 404);
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); }); t.after(() => { server.closeAllConnections(); server.close(); });
  lm.url = `http://127.0.0.1:${server.address().port}/v1`;
  lm.here = () => { lm.models = [{ type: 'llm', key: lm.wants, display_name: 'Made up', size_bytes: 2e9, max_context_length: 131072, loaded_instances: [], capabilities: {} }]; lm.job.status = 'completed'; };
  return lm;
}

test('the first day: the code stands on Home before, during and after the download of the AI, and what is open there stays', { skip: why }, async (t) => {
  const lm = await emptyLm(t), w = await watched(t, { env: { LLM_URL: lm.url, LM_FETCH_EVERY_MS: '100', REMOTE_URL: 'https://pc.example.test' } }), page = await opened(t, w);
  const home = (state) => page.locator(`#home[data-state="${state}"]`).waitFor(), lead = page.locator('#lead'), code = page.locator('#connect');
  await home('no model'); await code.waitFor();
  assert.match(await lead.textContent(), /Meanwhile, connect your glasses\.$/);
  assert.deepEqual((await blue(page)).map((x) => x.split(' ')[0]), ['Download'], 'one blue button');
  await page.locator('#no-connect summary').click();
  await page.evaluate(() => { window.gone = []; const see = () => { const c = document.getElementById('connect'); if (c.hidden || !c.offsetHeight) window.gone.push(document.getElementById('home').dataset.state); }; new MutationObserver(see).observe(document.getElementById('home'), { subtree: true, attributes: true, childList: true }); });
  const src = await page.locator('#qr').getAttribute('src'), top = () => code.evaluate((e) => e.getBoundingClientRect().top + scrollY);

  await page.locator('#get-model').click(); await home('loading');
  Object.assign(lm.job, { downloaded_bytes: 2.1e9, total_size_bytes: 6.3e9, bytes_per_second: 5e7 });
  await until('how far it is', async () => /2\.1 of 6\.3 GB/.test(await page.locator('#home-wait-text').textContent()));
  assert.match(await lead.textContent(), /^It is used as soon as it is here\. Meanwhile, connect your glasses\.$/);
  assert.deepEqual(await blue(page), []);

  let go; lm.held = new Promise((r) => { go = r; }); lm.here();
  await until('it loads', async () => /^The model is loading\./.test(await lead.textContent()));
  const was = await top(); go(); await home('first');
  assert.equal(await top(), was, 'the code stays where it is');
  assert.deepEqual(await page.evaluate(() => window.gone), [], 'the code was never away');
  assert.equal(await page.locator('#qr').getAttribute('src'), src, 'nor drawn again');
  assert.ok(await page.locator('#no-connect').evaluate((e) => e.open), 'what was opened stays open');
  assert.deepEqual(page.faults, []);
});

test('no advice about a fault while somebody signs in at Even and looks for "Scan QR", nor after the computer slept; it comes when the code has stood for minutes', { skip: why }, async (t) => {
  const w = await watched(t, { env: { REMOTE_URL: 'https://pc.example.test' } }), page = await browser.newPage({ viewport: { width: 1200, height: 800 }, locale: 'en-GB' });
  t.after(() => page.close());
  await page.clock.install(); await page.goto(`http://localhost:${w.port}/k/${KEY}/panel`);
  const lead = () => page.locator('#lead').textContent(), pass = async (seconds) => { for (let s = 0; s < seconds; s += 3) { await page.clock.runFor(3000); await new Promise((r) => setTimeout(r, 20)); } };
  await until('the code', async () => { await page.clock.runFor(1000); return page.locator('#qr').isVisible(); });
  await pass(150); assert.equal(await lead(), 'This computer is ready.');
  await page.clock.fastForward(3600000); await pass(6); assert.equal(await lead(), 'This computer is ready.', 'it slept for an hour');
  await until('it is said now', async () => { await pass(15); return /^No phone has reached this computer yet\./.test(await lead()); });
});

test('a key that was refused is replaced by the next one that is pasted, on Home, in Settings and on Apps', { skip: why }, async (t) => {
  const far = http.createServer((req, res) => { const right = req.headers.authorization === 'Bearer sk-right-one'; res.writeHead(right ? 200 : 401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(right ? { object: 'list', data: [{ id: 'gpt-5', object: 'model' }] } : { error: { message: 'Incorrect API key' } })); });
  await new Promise((r) => far.listen(0, '127.0.0.1', r)); t.after(() => { far.closeAllConnections(); far.close(); });
  const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1', OPENAI_BASE_URL: `http://127.0.0.1:${far.address().port}/v1` } }), ctx = await browser.newContext({ locale: 'en-GB', permissions: ['clipboard-read', 'clipboard-write'] }), page = await ctx.newPage();
  t.after(() => ctx.close()); page.setDefaultTimeout(9000);
  const paste = async (field, key) => { await page.evaluate((x) => navigator.clipboard.writeText(x), key); await page.locator(field).click(); await page.keyboard.press('ControlOrMeta+V'); };
  const twice = async (field) => { await paste(field, 'sk-wrong'); await paste(field, 'sk-right-one'); assert.equal(await page.locator(field).inputValue(), 'sk-right-one', field); };
  await page.goto(`http://localhost:${w.port}/k/${KEY}/panel`); await page.locator('#home-ai').click(); await twice('#home-key');
  await page.goto('about:blank'); await page.goto(`http://localhost:${w.port}/k/${KEY}/panel#settings`); await page.waitForFunction(() => document.querySelector('[name=provider][value=openai]')); await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('[name=provider][value=openai]').click()); await twice('#api-key');
  // the field on Apps stands behind a choice; what is pasted there goes the same way
  assert.equal(await page.evaluate(() => { const f = document.getElementById('build-key'); let all = false; f.select = () => { all = true; }; f.dispatchEvent(new Event('paste')); return all; }), true, 'Apps');
});

test('a question from the glasses while the AI is downloaded: how far it is, and what works now, which does', async (t) => {
  const ears = http.createServer((req, res) => res.end()); await new Promise((r) => { ears.listen(0, '127.0.0.1', r); }); t.after(() => ears.close());
  const lm = await emptyLm(t), w = await watched(t, { env: { LLM_URL: lm.url, LM_FETCH_EVERY_MS: '100', STT_URL: `http://127.0.0.1:${ears.address().port}/v1` } }), pc = { from: 'computer', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${w.port}` } };
  const ask = async (text) => { const r = await w.post('ask-text?stream=live&zone=UTC', { text }, { headers: { 'Content-Type': 'application/json', 'x-tools': Buffer.from(JSON.stringify({ about: null, has: ['app'], timers: [] })).toString('base64') } }); return JSON.parse(r.text.trim().split('\n').at(-1)); };
  assert.match((await ask('why is the sky blue?')).error, /Home offers to download one/, 'nothing is downloaded yet: as before');
  await w.post('lmstudio/download', {}, pc);
  assert.match((await ask('why is the sky blue?')).error, /still downloading it\.\n/, 'how far is not known yet');
  Object.assign(lm.job, { downloaded_bytes: 2.1e9, total_size_bytes: 6.3e9, bytes_per_second: 5e7 });
  await until('how far it is', async () => (await w.get('lmstudio', pc)).json.download.got > 0);
  const opens = (await w.get('health')).json.llm;                             // what stands on the glasses when the page opens
  assert.deepEqual([opens.code, opens.error], ['no model', 'The computer is still downloading the AI. Timers, lists and counters work now.']);
  for (const lang of ['zh', 'zh-Hant']) assert.match(wordsIn(lang, ZH, FORMS)(`Not ready: ${opens.error}`), lang === 'zh' ? /^还没有就绪：电脑还在下载 AI。计时/ : /^還沒有就緒：電腦還在下載 AI。計時/);
  for (const [asked, says] of [['why is the sky blue?', /^That needs the AI, and the computer is still downloading it \(33% done\)\.\n.*[Tt]imers, lists and counters/], ['天空为什么是蓝色的？', /^这个问题要用 AI，电脑还在下载它（已完成 33%）。\n.*计时、清单和计数器/]]) {
    const got = await ask(asked); assert.equal(got.noAi, true, asked); assert.match(got.error, says);
  }
  for (const works of ['set a timer for 5 minutes', 'add milk to my shopping list', 'make me a counter', '定一个5分钟的计时器', '把牛奶加到购物清单', '给我做一个计数器']) { const got = await ask(works); assert.ok(got.tool && !got.error, `${works}: ${JSON.stringify(got)}`); }
  assert.match((await w.ask('why is the sky blue?')).error, /Home offers to download one/, 'typed and not from the glasses: as before');
  // typed in the chat on Home: the same words, in the language of the page, not "press the button on Home"
  const typed = async (text, language) => JSON.parse((await w.post('chat/say', { text, language, zone: 'UTC', at: { screen: 'home' } }, pc)).text.trim().split('\n').at(-1));
  for (const [asked, lang, says] of [['why is the sky blue?', 'en', /^That needs the AI, and the computer is still downloading it \(33% done\)\.\nTimers, lists/], ['天空为什么是蓝色的？', 'zh', /^这个问题要用 AI，电脑还在下载它（已完成 33%）。\n计时、清单/], ['天空為什麼是藍色的？', 'zh-Hant', /^這個問題要用 AI，電腦還在下載它（已完成 33%）。\n計時、清單/],
    ['why does it not work?', 'en', /^That needs the AI, and the computer is still downloading it/], ['为什么不能用？', 'zh-Hant', /^這個問題要用 AI，電腦還在下載它（已完成 33%）。\n計時、清單和計數器現在就能用：「/], ['which AI is this?', 'en', /^That needs the AI, and the computer is still downloading it/], ['set a timer for 5 minutes, and why is the sky blue?', 'en', /the computer is still downloading it/]]) {
    const got = await typed(asked, lang); assert.match(got.error ?? got.line?.text ?? JSON.stringify(got), says, asked);
  }
  lm.job.status = 'paused'; await until('it is paused', async () => (await w.get('lmstudio', pc)).json.download.state === 'paused');
  for (const [got, says] of [[(await typed('why is the sky blue?', 'en')).line.text, /^That needs the AI, and its download is paused in LM Studio: go on with it there\.\nTimers/], [(await typed('天空為什麼是藍色的？', 'zh-Hant')).line.text, /^這個問題要用 AI，但它的下載在 LM Studio 裡暫停了/], [(await ask('why is the sky blue?')).error, /download is paused in LM Studio/]]) assert.match(got, says, 'nobody waits for a download that stands still');
  lm.job.status = 'downloading'; await until('it goes on', async () => (await w.get('lmstudio', pc)).json.download.state === 'downloading');
  await w.post('settings', { chinese: 'traditional' }, pc);
  assert.match((await ask('天空為什麼是藍色的？')).error, /^這個問題要用 AI，電腦還在下載它（已完成 33%）。\n計時、清單和計數器/);
  ears.closeAllConnections(); ears.close();
  const deaf = (await w.get('health')).json; assert.equal(deaf.stt.ok, false); assert.equal(deaf.llm.error, 'The computer is still downloading the AI.', 'what cannot be heard is not promised');
  for (const lang of ['zh', 'zh-Hant']) assert.match(wordsIn(lang, ZH, FORMS)(`Not ready: ${deaf.llm.error}`), lang === 'zh' ? /^还没有就绪：电脑还在下载 AI。$/ : /^還沒有就緒：電腦還在下載 AI。$/);
  lm.job.status = 'failed'; await until('it failed', async () => (await w.get('lmstudio', pc)).json.download.state === 'failed');
  assert.match((await ask('why is the sky blue?')).error, /Home offers to download one/, 'it is offered again');
});

test('a second or a held Enter on OK or Close does not send the half-written sentence, and one after more writing does', { skip: why }, async (t) => {
  const w = await watched(t, {}), page = await opened(t, w), chat = page.locator('#chat'), line = page.locator('.chat-news'), field = chat.getByRole('textbox'), half = 'tell my doctor that I';
  const sent = []; page.on('request', (r) => { if (r.url().endsWith('/chat/say')) sent.push(r.postDataJSON().text); });
  const still = async (what) => { await page.waitForTimeout(700); assert.deepEqual(sent, [], what); assert.equal(await field.inputValue(), half, what); assert.equal(await field.evaluate((e) => e === document.activeElement), true, what); };
  const rings = async () => { await page.locator('#menu [data-go="try"]').click(); await field.fill('set a pasta timer for 2 seconds'); await field.press('Enter'); await until('it runs', async () => /Pasta/i.test(await words(page))); await page.locator('#menu [data-go="settings"]').click(); await field.fill(half); sent.length = 0; await line.waitFor(); await page.waitForTimeout(900); };
  await rings(); await line.getByRole('button').focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await line.waitFor({ state: 'hidden' }); await still('Enter twice on OK');
  await rings(); await line.getByRole('button').focus(); await page.keyboard.down('Enter'); await page.waitForTimeout(600); for (let i = 0; i < 4; i++) await page.keyboard.down('Enter'); await page.keyboard.up('Enter'); await still('Enter held on OK');
  await field.fill('tell me about salt'); await field.press('Enter'); await chat.getByRole('button', { name: 'Close' }).waitFor(); await until('it was sent', () => sent.length === 1);
  await chat.getByRole('button', { name: 'Stop' }).waitFor({ state: 'hidden' }); await field.fill(half); sent.length = 0;
  await chat.getByRole('button', { name: 'Close' }).focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await still('Enter twice on Close');

  // who goes on writing notices nothing: the first letter is enough, however quick
  await field.fill('tell me about bread'); await field.press('Enter'); await chat.getByRole('button', { name: 'Close' }).waitFor(); await chat.getByRole('button', { name: 'Stop' }).waitFor({ state: 'hidden' }); await field.fill('tell my doctor that '); sent.length = 0;
  await chat.getByRole('button', { name: 'Close' }).focus(); await page.keyboard.press('Enter'); await page.keyboard.type('I'); await page.keyboard.press('Enter');
  await until('it was sent at once', () => sent.length === 1); assert.deepEqual(sent, [half]); assert.deepEqual(page.faults, []);
});

test('a long note is read by scrolling, and its button stays in sight at every width', { skip: why }, async (t) => {
  const w = await watched(t, {}), long = `remember that ${Array.from({ length: 70 }, (_, i) => `bed ${i + 1} gets water`).join(', ')}`.slice(0, 700);
  assert.equal((await w.post('pc/kept-switch', { on: true }, { from: 'computer', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${w.port}` } })).status, 200);
  for (const [width, height] of [[1200, 800], [770, 800], [390, 800]]) {
    const page = await opened(t, w, { width, height }), field = page.locator('#chat').getByRole('textbox'), keep = page.locator('#chat').getByRole('button', { name: /^Keep it/ });
    await field.fill(long); await field.press('Enter'); await keep.waitFor();
    // the chat may draw the line anew just after the answer: what is measured then is gone already, so it is measured again
    const at = (end) => page.locator('#chat .chat-short').evaluate((box, down) => { if (down) box.scrollTop = box.scrollHeight; const e = [...box.querySelectorAll('button')].find((b) => /^Keep it/.test(b.textContent)), r = e.getBoundingClientRect(); return box.scrollHeight - box.clientHeight > 50 && (!down || box.scrollTop > 50) && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }, end);
    await until(`${width}: it scrolls, and the button is in sight`, () => at(false)); await until(`${width}: also at the end`, () => at(true)); assert.deepEqual(page.faults, []);
  }
});

test('Notes shows what was kept elsewhere while it is open, leaves what is being typed alone, and once on takes "notes are switched off" away', { skip: why }, async (t) => {
  const w = await watched(t, {}), page = await opened(t, w), chat = page.locator('#chat'), field = chat.getByRole('textbox'), keep = (text) => w.post('pc/kept-save', { text }, { from: 'computer', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${w.port}` } });
  await field.fill('remind me on Friday at 6:30 pm to call Sam'); await field.press('Enter'); await chat.getByText(/^Not set: /).first().waitFor();
  await page.locator('#things-kept').getByText('What you ask it to remember, and reminders for another day, are kept in a file on this computer.').waitFor();
  await page.locator('#kept-on').check(); await chat.locator('.chat-came').waitFor({ state: 'hidden' });
  assert.equal((await keep('The bike is in the shed')).status, 200); await page.locator('#kept-list').getByText('The bike is in the shed').waitFor();
  await page.locator('#kept-new').fill('half a sente'); await keep('The key is under the mat'); await page.locator('#kept-list').getByText('The key is under the mat').waitFor();
  assert.deepEqual([await page.locator('#kept-new').inputValue(), await page.evaluate(() => document.activeElement.id)], ['half a sente', 'kept-new']);
  await page.locator('#kept-list').getByRole('button', { name: 'Change: The bike is in the shed' }).click(); await page.keyboard.type(' now'); await keep('One more'); await page.waitForTimeout(6000);
  assert.equal(await page.locator('#kept-list textarea').inputValue(), 'The bike is in the shed now', 'not under the hands of the person'); assert.equal(await page.locator('#kept-list').getByText('One more').count(), 0);
  await page.locator('#kept-list').getByRole('button', { name: 'Cancel' }).click();
  await field.fill('remind me on Friday at 6:30 pm to call Sam'); await field.press('Enter'); await chat.getByText('It rings only while CanUEven is open, here or on the phone.').first().waitFor();
  assert.deepEqual(page.faults, []);
});

test('a list made on the computer says where it is, typed or pressed, and the field on Try it is free after the answer', { skip: why }, async (t) => {
  const w = await watched(t, {}), page = await opened(t, w), chat = page.locator('#chat'), field = chat.getByRole('textbox'), says = 'Only on this page, while it is open. For the glasses, say it there.';
  await field.fill('make a shopping list with milk and eggs'); await field.press('Enter'); await chat.getByText(says).first().waitFor();
  assert.deepEqual((await chat.locator('.chat-came .chat-words > span').allInnerTexts()).slice(0, 3), ['Shopping list', says, '• milk']);
  await page.locator('#said-first').getByRole('button', { name: /Shopping list with milk/ }).click(); await page.locator('#try-note').getByText(says).waitFor(); assert.equal(await page.locator('#q').inputValue(), '');
  await page.locator('#said-first').getByRole('button', { name: /What time is it in Tokyo/ }).click(); await page.locator('#try-note').waitFor({ state: 'hidden' });
  assert.deepEqual(page.faults, []);
});

/** The page as it is while the model in use has this fault. */
const faulty = async (page, llm) => {
  await page.route('**/health*', async (r) => { const got = await r.fetch(), said = await got.json(); await r.fulfill({ response: got, json: { ...said, ok: false, llm: { ...said.llm, none: undefined, ...llm() } } }); });
  await page.reload(); await until('the fault', async () => (await page.locator('#home').getAttribute('data-state')) === 'fault');
};
const spent = (company) => () => ({ ok: false, cloud: true, provider: company, code: 'no credit', error: `The ${company} account is out of credit. Add credit at ${company}, or choose LM Studio in Settings. After adding credit, ask your question again.` });

test('out of credit: the blue button leads to where that company takes it, Settings steps back, and Apps says the real fault', { skip: why }, async (t) => {
  const w = await watched(t, {});
  for (const [company, at, zh] of [['OpenAI', 'https://platform.openai.com/account/billing'], ['Anthropic', 'https://platform.claude.com/spending/billing', '到 Anthropic 充值']]) {
    const page = await opened(t, w, zh ? { locale: 'zh-CN' } : {}); await faulty(page, spent(company));
    const add = page.locator('#add-credit'); await add.waitFor();
    const says = zh ?? `Add credit at ${company}`; await until(says, async () => await add.textContent() === says);
    assert.deepEqual([await add.getAttribute('href'), await add.getAttribute('class'), await page.locator('#fix-open').getAttribute('class')], [at, 'btn next', 'text']);
    await page.locator('#menu [data-go="apps"]').click(); await page.locator('#build-none').waitFor();
    await until('the real fault', async () => (zh ? /^Anthropic 账户的余额用完了/ : /^The OpenAI account is out of credit\./).test(await page.locator('#build-none-why').textContent()));
    await page.context().close();
  }
  const page = await opened(t, w); await faulty(page, spent('GitHub'));
  assert.equal(await page.locator('#add-credit').isVisible(), false, 'no address is guessed'); assert.equal(await page.locator('#fix-open').getAttribute('class'), 'btn next');
});

test('a model that did not load: "Try again" loads it, shows that it works, and says so if it failed again', { skip: why }, async (t) => {
  const w = await watched(t, {}), page = await opened(t, w), again = page.locator('#load-again'), note = page.locator('#load-again-note');
  let llm = { ok: false, code: 'not loaded', error: 'LM Studio could not load the model.' }, asked = 0, go;
  await page.route('**/lmstudio/reload*', async (r) => { asked++; await new Promise((ok) => { go = ok; }); await r.fulfill({ status: 400, json: { error: 'insufficient memory' } }); });
  await faulty(page, () => llm); await again.waitFor();
  assert.match(await page.locator('#lead').textContent(), /^LM Studio could not load the model\. If it fails again, choose another model in Settings\.$/);
  assert.deepEqual([await again.getAttribute('class'), await page.locator('#fix-open').getAttribute('class')], ['btn next', 'text']);
  await again.click(); await until('it works', async () => /Loading the model/.test(await again.textContent())); await again.click({ force: true }); assert.equal(asked, 1, 'once');
  await until('its words can be read while the mouse is on it', () => again.evaluate((b) => { const soft = document.createElement('i'); soft.style.color = 'var(--fill)'; b.after(soft); const fill = getComputedStyle(soft).color; soft.remove(); return getComputedStyle(b).backgroundColor === fill; }));
  assert.equal(await note.isVisible(), false); go();
  await until('it failed again', async () => /did not load this time either/.test(await note.textContent())); assert.equal(await again.textContent(), 'Try again'); assert.doesNotMatch(await page.locator('#home').innerText(), /insufficient/);
  await again.click(); await until('the second press', () => asked === 2); llm = { ok: true }; go();
  await until('it is well again', async () => !await page.locator('#fix').isVisible()); assert.equal(await note.isVisible(), false); assert.deepEqual(page.faults, []);
});

test('an address for away from this Wi-Fi: with Tailscale none is needed, and once saved the new code is asked for', { skip: why }, async (t) => {
  const w = await watched(t, {}), page = await opened(t, w, { at: '#settings' });
  await page.locator('#line-remote summary').click(); assert.match(await page.locator('#remote-help').textContent(), /nothing is needed here/);
  await page.locator('#remote').fill('https://made-up.example'); await page.locator('#save').click();
  await until('what comes next', async () => (await page.locator('#saved').textContent()) === 'Saved. Scan the new code on Home with the phone.');
  await page.locator('#menu [data-go="home"]').click(); await until('the new way', async () => /From anywhere: made-up\.example/.test(await page.locator('#way').textContent()));
});

test('LM Studio off: the Developer tab is named once, not above the button and below it too', { skip: why }, async (t) => {
  const w = await watched(t, {}), page = await opened(t, w), named = async () => (await page.locator('#home').innerText()).match(/Developer tab/g)?.length ?? 0;
  let startWhy = "LM Studio didn't start its server. Open LM Studio, go to the Developer tab and switch the server on.";
  await page.route(/\/lmstudio(\?|$)/, async (r) => { const got = await r.fetch(); await r.fulfill({ response: got, json: { ...await got.json(), server: false, missing: false, unopened: false, startWhy } }); });
  await faulty(page, () => ({ ok: false, code: 'unreachable', at: 'here', error: 'Its server is off.' }));
  await until('the reason', async () => /didn't start/.test(await page.locator('#lead').textContent())); assert.equal(await named(), 1);
  startWhy = ''; await page.reload(); await until('no reason', async () => /Its server is off/.test(await page.locator('#lead').textContent())); assert.equal(await named(), 1);
});

test('Apps with LM Studio off: a short reason above the button that starts it, and no button where starting was refused', { skip: why }, async (t) => {
  const w = await watched(t, {}), REFUSED = "This computer did not let CanUEven run LM Studio's command-line tool. A security setting may block it. Open LM Studio yourself, go to the Developer tab and switch the server on.";
  for (const [locale, refused, says] of [['en-GB', false, "LM Studio's server is off. Start it, or use another AI."], ['zh-CN', false, 'LM Studio 的服务器没有开。请启动它，或者改用别的 AI。'], ['en-GB', true, REFUSED]]) {
    const page = await opened(t, w, { locale });
    await page.route(/\/lmstudio(\?|$)/, async (r) => { const got = await r.fetch(); await r.fulfill({ response: got, json: { ...await got.json(), server: false, missing: false, unopened: false, refused, startWhy: refused ? REFUSED : '' } }); });
    await faulty(page, () => ({ ok: false, code: 'unreachable', at: 'here', error: "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen, or open LM Studio and switch the server on in its Developer tab." }));
    await page.locator('#menu [data-go="apps"]').click(); await page.locator('#build-none').waitFor();
    await until(says, async () => await page.locator('#build-none-why').textContent() === says);
    assert.equal(await page.locator('#build-start').isVisible(), !refused); assert.equal(await page.locator('#build-use-cloud').isVisible(), true); await page.context().close();
  }
});

test('the speech model did not arrive, and no AI is chosen yet: Home says so under the step one is at, also in Chinese, and it goes by itself', { skip: why }, async (t) => {
  const error = 'The speech model (about 77 MB) is downloaded once from huggingface.co, and that did not work: the download was refused (a company network may block it). On a company computer, ask IT whether huggingface.co is allowed. Once it is allowed, start CanUEven again. Typed questions on Try it still work.';
  for (const [width, height, locale] of [[1280, 660, 'en-GB'], [390, 800, 'zh-CN']]) {
    const w = await watched(t, { env: { ...NONE.env, REMOTE_URL: 'https://pc.example.test' } }), page = await opened(t, w, { width, height, locale, at: '#settings' });
    let stt = { ok: false, error }; const line = page.locator('#home-hearing'), look = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.route('**/health*', async (r) => { const real = await r.fetch(), h = await real.json(); await r.fulfill({ response: real, json: { ...h, ok: false, stt: { ...h.stt, error: undefined, ...stt } } }); });
    await page.reload(); await page.locator('#menu [data-go="home"]').evaluate((b) => b.click()); await line.waitFor();
    assert.match(await line.textContent(), locale === 'zh-CN' ? /huggingface\.co[^]*公司/ : /^The hearing is not readyThe speech model .*ask IT whether huggingface\.co is allowed/);
    // the reason is below what a laptop shows: a line at the top says it, and leads there, clear of the box at the foot
    const why = page.locator('#hearing-why'), seen = (id) => page.locator(id).evaluate((e) => { const b = e.getBoundingClientRect(), at = document.elementFromPoint(b.left + 8, b.top + b.height / 2); return b.top >= 0 && b.bottom <= innerHeight && e.contains(at); });
    assert.ok(await seen('#hearing-why'), `${width} x ${height}: seen on opening Home`); assert.match(await why.textContent(), locale === 'zh-CN' ? /[一-龥]/ : /^The hearing is not ready\. Why\?$/);
    await why.click(); await page.waitForTimeout(700); assert.ok(await seen('#home-hearing p'), `${width} x ${height}: the reason is seen after a press`);
    assert.doesNotMatch(await line.textContent(), /Typed questions|打字提问/, 'they need the AI that is not chosen yet');
    const under = async (id) => assert.ok(await page.evaluate((above) => document.querySelector(above).getBoundingClientRect().bottom <= document.querySelector('#home-hearing').getBoundingClientRect().top, id), `${width}: below ${id}`);      // both at one moment: the page scrolls to what was opened
    assert.equal(await page.locator('#home').getAttribute('data-state'), 'try first'); await under('#home-ways');
    for (const [button, part] of [['#home-ai', '#way-key'], ['#home-code', '#connect']]) { await page.locator(button).click(); await page.locator(part).waitFor(); await under(part); assert.equal(await line.count(), 1); }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}: nothing sideways`);
    stt = { ok: false, loading: true, error: 'On its way.' }; await look(); await line.waitFor({ state: 'hidden' });
    stt = { ok: false, error }; await look(); await line.waitFor();
    stt = { ok: true }; await look(); await line.waitFor({ state: 'hidden' }); assert.equal(await why.isVisible(), false);
    assert.ok(await page.locator('#connect').isVisible(), 'the code that was opened stays'); assert.deepEqual(page.faults, []);
  }
});
});
