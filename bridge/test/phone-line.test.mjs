// The code for the phone on Home, in a real browser: it goes once a phone has scanned it, one line says so and has the way
// back, and a code that was opened by hand closes when it was used. Where no browser is (GitHub's computers have none), this
// file says so and checks nothing.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { watched, KEY } from './fixtures/watch.mjs';
import { phone } from './fixtures/listener.mjs';
import { savedCode } from '../sealed.mjs';

let browser = null, why = false;
try { browser = await createRequire(import.meta.url)('playwright').chromium.launch(); } catch (e) { why = `NOT CHECKED: no browser is here (${e.message.split('\n')[0]})`; }
test.after(() => browser?.close());

const REMOTE = { REMOTE_URL: 'https://pc.example.test' }, NO_AI = { ...REMOTE, LLM_URL: 'http://127.0.0.1:1/v1' };      // an address, so that there is a code to show
const until = async (what, is, ms = 15000) => { for (const end = Date.now() + ms; ;) { if (await is()) return; assert.ok(Date.now() < end, `not so: ${what}`); await new Promise((r) => setTimeout(r, 50)); } };
const ENGLISH = 'The QR code hides after the scan. If the phone locks, scan again.', CHINESE = '扫描后，二维码会收起。手机锁屏后，请重新扫描。';

/** Home of this bridge, and what the checks look at there. more: what is different in the bridge's answers, by their address; it can be changed later. */
async function home(t, w, { width = 1280, height = 720, locale = 'en-GB', more = {} } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, locale }); t.after(() => page.close()); page.setDefaultTimeout(15000);
  const faults = []; page.on('pageerror', (e) => faults.push(e.message));
  // this page's own clock can be put forward: later(ms)
  await page.addInitScript(() => { const now = Date.now.bind(Date); window.ahead = 0; Date.now = () => now() + window.ahead; });
  for (const what of ['pc', 'health', 'lmstudio']) await page.route(new RegExp(`/k/[^/]+/${what}(\\?.*)?$`), async (r) => {
    try { const got = await r.fetch(), json = await got.json(); await r.fulfill({ response: got, json: more[what]?.(json) ?? json }); } catch { await r.abort().catch(() => {}); }
  });
  await page.goto(`http://localhost:${w.port}/k/${KEY}/panel`);
  const $ = (id) => page.locator(id), looked = () => page.waitForResponse((r) => r.url().endsWith('/pc/setup'));
  return { page, more, faults, title: $('#headline'), lead: $('#lead'), line: $('#phone-line'), button: $('#phone-code'), says: $('#phone-hides'), code: $('#connect'), qr: $('#qr'),
    state: (name) => page.locator(`#home[data-state="${name}"]`).waitFor(),
    later: (ms) => page.evaluate((n) => { window.ahead = n; }, ms),
    /** The page has asked how far the phone is, twice: what it would do about that is done. */
    async noticed() { await looked(); await looked(); await page.waitForTimeout(100); },
    /** All of it seen: in the window, and above what stands at its foot. */
    inSight: (what) => what.evaluate((e) => { const r = e.getBoundingClientRect(), c = document.querySelector('#chat')?.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= (c?.height ? c.top : innerHeight); }) };
}
/** A phone scans the code of this moment, and its page says how far it got. */
async function scans(w, name = 'evenapp1') {
  const it = await phone(w.port, savedCode(path.join(w.dir, '.bridge-seal'), KEY));
  return (glasses, asked = '') => it.json('do/seen', { page: name, glasses, asked });
}

describe('the code for the phone', { concurrency: 3 }, () => {
test('after the scan one line under the title says why the code went, and has the button for it: in sight on every window', { skip: why }, async (t) => {
  const w = await watched(t, { env: REMOTE }), sizes = [[1280, 720], [1080, 780], [1440, 900], [390, 800]];
  const all = await Promise.all(['en-GB', 'zh-CN'].flatMap((locale) => sizes.map(async ([width, height]) => ({ locale, width, height, h: await home(t, w, { width, height, locale }) }))));
  for (const { h } of all) { await h.code.waitFor(); assert.equal(await h.line.isVisible(), false, 'the code stands there: no line about it'); }
  const says = await scans(w);
  for (const [state, asked] of [['question', ''], ['daily', 'answered']]) {
    await says('glasses', asked);
    await Promise.all(all.map(async ({ h, locale, width, height }) => {
      const at = `${state}, ${locale}, ${width} x ${height}`;
      await h.state(state); await h.line.waitFor(); assert.equal(await h.code.isVisible(), false, at);
      assert.equal(await h.says.textContent(), locale === 'zh-CN' ? CHINESE : ENGLISH, at);
      assert.ok(await h.inSight(h.line), `${at}: seen without scrolling`);
      assert.equal(await h.page.locator('.show-code:visible').count(), 1, `${at}: one button for the code`);
      if (width !== 390) assert.ok(await h.line.evaluate((e) => { const [a, b] = [...e.children].map((c) => c.getBoundingClientRect()); return b.left > a.right && b.height < 24; }), `${at}: one row`);
      assert.equal(await h.page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${at}: nothing sideways`);
    }));
  }
  // pressed: the code opens right under it, and the sentence has nothing to say meanwhile. By keyboard, too
  await Promise.all(all.map(async ({ h, locale, width }) => {
    await h.button.focus(); await h.page.keyboard.press('Enter'); await h.code.waitFor();
    assert.equal(await h.line.evaluate((e) => e.nextElementSibling.id), 'connect'); assert.equal(await h.says.isVisible(), false);
    assert.equal(await h.button.getAttribute('aria-expanded'), 'true'); assert.ok(await h.inSight(h.qr), `${locale}, ${width} wide: the code is in sight`);
    await h.page.keyboard.press('Enter'); await h.code.waitFor({ state: 'hidden' }); assert.ok(await h.says.isVisible());
    assert.deepEqual(h.faults, []);
  }));
});

test('a code that was opened by hand closes when a phone uses it, also while Home has not noticed that the phone had gone', { skip: why }, async (t) => {
  const w = await watched(t, { env: REMOTE }), h = await home(t, w), first = await scans(w);
  await first('glasses', 'answered'); await h.state('daily');
  await h.button.click(); await h.code.waitFor();
  // the same phone reports again: nobody has scanned this code
  await first('glasses', 'answered'); await h.noticed(); assert.ok(await h.code.isVisible(), 'it stays for the phone that is still to come');
  await (await scans(w, 'evenapp2'))('glasses', 'answered');
  await h.code.waitFor({ state: 'hidden' }); assert.ok(await h.says.isVisible(), 'and the line says why');
  await until('the title is in sight', () => h.inSight(h.title));
  // once more, for the next phone
  await h.button.click(); await h.noticed(); assert.ok(await h.code.isVisible());
  // the phone goes meanwhile: the code stands there by itself now, and the keyboard keeps its place in it
  const fold = h.page.locator('#no-connect summary'); await fold.focus(); h.more.pc = (x) => ({ ...x, phoneSeenAt: x.phoneSeenAt - 80000 });
  await h.state('away'); assert.ok(await h.code.isVisible()); assert.ok(await fold.evaluate((e) => e === document.activeElement)); assert.deepEqual(h.faults, []);
});

test('beside a phone that is connected an opened code closes after ten minutes; without one it stays', { skip: why }, async (t) => {
  const w = await watched(t, { env: REMOTE }), h = await home(t, w, { more: { health: (x) => ({ ...x, ok: false, llm: { ...x.llm, ok: false, cloud: true, provider: 'OpenAI', code: 'key', error: 'The key was refused.' } }) } });
  let ahead = 0; const go = async (minutes) => { ahead = minutes * 60000; await h.later(ahead); await h.noticed(); };
  h.more.pc = (x) => ({ ...x, phoneSeenAt: 0 });                                                               // nobody is there: a fault that hides the code
  await h.state('fault'); await h.button.waitFor(); assert.equal(await h.says.isVisible(), false, 'no phone is there: nothing hid it');
  await h.button.click(); await h.code.waitFor(); await go(30); assert.ok(await h.code.isVisible(), 'somebody may still be signing in at Even');
  await h.button.click(); await h.code.waitFor({ state: 'hidden' });
  h.more.pc = (x) => ({ ...x, phoneSeenAt: Date.now() + ahead }); await h.says.waitFor();
  await h.button.click(); await h.code.waitFor(); await go(39); assert.ok(await h.code.isVisible(), 'nine minutes');
  await go(41); assert.equal(await h.code.isVisible(), false, 'eleven minutes'); assert.ok(await h.says.isVisible()); assert.deepEqual(h.faults, []);
});

test('LM Studio is off: the line is there too, and a code that was opened before does not go away with it', { skip: why }, async (t) => {
  const w = await watched(t, { env: REMOTE }), h = await home(t, w), off = { health: (x) => ({ ...x, ok: false, llm: { ...x.llm, ok: false, code: 'unreachable', error: 'It is off.' } }), lmstudio: (x) => ({ ...x, inUse: true, missing: false, unopened: false, starting: false }) };
  await (await scans(w))('glasses', 'answered'); await h.state('daily');
  await h.button.click(); await h.code.waitFor(); await h.page.locator('#no-connect summary').focus();
  await h.page.evaluate(() => { window.gone = 0; new MutationObserver(() => { if (document.getElementById('connect').hidden) window.gone++; }).observe(document.getElementById('connect'), { attributes: true }); });
  Object.assign(h.more, off); await h.state('fault'); await h.noticed();
  assert.equal(await h.title.textContent(), 'LM Studio is not answering'); assert.ok(await h.code.isVisible()); assert.equal(await h.page.evaluate(() => window.gone), 0, 'not for a moment');
  assert.ok(await h.page.locator('#no-connect summary').evaluate((e) => e === document.activeElement), 'and the keyboard stays where it was');
  await h.button.click(); await h.code.waitFor({ state: 'hidden' }); assert.ok(await h.says.isVisible()); assert.ok(await h.inSight(h.page.locator('#start-lm')), 'what repairs it is in sight');
  await h.button.click(); await h.code.waitFor(); assert.deepEqual(h.faults, []);
});

test('the glasses did not take it: the code that has to be scanned again stands there', { skip: why }, async (t) => {
  const w = await watched(t, { env: REMOTE }), h = await home(t, w), says = await scans(w);
  await says('refused'); await until('Home notices', async () => /did not take it/.test(await h.lead.textContent()));
  assert.equal(await h.title.textContent(), 'Put your glasses on'); assert.ok(await h.code.isVisible()); await h.qr.waitFor();
  assert.equal(await h.line.isVisible(), false); assert.equal(await h.page.locator('#home-glass').isVisible(), false, 'the glasses do not show that picture');
  await says('glasses'); await h.state('question'); assert.equal(await h.code.isVisible(), false); assert.deepEqual(h.faults, []);
});

test('no AI, and the phone has gone: Home says that it has to scan again, and the button for the code is in sight', { skip: why }, async (t) => {
  const w = await watched(t, { env: NO_AI }), h = await home(t, w), button = h.page.locator('#home-code');
  await h.page.locator('#home-sentences button').first().click(); await until('the button for a newcomer', async () => await button.textContent() === 'I have the glasses: connect them'); await h.page.reload(); await button.waitFor();
  await (await scans(w))('glasses'); await until('it is there', async () => await h.title.textContent() === 'Your glasses are connected');
  h.more.pc = (x) => ({ ...x, phoneSeenAt: x.phoneSeenAt - 80000, addressChanged: false }); await until('it has gone', async () => await h.title.textContent() === 'Ready for the glasses');
  assert.equal(await h.lead.textContent(), 'The page stops when the phone locks. Scan the code again.'); assert.equal(await button.textContent(), 'Show the code for the phone');
  assert.equal(await h.code.isVisible(), false, 'it does not come unasked'); assert.equal(await h.page.locator('.show-code:visible').count(), 0, 'and one button for it');
  await h.page.evaluate(() => scrollTo(0, 0)); assert.ok(await h.inSight(button)); await button.click(); await h.code.waitFor(); assert.deepEqual(h.faults, []);
});

test('asked in the chat, the code opens: from Home and from Settings', { skip: why }, async (t) => {
  // a program for each language: all pages of one share its conversation
  await Promise.all([['en-GB', ['show me the code', 'the code disappeared', 'i need to scan again']], ['zh-CN', ['显示二维码', '二维码不见了', '我要重新扫码']]].map(async ([locale, texts]) => {
    const w = await watched(t, { env: REMOTE }), says = await scans(w), h = await home(t, w, { locale }), field = h.page.locator('#chat').getByRole('textbox');
    for (const [from, state, asked] of [['home', 'question', ''], ['settings', 'daily', 'answered']]) {
      await says('glasses', asked); await h.state(state);
      for (const text of texts) {
        await h.page.locator(`#menu [data-go="${from}"]`).click(); await h.page.locator(`#${from}`).waitFor();
        await field.fill(text); await field.press('Enter');
        await until(`${from}, ${text}: the code is in sight`, async () => await h.qr.isVisible() && h.inSight(h.qr)); await h.page.waitForTimeout(1000);
        assert.ok(await h.code.isVisible(), `${from}, ${text}: it stays`);
        await h.button.click(); await h.code.waitFor({ state: 'hidden' });
      }
    }
    assert.deepEqual(h.faults, []);
  }));
});
});
