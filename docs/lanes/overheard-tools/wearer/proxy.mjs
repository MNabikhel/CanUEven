import http from 'node:http'; import fs from 'node:fs';
const [port, bridge, log] = process.argv.slice(2); let typed = [], slow = {}, wordsOnly = false;
const HEAD = () => `<script>${wordsOnly ? "const oc=HTMLCanvasElement.prototype;oc.getContext=function(){return null};" : ''}</script>`;
const ADDED = `<script>setInterval(async()=>{const r=await fetch('/typed').catch(()=>null);if(r?.status!==200)return;const t=await r.text();const i=document.getElementById('q');i.value=t;i.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('s').click();},200);</script></body>`;
http.createServer((req, res) => { const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', async () => { const body = Buffer.concat(parts);
  if (req.url === '/typed') { if (req.method === 'PUT') { typed.push(body.toString()); return res.end(); } const t = typed.shift(); res.writeHead(t ? 200 : 204); return res.end(t ?? ''); }
  if (req.url === '/words') { wordsOnly = body.toString() === '1'; return res.end(); }
  if (req.url === '/slow') { slow = JSON.parse(body); return res.end(); }
  const name = req.url.replace(/^\/k\/[^/]+/, '').split('?')[0], t0 = Date.now();
  const say = (x) => { if (/captions-|\/ask|\/do\//.test(name)) fs.appendFileSync(log, `${t0} ${Date.now() - t0}ms ${name} ${x}\n`); };
  const wait = Object.entries(slow).find(([k]) => name.includes(k))?.[1]; if (wait) await new Promise((r) => setTimeout(r, wait));
  const on = http.request({ host: '127.0.0.1', port: bridge, method: req.method, path: req.url, headers: { ...req.headers, host: `127.0.0.1:${bridge}` } }, (r) => {
    const page = []; const main = /^\/k\/[^/]+\/$/.test(req.url);
    if (!main) { res.writeHead(r.statusCode, r.headers); r.on('data', (c) => { page.push(c); res.write(c); }); r.on('end', () => { res.end(); say(`${r.statusCode} ${Buffer.concat(page).toString().slice(0, 700)}`); }); return; }
    r.on('data', (c) => page.push(c)); r.on('end', () => { res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] }); res.end(Buffer.concat(page).toString().replace(/<head>/, (h) => h + HEAD()).replace('</body>', () => ADDED)); }); });
  on.on('error', () => { say('refused'); res.destroy(); }); res.on('close', () => { if (!res.writableEnded) on.destroy(); }); on.end(body); }); }).listen(Number(port), '127.0.0.1');
