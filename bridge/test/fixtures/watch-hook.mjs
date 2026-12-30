// Loaded before a program under test, and before every Node.js program that one starts (watch.mjs puts it in
// NODE_OPTIONS). It writes down in WATCH_LOG, a line each: every connection that is opened, every name that is looked
// up, every file that is written and which of the words in WATCH_MARKS went into it, and every program that is started.
// Nothing gets out: a connection to anywhere but this computer ends at a closed port here.
// It cannot see into a program that is not Node.js, or into a part written in another language.
import fs from 'node:fs';
import net from 'node:net';
import dns from 'node:dns';
import dgram from 'node:dgram';
import child from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import threads from 'node:worker_threads';
import { marksIn } from './marks.mjs';

// a thread of a program can have an environment of its own (the locked box has an empty one): it is told in this file's address
const told = new URL(import.meta.url).searchParams, LOG = told.get('log') ?? process.env.WATCH_LOG, MARKS = JSON.parse(told.get('marks') ?? (process.env.WATCH_MARKS || '[]')), append = fs.appendFileSync, read = fs.readFileSync;
let noting = false;                                                        // writing this log down is no event of its own
const note = (what) => {
  if (noting) return;
  noting = true;
  try { append(LOG, `${JSON.stringify({ ...what, pid: process.pid })}\n`); } catch { /* the check is over and its folder is gone */ } finally { noting = false; }
};
/** Puts another function in the place of one; it does not matter if this Node.js does not have it. */
const around = (on, name, make) => { const real = on?.[name]; if (typeof real === 'function') on[name] = Object.assign(make(real), real); };

// ---- connections ----------------------------------------------------------------------
// only real loopback addresses count: a name such as 127.example.com is somewhere else
const here = (host) => !host || host === 'localhost' || host === '::1' || host === '0.0.0.0' || /^(::ffff:)?127\.\d+\.\d+\.\d+$/.test(host);
around(net.Socket.prototype, 'connect', (real) => function connect(...args) {
  const list = Array.isArray(args[0]) ? args[0] : args, cb = list.find((a) => typeof a === 'function');
  const o = list[0] !== null && typeof list[0] === 'object' ? list[0] : typeof list[0] === 'string' && !/^\d+$/.test(list[0]) ? { path: list[0] } : { port: list[0], host: typeof list[1] === 'string' ? list[1] : '' };
  if (o.path) { note({ did: 'pipe', to: String(o.path) }); return real.apply(this, args); }
  const host = String(o.host ?? '').replace(/^\[|\]$/g, ''), inside = here(host);
  note({ did: 'connect', host: host || 'localhost', port: Number(o.port), outside: !inside });
  if (inside) return real.apply(this, args);
  return cb ? real.call(this, { host: '127.0.0.1', port: 9 }, cb) : real.call(this, { host: '127.0.0.1', port: 9 });
});
const NAMES = ['lookup', 'resolve', 'resolve4', 'resolve6', 'resolveAny', 'resolveCname', 'resolveMx', 'resolveNs', 'resolveSrv', 'resolveTxt', 'reverse'];
const gone = (name) => Object.assign(new Error(`getaddrinfo ENOTFOUND ${name}`), { code: 'ENOTFOUND', hostname: name });
for (const f of NAMES) {
  const ask = (promised) => (real) => function lookup(name, ...rest) {
    if (here(name) || net.isIP(String(name))) return real.call(this, name, ...rest);
    note({ did: 'lookup', host: String(name), outside: true });
    if (promised) return Promise.reject(gone(name));
    const cb = rest.at(-1); process.nextTick(() => cb(gone(name)));
  };
  around(dns, f, ask(false)); around(dns.promises, f, ask(true));
}
// connect() on a UDP socket sends nothing: it is how CanUEven learns which of its own addresses faces the network
around(dgram.Socket.prototype, 'send', (real) => function send(...args) { const host = args.find((a, i) => i > 0 && typeof a === 'string'); note({ did: 'udp', host: host ?? 'connected', outside: !here(host ?? 'connected') }); return here(host ?? 'connected') ? real.apply(this, args) : undefined; });

// ---- files ----------------------------------------------------------------------------
const open = new Map();                                                    // the number of an open file: its name
const nameOf = (f) => (typeof f === 'number' ? open.get(f) : f instanceof URL ? fileURLToPath(f) : Buffer.isBuffer(f) ? f.toString() : f?.path ?? f);
function wrote(f, data, how = 'write') {
  const file = nameOf(f);
  if (typeof file !== 'string' || (typeof f === 'number' && f <= 2)) return;
  const marks = MARKS.length && data !== undefined && data !== null ? marksIn(data, MARKS) : [];
  note({ did: 'write', how, file: path.resolve(file), marks });
}
/** What stands in a file that was copied or moved into its place. */
const arrived = (to, how) => { let data; try { data = fs.statSync(to).isFile() ? read(to) : undefined; } catch { /* a folder, or gone already */ } wrote(to, data, how); };
const forWriting = (flags) => (typeof flags === 'number' ? flags & 3 : /[wa+]/.test(String(flags ?? 'r')));
for (const f of ['writeFileSync', 'appendFileSync', 'writeSync', 'write', 'writeFile', 'appendFile']) around(fs, f, (real) => function write(to, data, ...rest) { wrote(to, data); return real.call(this, to, data, ...rest); });
for (const f of ['writevSync', 'writev']) around(fs, f, (real) => function write(to, list, ...rest) { wrote(to, Buffer.concat(list.map((b) => Buffer.from(b.buffer, b.byteOffset, b.byteLength)))); return real.call(this, to, list, ...rest); });
around(fs, 'openSync', (real) => function openSync(file, flags, ...rest) { const fd = real.call(this, file, flags, ...rest); if (forWriting(flags)) { open.set(fd, nameOf(file)); wrote(file, null, 'open'); } else open.delete(fd); return fd; });
around(fs, 'open', (real) => function openFile(file, flags, ...rest) {
  const cb = typeof flags === 'function' ? flags : rest.pop(), writes = typeof flags !== 'function' && forWriting(flags);
  const done = (e, fd) => { if (!e) { if (writes) { open.set(fd, nameOf(file)); wrote(file, null, 'open'); } else open.delete(fd); } cb(e, fd); };
  return typeof flags === 'function' ? real.call(this, file, done) : real.call(this, file, flags, ...rest, done);
});
for (const f of ['writeFile', 'appendFile']) around(fs.promises, f, (real) => function write(to, data, ...rest) { if (typeof to !== 'object' || to instanceof URL || Buffer.isBuffer(to)) wrote(to, data); return real.call(this, to, data, ...rest); });
around(fs.promises, 'open', (real) => async function openFile(file, flags, ...rest) {
  const h = await real.call(this, file, flags, ...rest);
  if (forWriting(flags)) { open.set(h.fd, nameOf(file)); wrote(file, null, 'open'); for (const f of ['write', 'writeFile', 'appendFile']) around(h, f, (write) => function to(data, ...more) { wrote(file, data); return write.call(h, data, ...more); }); }
  return h;
});
for (const f of ['renameSync', 'copyFileSync', 'cpSync', 'linkSync']) around(fs, f, (real) => function move(from, to, ...rest) { const got = real.call(this, from, to, ...rest); arrived(nameOf(to), f.replace('Sync', '')); return got; });
for (const f of ['rename', 'copyFile', 'cp', 'link']) {
  around(fs, f, (real) => function move(from, to, ...rest) { const cb = rest.pop(); return real.call(this, from, to, ...rest, (e, ...got) => { if (!e) arrived(nameOf(to), f); cb(e, ...got); }); });
  around(fs.promises, f, (real) => async function move(from, to, ...rest) { const got = await real.call(this, from, to, ...rest); arrived(nameOf(to), f); return got; });
}

// ---- programs -------------------------------------------------------------------------
const KEYS = /^(BRIDGE_TOKEN|.*API_KEY|.*AUTH_TOKEN)$/i;
function started({ file, args = [], envPairs, env }) {
  const pairs = envPairs ?? Object.entries(env ?? process.env).map(([k, v]) => `${k}=${v}`);
  note({ did: 'start', program: String(file), args: args.map(String), keys: pairs.map((p) => p.split('=')).filter(([k, ...v]) => KEYS.test(k) && v.join('=')).map(([k]) => k), marks: MARKS.length ? marksIn(JSON.stringify([args, pairs.filter((p) => !p.startsWith('WATCH_'))]), MARKS) : [] });
}
around(child.ChildProcess.prototype, 'spawn', (real) => function spawn(o) { started(o); const got = real.call(this, o); if (this.pid) note({ did: 'runs', program: String(o.file), child: this.pid }); return got; });
for (const f of ['spawnSync', 'execFileSync']) around(child, f, (real) => function run(file, args, o, ...rest) { started({ file, args: Array.isArray(args) ? args : [], env: (Array.isArray(args) ? o : args)?.env }); return real.call(this, file, args, o, ...rest); });
around(child, 'execSync', (real) => function run(line, o) { started({ file: line, env: o?.env }); return real.call(this, line, o); });
const self = new URL(import.meta.url); self.searchParams.set('log', LOG); self.searchParams.set('marks', JSON.stringify(MARKS));
threads.Worker = class Worker extends threads.Worker { constructor(file, o = {}) { super(file, { ...o, execArgv: [...(o.execArgv ?? process.execArgv), `--import=${self.href}`] }); } };
syncBuiltinESMExports();
note({ did: 'begin', argv: process.argv.slice(1), thread: !threads.isMainThread });
