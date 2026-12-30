// Watching CanUEven from outside while it is used, for the promises in docs/security.md. For every team: a new feature
// is checked in a few lines.
//
//   import { watched } from './fixtures/watch.mjs';
//
//   test('a parking place is kept in one file, and goes nowhere', async (t) => {
//     const w = await watched(t, { marks: ['Quastelhof'] });             // the real bridge, with a stand-in for LM Studio
//     await w.ask('I parked at Quastelhof');                              // as the phone does; answers what the phone gets
//     w.stays('Quastelhof', { in: ['kept/parking.json'] });               // THE check: see below
//   });
//
// marks are made-up words that stand for something private: one word, 8 letters or more, that nothing else contains.
// Say them, put them in a calendar, let the model answer with them. stays(mark) then fails, and says where the word was
// seen, if it was
//   - printed in the window,
//   - written to any file, at any time, also one that was deleted again, but for those named in `in` (from the data
//     folder; one that ends in / is a folder; a name with .tmp, .new or the like behind it, or a dot before it, counts as the same file),
//   - given to a program that was started (in its command or its settings), or
//   - asked of the model, if you say model: false;
// or if anything at all, with or without the word, was connected to outside this computer, or to a place here that is
// neither the model nor named in `also` (your own stand-in: its port or its address).
// A check that has never failed proves nothing: break the code once, and look that it does.
//
// watched(t, { ... }) also takes
//   env       settings, as in .env: { WORK_IQ: '1' }. A stand-in for a cloud service: see cloud()
//   answer    what the model says: a text, or (question, request) => text, or { status: 400 } for an error. Without it: "Four."
//   forms     (question, request) => what the model fills in when it is asked for a form (assistant/frame.mjs), an object. Without
//             it the stand-in takes no forms, as an older server: it says so, and the request is in model.refused, not in model.asked
//   heard     what every recording says: sound is then turned into text by a stand-in
//   before    (dir) => ...: puts files into the data folder first
//   program   'server.mjs', or 'start.mjs' for the way the start files go
//   dir       a data folder of your own, to start again with what is there (it is not cleared away then)
//   port      the same port again, for such a restart
// and gives
//   ask(text, how)          a typed question; listen(how) a spoken one. how: { from: 'phone' | 'computer', query: 'stream=1', headers }
//   get(route, how), post(route, body, how)  any other address, after the key: { status, headers, text, json }. From the phone unless how says otherwise
//   model.asked             every request the model got, whole: model.got(mark) says whether the word was in one
//   printed()               all it has printed
//   connections()           every connection and look-up of a name: [{ did, host, port, outside }]
//   writes(), programs()    every file written [{ file, marks }] and every program started [{ program, args, keys, marks }]
//   files(mark)             the files in which the word stands now, from the data folder
//   stop()                  ends it, waits until it is gone; the folder stays until the check is over
//
// SEVERAL CHECKS, ONE BRIDGE. A start costs more than most checks do. Checks of one file that need the very same bridge share it:
//   const ours = shared({ answer: 'NONE' });  test('...', async () => { const w = await ours(); ... });
// Each begins with a new conversation, as after "Start over", and with nothing asked of the model yet. What was printed, written,
// started and connected to is never emptied: stays() then looks at all of it, also at what an earlier check left. So a check
// that something WAS written or printed needs a word of its own. What a check switches off or puts away it puts back, or the
// file does so before each. A check about a start, about files a start finds, or with settings of its own starts its own.
//
// WHAT IT CANNOT SEE: programs that are not Node.js (their start is seen, not what they do), parts written in another
// language (the speech model), what stays in memory, and anything inside the page on the phone. What was compressed or
// encrypted before it was written is not recognised.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, cleared, stopped } from '../helpers.mjs';
import { freePort } from './port.mjs';
import { marksIn } from './marks.mjs';

const fixtures = path.dirname(fileURLToPath(import.meta.url)), bridge = path.join(fixtures, '..', '..');
export const KEY = 'watched-key-0123456789abcdefghij';
/** The environment that has a Node.js program, and all it starts, watched. */
export const watchEnv = (log, marks = []) => ({ NODE_OPTIONS: `--import=${new URL('./watch-hook.mjs', import.meta.url).href}`, WATCH_LOG: log, WATCH_MARKS: JSON.stringify(marks) });
export const readLog = (log) => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '').split('\n').filter(Boolean).map((l) => JSON.parse(l));
/** Every program that ran there, with its number: the bridge, what it started, and what that started. */
const startedIn = (log) => [...new Map(readLog(log).flatMap((e) => (e.did === 'runs' ? [[e.child, e.program]] : e.did === 'begin' ? [[e.pid, e.argv.join(' ')]] : [])).map(([pid, program]) => [pid, { pid, program }])).values()];
export const filesUnder = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? filesUnder(path.join(dir, d.name)) : d.isFile() ? [path.join(dir, d.name)] : [])) : []);

/** A stand-in for LM Studio, which also answers as OpenAI does: give its address as OPENAI_BASE_URL. */
export async function fakeModel(answer = 'Four.', { names = ['made-up/model'], keep = true, forms = null } = {}) {
  const m = { asked: [], refused: [], seen: [], answer, forms, got: (mark) => marksIn(JSON.stringify([m.asked, m.refused]), [mark]).length > 0 };
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    m.seen.push(`${req.method} ${req.url}`);
    if (!keep) res.shouldKeepAlive = false;          // every answer ends its connection: once closed, the next one is refused
    const json = (status, o) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/api/v1/models') return json(200, { models: names.map((key) => ({ type: 'llm', key, loaded_instances: [{ id: key }] })) });
    if (req.method === 'GET' && /^\/v1\/models/.test(req.url)) return json(200, { object: 'list', data: names.map((id) => ({ id, object: 'model' })) });
    if (req.method !== 'POST') return json(404, { error: 'not found' });
    const asked = JSON.parse(body || '{}'), form = Boolean(asked.response_format);
    if (form && !m.forms) { m.refused.push(asked); return json(400, { error: 'This server does not know response_format.' }); }
    m.asked.push(asked);
    const last = asked.messages?.at(-1)?.content, question = typeof last === 'string' ? last : JSON.stringify(last ?? '');
    const answered = form ? await m.forms(question, asked) : typeof m.answer === 'function' ? await m.answer(question, asked) : m.answer;
    if (answered?.status) return json(answered.status, { error: 'refused' });
    const content = form ? JSON.stringify(answered) : String(answered);
    if (!asked.stream) return json(200, { choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }] });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.end(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\ndata: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
  });
  server.keepAliveTimeout = 120000;                   // as the real services: after Node's own 5 s, a bridge that a busy machine held up asks on a connection just closed
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  m.port = server.address().port; m.address = `http://127.0.0.1:${m.port}`; m.url = `${m.address}/v1`;
  m.close = () => { server.closeAllConnections(); server.close(); };
  return m;
}
/** A second of sound with something said in its second half. */
export function sound(samples = 16000) { const pcm = Buffer.alloc(samples * 2); for (let i = samples >> 1; i < samples; i++) pcm.writeInt16LE(Math.round(9000 * Math.sin(i / 6)), i * 2); return pcm; }
/** The settings with which ChatGPT answers, played by a stand-in from fakeModel(). */
export const cloud = (model) => ({ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up-key-0123456789', OPENAI_BASE_URL: model.url, LLM_MODEL: 'made-up/model' });

const running = new WeakMap();                                              // a check -> the bridges it started
export async function watched(t, { marks = [], env = {}, answer, forms, heard = 'what comes after three', before, program = 'server.mjs', dir: mine, port: given, names } = {}) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'watched-'))), dir = mine ?? path.join(root, 'data'), at = (n) => path.join(root, n);
  for (const d of [dir, at('home'), at('tmp')]) fs.mkdirSync(d, { recursive: true });
  const log = at('watched.jsonl'), model = await fakeModel(answer, { forms, names }), port = given ?? await freePort();
  const stt = at('stt.mjs'); fs.writeFileSync(stt, `console.log(${JSON.stringify(heard)});\n`);
  let out = '', child;
  // two of them can share a folder (a restart): on Windows it cannot be cleared while the other one still runs in it
  const both = running.get(t) ?? []; running.set(t, both);
  t.after(async () => { await Promise.all(both.map((c) => stopped(c))); model.close(); await cleared(root, { programs: startedIn(log) }); });
  await before?.(dir);
  child = spawn(process.execPath, [path.join(bridge, program)], { cwd: dir, env: cleanEnv({
    HOME: at('home'), USERPROFILE: at('home'), APPDATA: at('home'), LOCALAPPDATA: at('home'), XDG_CONFIG_HOME: undefined, XDG_DATA_HOME: undefined, TMPDIR: at('tmp'), TEMP: at('tmp'), TMP: at('tmp'),
    DATA_DIR: dir, HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: KEY, LLM_URL: model.url, START_LM_STUDIO: '0', OPEN_BROWSER: '0',
    STT_CMD: `"${process.execPath}" "${stt}"`, ...watchEnv(log, marks), ...env,
  }) });
  both.push(child);
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
  // agent: false gives each request a connection of its own: one kept from before may just have been closed by the bridge, after a pause
  const send = (method, route, body, { from = 'phone', headers = {} } = {}) => new Promise((resolve, reject) => {
    const r = http.request({ agent: false, host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { Host: `${from === 'phone' ? '192.168.1.20' : 'localhost'}:${port}`, ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c)).on('end', () => { const text = Buffer.concat(parts).toString(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ } resolve({ status: res.statusCode, headers: res.headers, text, json }); });
    });
    r.on('error', reject).end(body === undefined || typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  });
  const events = (...did) => readLog(log).filter((e) => did.includes(e.did)), short = (file) => path.relative(dir, file).replaceAll('\\', '/');
  const same = (file, allowed) => {                                        // "kept/talks/.a.txt.12.tmp" is "kept/talks/a.txt" on its way
    const f = short(file), name = f.replace(/(^|\/)\.(?=[^/]+$)/, '$1');
    return allowed.some((a) => (a.endsWith('/') ? f.startsWith(a) : [f, name].some((n) => n === a || n.startsWith(`${a}.`))));
  };
  const w = {
    dir, root, port, model, child, printed: () => out,
    get: (route, how) => send('GET', route, undefined, how), post: (route, body = {}, how = {}) => send('POST', route, body, how),
    ask: (text, how = {}) => send('POST', `ask-text${how.query ? `?${how.query}` : ''}`, { text }, how).then((r) => r.json ?? r.text),
    listen: (how = {}) => send('POST', `ask-audio${how.query ? `?${how.query}` : ''}`, sound(), how).then((r) => r.json ?? r.text),
    connections: () => events('connect', 'lookup', 'udp', 'pipe'), writes: () => events('write'), programs: () => events('start'),
    files(mark) {
      for (let again = 50; ; again--) {                                    // a file that got its real name in between: look at all of them once more
        try { return filesUnder(root).filter((f) => f !== log && f !== stt && marksIn(fs.readFileSync(f), [mark]).length).map(short); }
        catch (e) { if (e.code !== 'ENOENT' || !again) throw e; }
      }
    },
    stop: () => stopped(child),
    stays(mark, { in: allowed = [], also = [], model: maySee = true } = {}) {
      assert.ok(marks.includes(mark), `"${mark}" has to be named in marks when the bridge is started, or nobody looks for it`);
      const ports = [model.port, ...also.map((a) => (typeof a === 'number' ? a : Number(new URL(a).port)))];
      const seen = [
        ...w.connections().filter((c) => c.outside || (c.did === 'connect' && !ports.includes(c.port))).map((c) => `${c.did} to ${c.host}${c.port ? `:${c.port}` : ''}`),
        ...(marksIn(out, [mark]).length ? [`printed: ${out.split('\n').find((l) => marksIn(l, [mark]).length) ?? 'over several lines'}`] : []),
        ...[...w.writes().filter((e) => e.marks.includes(mark)).map((e) => e.file), ...w.files(mark).map((f) => path.join(dir, f))].filter((f) => !same(f, allowed)).map((f) => `written to ${short(f)}`),
        ...w.programs().filter((p) => p.marks.includes(mark)).map((p) => `given to a program: ${p.program}`),
        ...(!maySee && model.got(mark) ? ['asked of the model'] : []),
      ];
      assert.deepEqual([...new Set(seen)], [], `"${mark}", or a connection nobody named, was seen where it does not belong`);
    },
  };
  for (const end = Date.now() + 60000; ;) {
    if (child.exitCode !== null || Date.now() > end) throw new Error(`The bridge did not start:\n${out}`);
    try { if ((await send('GET', 'health', undefined, { from: 'computer' })).status === 200) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 50));
  }
  return w;
}
/** One bridge for several checks of a file: see above. Gives the function that hands it out; the first check that asks starts it.
 *  Call it above the first check, and let no await stand between the checks of the file: Node.js takes the file for done as soon as no
 *  check it knows of is left, ends what is shared, and a bridge started after that would run on for ever. */
export function shared(how = {}) {
  const ends = []; let one = null, over = false;
  after(async () => { over = true; for (const end of ends) await end(); });
  return async () => {
    assert.ok(!over, 'The checks of this file were taken for done: an await stands between them. Put it above the first check.');
    const w = await (one ??= watched({ after: (end) => ends.push(end) }, how));
    assert.equal((await w.post('reset')).status, 200, 'a new conversation');
    w.model.asked.length = 0; w.model.refused.length = 0; w.model.answer = how.answer ?? 'Four.'; w.model.forms = how.forms ?? null;
    return w;
  };
}
