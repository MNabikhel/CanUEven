// Words that were in a field while Work IQ was on never reach a cloud service that builds, whichever way they are sent
// again. Walked in a real browser against the whole program, with a stand-in for the cloud service that counts.
// Not part of npm test (it needs a browser); run by hand: cd bridge && node test/real-work-iq.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { cleanEnv, stopped } from './helpers.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-walk-')), sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const APP = "NAME: Walk\nABOUT: walk\n```js\napp({\n  start(g) { this.n = g.load('n') || 0; this.draw(g); },\n  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Glasses: ' + this.n, bottom: 'Tap: one more' }); },\n  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },\n});\n```";
const PAGE = '<!doctype html><html><head><title>Walk</title></head><body><p>hi</p><script>let a = 1;</script></body></html>';
async function model(id) {
  const sent = [], server = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    res.setHeader('content-type', 'application/json');
    if (req.method === 'GET') { res.end(JSON.stringify({ data: [{ id }], id })); return; }
    if (!/chat.completions/.test(req.url)) { res.statusCode = 404; res.end('{}'); return; }
    sent.push(body);
    res.end(JSON.stringify({ model: id, choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: /one complete HTML file/.test(body) ? PAGE : APP } }] }));
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  return { sent, server, url: `http://127.0.0.1:${server.address().port}/v1` };
}
const lm = await model('here-model'), cloud = await model('gpt-6.3-astra'), key = 'try-key-0123456789abcdefgh';
const port = await new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const at = `http://127.0.0.1:${port}/k/${key}/`;
const child = spawn(process.execPath, [here('../server.mjs')], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', LLM_URL: lm.url, BUILD_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: cloud.url, WORK_IQ_CMD: `"${process.execPath}" "${here('fixtures/fake-workiq.mjs')}"` }) });
let said = ''; child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; });
const post = (route, body) => fetch(at + route, { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
const get = (route) => fetch(at + route).then((r) => r.json());
const workIq = async (on) => { const r = await post('settings', on ? { workIq: true, workIqOk: true, workIqVia: 'program' } : { workIq: false }); assert.equal(r.status, 200, r.error); };
const reached = (word) => cloud.sent.filter((b) => b.includes(word)).length;
const idle = async () => { for (let i = 0; i < 100; i++) { const own = await get('pc/own-apps'), pages = await get('apps'); if (!own.jobs.some((j) => j.state === 'building') && !pages.apps.some((a) => a.state !== 'ready' && !a.error)) return; await sleep(100); } };
let browser;
const results = [];
try {
  for (let i = 0; i < 300 && !(await fetch(`${at}health`).catch(() => null))?.ok; i++) await sleep(100);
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
    await last.locator(press).click({ timeout: 4000 }); await sleep(1200); await idle();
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

  for (const [name, got, want] of results) console.log(`${got === want ? 'ok  ' : 'FAIL'} ${name}: ${got} at the cloud service (expected ${want})`);
  assert.deepEqual(results.filter(([, got, want]) => got !== want), []);
} catch (e) {
  for (const p of browser?.contexts().flatMap((c) => c.pages()) ?? []) await p.screenshot({ path: path.join(os.tmpdir(), 'walk-fail.png') }).catch(() => {});
  for (const [name, got, want] of results) console.log(`${got === want ? 'ok  ' : 'FAIL'} ${name}: ${got} (expected ${want})`);
  console.log(said.slice(-1500)); throw e;
} finally {
  await browser?.close(); await stopped(child); lm.server.close(); cloud.server.close(); fs.rmSync(dir, { recursive: true, force: true });
}
