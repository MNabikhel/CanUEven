// The download of a new version fails while its files are being checked. Does Settings say so, and does the button work again? (made-up answers, real page)
import { lab, sleep } from './kit.mjs';
const g = await lab();
try {
  const pc = await g.computer(), p = pc.page; let busy = false, n = 0, ok = false, ready = '';
  const J = (r, o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
  await p.route('**/update', (r) => J(r, { version: '0.7.0', ready: '', failed: null, checkout: false, busy, count: busy ? { done: Math.min(272, 90 * ++n), total: 455 } : null }));
  await p.route('**/update/check', (r) => J(r, { version: '0.7.0', latest: '0.8.0', newer: true, ready: '', failed: null, checkout: false, busy: false }));
  await p.route('**/update/download', async (r) => { busy = true; await sleep(4000); busy = false; if (ok) { ready = '0.8.0'; return J(r, { version: '0.7.0', ready, failed: null, checkout: false, busy: false }); } await J(r, { error: "Can't reach GitHub from this computer. Check the internet connection." }, 500); });
  await p.reload(); await sleep(1000); await p.getByText('Settings', { exact: true }).first().click(); await sleep(700);
  const show = async (w) => g.log(w, await p.evaluate(() => ({ note: document.getElementById('update-note').textContent, getDisabled: document.getElementById('update-get').disabled, checkDisabled: document.getElementById('update-check').disabled })));
  await p.evaluate(() => document.getElementById('update-check').scrollIntoView()); await show('at first'); await p.click('#update-check', { timeout: 4000 }).catch((e) => g.log(e.message.slice(0, 200))); await sleep(600); await show('checked');
  await p.click('#update-get', { timeout: 4000 }); await sleep(3000); await show('downloading'); await sleep(2500); await show('1.5 s after it failed'); ok = true; if (await p.locator('#update-get').isDisabled()) { g.log('THE BUTTON STAYS GREY: the download is over, and the page does not say so'); await g.close(); process.exit(0); } await p.click('#update-get', { timeout: 4000 }); await sleep(3000); await show('second try, running'); await sleep(2500); await show('second try, done'); await pc.shot('stuck');
} finally { await g.close(); } process.exit(0);
