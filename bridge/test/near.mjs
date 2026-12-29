// Which check files fit a change: what "npm test -- --near" asks (all.mjs runs them), and what an unchanged checkout is known by.
//
// A check file fits when it shares rare words with the changed lines: a name only three check files have says much, one that
// half of them have says next to nothing. Tried on 80 earlier changes, it named two in three
// of the check files that were changed along with them (three in four with 30 instead of 20). So it is a choice, and the full
// "npm test" is still needed.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const MOST = 20;                                  // so many by their words; changed check files come on top
const words = (text) => new Set(text.match(/[\w$-]+\.(?:mjs|cjs|js|jsonl?|html|txt|md|sh|py|bat|command|yml)\b|[A-Za-z_$][\w$]{3,}|[\u4e00-\u9fff]{2,}/g) ?? []);
const named = (text) => new Set(text.match(/[\w$.-]+\.\w+(?=['"`?])/g) ?? []);     // the files a file uses: './fixtures/clock.mjs', not one a comment speaks of
const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };   // deleted, or a folder

/** The checkout the folder lies in: its top folder, and the way from there to it, and how to ask git there. */
export function checkout(dir) {
  const ask = (cwd) => (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  const [top, inside] = ask(dir)('rev-parse', '--show-toplevel', '--show-prefix').split('\n'), git = ask(top);
  return { top, inside: inside.replace(/\/$/, ''), git, names: (ask, ...args) => git(ask, '-z', ...args).split('\0').filter((f) => f && !/(^|\/)node_modules$/.test(f)) };
}

/** The commit a change is measured from: where this work left the main line of work. CLAUDE.md names that branch. */
export function baseOf({ top, git }, given) {
  const line = read(path.join(top, 'CLAUDE.md')).match(/development branch is\s+`([^`\s]+)`/)?.[1];
  for (const from of given ? [given] : [...(line ? [`origin/${line}`, line] : []), 'origin/HEAD', 'origin/main', 'main']) {
    try { return { from, commit: git('merge-base', '--end-of-options', from, 'HEAD').trim() }; } catch { /* not in this checkout, or nothing in common */ }
  }
  throw new Error(given ? `git finds no "${given}" that this work has something in common with.`
    : 'Found no commit to compare with. Say which one: npm test -- --near COMMIT (the last one before your change).');
}

/** The check files for everything that differs from the base, committed or not, new files too. `all` are the names there are. */
export function near(dir, all, given) {
  const here = checkout(dir), { git, names, top, inside: tests } = here, base = baseOf(here, given);
  const fresh = names('ls-files', '-o', '--exclude-standard'), changed = [...new Set([...names('diff', '--name-only', '--no-renames', base.commit), ...fresh])];
  const said = `Compared with ${base.commit.slice(0, 8)}, the last commit shared with ${base.from}: ${changed.length} changed ${changed.length === 1 ? 'file' : 'files'}.`;
  if (!changed.length) throw new Error(`${said}\nNothing to choose from. Name an earlier commit, for example: npm test -- --near HEAD~3`);

  const has = new Map(all.map((f) => [f, words(read(path.join(dir, f)))])), inTests = (f) => f.startsWith(`${tests}/`);
  // Always: the changed check files, and those that use something changed that lies beside them, also by way of another such file.
  const helping = names('ls-files', '-co', '--exclude-standard', '--', tests).filter((f) => !all.includes(path.posix.relative(tests, f)));
  const touched = new Set(changed.filter((f) => inTests(f) && !f.endsWith('.test.mjs')).map((f) => path.posix.basename(f))), uses = (text) => { const its = named(text); return [...touched].some((n) => its.has(n)); };
  const rest = new Map(helping.map((f) => [path.posix.basename(f), read(path.join(top, f))]));
  for (let before = -1; before !== touched.size;) { before = touched.size; for (const [n, text] of rest) if (uses(text)) touched.add(n); }
  const always = all.filter((f) => changed.includes(`${tests}/${f}`) || uses(read(path.join(dir, f))));

  // The others by the words of the changed lines (and of the line git names as the one they stand under), and by the names of the changed files, which count five times. Of a text for people only its name counts.
  const others = changed.filter((f) => !f.endsWith('.test.mjs')), lined = others.filter((f) => !f.endsWith('.md')), called = new Set(others.map((f) => path.posix.basename(f)));
  const lines = lined.length ? git('diff', '-U0', '--no-renames', base.commit, '--', ...lined).split('\n').filter((l) => /^(?:@@|[-+](?![-+]{2}))/.test(l)) : [];
  const wanted = words([...lines, ...lined.filter((f) => fresh.includes(f)).map((f) => read(path.join(top, f)))].join('\n'));
  for (const n of called) wanted.add(n);
  const parts = new Set([...called].flatMap((n) => n.replace(/\.\w+$/, '').split('-')).filter((w) => w.length > 3));
  const weight = new Map([...wanted].map((w) => [w, Math.log(all.length / all.filter((f) => has.get(f).has(w)).length) ** 2 * (called.has(w) ? 5 : 1)]));
  const score = (f) => [...has.get(f)].reduce((sum, w) => sum + (weight.get(w) ?? 0), 0) / Math.sqrt(has.get(f).size || 1) * (f.replace('.test.mjs', '').split('-').some((w) => parts.has(w)) ? 2 : 1);
  // app.test.mjs is the longest of all and shares a word with nearly everything: only for the page it is about.
  const page = changed.some((f) => /(^|\/)(app\.html|glasses\/.*)$/.test(f) && !inTests(f));
  const ranked = all.filter((f) => !always.includes(f) && (page || f !== 'app.test.mjs')).map((f) => [f, score(f)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, MOST).map(([f]) => f);

  const files = [...always, ...ranked], code = others.filter((f) => !/\.md$|^\.(claude|github)\//.test(f));
  if (!files.length && code.length) throw new Error(`${said}\nNo check file shares a word with ${code.join(', ')}. Name the check files yourself, or run them all: npm test`);
  return { files, said: `${said} Check files that changed or use something that did: ${always.length}. That fit by their words: ${ranked.length}.${files.includes('app.test.mjs') || !all.includes('app.test.mjs') ? '' : '\nLeft out: app.test.mjs. It is long; run it too (npm test -- app) if what the phone page or the glasses do has changed.'}` };
}

/** One line that is another as soon as any file git lists differs, or a new one is there, or the installed parts do; and where to keep it. */
export function fingerprint(dir) {
  const { top, git, names } = checkout(dir), sum = crypto.createHash('sha256').update(git('ls-files', '-s'));
  for (const f of names('ls-files', '-mo', '--exclude-standard')) { sum.update(`\0${f}\0`); try { sum.update(fs.readFileSync(path.join(top, f))); } catch { sum.update('gone'); } }
  return { print: sum.update(read(path.join(dir, '..', 'node_modules', '.package-lock.json'))).digest('hex'), kept: path.resolve(top, git('rev-parse', '--git-path', 'canueven-checks').trim()) };
}
