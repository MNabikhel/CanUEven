// Words that were in a field while Work IQ was on never reach a cloud service that builds, whichever way they are sent
// again. Walked in a real browser against the whole program, with a stand-in for the cloud service that counts.
// Not part of npm test (it needs a browser); run by hand: cd bridge && node test/real-work-iq.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-walk-')), sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const APP = "NAME: Walk\nABOUT: walk\n```js\napp({\n  start(g) { this.n = g.load('n') || 0; this.draw(g); },\n  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Glasses: ' + this.n, bottom: 'Tap: one more' }); },\n  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },\n});\n```";
const PAGE = '<!doctype html><html><head><title>Walk</title></head><body><p>hi</p><script>let a = 1;</script></body></html>';
async function model(id) {
  const it = { broken: false };
  const sent = [], server = http.createServer(async (req, res) => {
    if (it.broken && req.method === 'POST') { res.statusCode = it.broken === true ? 500 : it.broken; res.end('{}'); return; }
    let body = ''; for await (const c of req) body += c;
    res.setHeader('content-type', 'application/json');
    if (req.method === 'GET') { res.end(JSON.stringify({ data: [{ id }], id })); return; }
    if (!/chat.completions/.test(req.url)) { res.statusCode = 404; res.end('{}'); return; }
    sent.push(body);
    res.end(JSON.stringify({ model: id, choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: /one complete HTML file/.test(body) ? PAGE : APP } }] }));
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  return Object.assign(it, { sent, server, url: `http://127.0.0.1:${server.address().port}/v1` });
}
const lm = await model('here-model'), cloud = await model('gpt-6.3-astra'), key = 'try-key-0123456789abcdefgh';
const port = await freePort();
const at = `http://127.0.0.1:${port}/k/${key}/`;
const start = () => spawn(process.execPath, [here('../server.mjs')], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', LLM_URL: lm.url, BUILD_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: cloud.url, WORK_IQ_CMD: `"${process.execPath}" "${here('fixtures/fake-workiq.mjs')}"` }) });
let said = '', child;
const up = async () => { child = start(); child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; }); for (let i = 0; i < 300 && !(await fetch(`${at}health`).catch(() => null))?.ok; i++) await sleep(100); };
const post = (route, body) => fetch(at + route, { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
const get = (route) => fetch(at + route).then((r) => r.json());
const workIq = async (on) => { const r = await post('settings', on ? { workIq: true, workIqOk: true, workIqVia: 'program' } : { workIq: false }); assert.equal(r.status, 200, r.error); };
const reached = (word) => cloud.sent.filter((b) => b.includes(word)).length;
const idle = async () => { for (let i = 0; i < 100; i++) { const own = await get('pc/own-apps'), pages = await get('apps'); if (!own.jobs.some((j) => j.state === 'building') && !pages.apps.some((a) => a.state !== 'ready' && !a.error)) return; await sleep(100); } };
let browser;
const results = [];
try {
  await up();
  browser = await chromium.launch();
  const open = async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1200 } });
    await page.goto(`${at}panel`); await sleep(1500);
    await page.locator('button[data-go=apps]').first().click(); await sleep(700);
    return page;
  };
  const summary = async (page) => { if (!await page.locator('#page-apps').evaluate((d) => d.open)) await page.locator('#page-apps summary').first().click().catch(() => {}); };
  // one way: words typed with Work IQ on and pressed into a refusal; then sent again with it off
  const way = async (name, { field, press, again = async () => {}, before = async () => {}, expect = 0, word }) => {
    const page = await open();
    await before(page);
    await workIq(true); await sleep(300);
    let refuse = true;
    await page.route(/\/(apps(\/\w+\/change)?|pc\/own-apps-(build|change))$/, (route) => (refuse && route.request().method() === 'POST' ? route.fulfill({ status: 429, contentType: 'application/json', body: '{"error":"Three apps are being built already."}' }) : route.continue()));
    await page.locator(field).fill(`please show ${word}`); await page.locator(press).click(); await sleep(800);
    await workIq(false); refuse = false; await sleep(1500);
    const last = await again(page) ?? page;
    // the button may be gone with the words: then the field has to be empty
    await last.locator(press).click({ timeout: 4000 }).catch(async (e) => { assert.equal(await last.locator(field).inputValue({ timeout: 1000 }).catch(() => ''), '', e.message); });
    await sleep(1200); await idle();
    results.push([name, reached(word), expect]);
    await page.close(); if (last !== page) await last.close();
  };

  // something of each kind to change, made clean
  const clean = await open();
  await clean.locator('#app-want').fill('a clean counter Sauberwort'); await clean.locator('#app-build-glasses').click(); await sleep(1500); await idle();
  results.push(['a clean wish (must arrive)', reached('Sauberwort') > 0 ? 1 : 0, 1]);
  const made = (await get('pc/own-apps')).apps.find((a) => !a.included);
  await clean.close();
  const openOwn = async (page) => { await page.locator(`[data-app="${made.id}"]`).first().click(); await sleep(700); await page.locator('button[data-act=change]').first().click(); await sleep(400); };

  await way('new computer page, refused', { field: '#app-want', press: '#app-build', before: summary, word: 'Alpha1' });
  await way('new glasses app, refused', { field: '#app-want', press: '#app-build-glasses', word: 'Bravo2' });
  await way('one letter changed', { field: '#app-want', press: '#app-build-glasses', word: 'Charlie3', again: async (page) => { await page.locator('#app-want').fill('please show Charlie3!'); } });
  await way('the screen left and reopened', { field: '#app-want', press: '#app-build-glasses', word: 'Delta4', again: async (page) => { await page.locator('button[data-go=home]').first().click(); await sleep(500); await page.locator('button[data-go=apps]').first().click(); await sleep(500); } });
  // a reload: the browser is told not to fill these fields again, so the words are gone and there is nothing to send
  {
    const page = await open();
    await workIq(true); await sleep(300); await page.locator('#app-want').fill('please show Echo5'); await workIq(false);
    await page.reload(); await sleep(1500);
    assert.equal(await page.evaluate(() => document.querySelector('#app-want').value), '', 'the field is empty after a reload');
    results.push(['reloaded', reached('Echo5'), 0]);
    await page.close();
  }
  await way('change of an own app, refused', { field: '#own-change', press: 'button[data-act=change-go]', before: openOwn, word: 'Foxtrot6' });

  // a second window, open and typed in before Work IQ went off
  {
    const one = await open(), two = await open();                 // the second one does not hear of Work IQ at once
    await workIq(true); await sleep(300);
    await two.locator('#app-want').fill('please show Golf7');
    await workIq(false); await sleep(1500);
    await two.locator('#app-build-glasses').click(); await sleep(1200); await idle();
    results.push(['a second window', reached('Golf7'), 0]);
    await one.close(); await two.close();
  }
  // a window from before this rule says nothing about its field: nothing is sent, and it is told what to do
  const old = await post('apps', { request: 'please show Hotel8' });
  assert.equal(old.status, 409); assert.equal(old.error, 'Copy your words, reload this page, then press again.');
  results.push(['an old window', reached('Hotel8'), 0]);

  // CanUEven started again between Work IQ off and the press, the page left open
  const restart = async () => { await stopped(child); await up(); await sleep(1500); };
  await way('restarted: new computer page', { field: '#app-want', press: '#app-build', before: summary, word: 'India9', again: restart });
  await way('restarted: change of an own app', { field: '#own-change', press: 'button[data-act=change-go]', before: openOwn, word: 'Juliet10', again: restart });
  const openPage = async (page) => { await summary(page); await page.locator('#page-apps button', { hasText: 'Open' }).first().click(); await sleep(1000); };
  const clear = { request: 'a clean page', stays: false, since: Date.now() + 1 };
  assert.ok((await post('apps', { ...clear, look: (await post('apps', clear)).look?.look })).id); await idle();
  await way('change of a computer page', { field: '#app-change', press: '#app-change-go', before: openPage, word: 'Kilo11' });
  await way('restarted: change of a computer page', { field: '#app-change', press: '#app-change-go', before: openPage, word: 'Lima12', again: restart });
  // a reload after which the browser fills the field by itself, before the page is shown
  {
    const page = await open();
    await page.addInitScript(() => { if (sessionStorage.filled) document.addEventListener('DOMContentLoaded', () => { document.querySelector('#app-want').value = sessionStorage.filled; document.querySelector('#app-change').value = sessionStorage.filled; }); });
    await workIq(true); await page.evaluate(() => { sessionStorage.filled = 'please show Mike13'; }); await workIq(false);
    await page.reload(); await sleep(1500);
    assert.deepEqual(await page.evaluate(() => [document.querySelector('#app-want').value, document.querySelector('#app-change').value]), ['', ''], 'what the browser filled in is taken out');
    results.push(['reloaded, the browser filling the fields', reached('Mike13'), 0]);
    await page.close();
  }
  // built while Work IQ was on, failed, then "Try again" with it off
  {
    const page = await open();
    await workIq(true); await sleep(300); lm.broken = true;
    await summary(page); await page.locator('#app-want').fill('please show November14'); await page.locator('#app-build').click(); await sleep(1500);
    await idle();
    const failed = (await get('apps')).apps.find((x) => x.request.includes('November14'));
    assert.equal(failed?.state, 'failed', JSON.stringify(failed)); assert.equal(failed.stays, true, 'the list says it stays here');
    await workIq(false); lm.broken = false; await page.reload(); await sleep(1500);
    await page.locator('button[data-go=apps]').first().click(); await sleep(700); await summary(page);
    await page.locator('#page-apps button', { hasText: 'Try again' }).first().click({ timeout: 5000 }); await sleep(1500); await idle();
    results.push(['failed computer app, Try again', reached('November14'), 0]);
    await page.close();
  }
  // a change of an own app that failed while Work IQ was on, then "Try again" with it off
  {
    const page = await open(); await openOwn(page);
    await workIq(true); await sleep(300); lm.broken = 401;
    await page.locator('#own-change').fill('please show Papa16'); await page.locator('button[data-act=change-go]').click(); await sleep(1500); await idle();
    await page.locator('button', { hasText: 'Try again' }).first().waitFor({ timeout: 15000 });
    await workIq(false); lm.broken = false; await sleep(1500);
    await page.locator('button', { hasText: 'Try again' }).first().click({ timeout: 5000 }); await sleep(1500); await idle();
    assert.ok(lm.sent.some((b) => b.includes('Papa16')), 'the model on this computer got it');
    results.push(['failed change of an own app, Try again', reached('Papa16'), 0]);
    await page.close();
  }
  // typed for a change, the screen left, Work IQ off while the field is not there
  {
    const page = await open(); await openOwn(page);
    await workIq(true); await sleep(300); await page.locator('#own-change').fill('please show Quebec17');
    await page.locator('button[data-go=home]').first().click(); await sleep(500);
    await workIq(false); await sleep(12000);
    await page.locator('button[data-go=apps]').first().click(); await sleep(500); await openOwn(page);
    const left = await page.locator('#own-change').inputValue();
    if (left) await page.locator('button[data-act=change-go]').click().then(() => sleep(1200)).then(idle);
    results.push(['the field off the screen at the switch', reached('Quebec17') + (left ? 1 : 0), 0]);
    await page.close();
  }
  // every field a wish can be typed in: empty once the page sees Work IQ was on
  {
    const page = await open(); await summary(page);
    await workIq(true); await sleep(300);
    const typed = await page.evaluate(() => { const all = [...document.querySelectorAll('#home-want, #q, #app-change, #app-want, input[id^="own-"], .chat-field input')].filter((f) => f.offsetParent); for (const f of all) { f.value = 'please show Oscar15'; f.dispatchEvent(new Event('input', { bubbles: true })); } return all.length; });
    assert.ok(typed >= 2, `${typed} fields`);
    await workIq(false);
    for (let i = 0; i < 90; i++) { await sleep(500); if (await page.evaluate(() => [...document.querySelectorAll('input, textarea')].every((f) => !f.value.includes('Oscar15')))) break; }
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('input, textarea')].filter((f) => f.value.includes('Oscar15')).map((f) => f.id)), [], 'every field is empty');
    assert.ok(await page.locator('text=Work IQ was on while this was written.').count(), 'and says why');
    results.push([`all ${typed} fields emptied`, reached('Oscar15'), 0]);
    await page.close();
  }

  // the day after: the screen shows the words and sends them only on "Send these words"
  {
    const page = await open();
    await workIq(true); await sleep(300); await workIq(false); await sleep(12000);
    for (const [word, button, expect] of [['Sierra19', 'Keep here', 0], ['Tango20', 'Send these words', 1]]) {
      await page.locator('#app-want').fill(`a counter ${word}`); await page.locator('#app-build-glasses').click();
      await page.locator('dialog.look').waitFor({ timeout: 8000 });
      assert.match(await page.locator('dialog.look').innerText(), new RegExp(`Send exactly these words[\\s\\S]*a counter ${word}`));
      assert.equal(reached(word), 0, 'nothing before the press');
      if (word === 'Sierra19') await page.screenshot({ path: path.join(os.tmpdir(), 'walk-look.png') });
      await page.locator('dialog.look button', { hasText: button }).click(); await sleep(1500); await idle();
      results.push([`the day after, "${button}"`, reached(word) > 0 ? 1 : 0, expect]);
    }
    await page.close();
  }
  // the page on the phone: typed with Work IQ on, "Ask" pressed after it is off
  {
    const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
    await page.goto(at); await sleep(2000);
    if (!await page.locator('#q').isVisible()) await page.locator('#to-type').click();
    await workIq(true); await sleep(300);
    await page.locator('#q').fill('make me an app that counts Romeo18');
    await workIq(false); await sleep(500);
    await page.locator('#s').click({ timeout: 4000 }).catch(() => {}); await sleep(2500);
    const left = await page.locator('#q').inputValue().catch(() => '');
    results.push(['the page on the phone', reached('Romeo18') + (left ? 1 : 0), 0]);
    await page.close();
  }

  // Work IQ switched off and ChatGPT chosen in one save: the work answer goes from the phone page at once, and the page says where questions go
  {
    await workIq(false);                        // the stand-in has no Work IQ to answer with: asked first, then switched on
    const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
    await page.goto(at); await sleep(2500);
    if (!await page.locator('#q').isVisible()) await page.locator('#to-type').click();
    await page.locator('#q').fill('what did Uniform21 say'); await page.locator('#s').click();
    const seen = () => page.evaluate(() => document.body.innerText);
    for (let i = 0; i < 40 && !(await seen()).includes('NAME: Walk'); i++) await sleep(250);
    assert.ok((await seen()).includes('NAME: Walk'), await seen());
    await workIq(true); await sleep(33000);                                 // the page hears that it is on
    assert.match(await page.title(), /Work IQ/);
    assert.equal((await post('settings', { workIq: false, provider: 'openai', cloudOk: true })).status, 200);
    await sleep(6000);
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown']) await page.keyboard.press(key);
    await sleep(500);
    assert.ok(!(await seen()).includes('NAME: Walk'), await seen());
    assert.match(await page.title(), /cloud AI/);
    results.push(['the work answer and the page\'s words after switching off', 0, 0]);
    await page.close();
  }

  // the line at the foot of the computer's screen: the work answer leaves "This conversation" too
  {
    await workIq(false); assert.equal((await post('settings', { provider: 'lmstudio' })).status, 200);
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    await page.goto(`${at}panel`); await sleep(1500);
    await workIq(true); await sleep(300);
    await page.locator('.chat-field input').fill('what did Victor22 say'); await page.locator('.chat-field input').press('Enter');
    const seen = () => page.evaluate(() => document.body.textContent);
    for (let i = 0; i < 60 && !(await seen()).includes('NAME: Walk'); i++) await sleep(250);
    assert.ok((await seen()).includes('NAME: Walk'), 'answered');
    assert.equal((await post('settings', { workIq: false, provider: 'openai', cloudOk: true })).status, 200);
    for (let i = 0; i < 60 && (await seen()).includes('NAME: Walk'); i++) await sleep(250);
    results.push(['the conversation on the computer after switching off', (await seen()).includes('NAME: Walk') ? 1 : 0, 0]);
    await page.close();
  }

  // the wearer's own timer and list stay through the switch, and no word of them reaches the company
  {
    await workIq(false); assert.equal((await post('settings', { provider: 'lmstudio' })).status, 200);
    const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
    await page.goto(at); await sleep(2500);
    await workIq(true); await sleep(33000);
    if (!await page.locator('#q').isVisible()) await page.locator('#to-type').click();
    for (const words of ['remind me in 20 minutes to call Zulu91', 'add Zulu92 to my list']) { await page.locator('#q').fill(words); await page.locator('#s').click(); await sleep(2500); }
    assert.equal((await post('settings', { workIq: false, provider: 'openai', cloudOk: true })).status, 200);
    await sleep(6000);
    for (const words of ['why is the sky blue', 'what are my timers', 'how long is left', 'what is on my list']) { await page.locator('#q').fill(words); await page.locator('#s').click(); await sleep(2500); }
    const screen = await page.evaluate(() => document.body.innerText);
    results.push(['my timer and list after switching off', reached('Zulu9'), 0]);
    console.log(screen.slice(0, 900));
    await page.close();
  }

  for (const [name, got, want] of results) console.log(`${got === want ? 'ok  ' : 'FAIL'} ${name}: ${got} at the cloud service (expected ${want})`);
  assert.deepEqual(results.filter(([, got, want]) => got !== want), []);
} catch (e) {
  for (const p of browser?.contexts().flatMap((c) => c.pages()) ?? []) await p.screenshot({ path: path.join(os.tmpdir(), 'walk-fail.png') }).catch(() => {});
  for (const [name, got, want] of results) console.log(`${got === want ? 'ok  ' : 'FAIL'} ${name}: ${got} (expected ${want})`);
  console.log(said.slice(-1500)); throw e;
} finally {
  await browser?.close(); await stopped(child); lm.server.close(); cloud.server.close(); fs.rmSync(dir, { recursive: true, force: true });
}
