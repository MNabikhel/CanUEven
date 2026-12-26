// The first minutes, in a real browser: an empty folder, no AI, no glasses. From opening the page to a painted timer with
// one press, then to an app of one's own that counts. Nothing leaves the computer meanwhile. Where no browser is (GitHub's
// computers have none), this file says so and checks nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { watched, KEY } from './fixtures/watch.mjs';

const NONE = { env: { LLM_URL: 'http://127.0.0.1:1/v1' } };
let browser = null, why = false;
try { browser = await createRequire(import.meta.url)('playwright').chromium.launch(); } catch (e) { why = `NOT CHECKED: no browser is here (${e.message.split('\n')[0]})`; }
test.after(() => browser?.close());

/** The page of this bridge, opened as the start file does. page.away: what it asked of any other address. */
async function opened(t, w, { width = 1200, locale = 'en-GB', at = '' } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, locale });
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
