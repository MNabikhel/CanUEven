// Looks into the running bridge from outside, for idle.mjs and day.mjs: the processor time its threads
// took (Linux only), and through Node's inspector its memory after a garbage collection, what is open,
// and how much its lists, maps and sets hold.
import fs from 'node:fs';
import { freePort, sleep } from './rig.mjs';

/** Milliseconds of processor time of all threads up to now, and how often one of them woke up. */
export function used(pid) {
  let ms = 0, wakes = 0, threads = 0;
  for (const t of fs.readdirSync(`/proc/${pid}/task`)) {
    try {
      ms += Number(fs.readFileSync(`/proc/${pid}/task/${t}/schedstat`, 'utf8').split(' ')[0]) / 1e6;
      wakes += Number(fs.readFileSync(`/proc/${pid}/task/${t}/status`, 'utf8').match(/^voluntary_ctxt_switches:\s+(\d+)/m)[1]);
      threads++;
    } catch { /* it has just ended */ }
  }
  return { ms, wakes, threads };
}
export const rssMb = (pid) => Math.round(Number(fs.readFileSync(`/proc/${pid}/status`, 'utf8').match(/^VmRSS:\s+(\d+)/m)[1]) / 1024);

const port = await freePort();
/** Hand these to startBridge ({ node }), and call inside() once it runs. */
export const WITH_INSPECTOR = [`--inspect=127.0.0.1:${port}`];
export async function inside() {
  const [{ webSocketDebuggerUrl }] = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
  const ws = new WebSocket(webSocketDebuggerUrl), waiting = new Map();
  await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
  let n = 0;
  ws.onmessage = ({ data }) => { const m = JSON.parse(data), w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); if (m.error) w[1](new Error(m.error.message)); else w[0](m.result); };
  const call = (method, params = {}) => new Promise((...w) => { waiting.set(++n, w); ws.send(JSON.stringify({ id: n, method, params })); });
  const run = async (expression) => { const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text); return result.value; };
  return {
    run, close: () => ws.close(),
    /** The heap after garbage collections, everything outside it, and what keeps Node.js busy. */
    async look() {
      for (let i = 0; i < 3; i++) { await call('HeapProfiler.collectGarbage'); await sleep(60); }
      const m = await run('process.memoryUsage()'), open = await run('process.getActiveResourcesInfo().reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {})');
      return { heapMb: m.heapUsed / 2 ** 20, buffersMb: m.arrayBuffers / 2 ** 20, open };
    },
    /** The maps, sets and lists that were larger at every look than at the one before (call it once for each look):
     *  what only grows. It takes memory itself, so not together with look(). looks: how many looks each needs before it is told. */
    async grown(looks = 3) {
      const out = [];
      for (const [kind, size] of [['Map', 'size'], ['Set', 'size'], ['Array', 'length']]) {
        const { result } = await call('Runtime.evaluate', { expression: `${kind}.prototype` });
        const { objects } = await call('Runtime.queryObjects', { prototypeObjectId: result.objectId });
        const { result: grew, exceptionDetails } = await call('Runtime.callFunctionOn', { objectId: objects.objectId, returnByValue: true, functionDeclaration: `function () {
          const was = globalThis.measured ??= new WeakMap(), grew = [];
          for (const x of this) {
            let n; try { n = x.${size}; } catch { continue; }
            const sizes = was.get(x) ?? '', now = sizes && n > Number(sizes.split(' ').at(-1)) ? sizes + ' ' + n : String(n);   // text: a list would be found by the next look
            was.set(x, now);
            if (now.split(' ').length >= ${looks}) { let first; try { first = String('${size}' === 'size' ? [...x.keys()].at(-1) : JSON.stringify(x.at(-1))).slice(0, 60); } catch { first = '?'; } grew.push({ kind: '${kind}', sizes: now, 'the newest in it': first }); }
          }
          return grew; }` });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        out.push(...grew.value);
        await call('Runtime.releaseObject', { objectId: objects.objectId });
      }
      return out;
    },
  };
}
