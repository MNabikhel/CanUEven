import { bridge, chromium, open, box, tick, click, sleep, end } from './lib.mjs';
const br = await chromium.launch(); const acc = (b) => b.calls().filter((l) => /accept/.test(l)).length;
async function fresh() { const b = await bridge(); const p = await open(br, b); await tick(p, 'workiq'); await tick(p, 'workiq-ok'); return [b, p]; }
const at = (p) => p.evaluate(() => document.activeElement?.id + '|' + document.activeElement?.textContent.slice(0, 40));
{ const [b, p] = await fresh(); await p.focus('#save'); await p.keyboard.down('Enter'); console.log('Save, Enter once ->', await at(p)); for (let i = 0; i < 5; i++) { await sleep(40); await p.keyboard.down('Enter'); } await p.keyboard.up('Enter'); await sleep(1500); console.log('HELD Enter on Save: accepted', acc(b), (await box(p)).box[0]); }
{ const [b, p] = await fresh(); await p.focus('#save'); await p.keyboard.press('Enter'); await sleep(120); await p.keyboard.press('Enter'); await sleep(1500); console.log('Enter TWICE on Save: accepted', acc(b)); }
{ const [b, p] = await fresh(); await p.focus('#save'); await p.keyboard.press('Space'); await sleep(120); await p.keyboard.press('Space'); await sleep(1500); console.log('Space twice on Save: accepted', acc(b)); }
{ const [b, p] = await fresh(); await click(p, 'I set this up'); await p.evaluate(() => [...document.querySelectorAll('#workiq-setup button')].find((x) => x.textContent === 'Back').focus()); for (let i = 0; i < 4; i++) { await p.keyboard.down('Enter'); await sleep(40); } await p.keyboard.up('Enter'); await sleep(1500); console.log('HELD Enter on Back: accepted', acc(b)); }
{ const [b, p] = await fresh(); await p.dblclick('#save', { force: true }); await sleep(1500); console.log('mouse double click on Save: accepted', acc(b)); console.log('one press on the button itself', await (async () => { await sleep(900); await click(p, "I accept Microsoft's"); await sleep(1500); return acc(b); })()); }
{ const [b, p] = await fresh(); await p.focus('#save'); await p.keyboard.press('Enter'); await sleep(1200); await p.keyboard.press('Enter'); await sleep(1500); console.log('Enter, read for 1.2 s, Enter: accepted', acc(b)); }
await end(br);
