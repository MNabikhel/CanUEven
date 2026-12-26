// Somebody on the same Wi-Fi who hears everything between a phone and CanUEven, and a phone to listen to: for
// sealed.test.mjs and whoever checks what can be read on the way.
//   const l = await listener(port);  l.port: go through here;  l.heard(mark): how a mark was seen, or [];  l.close()
//   const p = await phone(l.port, code);  code: the address on Home. p.ask(route, init) is what the page calls.
import net from 'node:net';
import http from 'node:http';
import zlib from 'node:zlib';
import { Readable } from 'node:stream';
import sodium from 'libsodium-wrappers';
import { sealedLine } from '../../glasses/line.js';

export async function listener(port) {
  const parts = [], open = new Set(), up = [];
  const server = net.createServer((phone) => {
    const computer = net.connect(port, '127.0.0.1');
    for (const s of [phone, computer]) { open.add(s); s.on('error', () => {}); s.on('close', () => { open.delete(s); phone.destroy(); computer.destroy(); }); }
    phone.on('data', (d) => { parts.push(d); up.push(d); computer.write(d); }); computer.on('data', (d) => { parts.push(d); phone.write(d); });
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  return {
    port: server.address().port, all: () => Buffer.concat(parts), sent: () => Buffer.concat(up), forget: () => { parts.length = up.length = 0; },
    /** As it is, as a listener would also try it (base64, hex, in an address), and in what was only packed. */
    heard(mark) {
      const raw = Buffer.concat(parts), want = Buffer.from(mark), seen = [];
      const ways = { plain: want, hex: Buffer.from(want.toString('hex')), base64: Buffer.from(want.toString('base64').replace(/=+$/, '').slice(0, -1)), base64url: Buffer.from(want.toString('base64url').slice(0, -1)), address: Buffer.from(encodeURIComponent(want.toString())), json: Buffer.from(JSON.stringify(want.toString()).slice(1, -1)) };
      for (const [name, bytes] of Object.entries(ways)) if (raw.includes(bytes)) seen.push(name);
      for (let at = raw.indexOf('\x1f\x8b', 0, 'latin1'); at >= 0; at = raw.indexOf('\x1f\x8b', at + 1, 'latin1')) {
        try { if (zlib.gunzipSync(raw.subarray(at), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).includes(want)) seen.push('packed'); } catch { /* no packed page */ }
      }
      return [...new Set(seen)];
    },
    cut: () => { for (const s of open) s.destroy(); },
    close: () => { for (const s of open) s.destroy(); server.close(); },
  };
}

/** fetch, as a phone at another address of the network does it: it says which address it asked for. */
export const fetchAs = (port, host = `192.168.1.20:${port}`) => (address, { method = 'GET', headers = {}, body, signal } = {}) => new Promise((resolve, reject) => {
  const r = http.request({ host: '127.0.0.1', port, method, path: address, headers: { Host: host, ...headers }, signal, agent: false }, (res) => {
    resolve(new Response([204, 304].includes(res.statusCode) ? null : Readable.toWeb(res), { status: res.statusCode, headers: { 'Content-Type': res.headers['content-type'] ?? '' } }));
  });
  r.on('error', reject); r.end(body ?? undefined);
});

/** The page's own way in, with the code from Home. whole: false, an app that leaves out what stands behind #. */
export async function phone(port, code, { whole = true, host, access, fetch = fetchAs(port, host) } = {}) {
  await sodium.ready;
  const [, word, secret] = code.match(/\/k\/([\w-]+)\/#([\w-]+)$/), kept = [];
  const html = await (await fetch(`/k/${word}/`, { headers: { Accept: 'text/html' } })).text();
  const door = html.match(/name="canueven-door" content="([\w-]+)"/)?.[1] ?? '', all = sodium.from_base64(secret);
  const ask = sealedLine({ s: sodium, at: '/s', word, fetch, keep: (a) => kept.push(a), server: whole ? all.subarray(0, 32) : sodium.from_base64(door), access: access ?? (whole ? sodium.to_base64(all.subarray(32)) : '') });
  return { ask, html, door, word, kept, json: async (route, body, headers = {}) => { const r = await ask(route, body === undefined ? { headers } : { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body) }); return r.json(); } };
}
