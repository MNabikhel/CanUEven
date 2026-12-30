// Can Microsoft's terms for Work IQ be accepted by accident? Real keys and a real mouse in a real browser, against the
// whole program with the stand-in for Microsoft's (fixtures/fake-workiq.mjs), which writes down when a yes reaches it.
// Not part of npm test (it needs a browser); run by hand: cd bridge && node test/real-work-iq-terms.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = (f) => fileURLToPath(new URL(f, import.meta.url)), sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-terms-')), KEY = 'try-key-0123456789abcdefgh', browser = await chromium.launch(), running = [];
let n = 0;
/** CanUEven as somebody has it who never accepted anything, with both boxes ticked in Settings. */
async function fresh(width = 1100) {
  const dir = path.join(tmp, String(++n)), log = path.join(dir, 'calls.log'), port = await freePort();
  fs.mkdirSync(path.join(dir, 'state'), { recursive: true });
  const child = spawn(process.execPath, [here('../server.mjs')], { stdio: 'ignore', env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', START_LM_STUDIO: '0', STT_CMD: 'x', PROVIDER: 'lmstudio', LLM_URL: 'http://127.0.0.1:9/v1',
    WORK_IQ_CMD: `"${process.execPath}" "${here('fixtures/fake-workiq.mjs')}" mcp`, FAKE_WORKIQ_STATE: path.join(dir, 'state'), FAKE_WORKIQ_LOG: log }) });
  running.push(child);
  const at = `http://localhost:${port}/k/${KEY}/`;
  for (let i = 0; !(await fetch(`${at}health`).then((r) => r.ok, () => false)); i++) { assert.ok(i < 300, 'it did not start'); await sleep(100); }
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(`${at}panel#settings`); await page.locator('#line-workiq').waitFor(); await sleep(500);
  await page.evaluate(() => { document.getElementById('line-workiq').open = true; });
  await page.locator('#workiq').check(); await page.locator('#workiq-ok').check();
  await page.locator('#workiq-setup-go').waitFor(); await sleep(800);      // the button has stood there for a while
  return { page, button: (words) => page.locator('#workiq-setup button', { hasText: words }).first(), calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : []) };
}
const twice = (key, pause) => async (p) => { await p.keyboard.press(key); await sleep(pause); await p.keyboard.press(key); };
const held = (key) => async (p) => { for (let i = 0; i < 30; i++) { await p.keyboard.down(key); await sleep(40); } await p.keyboard.up(key); };
const PRESSES = [['Enter twice', twice('Enter', 100)], ['Enter, 1.2 s, Enter', twice('Enter', 1200)], ['Enter held', held('Enter')], ['Space twice', twice('Space', 100)], ['Space, 1.2 s, Space', twice('Space', 1200)], ['Space held', held('Space')],
  ['a double click', async (p, on) => { const at = await on.boundingBox(); await p.mouse.dblclick(at.x + at.width / 2, at.y + at.height / 2, { delay: 40 }); }]];
let bad = 0;
const none = async (what, x) => { await sleep(1300); const got = x.calls(); if (got.length) bad++; console.log(got.length ? 'WRONG' : 'ok   ', what, got.join(' | ')); await x.page.close(); };
try {
  for (const [name, press] of PRESSES) {
    const a = await fresh(); await a.page.locator('#save').focus(); await press(a.page, a.page.locator('#save')); await none(`${name} on Save`, a);
    const b = await fresh(); await b.button('I set this up before').click(); await sleep(800); await b.button('Back').focus(); await press(b.page, b.button('Back')); await none(`${name} on Back`, b);
  }
  // a slow second click: what was pressed is gone, and the button that accepts lies under the pointer
  for (const width of [1100, 820, 390]) for (const [what, first] of [['Back', async (x) => x.button('Back')], ['Check it', async (x) => x.button('Check it')]]) for (const after of [1000, 2500]) {
    const e = await fresh(width); await e.button('I set this up before').click(); await sleep(800); const on = await first(e); await on.scrollIntoViewIfNeeded(); const s = await on.boundingBox(), x = s.x + s.width / 2, y = s.y + s.height / 2;
    await e.page.mouse.click(x, y); await e.button('I accept').waitFor(); await sleep(after); await e.page.mouse.click(x, y); await sleep(1300);
    const got = e.calls().filter((l) => /accept_eula/.test(l)).length; if (got) bad++; console.log(got ? 'WRONG' : 'ok   ', `${what}, and ${after} ms after the terms came a click on the same place, ${width} wide`); await e.page.close();
  }
  // the terms turn out to be missing in a second window, and this one still offers the sign-in
  const d = await fresh(); await d.button('I accept').click(); await d.button('Sign in to Microsoft').waitFor(); await sleep(800);
  fs.rmSync(path.join(tmp, String(n), 'state', 'accepted')); const two = await browser.newPage(); await two.goto(d.page.url()); await two.locator('#line-workiq').waitFor(); await sleep(500);
  await two.evaluate(() => { document.getElementById('line-workiq').open = true; }); await two.locator('#workiq').check(); await two.locator('#workiq-ok').check(); await sleep(900);
  await two.locator('#workiq-setup button', { hasText: 'I set this up before' }).click(); await sleep(900); await two.locator('#workiq-setup button', { hasText: 'Check it' }).click(); await two.locator('#workiq-setup button', { hasText: 'I accept' }).waitFor();
  await d.button('Sign in to Microsoft').focus(); await twice('Enter', 1000)(d.page); await sleep(1300);
  const yes = d.calls().filter((l) => /accept_eula/.test(l)).length; if (yes !== 1) bad++; console.log(yes === 1 ? 'ok   ' : 'WRONG', 'Enter twice on a sign-in that turns into the terms');
  // Stop turns into the button that accepts, under the pointer: the check finds that the terms are missing
  const c = await fresh(); await c.button('I set this up before').click(); await sleep(800); await c.button('Check it').click(); await c.button('Stop').waitFor();
  await c.button('I accept').waitFor(); const at = await c.button('I accept').boundingBox(); await c.page.mouse.click(at.x + 15, at.y + 15); await sleep(1300);
  const late = c.calls().filter((l) => /accept_eula/.test(l)).length; if (late) bad++; console.log(late ? 'WRONG' : 'ok   ', 'a click meant for Stop');
  if (!late) await c.button('I accept').click();
  await sleep(1300); const own = c.calls().filter((l) => /accept_eula/.test(l)).length; if (own !== 1) bad++; console.log(own === 1 ? 'ok   ' : 'WRONG', 'a press of its own accepts, once');
} finally { await browser.close(); await Promise.all(running.map((r) => stopped(r))); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
console.log(bad ? `${bad} went wrong` : 'Nothing was accepted by accident.');
process.exitCode = bad ? 1 : 0;
