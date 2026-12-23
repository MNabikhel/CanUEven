// Preload for idle-steady.mjs (node --import): counts what the bridge does, and answers with the counts on SAMPLE_PORT.
// Unfinished measuring tool of lane "steady". Counts: callbacks of the program's own timers, calls of node:fs,
// requests it sends, programs it starts, processor time, memory, and what the system says about disk and switches.
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import cp from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';

const real = { readFileSync: fs.readFileSync, readdirSync: fs.readdirSync, setTimeout: globalThis.setTimeout, setInterval: globalThis.setInterval };
const counts = { timers: {}, fs: {}, out: {}, spawn: {}, in: {} };
const add = (map, key) => { map[key] = (map[key] || 0) + 1; };
/** The first line of the stack that is the program's own. */
const site = () => {
  const line = new Error().stack.split('\n').slice(2).find((l) => /\/bridge\/(?!node_modules)/.test(l));
  return line ? line.replace(/^.*\/bridge\//, '').replace(/:\d+\)?$/, '') : '';
};
for (const name of ['setTimeout', 'setInterval']) {
  const make = real[name];
  globalThis[name] = Object.assign((fn, ms, ...rest) => {
    const from = site();
    return make(from && typeof fn === 'function' ? (...a) => { add(counts.timers, `${name} ${ms}ms ${from}`); return fn(...a); } : fn, ms, ...rest);
  }, make);
}
const wrap = (owner, map, label) => {
  for (const name of Object.keys(owner)) {
    const fn = owner[name];
    if (typeof fn !== 'function' || /^[A-Z_]/.test(name) || /^(un)?watch/.test(name)) continue;
    const wrapped = function (...args) { const from = site(); if (from) add(map, `${label}${name} ${from}`); return fn.apply(this, args); };
    for (const k of Reflect.ownKeys(fn)) if (!['length', 'name', 'prototype'].includes(k)) Object.defineProperty(wrapped, k, Object.getOwnPropertyDescriptor(fn, k));
    owner[name] = wrapped;
  }
};
wrap(fs, counts.fs, ''); wrap(fs.promises, counts.fs, 'promises.');
const fetched = globalThis.fetch;
globalThis.fetch = (url, init) => { add(counts.out, `${init?.method || 'GET'} ${String(url?.url ?? url)}`); return fetched(url, init); };
for (const [mod, scheme] of [[http, 'http'], [https, 'https']]) {
  const request = mod.request;
  mod.request = function (...args) { add(counts.out, `${scheme}.request ${site()}`); return request.apply(this, args); };
}
wrap(cp, counts.spawn, '');
const emit = http.Server.prototype.emit;
http.Server.prototype.emit = function (event, req, ...rest) {
  if (event === 'request' && this !== sampler) add(counts.in, `${req.method} ${req.url.replace(/^\/k\/[^/]+\//, '').replace(/\?.*/, '')}`);
  return emit.call(this, event, req, ...rest);
};
syncBuiltinESMExports();

const proc = (file) => { try { return real.readFileSync(file, 'utf8'); } catch { return ''; } };
const sampler = http.createServer((req, res) => {
  if (req.url === '/reset') for (const map of Object.values(counts)) for (const k of Object.keys(map)) delete map[k];
  let switches = 0, threads = 0;
  try {
    for (const t of real.readdirSync('/proc/self/task')) { threads++; switches += Number(/\nvoluntary_ctxt_switches:\s+(\d+)/.exec(proc(`/proc/self/task/${t}/status`))?.[1] || 0); }
  } catch { /* not Linux */ }
  const io = Object.fromEntries(proc('/proc/self/io').split('\n').filter(Boolean).map((l) => l.split(': ')).map(([k, v]) => [k, Number(v)]));
  const cpu = process.cpuUsage(), mem = process.memoryUsage();
  res.end(JSON.stringify({ ...counts, cpuMs: (cpu.user + cpu.system) / 1000, rss: mem.rss, heap: mem.heapUsed, switches, threads, io }));
});
sampler.listen(Number(process.env.SAMPLE_PORT), '127.0.0.1', () => sampler.unref());
