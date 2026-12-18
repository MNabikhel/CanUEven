// Loaded into a bridge under test with `node --import`, to check the promise that the bridge
// talks only to this computer while it answers. Every outgoing connection (fetch, http,
// https and plain sockets all end up in net.Socket.prototype.connect) to an address that is
// not this computer is written to the file named by NO_INTERNET_LOG, and sent to a closed
// local port instead, so it fails at once with "connection refused" and never leaves.
import net from 'node:net';
import fs from 'node:fs';

const orig = net.Socket.prototype.connect;
// only real loopback addresses count: a name such as 127.example.com is somewhere else
const loopback = (host) => !host || host === 'localhost' || host === '::1' || /^(::ffff:)?127\.\d+\.\d+\.\d+$/.test(host);

net.Socket.prototype.connect = function (...args) {
  // net.connect passes [options, callback] as one array; callers may also give (options, cb) or (port, host, cb)
  const list = Array.isArray(args[0]) ? args[0] : args;
  const cb = list.find((a) => typeof a === 'function');
  const opts = list[0] !== null && typeof list[0] === 'object' ? list[0]
    : typeof list[0] === 'string' && !/^\d+$/.test(list[0]) ? { path: list[0] }
      : { port: list[0], host: typeof list[1] === 'string' ? list[1] : undefined };
  const host = typeof opts.host === 'string' ? opts.host.replace(/^\[|\]$/g, '') : opts.host;
  if (opts.path || loopback(host)) return orig.apply(this, args);
  if (process.env.NO_INTERNET_LOG) fs.appendFileSync(process.env.NO_INTERNET_LOG, `${net.isIPv6(host) ? `[${host}]` : host}:${opts.port}\n`);
  return cb ? orig.call(this, { host: '127.0.0.1', port: 9 }, cb) : orig.call(this, { host: '127.0.0.1', port: 9 });
};
