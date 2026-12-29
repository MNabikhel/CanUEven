// Starts a program that offers tools over standard input and output (an "MCP server", the
// way GitHub Copilot and other AI apps start Microsoft's Work IQ program) and talks to it.
//
// Only what Work IQ needs: start it, ask which tools it has, call one, stop it. The program
// is started without a shell wherever that is possible, and nothing a person or a model
// said is ever put on its command line: questions go to it as data, on standard input.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { withoutSecrets } from './settings.mjs';

const viaShells = new WeakMap();             // started process -> whether it runs under the Windows shell
const stopping = new Set();                  // programs told to stop, still within their half second
// What a question that was still running is told when its program was stopped: Work IQ was
// switched off, or another program was chosen, in Settings.
export const STOPPED = 'Work IQ was switched off or changed in Settings while this question was being answered. Ask the question again.';
// The words for Work IQ. A program the owner connected (connectors/program.mjs) brings its own.
const WORK_IQ = {
  the: 'the Work IQ program', stopped: STOPPED, needs: ' It needs Node.js (nodejs.org).',
  late: 'The Work IQ program did not start in time. The first start downloads it, which needs the internet and can take a few minutes. Try again.',
};

// On Windows a program started through the shell runs under cmd.exe, and killing cmd.exe
// leaves npx and Work IQ itself running: there the whole tree of our own child is ended.
// cmd.exe is killed only after taskkill has finished, because taskkill finds the tree from it.
function kill(proc, now) {
  let done = false;
  const end = () => { if (done) return; done = true; try { proc.kill(); } catch { /* gone already */ } };
  if (viaShells.get(proc) && proc.pid && proc.exitCode === null && proc.signalCode === null) {
    const args = ['/pid', String(proc.pid), '/T', '/F'], options = { windowsHide: true, stdio: 'ignore' };
    try {
      if (now) spawnSync('taskkill', args, options);
      else { spawn('taskkill', args, options).once('error', end).once('exit', end); return; }
    } catch { /* it may be gone already; nothing more can be done */ }
  }
  end();
}

/** For when the bridge itself is exiting (timers no longer run then): kills at once every
 *  program that was told to stop and is still within its half second. */
export function stopAllNow() {
  for (const proc of stopping) kill(proc, true);
  stopping.clear();
}

/** The line cmd.exe runs for a program started through the Windows shell. The settings file
 *  has already lost its quotes, so a part with a space (a profile folder such as
 *  C:\Users\Jane Doe), with a character cmd.exe treats specially, or an empty part ("")
 *  is quoted again. */
export function shellLine(command) {
  return command.map((a) => (a === '' || /[\s&|<>^()%!"]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a)).join(' ');
}

/** Whether the Windows shell would find a program by this name: under the name itself or with
 *  one of the endings Windows adds (.exe, .cmd, ...), in the folder the app runs in or in a
 *  folder of the PATH. It only chooses the words for a start that failed, so where it is not
 *  sure it says yes: the shell can take a "/" for the start of an option, it fills in a
 *  %NAME% by itself, and a name such as C:npx is looked for where that drive was last used. */
export function onWindowsPath(program, env = process.env, { cwd, exists = fs.existsSync } = {}) {
  try {
    if (/[/%]|^[a-z]:(?!\\)/i.test(program)) return true;
    const from = cwd ?? process.cwd();
    const values = (name) => Object.entries(env).filter(([key]) => key.toUpperCase() === name).map(([, value]) => String(value ?? ''));
    const endings = ['', ...(values('PATHEXT')[0] || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)];
    // The folders of the PATH stand between ";", and one in quotes may have a ";" in its own name.
    const folders = program.includes('\\') ? [from]                        // a name with its folder is looked up only there
      : [from, ...values('PATH').flatMap((list) => list.match(/"[^"]*"|[^;]+/g) ?? []).map((folder) => folder.trim().replace(/^"|"$/g, '')).filter(Boolean)];
    return folders.some((folder) => endings.some((ending) => exists(path.win32.resolve(from, folder, program + ending))));
  } catch { return true; }                                                 // not sure
}

/** command: [program, ...arguments]. Nothing is started until the first use.
 *  Returns { tools({ signal }), call(name, args, { timeoutMs, signal, onNote }), stop({ now }), running() }. */
export function toolProgram(command, { startMs = 300000, env = process.env, words: say = WORK_IQ, everyPage = false } = {}) {
  const The = `T${say.the.slice(1)}`;
  let child = null, starting = null, listed = null, nextId = 1, closed = false;
  const waiting = new Map();                 // request id -> { resolve, reject, onNote }
  const shown = command.join(' ');

  const failAll = (error) => { for (const w of waiting.values()) w.reject(error); waiting.clear(); };
  const write = (message) => { try { child?.stdin.write(JSON.stringify(message) + '\n'); } catch { /* it has gone; the exit is reported */ } };

  function incoming(line) {
    let m;
    try { m = JSON.parse(line); } catch { return; }                       // not for us: a program may print other lines
    if (m.id !== undefined && m.method) {                                 // the program asks us for something: we offer nothing
      return write({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'not supported' } });
    }
    if (m.id !== undefined && waiting.has(m.id)) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      return m.error ? w.reject(new Error(String(m.error.message ?? 'the program reported an error'))) : w.resolve(m.result);
    }
    if (m.method === 'notifications/progress') {                          // "searching mail...", while a call runs
      const w = [...waiting.values()].find((x) => x.token === m.params?.progressToken);
      if (m.params?.message) w?.onNote?.(String(m.params.message));
    }
  }

  function request(method, params, { timeoutMs = 60000, signal = null, onNote = null } = {}) {
    return new Promise((resolve, reject) => {
      if (!child) return reject(new Error(closed ? say.stopped : `${The} is not running.`));
      const id = nextId++, token = `p${id}`;
      const done = (settle) => (value) => { clearTimeout(timer); signal?.removeEventListener('abort', gone); waiting.delete(id); settle(value); };
      const gone = () => { write({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: id } }); done(reject)(new Error('The question was cancelled.')); };
      // A look-up nobody waits for any more is still work (and billed to the company), so the
      // program is told to drop it. Not the start itself: the protocol forbids cancelling that,
      // and a program that did not start in time is stopped anyway.
      const timer = setTimeout(() => {
        if (method !== 'initialize') write({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: id, reason: 'timed out' } });
        done(reject)(Object.assign(new Error(`${The} took too long to answer.`), { slow: true }));
      }, timeoutMs);
      if (signal?.aborted) return gone();
      signal?.addEventListener('abort', gone, { once: true });
      waiting.set(id, { resolve: done(resolve), reject: done(reject), onNote, token });
      write({ jsonrpc: '2.0', id, method, params: onNote ? { ...params, _meta: { progressToken: token } } : params });
    });
  }

  function start() {
    // Once stopped, never started again. A question that was waiting for the model when Work IQ
    // was switched off still holds this object: starting a new program for it would ask
    // Microsoft 365 after all, and nobody would ever stop that program.
    if (closed) return Promise.reject(new Error(say.stopped));
    // A start that is under way is waited for, by every question asked in the meantime: nothing
    // else is sent to a program that has not yet answered its start, and when the start fails
    // each of them is told why at once. (The program is "child" from the moment it is started.)
    if (starting) return starting;
    if (child) return Promise.resolve();
    starting = (async () => {
      const [program, ...args] = command;
      const clean = withoutSecrets(env);                                  // CanUEven's own secrets are not handed to it
      // Windows starts "npx" and other .cmd files only through its command shell. The line is fixed text from the settings.
      const viaShell = process.platform === 'win32' && !/\.exe$/i.test(program);
      let proc;
      try {
        proc = viaShell
          ? spawn(shellLine(command), { shell: true, windowsHide: true, env: clean, stdio: ['pipe', 'pipe', 'pipe'] })
          : spawn(program, args, { windowsHide: true, env: clean, stdio: ['pipe', 'pipe', 'pipe'] });
      } catch (e) { throw new Error(`Could not start ${say.the} (${shown}): ${e.message}`); }
      viaShells.set(proc, viaShell);
      // A program that is no longer the one in use can still print and send for a moment. One
      // whose start failed is stopped and given half a second to end by itself, and one that
      // ended by itself may have left something running that still writes to its output. A
      // question asked in that time starts the next program. So each program has its last words
      // to itself, and its lines are still read but passed on only while it is the one in use:
      // an answer or a note from an old one is not taken for the new one's, and what an old one
      // asks for gets no reply.
      let words = '';
      proc.stderr.on('data', (c) => { words = (words + c).slice(-4000); });
      proc.stdin.on('error', () => {});
      readline.createInterface({ input: proc.stdout }).on('line', (line) => { if (child === proc) incoming(line); });
      const missing = `Could not start ${say.the}: "${program}" was not found on this computer.${say.needs}`;
      let answered = false;                                               // once it has answered it was there: it can only have stopped
      const ended = new Promise((_, reject) => {
        proc.once('error', (e) => reject(new Error(e.code === 'ENOENT' ? missing : `Could not start ${say.the} (${shown}): ${e.message}`)));
        // Started through the Windows shell, a missing program is no error: the shell itself ends with a
        // code and a sentence of its own, in the language of that Windows. Say it the way every other
        // system does. Only for a program that ended by itself before it ever answered: one that
        // answered was there, and one the app stopped (it is no longer "child" then) was not missing.
        proc.once('exit', (code) => reject(new Error(viaShell && code && !answered && child === proc && !onWindowsPath(program, clean) ? missing
          : `${The} stopped${code ? ` (code ${code})` : ''}. ${said(words)}`.trim())));
      });
      // Only the program in use takes the waiting questions down with it. One the app has stopped
      // already (a start that failed, Work IQ switched off) has none left, and it may end only after
      // the next start has begun: what is waiting then belongs to that start.
      ended.catch((e) => { e.words = words; if (child === proc) { child = null; listed = null; failAll(e); } });
      child = proc;
      try {
        await Promise.race([ended, request('initialize', {
          protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'CanUEven', version: '1' },
        }, { timeoutMs: startMs })]);
        answered = true;
        write({ jsonrpc: '2.0', method: 'notifications/initialized' });
      } catch (e) {
        stopNow(proc);
        throw e.slow ? new Error(say.late) : e;
      }
    })().finally(() => { starting = null; });
    return starting;
  }

  /** Waits for the start, but a cancelled question stops waiting at once. The start itself goes
   *  on: the first start can take minutes, and the next question needs the program too. */
  function untilCancelled(promise, signal) {
    if (!signal) return promise;
    if (signal.aborted) { promise.catch(() => {}); return Promise.reject(new Error('The question was cancelled.')); }
    return new Promise((resolve, reject) => {
      const gone = () => reject(new Error('The question was cancelled.'));
      signal.addEventListener('abort', gone, { once: true });
      promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', gone));
    });
  }

  /** The last thing a program printed as an error, in one line, for a message a person reads. */
  function said(words) {
    const text = words.replace(/\s+/g, ' ').trim();
    return text ? `It said: ${text.slice(-300)}` : '';
  }

  /** now: kill it at once, for when the bridge itself is exiting (timers no longer run then).
   *  Otherwise it is given half a second to stop by itself once its input ends. */
  function stopNow(proc = child, { now = false } = {}) {
    if (!proc) return;
    if (proc === child) { child = null; listed = null; }
    try { proc.stdin.end(); } catch { /* gone already */ }
    if (now) kill(proc, true);
    else {
      stopping.add(proc);
      setTimeout(() => { stopping.delete(proc); kill(proc, false); }, 500).unref();
    }
  }

  return {
    /** The tools the program offers: [{ name, description, inputSchema, annotations }]. */
    async tools({ signal = null } = {}) {
      await untilCancelled(start(), signal);
      if (!listed) {
        let r = await request('tools/list', {}, { timeoutMs: 60000, signal });
        const all = r.tools ?? [];
        for (let i = 0; everyPage && typeof r.nextCursor === 'string' && i < 20; i++) all.push(...((r = await request('tools/list', { cursor: r.nextCursor }, { timeoutMs: 60000, signal })).tools ?? []));
        listed = all;
      }
      return listed;
    },
    /** Call one tool. Resolves to { text, failed, result }: what it answered, whether it reported a failure, and all of it. */
    async call(name, args, { timeoutMs = 180000, signal = null, onNote = null } = {}) {
      await untilCancelled(start(), signal);
      const r = await request('tools/call', { name, arguments: args }, { timeoutMs, signal, onNote });
      const text = (r?.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n').trim();
      return { text, failed: r?.isError === true, ...(everyPage ? { result: r } : {}) };
    },
    /** For good: a later call or start fails at once. A start under way is stopped too (its
     *  process is already this object's child). A new toolProgram is made when one is needed again. */
    stop: ({ now = false } = {}) => { closed = true; failAll(new Error(say.stopped)); stopNow(child, { now }); },
    running: () => Boolean(child),
    shown,
  };
}
