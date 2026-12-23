// node test/screens/render.mjs <out folder> [scene ...]: paints every screen of test/screens/scenes to a PNG of
// 576 x 288 in one colour and 16 levels, and writes all of them into index.json (with what did not fit). The words are
// set by the letter widths measured in Even's simulator (glasses/text.js), so lines end where they do there; the letter
// shapes are the computer's.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright');
const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error('node test/screens/render.mjs <out folder> [scene ...]');
fs.mkdirSync(out, { recursive: true });
const names = fs.readdirSync(path.join(here, 'scenes')).filter((f) => f.endsWith('.mjs') && (!only.length || only.includes(f.slice(0, -4))));
const server = http.createServer((q, r) => {
  const file = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (q.url === '/') { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><meta charset="utf-8"><body></body>'); return; }
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.statusCode = 404; r.end(); return; }
  r.setHeader('content-type', /\.m?js$/.test(file) ? 'text/javascript' : file.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8'); r.end(fs.readFileSync(file));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch(), page = await browser.newPage();
page.on('pageerror', (e) => console.log('page error:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const index = [];
for (const name of names) {
  const got = await page.evaluate(async (scene) => {
    const [{ layout, pieces }, { paint }, { pixelsOf }] = await Promise.all([import('/test/screens/frame.mjs'), import('/glasses/paint.js'), import('/glasses/text.js')]);
    const list = [];
    try {
      const { default: make } = await import(`/test/screens/scenes/${scene}`);
      await make({ add: (id, lang, frame, note = '') => { if (!frame) list.push({ id, lang, error: 'no frame' }); else list.push({ id, lang, frame, note }); } });
    } catch (e) { list.push({ id: scene, lang: '', error: `${e.stack ?? e}` }); }
    const out = [];
    for (const item of list) {
      if (item.error) { out.push(item); continue; }
      try {
        const c = document.createElement('canvas'); c.width = 576; c.height = 288;
        const pen = c.getContext('2d', { willReadFrequently: true });
        pen.fillStyle = '#000'; pen.fillRect(0, 0, 576, 288);
        const bad = [], l = layout(item.frame);
        // the texts first: a picture lies over them
        for (const t of l.texts) {
          pen.fillStyle = t.dim ? '#777' : '#fff'; pen.font = '20px "Noto Sans", "Noto Sans CJK SC", "WenQuanYi Zen Hei", sans-serif'; pen.textBaseline = 'middle';
          const lines = [];
          for (const hard of t.text.split('\n')) {
            let line = '', wide = 0;
            for (const ch of hard) {
              const w = pixelsOf(ch);
              if (wide + w > t.w + 8 && line.trim()) { const cut = /[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? -1 : line.lastIndexOf(' '); if (cut > 0) { lines.push(line.slice(0, cut)); line = line.slice(cut + 1); } else { lines.push(line); line = ''; } wide = pixelsOf(line); }
              line += ch; wide += w;
            }
            lines.push(line);
          }
          if (lines.length * 27 > t.h + 2 && lines.slice(Math.floor((t.h + 2) / 27)).some((x) => x.trim())) bad.push(`${t.name}: ${lines.length} lines in ${t.h}: ${t.text.slice(0, 60)}`);
          lines.slice(0, Math.max(1, Math.floor((t.h + 2) / 27))).forEach((line, i) => {
            let x = t.x;
            for (const ch of line) { const w = pixelsOf(ch); if (ch.trim()) pen.fillText(ch, x, t.y + i * 27 + 14, w + 2); x += w; }
            if (x > 578) bad.push(`${t.name}: past the edge: ${line.slice(0, 60)}`);
          });
        }
        const sheet = document.createElement('canvas'); sheet.width = 576; sheet.height = 288;
        const s = sheet.getContext('2d', { willReadFrequently: true });
        for (const p of l.paints) {
          paint(s, p.shapes);
          for (const at of p.places) { const d = s.getImageData(at.x, at.y, at.w, at.h); pen.putImageData(d, at.x, at.y); }
        }
        for (const p of l.pictures) {
          const { w, h, light } = p.draw(), image = pen.createImageData(w, h);
          for (let i = 0; i < light.length; i++) image.data.set([light[i] * 17, light[i] * 17, light[i] * 17, 255], i * 4);
          pen.putImageData(image, p.x, p.y);
        }
        // one colour, 16 levels
        const d = pen.getImageData(0, 0, 576, 288);
        for (let i = 0; i < d.data.length; i += 4) { const v = Math.round(d.data[i] / 17) / 15, g = Math.sqrt(v); d.data.set([77 * g, 240 * g, 140 * g, 255], i); }
        pen.putImageData(d, 0, 0);
        out.push({ id: item.id, lang: item.lang, note: item.note, bad, png: c.toDataURL('image/png').split(',')[1], texts: l.texts.map((t) => t.text).join(' | ') });
      } catch (e) { out.push({ id: item.id, lang: item.lang, error: `${e.stack ?? e}` }); }
    }
    return out;
  }, name);
  const scene = name.slice(0, -4);
  for (const item of got) {
    const file = `${scene}--${item.id}--${item.lang}.png`.replace(/[^\w.-]+/g, '_');
    if (item.error) console.log(scene, item.id, item.lang, 'ERROR', item.error.split('\n').slice(0, 4).join(' / '));
    else { fs.writeFileSync(path.join(out, file), Buffer.from(item.png, 'base64')); index.push({ scene, id: item.id, lang: item.lang, note: item.note, bad: item.bad, texts: item.texts, file }); if (item.bad.length) console.log(scene, item.id, item.lang, item.bad.join('; ')); }
  }
  console.log(scene, got.length);
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1));
// contact sheets: two across, 20 a page, at half size
const sheetPage = await browser.newPage();
const sheets = [];
for (let n = 0; n * 24 < index.length; n++) {
  const cells = index.slice(n * 24, n * 24 + 24).map((i) => `<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(out, i.file)).toString('base64')}"><figcaption>${i.scene} / ${i.id} (${i.lang})${i.bad.length ? ' !' : ''}</figcaption></figure>`).join('');
  await sheetPage.setViewportSize({ width: 1176, height: 100 });
  await sheetPage.setContent(`<style>body{margin:0;background:#333;font:11px sans-serif;color:#ddd;display:grid;grid-template-columns:576px 576px;gap:8px;padding:6px}figure{margin:0}img{display:block;width:576px;height:288px}</style>${cells}`);
  const file = path.join(out, `sheet-${String(n + 1).padStart(2, '0')}.png`); await sheetPage.screenshot({ path: file, fullPage: true }); sheets.push(file);
}
console.log(`${index.length} screens, ${sheets.length} sheets in ${out}`);
await browser.close(); server.close();
