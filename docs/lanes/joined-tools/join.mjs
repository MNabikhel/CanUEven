// node join.mjs <dir> <ref>...   merges each ref in dir; settles package.json's test line, features/index.mjs (union), README/security (ours). Reports the rest.
import { execFileSync as x } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [dir, ...refs] = process.argv.slice(2), g = (...a) => x('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e9 });
const show = (n, f) => { try { return g('show', `:${n}:${f}`); } catch { return null; } };
for (const ref of refs) {
  let ok = true; try { g('merge', '--no-commit', '--no-ff', ref); } catch { ok = false; }
  const bad = g('diff', '--name-only', '--diff-filter=U').trim().split('\n').filter(Boolean), left = [];
  for (const f of bad) {
    if (f === 'README.md' || f === 'docs/security.md') { g('checkout', '--ours', f); g('add', f); continue; }
    const [b, o, t] = [1, 2, 3].map((n) => show(n, f));
    if (f === 'bridge/package.json') {
      const list = (s) => JSON.parse(s).scripts.test.split(' ').filter((w) => w.startsWith('test/')), oj = JSON.parse(o), tj = JSON.parse(t);
      const all = [...new Set([...list(o), ...list(t)])], strip = (j) => { const c = structuredClone(j); c.scripts.test = ''; return JSON.stringify(c); };
      oj.scripts.test = oj.scripts.test.split(' ').filter((w) => !w.startsWith('test/')).concat(all).join(' ');
      fs.writeFileSync(`${dir}/${f}`, JSON.stringify(oj, null, 2) + '\n'); g('add', f);
      if (strip(oj) !== strip(tj)) console.log(`   ${ref}: package.json differs beyond the test line: look`);
      continue;
    }
    if (f === 'bridge/features/index.mjs' && b) { const T = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-')); for (const [n, s] of [['o', o], ['b', b], ['t', t]]) fs.writeFileSync(`${T}/${n}`, s); const out = x('git', ['merge-file', '-p', '--union', `${T}/o`, `${T}/b`, `${T}/t`], { encoding: 'utf8' }); fs.writeFileSync(`${dir}/${f}`, out); x('node', [new URL('./order.mjs', import.meta.url).pathname, dir]); g('add', f); console.log(`   ${ref}: index.mjs joined by union: read it`); continue; }
    left.push(f);
  }
  console.log(`${ok ? 'clean   ' : left.length ? 'CONFLICT' : 'settled '} ${ref} ${left.join(' ')}`);
  if (left.length) { for (const f of left) { console.log(`--- ${f}: ${(fs.readFileSync(`${dir}/${f}`, 'utf8').match(/^<<<<<<< /gm) ?? []).length} places`); } if (process.env.STOP) break; for (const f of left) { g('checkout', process.env.TAKE ?? '--theirs', f); g('add', f); } console.log('   took', process.env.TAKE ?? '--theirs', 'to go on'); }
  try { g('commit', '-qm', `trial: ${ref}`); } catch { /* nothing new */ }
}
