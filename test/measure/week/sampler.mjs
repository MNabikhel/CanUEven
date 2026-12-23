// preload: answers with what the bridge holds, after forcing garbage collection
import http from 'node:http';
import fs from 'node:fs';
import v8 from 'node:v8';
const s = http.createServer(async (req, res) => {
  for (let i = 0; i < 4; i++) { globalThis.gc(); await new Promise((r) => setTimeout(r, 20)); }
  if (req.url.startsWith('/heap')) { v8.writeHeapSnapshot(decodeURIComponent(req.url.split('?f=')[1])); return res.end('{}'); }
  const count = (a) => a.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {});
  const m = process.memoryUsage();
  let children = [];
  try { for (const t of fs.readdirSync('/proc/self/task')) children.push(...fs.readFileSync(`/proc/self/task/${t}/children`, 'utf8').split(' ').filter(Boolean)); } catch {}
  const fds = fs.readdirSync('/proc/self/fd').map((f) => { try { return fs.readlinkSync(`/proc/self/fd/${f}`); } catch { return ''; } }).filter(Boolean);
  res.end(JSON.stringify({ rss: m.rss, heap: m.heapUsed, ext: m.external, ab: m.arrayBuffers, fds: fds.length, sockets: fds.filter((f) => f.startsWith('socket')).length, children: children.length,
    res: count(process.getActiveResourcesInfo()), handles: count(process._getActiveHandles().map((h) => h.constructor?.name)) }));
});
s.listen(Number(process.env.SAMPLE_PORT), '127.0.0.1', () => s.unref());
