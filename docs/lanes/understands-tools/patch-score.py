# Makes lane-people's scorer use a real model. Give it a folder that holds copies of bridge/test/people-score.mjs,
# bridge/test/people-moments.json and docs/lanes/people-tools/rig.mjs (claude/lane-people), in those places:
#   python3 patch-score.py <folder>
#   REPO=<tree> REAL_LLM=http://127.0.0.1:1234/v1 node <folder>/bridge/test/people-score.mjs --people 1
import sys,re
S=sys.argv[1]
p=S+'/docs/lanes/people-tools/rig.mjs'; s=open(p).read()
# the stand-in model passes everything on to a real one when REAL_LLM is set, and keeps what was asked and said
s=s.replace("const asked = [];\n","const asked = [];\n  const real = process.env.REAL_LLM;\n",1)
s=s.replace("""      const q = JSON.parse(Buffer.concat(body).toString());
      asked.push(q);
""","""      const q = JSON.parse(Buffer.concat(body).toString());
      asked.push(q);
      if (real) {
        const rec = { form: Boolean(q.response_format), said: '', calls: '', ms: 0, first: 0, done: false }, t0 = Date.now();
        q.rec = rec;
        const off = new AbortController();
        res.on('close', () => { if (!res.writableEnded) off.abort(); });
        fetch(`${real}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...q, rec: undefined }), signal: off.signal }).then(async (r) => {
          res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/json' });
          let buf = '';
          const dec = new TextDecoder();
          for await (const piece of r.body) {
            rec.first ||= Date.now() - t0; res.write(piece); buf += dec.decode(piece, { stream: true });
          }
          res.end(); rec.ms = Date.now() - t0; rec.done = true;
          const all = buf.startsWith('data:') ? buf.split('\\n').filter((l) => l.startsWith('data: {')).map((l) => JSON.parse(l.slice(6)).choices?.[0]?.delta ?? {}) : [JSON.parse(buf).choices?.[0]?.message ?? {}];
          rec.said = all.map((d) => d.content ?? '').join('');
          rec.calls = all.flatMap((d) => d.tool_calls ?? []).map((c) => `${c.function?.name ?? ''}${c.function?.arguments ?? ''}`).join('');
        }).catch(() => { rec.done = true; res.destroy(); });
        return;
      }
""")
open(p,'w').write(s)
p=S+'/bridge/test/people-score.mjs'; s=open(p).read()
s=s.replace("const r = await startRig({ name: person });","const r = await startRig({ name: person });\n  const waitModel = async () => { for (let i = 0; i < 900 && r.asked.some((q) => q.rec && !q.rec.done); i++) await new Promise((ok) => setTimeout(ok, 200)); };")
# a real model is slow here: wait until it has finished before the screen is read
s=s.replace("""    // an answer still on its way: the person waits for it
""","""    if (process.env.REAL_LLM) { await waitModel(); await r.settle({ still: 1200, least: 1200, most: 20000 }); screen = r.screen(); }
    // an answer still on its way: the person waits for it
""")
s=s.replace("""      const why = judge(m, got);""","""      const mine = r.asked.slice(asked).map((q) => q.rec).filter(Boolean);
      // with a real model, what it answered is judged by a reader afterwards: right is null until then
      const answered = process.env.REAL_LLM && !got.tool && mine.some((x) => !x.form && x.said);
      let why = got.failed || (answered ? (m.expect.model ? 'judge' : 'left to the model') : judge(m, got));
      const secs = r.took;""")
s=s.replace("right: !why, why,\n","right: why === 'judge' ? null : !why, why, secs, model: mine.map((x) => ({ form: x.form, said: x.said, calls: x.calls, ms: x.ms, first: x.first })),\n")
open(p,'w').write(s)

# the rest of what the measuring needs
p=S+'/docs/lanes/people-tools/rig.mjs'; s=open(p).read()
s=s.replace("START_LM_STUDIO: '0', LLM_URL:","START_LM_STUDIO: '0', FORM_WAIT_MS: '90000', LLM_URL:")
open(p,'w').write(s)
p=S+'/bridge/test/people-score.mjs'; s=open(p).read()
s=s.replace("path.join(HERE, 'people-moments.json')","process.env.MOMENTS || path.join(HERE, 'people-moments.json')")
s=s.replace("let why = got.failed || (answered ?","let why = got.failed || (got.tool?.kind === 'askback' ? 'asked back: ' + got.tool.line : answered ?")
s=s.replace("    process.stderr.write(`done ${p}","    fs.writeFileSync(path.join(OUT, 'partial.json'), JSON.stringify(results));\n    process.stderr.write(`done ${p}")
open(p,'w').write(s)
