// For try-glasses.sh: chooses a picture on the page inside Even's simulator, where nothing can press
// the phone's button. It stands between the simulator and the bridge, passes everything on, and
// adds a few lines to the page that take a picture from here ("PUT /picture") as if it had been chosen.
//   node test/picture-proxy.mjs <port> <the bridge's port>
import http from 'node:http';

const [port, bridge] = process.argv.slice(2).map(Number);
let picture = null;
const ADDED = `<script>setInterval(async () => {
  const r = await fetch('/picture').catch(() => null);
  if (r?.status !== 200) return;
  const files = new DataTransfer(), input = document.getElementById('photo');
  files.items.add(new File([await r.blob()], 'picture.jpg', { type: 'image/jpeg' }));
  input.files = files.files; input.dispatchEvent(new Event('change'));
}, 300);</script></body>`;
http.createServer((req, res) => {
  const parts = [];
  req.on('data', (c) => parts.push(c));
  req.on('end', () => {
    const body = Buffer.concat(parts);
    if (req.url === '/picture') {
      if (req.method === 'PUT') { picture = body; res.end(); return; }
      res.writeHead(picture ? 200 : 204); res.end(picture ?? ''); picture = null;
      return;
    }
    const on = http.request({ host: '127.0.0.1', port: bridge, method: req.method, path: req.url, headers: { ...req.headers, host: `127.0.0.1:${bridge}` } }, (r) => {
      if (!/^\/k\/[^/]+\/$/.test(req.url)) { res.writeHead(r.statusCode, r.headers); r.pipe(res); return; }
      const page = [];
      r.on('data', (c) => page.push(c));
      r.on('end', () => { res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] }); res.end(Buffer.concat(page).toString().replace('</body>', () => ADDED)); });
    });
    on.on('error', () => res.destroy());
    res.on('close', () => { if (!res.writableEnded) on.destroy(); });
    on.end(body);
  });
}).listen(port, '127.0.0.1');
