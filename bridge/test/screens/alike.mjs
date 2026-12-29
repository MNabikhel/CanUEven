// By hand, in a real browser: can nobody mix up two letters of a code (code: true in glasses/paint.js)? Paints l I 1 | and O 0 large and small with
// each fixed-width font this computer has, as if the phone had only that one, and compares their dots. It also saves the picture.
//   node test/screens/alike.mjs picture.png
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright');
const bridge = new URL('../../', import.meta.url), read = (name) => fs.readFileSync(new URL(`glasses/${name}`, bridge), 'utf8');
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
await page.route('http://alike.test/**', (r) => { const name = new URL(r.request().url()).pathname.slice(1); return name ? r.fulfill({ contentType: 'text/javascript', body: name === 'plain.js' ? read('paint.js') : read(name) }) : r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#333;color:#ddd;font:14px sans-serif">' }); });
let bad = 0;
for (const font of [null, 'monospace', 'Noto Mono', 'Liberation Mono', 'DejaVu Sans Mono', 'JetBrains Mono', 'FreeMono']) {
  await page.unroute('http://alike.test/font.js').catch(() => {});
  await page.route('http://alike.test/font.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: font ? read('paint.js').replace(/const CODE_FONT = '[^\n]*?',/, () => `const CODE_FONT = '"${font}", monospace',`) : read('paint.js') }));
  if (page.url() === 'about:blank') await page.goto('http://alike.test/');
  const worst = await page.evaluate(async (name) => {
    const { paint } = await import(`/font.js?${encodeURIComponent(name)}`), make = () => Object.assign(document.createElement('canvas'), { width: 576, height: 288 }), c = make().getContext('2d', { willReadFrequently: true }), out = [];
    for (const size of [96, 60, 36, 24, 20]) {
      const dots = (text, code = true) => { paint(c, [{ text, at: [100, 144], size, bold: size >= 36, light: 15, code }]); return c.getImageData(0, 0, 576, 288).data; };
      const off = (a, b) => { let n = 0, ink = 0; for (let i = 0; i < a.length; i += 4) { n += Math.abs(a[i] - b[i]); ink += Math.max(a[i], b[i]); } return Math.round((100 * n) / ink); };
      const all = Object.fromEntries([...'lI1|O0'].map((x) => [x, dots(x)]));
      for (const [a, b] of ['lI', 'l1', 'I1', 'l|', 'I|', '1|', 'O0']) out.push([off(all[a], all[b]), `${a}${b} at ${size}`]);
    }
    const show = make(), figure = document.createElement('div'); figure.style.cssText = 'display:inline-block;margin:6px'; figure.append(name, document.createElement('br'), show); document.body.append(figure); show.style.width = '380px';
    paint(show.getContext('2d'), [{ text: 'kL0Il9x', at: [16, 60], size: 96, bold: true, code: true }, { text: 'lI1| O0 4x40 rn m', at: [16, 150], size: 36, bold: true, code: true }, { text: 'lI1| O0 4x40 rn m', at: [16, 200], size: 24, code: true }, { text: 'lI1| O0 4x40 rn m', at: [16, 240], size: 20, code: true }]);
    return out.sort((a, b) => a[0] - b[0]).slice(0, 3);
  }, font ?? 'as shipped');
  const ok = worst[0][0] >= 12; bad += !ok; console.log(ok ? 'fine ' : 'ALIKE', font ?? 'as shipped', '- closest:', worst.map(([n, what]) => `${what}: ${n} %`).join(', '));
}
if (process.argv[2]) await page.screenshot({ path: process.argv[2], fullPage: true });
await browser.close(); process.exitCode = bad ? 1 : 0;
