import dgram from 'node:dgram'; import fs from 'node:fs';
const s = dgram.createSocket('udp4');
s.on('message', (m, r) => { let at = 12; const n = []; while (m[at]) { n.push(m.toString('latin1', at + 1, at + 1 + m[at])); at += m[at] + 1; }
  fs.appendFileSync(process.argv[2], `x DNS ${n.join('.')}\n`); const a = Buffer.from(m.subarray(0, at + 5)); a[2] = 0x81; a[3] = 0x83; a.fill(0, 6, 12); s.send(a, r.port, r.address); });
s.bind(53, "0.0.0.0");
