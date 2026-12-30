// Passed to a bridge started by the checks ("node --import <this file> server.mjs"): a network of our own making for
// the download of the speech model. NETWORK says what is behind a name, as JSON: { "huggingface.co": 4431 } leads to
// that port of this computer, { "us.aws.cdn.hf.co": "ENOTFOUND" } fails with that code. The encryption and the check of
// the certificate are Node.js's own. A name that is not in it goes nowhere: nothing leaves this computer.
// NETWORK_FILE: the same in a file, read anew at each connection, for a network that changes.
// SYSTEM_CA: a file with the certificates "the operating system trusts"; "none": a Node.js that cannot say which.
// SYSTEM_CA_MS: reading them takes this long, and holds whoever asks, as on a company's Mac.
// SOONER: waits of a minute and more are this many times shorter, and the clock runs as much faster.
import fs from 'node:fs';
import net from 'node:net';
import tls from 'node:tls';

const connect = net.Socket.prototype.connect, near = (host) => !host || host === 'localhost' || host === '::1' || /^127\./.test(host);
const places = () => JSON.parse(process.env.NETWORK_FILE ? fs.readFileSync(process.env.NETWORK_FILE, 'utf8') : process.env.NETWORK ?? '{}');
net.Socket.prototype.connect = function (...args) {
  const list = Array.isArray(args[0]) ? args[0] : args, options = list[0];
  if (options === null || typeof options !== 'object' || options.path || near(options.host)) return connect.apply(this, args);
  const place = places()[options.host] ?? 'ENOTFOUND', done = list.find((a) => typeof a === 'function');
  if (typeof place === 'number') return connect.call(this, { host: '127.0.0.1', port: place }, ...(done ? [done] : []));
  process.nextTick(() => this.destroy(Object.assign(new Error(`${place} ${options.host}`), { code: place })));
  return this;
};
const hold = () => { if (process.env.SYSTEM_CA_MS) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Number(process.env.SYSTEM_CA_MS)); return true; };
const system = process.env.SYSTEM_CA, real = tls.getCACertificates;
if (system === 'none') delete tls.getCACertificates;
else if (system) tls.getCACertificates = (kind = 'default') => (kind === 'system' ? hold() && [fs.readFileSync(system, 'utf8')] : real ? real(kind) : [...tls.rootCertificates]);
const sooner = Number(process.env.SOONER);
if (sooner) {
  const clock = Date.now, from = clock(), later = globalThis.setTimeout, soon = (fn, ms, ...more) => later(fn, ms >= 60000 ? ms / sooner : ms, ...more);
  for (const key of Object.getOwnPropertySymbols(later)) soon[key] = later[key];
  globalThis.setTimeout = soon; Date.now = () => from + (clock() - from) * sooner;
}
