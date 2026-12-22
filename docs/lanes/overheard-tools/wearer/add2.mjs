import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/playwright/')('playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 });
p.on('response', async (r) => { if (/papers-/.test(r.url())) console.log(r.status(), r.url().split('/pc/')[1], (await r.text()).slice(0, 200)); }); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto('http://localhost:9901/k/wearer-made-up-key-0123456789abcdef/panel#things'); await p.waitForTimeout(1500);
await p.getByText('My things', { exact: true }).first().click(); await p.waitForTimeout(500); await p.getByRole('button', { name: 'Open' }).first().click(); await p.waitForTimeout(500);
if (process.argv[2] === 'delete') { const li = p.locator('li', { hasText: process.argv[3] }).last(); await li.getByRole('button', { name: 'Delete' }).click(); await p.waitForTimeout(300); await p.screenshot({ path: 'shots/panel-delete-ask.png' }); await p.locator('li').getByRole('button', { name: 'Delete' }).first().click(); }
else { const n = await p.locator('input[type=file]').count(); console.log('file inputs', n); const [c] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('button', { name: 'Add files' }).click()]); await c.setFiles(process.argv.slice(2)); }
await p.waitForTimeout(2500); console.log('status:', (await p.locator('.note').allInnerTexts()).join(' | ')); console.log((await p.locator('li').allInnerTexts()).map((x) => x.split('\n')[0]).join(' ; ')); await p.screenshot({ path: 'shots/panel-papers.png' }); await b.close();
