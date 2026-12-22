// A port of this computer for a program that a check is about to start. The system's own free ports (listen(0), from
// 32768 up on Linux) also go to every connection that opens meanwhile, in the other checks too: a port given back for
// a moment could be gone when the program came. These stand below them, and each test file has a stretch of its own.
import net from 'node:net';
const FROM = 20000, STRETCHES = 240, SIZE = 50;
let next = (process.pid % STRETCHES) * SIZE;
export async function freePort() {
  for (let i = 0; i < STRETCHES * SIZE; i++) {
    const port = FROM + (next++ % (STRETCHES * SIZE));
    const free = await new Promise((r) => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(port, '0.0.0.0', () => s.close(() => r(true))); });
    if (free) return port;
  }
  throw new Error('No free port between 20000 and 32000.');
}
