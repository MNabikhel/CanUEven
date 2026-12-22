// node run.mjs <round folder> <id>: the wish through the real bridge/builder; the "service" gives back what a helper wrote.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const [round, id] = process.argv.slice(2), dir = path.resolve(round), cfg = JSON.parse(fs.readFileSync(path.join(dir, 'round.json'), 'utf8'));
const B = cfg.bridge, load = (f) => import(path.join(B, f));
const { makeMaker } = await load('builder/maker.mjs'), { checkApp } = await load('builder/check.mjs'), { makeBuilder } = await load('builder/model.mjs');
const { makeGlassStore } = await load('glassapps/store.mjs'), { makeRunner } = await load('glassapps/runner.mjs'), { makeConnectors } = await load('connectors/index.mjs'), { wishFor } = await load('builder/wish.mjs');
const w = cfg.wishes.find((x) => x.id === id), at = path.join(dir, id); fs.mkdirSync(at, { recursive: true });
const conn = makeConnectors(path.join(at, 'kept')); fs.mkdirSync(path.join(at, 'kept'), { recursive: true });
if (w.sample && !conn.list().length) await conn.addExample();
const file = (n) => path.join(at, n), out = (o) => { fs.writeFileSync(file('result.json'), JSON.stringify(o, null, 1)); };
let n = 0, waiting = null;
const server = http.createServer(async (req, res) => {
  let raw = ''; for await (const c of req) raw += c; const body = raw ? JSON.parse(raw) : null;
  if (!body?.messages) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ id: 'made-up-model', type: 'model', display_name: 'x', created_at: '2026-01-01T00:00:00Z' })); }
  const k = n++, sys = typeof body.system === 'string' ? body.system : (body.system ?? []).map((b) => b.text).join('\n'), last = body.messages.at(-1).content, said = typeof last === 'string' ? last : last.map((b) => b.text).join('\n');
  if (k === 0) fs.writeFileSync(file('prompt-0.txt'), `${sys}\n\n======== THE REQUEST ========\n\n${said}\n`); else fs.writeFileSync(file(`prompt-${k}.txt`), said);
  if (!fs.existsSync(file(`answer-${k}.txt`))) { waiting({ k }); return; }
  const text = fs.readFileSync(file(`answer-${k}.txt`), 'utf8');
  res.setHeader('Content-Type', 'text/event-stream'); const ev = (o) => res.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
  ev({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 5000, output_tokens: 1 } } });
  ev({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }); ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }); ev({ type: 'content_block_stop', index: 0 });
  ev({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 4000 } }); ev({ type: 'message_stop' }); res.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${server.address().port}`;
const env = { BUILD_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'made-up', ANTHROPIC_BASE_URL: url, LLM_URL: 'http://127.0.0.1:1/v1' };
fs.rmSync(path.join(at, 'apps'), { recursive: true, force: true });
const store = makeGlassStore(path.join(at, 'apps'), { included: path.join(at, 'none') }), runner = makeRunner({ store, connectors: async () => conn });
const trials = [];
const check = async (o) => {
  const f = file(`check-${crypto.createHash('sha1').update(JSON.stringify([o.code, o.about, o.draws])).digest('hex').slice(0, 12)}.json`);
  const r = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : await checkApp(o); fs.writeFileSync(f, JSON.stringify(r)); trials.push({ problems: r.problems, broken: r.broken }); return r;
};
const connected = async () => { const there = []; for (const c of conn.list()) there.push({ id: c.id, name: c.name, tools: (await conn.tools(c.id)).filter((t) => t.on) }); return there; };
const local = { cloud: false, ask: async () => { throw new Error('no'); } };
const small = { cloud: false, ask: async ({ system, history }) => { const k = n++, said = history.at(-1).content; if (k === 0) fs.writeFileSync(file('prompt-0.txt'), `${system}\n\n======== THE REQUEST ========\n\n${said}\n`); else fs.writeFileSync(file(`prompt-${k}.txt`), said);
  if (!fs.existsSync(file(`answer-${k}.txt`))) { waiting({ k }); return new Promise(() => {}); } return { model: 'small', message: { content: fs.readFileSync(file(`answer-${k}.txt`), 'utf8') } }; } };
const maker = makeMaker({ store, runner, builder: () => (cfg.small ? { provider: small, service: 'lmstudio', local: small } : makeBuilder(env, local)), inTurn: (f) => f(), connected, check });
const said = wishFor(w.say), wish = said?.wish ?? w.say; const rec = { id, say: w.say, wish, routed: said?.where ?? null };
let job; try { job = maker.begin(wish, { lang: w.lang ?? 'en' }); } catch (e) { out({ ...rec, state: 'refused', why: e.message, by: 'code' }); console.log(`FINISHED (the program itself refused: ${e.message})`); process.exit(0); }
const pending = new Promise((r) => { waiting = r; }); let question = '';
const over = (async () => { for (;;) { const v = maker.news(job.id); if (v.state === 'asking') { question = v.question; maker.answer(job.id, w.answer ?? ''); } else if (v.state !== 'building') return v; await new Promise((r) => setTimeout(r, 20)); } })();
const got = await Promise.race([pending, over]);
if (got.k !== undefined) {
  console.log(got.k ? `The service got your answer ${got.k - 1}. NEXT MESSAGE for you (answer it completely in ${file(`answer-${got.k}.txt`)}, then run this command again):\n\n${fs.readFileSync(file(`prompt-${got.k}.txt`), 'utf8')}` : `The request is in ${file('prompt-0.txt')}`);
  process.exit(0);
}
let r = { ...rec, state: got.state, why: got.why ?? '', cannot: got.cannot ?? false, note: got.note ?? '', question, tries: n, trials };
if (got.state === 'ready') {
  const a = store.get(job.id), code = store.code(job.id); fs.writeFileSync(file('app.js'), code); r = { ...r, name: a.name, about: a.about, uses: a.uses, chars: code.length };
  // the real runner, in real time: it opens, takes a tap, and closes
  try {
    const ctx = { cfg: {}, encrypted: true, script: async (t) => t, hears: async () => '', write: async () => 'Fine.' };
    const o = await runner.open(job.id, { lang: w.lang ?? 'en', ctx }), v = o.view; r.live = { opens: v.lines, picture: Boolean(v.picture), asks: v.asks };
    await new Promise((x) => setTimeout(x, 1200)); const v2 = await runner.look(v.id, -1, ctx), v3 = await runner.touch(v.id, { what: 'tap', n: v2.n, seen: 1500 }, ctx); r.live.afterTap = v3.lines; r.live.fault = runner.fault(job.id)?.message ?? '';
  } catch (e) { r.live = { ...r.live, error: e.message }; }
}
out(r); console.log(`FINISHED: ${r.state}${r.why ? ` (${r.why})` : ''}`); runner.end(); process.exit(0);
