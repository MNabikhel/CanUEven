import http from 'node:http'; import fs from 'node:fs';
const log = process.argv[3]; const w = (l) => fs.appendFileSync(log, `${new Date().toISOString().slice(11,19)} ${l}\n`);
const s = http.createServer((q, r) => { w(`${q.method} ${q.url}`); r.writeHead(502).end(); });
s.on('connect', (q, c) => { w(`CONNECT ${q.url}`); c.end('HTTP/1.1 502 no\r\n\r\n'); });
s.listen(Number(process.argv[2]), '127.0.0.1', () => console.log('proxy up'));
