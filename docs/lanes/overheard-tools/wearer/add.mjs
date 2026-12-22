import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/playwright/')('playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 });
await p.goto('http://localhost:9901/k/wearer-made-up-key-0123456789abcdef/panel'); await p.waitForTimeout(1500);
const act = process.argv[2];
await p.evaluate(() => { const b = [...document.querySelectorAll('a,button')].find((x) => /my things/i.test(x.textContent)); b?.click(); }); await p.waitForTimeout(800);
await p.evaluate(() => { const b = [...document.querySelectorAll('a,button,summary')].find((x) => x.textContent.trim() === 'Open'); b?.click(); }); await p.waitForTimeout(500);
if (act === 'add') { await p.setInputFiles('input[type=file][multiple]', process.argv.slice(3)); await p.waitForTimeout(5000); }
if (act === 'delete') { const li = p.locator('li', { hasText: process.argv[3] }).last(); await li.getByRole('button', { name: /delete/i }).first().click(); await p.waitForTimeout(300); console.log(await li.innerText()); await p.locator('button:visible', { hasText: /^Delete/ }).first().click().catch((e) => console.log(e.message)); await p.waitForTimeout(800); }
await p.screenshot({ path: `shots/panel-${act}.png` }); console.log(await p.locator('main:visible').first().innerText().catch(() => p.locator('body').innerText())); await b.close();
