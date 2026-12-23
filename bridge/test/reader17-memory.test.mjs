import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { watched, sound, KEY } from './fixtures/watch.mjs';

const on = (dir) => { const m = path.join(dir, 'kept', 'memory'); fs.mkdirSync(m, { recursive: true }); fs.writeFileSync(path.join(m, 'settings.json'), '{"on":true,"keep":"year"}'); };
const lines = (w) => { const m = path.join(w.dir, 'kept', 'memory'); return fs.readdirSync(m).filter((n) => n.startsWith('lines-')).flatMap((n) => fs.readFileSync(path.join(m, n), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).said)); };
const JPEG = 'data:image/jpeg;base64,/9j/' + 'A'.repeat(400);

test('"forget that" after a photo taken on the phone does not delete the sentence said before the photo', async (t) => {
  const w = await watched(t, { before: on });
  await w.ask('my sister Quastelhof lives in Leeds');
  const p = await w.post('do/photo', { picture: JPEG }, { headers: { 'Content-Type': 'application/json' } });
  assert.ok(p.json?.id, p.text);
  const r = await w.ask('forget that');
  console.log('photo reply:', JSON.stringify(r.reply), 'picture still held:', (await w.get('do/photo')).text);
  assert.deepEqual(lines(w), ['my sister Quastelhof lives in Leeds']);
});

// a speech program that does what a control file says
function stt(t) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'r17-')); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const ctl = path.join(d, 'ctl'), js = path.join(d, 'stt.mjs');
  fs.writeFileSync(js, `import fs from 'node:fs'; const c = fs.readFileSync(${JSON.stringify(ctl)},'utf8'); if (c==='fail') process.exit(1); if (c.startsWith('slow:')) await new Promise(r=>setTimeout(r,4000)); console.log(c.replace('slow:',''));`);
  return { set: (s) => fs.writeFileSync(ctl, s), env: { STT_CMD: `"${process.execPath}" "${js}"` } };
}

test('"forget that" after a spoken sentence that could not be turned into text leaves the earlier line', async (t) => {
  const s = stt(t), w = await watched(t, { before: on, env: s.env });
  await w.ask('my sister Quastelhof lives in Leeds');
  s.set('fail');
  console.log('failed listen:', JSON.stringify(await w.listen()));
  const r = await w.ask('forget that');
  console.log('reply:', JSON.stringify(r.reply));
  assert.deepEqual(lines(w), ['my sister Quastelhof lives in Leeds']);
});

test('"forget that" after a spoken sentence stopped while it was turned into text leaves the earlier line', async (t) => {
  const s = stt(t), w = await watched(t, { before: on, env: s.env });
  await w.ask('my sister Quastelhof lives in Leeds');
  s.set('slow:the other thing');
  const req = http.request({ host: '127.0.0.1', port: w.port, method: 'POST', path: `/k/${KEY}/ask-audio?stream=live`, headers: { Host: `192.168.1.20:${w.port}` } });
  req.on('error', () => {}); req.end(sound());
  await new Promise((r) => setTimeout(r, 1200));
  req.destroy();
  await new Promise((r) => setTimeout(r, 500));
  const r = await w.ask('forget that');
  console.log('reply:', JSON.stringify(r.reply));
  assert.deepEqual(lines(w), ['my sister Quastelhof lives in Leeds']);
});
