// docs/security.md, "Who can reach it": without the key every request gets "not found" and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { watched, KEY } from './fixtures/watch.mjs';

/** A request written out by hand, for addresses and names that no ordinary client sends. */
const raw = (port, line, headers) => new Promise((resolve, reject) => {
  const socket = net.connect(port, '127.0.0.1', () => socket.write(`${line} HTTP/1.1\r\n${headers}\r\nConnection: close\r\n\r\n`));
  let out = '';
  socket.setEncoding('utf8').on('data', (d) => { out += d; }).on('end', () => resolve(out)).on('error', reject);
});

test('without the key nothing tells that CanUEven runs here, also not by a name or with a broken address', async (t) => {
  const w = await watched(t);
  const phone = `Host: 192.168.1.20:${w.port}`;
  for (const [line, host] of [
    ['GET /', 'Host: somebody.example'],
    ['GET /k/wrong-key/health', 'Host: somebody.example'],
    ['POST /k/wrong-key/ask-text', 'Host: my-pc.local'],
  ]) {
    const got = await raw(w.port, line, host);
    assert.match(got, /^HTTP\/1\.1 421 /, `${line}, ${host}: still refused`);
    assert.doesNotMatch(got, /CanUEven|bridge|address|Settings|code/i, `${line}, ${host}`);
    assert.match(got, /not found/, line);
  }
  const broken = await raw(w.port, 'GET //[', phone);
  assert.match(broken, /^HTTP\/1\.1 404 /);
  assert.doesNotMatch(broken, /Invalid|error/i);
  // whoever has the key and typed a name is still told what to do
  assert.match(await raw(w.port, `GET /k/${KEY}/`, 'Host: my-pc.local'), /number address/);
});
