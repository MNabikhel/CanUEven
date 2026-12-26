// Talk: a question said to the computer's own microphone. It is off (panel/talk.js, TALK_ON) until the owner says yes, and
// then nothing of it exists. The checks switch it on for one page only, and give Chromium a recording as its microphone.
// Where no browser is (GitHub's computers have none), the file says so and checks only the switch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { watched, KEY } from './fixtures/watch.mjs';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'talk-')), tone = path.join(dir, 'tone.wav');
/** Two seconds of a tone of 440 Hz, and half a second of quiet, 48,000 samples a second. */
function wav(rate = 48000) {
  const n = rate * 2.5, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(i < rate * 2 ? Math.round(9000 * Math.sin(2 * Math.PI * 440 * i / rate)) : 0, 44 + i * 2);
  return b;
}
fs.writeFileSync(tone, wav());
// the speech program: writes down what it was given, and answers with one sentence
const seen = path.join(dir, 'seen.json'), stt = path.join(dir, 'stt.mjs');
fs.writeFileSync(stt, `import fs from 'node:fs'; const b = fs.readFileSync(process.argv[2]), n = (b.length - 44) / 2; let up = 0, most = 0, was = 0;
for (let i = 0; i < n; i++) { const v = b.readInt16LE(44 + i * 2); if (was < 0 && v >= 0) up++; if (v) was = v; most = Math.max(most, Math.abs(v)); }
fs.writeFileSync(${JSON.stringify(seen)}, JSON.stringify({ rate: b.readUInt32LE(24), channels: b.readUInt16LE(22), bits: b.readUInt16LE(34), seconds: n / b.readUInt32LE(24), up, most })); console.log('Set a timer for ten minutes');`);
const NONE = { LLM_URL: 'http://127.0.0.1:1/v1', STT_CMD: `"${process.execPath}" "${stt}"` };

let browser = null, why = false;
try { browser = await createRequire(import.meta.url)('playwright').chromium.launch({ channel: 'chromium', args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${tone}`] }); } catch (e) { why = `NOT CHECKED: no browser is here (${e.message.split('\n')[0]})`; }
test.after(async () => { await browser?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

/** The page, with every track of the microphone it was given kept in window.tracks. */
async function opened(t, w, { on = true, may = true, before = '', agent } = {}) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, locale: 'en-GB', permissions: may ? ['microphone'] : [], ...(agent ? { userAgent: agent } : {}) });
  t.after(() => context.close());
  const page = await context.newPage(); page.setDefaultTimeout(10000); page.faults = []; page.on('pageerror', (e) => page.faults.push(e.message));
  if (on) await page.route(/\/panel\/talk\.js/, async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()).replace('export const TALK_ON = false;', 'export const TALK_ON = true;') }); });
  await page.addInitScript(`window.tracks = []; window.asked = 0; { const m = navigator.mediaDevices, was = m.getUserMedia.bind(m); m.getUserMedia = async (x) => { window.asked++; const s = await was(x); window.tracks.push(...s.getTracks()); return s; }; } ${before}`);
  await page.goto(`http://localhost:${w.port}/k/${KEY}/panel`);
  await page.locator('#home-sentences button').first().waitFor();
  return page;
}
const until = async (what, is, ms = 10000) => { for (const end = Date.now() + ms; ;) { if (await is()) return; assert.ok(Date.now() < end, `not so: ${what}`); await new Promise((r) => setTimeout(r, 30)); } };
const words = (page) => page.locator('#lens').textContent(), live = (page) => page.evaluate(() => window.tracks.filter((x) => x.readyState === 'live').length);
const listening = async (page) => { await page.locator('#talk').click(); await until('it listens', async () => /^Listening/.test(await words(page))); assert.equal(await live(page), 1); };

test('the switch is off, and nothing of Talk is there; the rules of the page and of the window are as they were', async () => {
  assert.match(read('panel/talk.js'), /^export const TALK_ON = false;$/m);
  assert.doesNotMatch(read('panel.html'), /id="talk/);
  assert.match(read('server.mjs'), /const PANEL_RULES = \{ 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self';/);
  assert.match(read('app/main.cjs'), /setPermissionRequestHandler\(\(_wc, _permission, done\) => done\(false\)\)/);
  assert.match(read('../docs/security.md'), /\| Talk, on the computer's page \(switched off in this version\) \|/);
});

test('switched off, no button and no microphone; and none in the app\'s own window', { skip: why }, async (t) => {
  const w = await watched(t, { env: NONE });
  for (const how of [{ on: false }, { on: true, agent: 'Mozilla/5.0 Chrome/140.0.0.0 Electron/38.0.0 Safari/537.36' }]) {
    const page = await opened(t, w, how); await page.waitForTimeout(500);
    assert.equal(await page.locator('#talk, #talk-row').count(), 0); assert.equal(await page.evaluate(() => window.asked), 0);
  }
});

test('a recording as the microphone: the display listens, and a second press ends in a painted timer', { skip: why }, async (t) => {
  const w = await watched(t, { env: NONE }), page = await opened(t, w);
  assert.equal(await page.locator('#talk-line').textContent(), 'Understood by a program you set up.');
  assert.equal(await page.evaluate(() => window.asked), 0, 'nothing is asked for before the press');
  await listening(page);
  assert.equal(await page.locator('#talk').textContent(), 'Stop and send');
  await page.waitForTimeout(1500);
  assert.match(await words(page), /^Listening/);
  await page.locator('#talk').click();
  assert.equal(await live(page), 0, 'the microphone is off with the second press');
  await until('the timer', async () => /Timer[\s\S]*Tap: pause/.test(await words(page)));
  const got = JSON.parse(fs.readFileSync(seen, 'utf8'));
  assert.deepEqual([got.rate, got.channels, got.bits], [16000, 1, 16]);
  assert.ok(got.seconds > 0.9 && got.seconds < 3, `${got.seconds} s`); assert.ok(got.most > 1000, `loud: ${got.most}`);
  assert.deepEqual(page.faults, []);
  assert.deepEqual(w.connections().filter((c) => c.outside), []);
});

test('off after 30 seconds, on leaving the display, with Escape, and when something else is asked', { skip: why }, async (t) => {
  // the page's clock runs a hundred times as fast for that one timer
  const w = await watched(t, { env: NONE }), fast = await opened(t, w, { before: 'const later = window.setTimeout; window.setTimeout = (f, ms, ...x) => later(f, ms === 30000 ? 2700 : ms, ...x);' });
  await listening(fast); await until('the microphone is off by itself', async () => await live(fast) === 0); await until('and what was said is sent', async () => /Timer/.test(await words(fast)));
  for (const [name, leave] of Object.entries({
    menu: (p) => p.locator('[data-go="settings"]').first().click(), escape: (p) => p.keyboard.press('Escape'),
    hidden: (p) => p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }),
    sentence: (p) => p.locator('#home-sentences button').nth(2).click(),
  })) {
    fs.rmSync(seen, { force: true });
    const page = await opened(t, w); await listening(page); await page.waitForTimeout(400); await leave(page);
    await until(`off: ${name}`, async () => await live(page) === 0, 2000); await page.waitForTimeout(400);
    assert.doesNotMatch(await words(page), /^Listening/, name); assert.equal(fs.existsSync(seen), false, `${name}: nothing is sent`);
    if (name === 'sentence') await until('the list', async () => /milk/.test(await words(page)));
    assert.deepEqual(page.faults, []);
  }
});

test('refused, missing, or given only after somebody left: a plain sentence, and no microphone stays on', { skip: why }, async (t) => {
  const w = await watched(t, { env: NONE });
  const no = await opened(t, w, { may: false, before: 'navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("no", "NotAllowedError"); };' });
  await no.locator('#talk').click(); await until('it says so', async () => /may not use the microphone\. Type instead/.test(await no.locator('#talk-line').textContent()));
  assert.doesNotMatch(await words(no), /Listening/); assert.equal(await no.locator('#talk').textContent(), 'Talk');
  const none = await opened(t, w, { before: 'navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("no", "NotFoundError"); };' });
  await none.locator('#talk').click(); await until('it says so', async () => /No microphone was found/.test(await none.locator('#talk-line').textContent()));
  // the answer to the browser's question comes late
  const late = await opened(t, w, { before: '{ const m = navigator.mediaDevices, was = m.getUserMedia; m.getUserMedia = async (x) => { await new Promise((r) => { window.give = r; }); return was(x); }; }' });
  await late.locator('#talk').click(); await until('it asks', async () => /asks whether/.test(await late.locator('#talk-line').textContent()));
  await late.locator('#talk').click(); await late.evaluate(() => window.give());
  await until('it was given, and put away', async () => (await late.evaluate(() => window.tracks.length)) === 1 && await live(late) === 0);
  assert.doesNotMatch(await words(late), /Listening/);
});

test('while the speech part is on its way Talk says how far it is, and the sentences still work', { skip: why }, async (t) => {
  const w = await watched(t, { env: NONE }), page = await opened(t, w, { before: `const was = window.fetch; window.fetch = async (...a) => { const r = await was(...a); if (!/health/.test(String(a[0]))) return r; const h = await r.json(); h.stt = { ...h.stt, ok: false, loading: true, error: 'Getting the speech model ready (a one-time download of about 77 MB, 40% done). Typed questions already work.' }; return new Response(JSON.stringify(h), { headers: { 'content-type': 'application/json' } }); };` });
  await page.locator('#talk').click();
  assert.match(await page.locator('#talk-line').textContent(), /^Talk has to wait\. .*40% done/); assert.equal(await page.evaluate(() => window.asked), 0);
  await page.locator('#home-sentences button').first().click(); await until('the timer', async () => /Timer/.test(await words(page)));
});

test('forgetting the conversation empties the display and switches the microphone off', { skip: why }, async (t) => {
  const w = await watched(t, { env: NONE }), page = await opened(t, w), line = page.locator('#chat').locator('textarea, input').first();
  for (const [sum, is] of [['12 times 12', /144/], ['12 times 13', /156/]]) { await line.fill(sum); await line.press('Enter'); await until(sum, async () => is.test(await words(page))); }
  await page.locator('#chat').getByText('Earlier', { exact: true }).click(); await page.locator('#chat').getByText('Forget it now', { exact: true }).waitFor();
  await page.evaluate(() => document.querySelector('#talk').click()); await until('it listens', async () => /^Listening/.test(await words(page)));
  await page.locator('#chat').getByText('Forget it now', { exact: true }).click();
  await until('off', async () => await live(page) === 0, 2000); assert.doesNotMatch(await words(page), /^Listening|156/); assert.deepEqual(page.faults, []);
});
