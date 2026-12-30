// A port of this computer for a program that a check is about to start. The system's own free ports (listen(0), from
// 32768 up on Linux) also go to every connection that opens meanwhile, in the other checks too: a port given back for
// a moment could be gone when the program came. These stand below them, and each test file
// has a stretch of its own: it keeps the first port of the stretch for as long as it runs, so no two files share one.
import './stays-open.mjs';
import net from 'node:net';
const FROM = 20000, STRETCHES = 240, SIZE = 50;
const listen = (port, host) => new Promise((r) => { const s = net.createServer(); s.once('error', () => r(null)); s.listen(port, host, () => r(s)); });
let mine, next = 0;
const free = async (port, host) => { const s = await listen(port, host); if (s) await new Promise((r) => s.close(r)); return Boolean(s); };
async function stretch() {
  for (let i = 0; i < STRETCHES; i++) {
    const first = FROM + ((process.pid + i) % STRETCHES) * SIZE, held = await listen(first, '127.0.0.1');
    if (held) { held.unref(); return first; }
  }
  throw new Error('No free stretch of ports between 20000 and 32000.');
}
export async function freePort() {
  const first = await (mine ??= stretch());
  for (let i = 1; i < SIZE; i++) {
    const port = first + 1 + (next++ % (SIZE - 1));
    // both, for a Mac and Windows let "every address" be taken while this computer's own is in use
    if (await free(port, '0.0.0.0') && await free(port, '127.0.0.1')) return port;
  }
  throw new Error(`No free port from ${first} on.`);
}
