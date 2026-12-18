// The two start files people double-click. Neither runs here as it would for a person (no
// Windows, no Mac): they are read as text, and the Mac file is also run with stand-ins.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
// The bash that mac-start.command's first line names, where this computer has it. On a Mac
// that is macOS's own bash 3.2, also when a newer bash comes first on the PATH.
const bash = fs.existsSync('/bin/bash') ? '/bin/bash' : 'bash';

test('Windows: a Node.js that is still too old after a failed fetch stops the start before the app parts are downloaded', () => {
  const lines = read('windows-start.bat').split(/\r?\n/);
  const gates = lines.map((l, i) => [l.match(/^call node -e "([^"]+)" >nul 2>nul$/)?.[1], i]).filter(([g]) => g);
  const install = lines.findIndex((l) => /\bnpm install\b/.test(l));
  assert.ok(install > 0, 'the file still downloads the app parts');
  assert.ok(!lines.some((l) => /^call node --version\b/.test(l)), 'any Node.js at all is no longer enough to go on');
  assert.equal(gates.length, 2, 'the version is checked before and again after the fetch');
  assert.equal(gates[0][0], gates[1][0], 'both checks ask for the same version');
  const fetch = lines.findIndex((l) => /nodejs\.org\/dist/.test(l));
  assert.ok(gates[0][1] < fetch && fetch < gates[1][1] && gates[1][1] < install, 'the second check comes after the fetch and before the download of the app parts');
  assert.match(lines[gates[1][1] + 1], /^if errorlevel 1 \($/, 'a failed second check stops the start');

  // The check itself: run its expression against made-up Node.js versions.
  const passes = (version) => {
    let code;
    new Function('process', gates[0][0])({ versions: { node: version }, exit: (c) => { code = c; } });
    return code === 0;
  };
  for (const v of ['18.20.4', '20.16.0', '14.0.0']) assert.equal(passes(v), false, `${v} is too old`);
  for (const v of ['20.17.0', '20.18.1', '22.24.0', '24.0.0']) assert.equal(passes(v), true, `${v} is new enough`);
});

// Some values are written into both start files by hand. update.mjs reads DEPS from the Mac
// file only, and the marker it writes (.local/deps-N) is trusted by the Windows file too, so
// a value raised in one file and not the other makes one of them skip or repeat a download.
test('Both start files ask for the same Node.js version and the same app parts, with well-formed checksums', () => {
  const mac = read('mac-start.command');
  const bat = read('windows-start.bat');
  const macNode = mac.match(/^NODE_VERSION=(v\d+\.\d+\.\d+)$/m)?.[1];
  const batNode = bat.match(/^set "NODE_VERSION=(v\d+\.\d+\.\d+)"\r?$/m)?.[1];
  assert.ok(macNode, 'the Mac file names a Node.js version');
  assert.equal(batNode, macNode, 'the Windows file names the same Node.js version');
  const macDeps = mac.match(/^DEPS=(\d+)/m)?.[1];
  const batDeps = bat.match(/^set "DEPS=(\d+)"\r?$/m)?.[1];
  assert.ok(macDeps, 'the Mac file holds DEPS in the form update.mjs reads');
  assert.equal(batDeps, macDeps, 'the Windows file holds the same DEPS');
  assert.match(read('bridge/update.mjs'), /match\(\/\^DEPS=\(\\d\+\)\/m\)/, 'update.mjs still reads DEPS this way');

  const macSums = [...mac.matchAll(/\bsum=(\S+?)\s*;;/g)].map((m) => m[1]);
  const batSums = [...bat.matchAll(/^.*set "NODE_SUM=([^"]*)"\r?$/gm)].map((m) => m[1]);
  const macFiles = [...mac.matchAll(/\bfile="node-\$NODE_VERSION-[^"]+"/g)].length;
  const batFiles = [...bat.matchAll(/^.*set "NODE_DIR=node-%NODE_VERSION%-[^"]+"\r?$/gm)].length;
  assert.ok(macFiles >= 2 && batFiles >= 2, 'both files still name their Node.js downloads');
  assert.equal(macSums.length, macFiles, 'the Mac file has a checksum for each of its downloads');
  assert.equal(batSums.length, batFiles, 'the Windows file has a checksum for each of its downloads');
  for (const s of [...macSums, ...batSums]) assert.match(s, /^[0-9a-f]{64}$/, 'a checksum is 64 lowercase hex characters');
  for (const f of ['darwin-arm64', 'darwin-x64']) assert.ok(mac.includes(`node-$NODE_VERSION-${f}.tar.gz`), `the Mac file fetches ${f}`);
  for (const f of ['win-x64', 'win-arm64']) assert.ok(bat.includes(`node-%NODE_VERSION%-${f}`), `the Windows file fetches ${f}`);
});

// The oldest Node.js the app runs on is written by hand in package.json, both start files,
// start.mjs, launch.mjs and README.md. A start file that lets an older one through starts an
// app that then stops; one that asks for more fetches a private copy nobody needed.
test('The oldest Node.js the app accepts is the same in package.json, both start files, both launchers and README.md', () => {
  const [, a, b] = JSON.parse(read('bridge/package.json')).engines.node.match(/^>=(\d+)\.(\d+)$/) ?? [];
  assert.ok(a, 'bridge/package.json "engines" names the oldest Node.js as ">=MAJOR.MINOR"');
  const gate = `a>${a}||(a===${a}&&b>=${b})`;
  assert.ok(read('mac-start.command').includes(gate), `mac-start.command must ask for Node.js ${a}.${b} or newer (${gate}), as bridge/package.json does`);
  assert.equal(read('windows-start.bat').split(gate).length - 1, 2, `both checks in windows-start.bat must ask for Node.js ${a}.${b} or newer (${gate}), as bridge/package.json does`);
  // Compare the numbers only: the wording of the messages may change.
  const version = new RegExp(`\\b${a}\\.${b}\\b`);
  for (const file of ['bridge/start.mjs', 'bridge/app/launch.mjs']) {
    const text = read(file);
    assert.ok(text.includes(`major < ${a} || (major === ${a} && minor < ${b})`), `${file} must stop below Node.js ${a}.${b}, as bridge/package.json says`);
    assert.match(text, version, `${file} must name Node.js ${a}.${b} in its message`);
  }
  // Only "Node.js X.Y or newer" names the oldest one; README.md may name other versions too.
  const readme = [...read('README.md').matchAll(/Node\.js (\d+(?:\.\d+)+) or newer/g)].map((m) => m[1]);
  assert.ok(readme.length > 0, 'README.md names the oldest Node.js as "Node.js MAJOR.MINOR or newer"');
  for (const v of readme) assert.equal(v, `${a}.${b}`, `README.md must say Node.js ${a}.${b}, as bridge/package.json does`);
});

// GitHub runs these checks for every pull request, as .github/workflows/checks.yml tells it.
// That file keeps promises a later change could quietly break: a run can only read the
// repository and is handed no key or secret of the owner's (GitHub lends each run a pass of
// its own, and the file limits that pass to reading), the steps it borrows are GitHub's own
// and named by a commit id (a tag can be moved to other code, an id cannot), draft pull
// requests are not left out, a check that fails fails the run, and the Node.js versions it
// tries follow the start files and package.json. The file is read here line by line, not the
// way GitHub reads it, so it also has to stay plainly written: see the first two checks.
test('The checks on GitHub can only read the repository, are handed none of the owner\'s keys, and try the start files\' Node.js on Linux, Windows and macOS', () => {
  const raw = read('.github/workflows/checks.yml');
  // Comment lines and empty lines are left out: a comment may name what the file must not do.
  const lines = raw.split(/\r?\n/).filter((l) => l.trim() && !/^\s*#/.test(l));
  const text = lines.join('\n');
  // The lines under a heading: those that stand further right than it, up to the next that does not.
  const under = (heading) => {
    const at = lines.indexOf(heading), left = heading.search(/\S/);
    assert.ok(at >= 0, `the file has the line "${heading.trim()}"`);
    const rest = lines.slice(at + 1), stop = rest.findIndex((l) => l.search(/\S/) <= left);
    return rest.slice(0, stop < 0 ? rest.length : stop);
  };

  assert.doesNotMatch(raw, /\\/, 'no "\\" anywhere: inside quotes it could spell a word this check looks for without showing it');
  assert.doesNotMatch(text, /^\s*(- )?["'][^"'\n]*["']\s*:|^\s*(- )?[\w-]+[ \t]+:/m, 'every name stands plainly before its colon, not in quotes and with no space between');

  assert.deepEqual(under('permissions:'), ['  contents: read'], 'the one permission, for every run, is to read the repository');
  assert.equal(lines.filter((l) => /permissions/.test(l)).length, 1, 'no run gives itself other permissions');
  assert.doesNotMatch(text, /secret|token/i, 'no secret and no sign-in is named');
  // What GitHub fills in, also on a comment line inside a script: only these.
  const filledIn = ['github.event.pull_request.number || github.run_id', 'matrix.system', 'matrix.called', 'matrix.machine', 'matrix.node', 'always()', 'needs.checks.result'];
  for (const [, asked] of raw.matchAll(/\$\{\{([^]*?)\}\}/g)) assert.ok(filledIn.includes(asked.trim()), `"\${{ ${asked.trim()} }}" is not among the values this file may ask GitHub for`);
  assert.ok(lines.some((l) => l.trim() === 'persist-credentials: false'), 'the pass GitHub lends the run is not left in the folder');

  const when = under('on:');
  assert.equal(when.length, 5, 'the runs start for three reasons, and only one branch is named');
  assert.deepEqual([when[0], when[1], when[2], when[4]], ['  pull_request:', '  push:', '    branches:', '  workflow_dispatch:'],
    'for every pull request (nothing under it narrows that down, so a draft one too), for a push, and by hand: nothing else, and nothing that would hand a run more than reading');
  assert.match(when[3], /^      - \S+$/, 'a push starts a run on one branch only');
  assert.doesNotMatch(text, /draft/i, 'a draft pull request is not left out further down either');

  const borrowed = lines.filter((l) => /uses/.test(l));
  assert.equal(borrowed.length, 2, 'two steps are borrowed: the one that gets the code and the one that gets Node.js');
  for (const step of borrowed) assert.match(step, /^\s+uses: actions\/[\w.-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/, `"${step.trim()}" must be one of GitHub's own steps, named by its full commit id, with the version beside it`);
  assert.doesNotMatch(text, /^\s+(container|services):|docker:/m, 'and no other program is fetched to run the checks in');

  assert.deepEqual(lines.filter((l) => /^\s+run:/.test(l)).map((l) => l.trim()), ['run: npm ci', 'run: npm test', 'run: |'],
    'the commands are "npm ci", "npm test" and the few lines that say whether every run passed');
  assert.doesNotMatch(text, /continue-on-error/, 'a step that fails is not passed over');
  const summing = under('        run: |').map((l) => l.trim());
  for (const line of summing) assert.match(line, /^(if \[ "\$RESULT" != "success" \]; then|echo "[^"$`]*"|exit 1|fi)$/, `the lines that sum up only compare, say and stop: "${line}"`);
  assert.ok(summing.indexOf('exit 1') > summing.indexOf('if [ "$RESULT" != "success" ]; then') && summing.indexOf('if [ "$RESULT" != "success" ]; then') >= 0, 'and they stop with an error unless every run passed');

  const fetched = read('mac-start.command').match(/^NODE_VERSION=v(\d+\.\d+\.\d+)$/m)[1];
  const oldest = `${JSON.parse(read('bridge/package.json')).engines.node.match(/^>=(\d+\.\d+)$/)[1]}.0`;
  const tries = (machine, node) => lines.some((l) => l.includes(`machine: ${machine},`) && l.includes(`node: '${node}',`));
  for (const machine of ['ubuntu-latest', 'windows-latest', 'macos-latest']) {
    assert.ok(tries(machine, fetched), `${machine} must try Node.js ${fetched}, which the start files fetch`);
    assert.ok(tries(machine, 'lts/*'), `${machine} must try the newest long-term Node.js, which README.md tells people to install`);
  }
  assert.ok(tries('ubuntu-latest', oldest), `Node.js ${oldest}, the oldest that bridge/package.json accepts, must be tried`);
});

// The start files download the app parts again only when DEPS is raised, so a change to the
// parts in package-lock.json without a raised DEPS never reaches a computer that already has
// parts. The fingerprint leaves out the app's own version, as partsNeeded in update.mjs does,
// so raising the version alone changes nothing here.
const PARTS = { deps: '3', lock: 'b4786666fd8db39e4cb67d4a969ace508bdfd8adb4da84046c5ab6e861c682bc' };
test('A change to the app parts in package-lock.json comes with a raised DEPS', () => {
  const deps = read('mac-start.command').match(/^DEPS=(\d+)/m)?.[1];
  const lock = JSON.parse(read('bridge/package-lock.json'));
  delete lock.version;
  if (lock.packages?.['']) delete lock.packages[''].version;
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify(lock)).digest('hex');
  const fix = `raise DEPS in mac-start.command and windows-start.bat, then put the new DEPS and this fingerprint (${fingerprint}) in PARTS in test/start-files.test.mjs`;
  assert.equal(fingerprint, PARTS.lock, `The parts in package-lock.json changed: ${fix}.`);
  assert.equal(deps, PARTS.deps, `DEPS changed in the start files but PARTS in test/start-files.test.mjs did not: ${fix}.`);
});

test('Windows start file: Windows line ends, and no folder or PATH value inside a ( ) block', () => {
  const raw = fs.readFileSync(path.join(root, 'windows-start.bat'), 'latin1');
  assert.ok(!/(^|[^\r])\n/.test(raw), 'every line ends in CRLF (cmd.exe misreads labels and blocks in a file with bare LF)');
  // cmd.exe expands %...% in a whole ( ) block before running it, so a ")" in the folder
  // name or in PATH closes the block early and the rest of it runs as garbage.
  let depth = 0;
  raw.split('\r\n').forEach((line, i) => {
    const t = line.trim();
    if (t.startsWith(')')) depth--; // ")" alone, or ") else ("
    if (depth > 0) assert.ok(!/%CD%|%~dp0|%PATH%/i.test(line), `line ${i + 1} uses %CD%, %~dp0 or %PATH% inside a block: ${t}`);
    if (t.endsWith('(')) depth++;
  });
  assert.equal(depth, 0, 'every block that opens also closes');
});

// macOS runs this file with its own bash 3.2 and BSD tools, not the bash 5 and GNU tools here,
// so a line that works in the run below can still stop every start on a Mac. These are the
// forms that do that; comment lines are left alone.
const notOnMac = [
  [/\bmapfile\b|\breadarray\b/, 'mapfile/readarray (bash 4)'],
  [/\bdeclare\s+-A\b/, 'declare -A (bash 4)'],
  [/\$\{[^}]*(,,|\^\^)[^}]*\}/, '${var,,} or ${var^^} (bash 4)'],
  [/&>>|\|&/, '&>> or |& (bash 4)'],
  [/\bcoproc\b/, 'coproc (bash 4)'],
  [/\bshopt\s+-s\s+globstar\b/, 'shopt -s globstar (bash 4)'],
  [/\breadlink\s+-f\b/, 'readlink -f (GNU)'],
  [/\bsed\s+-i\b/, 'sed -i (differs between GNU and BSD)'],
  [/\bgrep\s+-P\b/, 'grep -P (GNU)'],
  [/\bdate\s+-d\b/, 'date -d (GNU)'],
  [/\bstat\s+-c\b/, 'stat -c (GNU)'],
];
const macProblems = (text) => text.split('\n').flatMap((line, i) => /^\s*#/.test(line) ? []
  : notOnMac.filter(([re]) => re.test(line)).map(([, what]) => `line ${i + 1} uses ${what}: ${line.trim()}`));

test('Mac start file: a bash script that macOS\'s own bash 3.2 and BSD tools can run', () => {
  const file = path.join(root, 'mac-start.command');
  const mac = read('mac-start.command');
  assert.ok(mac.startsWith('#!/bin/bash\n'), 'the first line is #!/bin/bash');
  assert.deepEqual(macProblems(mac), [], 'mac-start.command must not use what macOS\'s bash 3.2 or BSD tools lack');
  // The list catches what it is meant to catch.
  assert.equal(macProblems('# mapfile is bash 4\necho ok\nmapfile -t x < /dev/null\n').length, 1);
  assert.match(macProblems('a=1\nb=${a,,}\n')[0], /^line 2 /);
  if (process.platform === 'win32') return;                               // no bash, and no file modes
  assert.ok(fs.statSync(file).mode & 0o100, 'mac-start.command can be run (its owner execute bit is set)');
  const syntax = spawnSync(bash, ['-n', file], { encoding: 'utf8' });
  if (syntax.error) return;                                               // no bash on this computer
  assert.equal(syntax.status, 0, `bash finds no syntax error in mac-start.command:\n${syntax.stderr}`);
});

// The Mac file is run here, by this computer's own bash and tools, through the branch of the
// file that fits this computer: a Mac's, or the Linux x64 one, which fetches Node.js the way
// the Mac branches do. Stand-ins replace curl, npm and an old Node.js, so nothing is
// downloaded. The Windows file has no cmd.exe here and is only checked as text above.
const macBranch = { 'darwin-arm64': 'Darwin-arm64', 'darwin-x64': 'Darwin-x86_64', 'linux-x64': 'Linux-x86_64' }[`${process.platform}-${process.arch}`];
const canRunMac = Boolean(macBranch) && spawnSync(bash, ['--version']).status === 0;
test(canRunMac
  ? 'Mac start file run with stand-ins (Windows file only checked as text): fetches once, fetches again after a broken or wrong download, stops when offline'
  : 'Mac start file run with stand-ins: only on a Mac or on Linux x64, with bash', { skip: !canRunMac }, async () => {
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), 'canueven-start-'));
  try {
    // A folder name with a space, brackets, an accent, an ampersand, a quote and a "!".
    const dir = path.join(tmp, "José (Work) & it's !x");
    const bridge = path.join(dir, 'bridge');
    const stubs = path.join(tmp, 'stubs');
    const log = path.join(tmp, 'log');
    fs.mkdirSync(path.join(bridge, 'app'), { recursive: true });
    fs.mkdirSync(stubs);
    fs.writeFileSync(path.join(bridge, 'app', 'launch.mjs'), '');
    const sh = (name, body) => fs.writeFileSync(path.join(stubs, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });

    // The "download": a Node.js folder whose node writes down what it ran and hands over to this one.
    const mac = read('mac-start.command');
    const version = mac.match(/^NODE_VERSION=(v\S+)$/m)[1];
    const deps = mac.match(/^DEPS=(\d+)/m)[1];
    const pack = path.join(tmp, 'pack', `node-${version}-${process.platform}-${process.arch}`);
    fs.mkdirSync(path.join(pack, 'bin'), { recursive: true });
    fs.writeFileSync(path.join(pack, 'bin', 'node'),
      `#!/bin/sh\necho "node $*" >> "$STUB_LOG"\nexec '${process.execPath}' "$@"\n`, { mode: 0o755 });
    const tarball = path.join(tmp, 'node.tar.gz');
    // COPYFILE_DISABLE: a Mac's tar otherwise packs a second "._" entry beside a file that has extra attributes
    execFileSync('tar', ['-czf', tarball, '-C', path.dirname(pack), path.basename(pack)], { env: { ...process.env, COPYFILE_DISABLE: '1' } });
    const sum = crypto.createHash('sha256').update(fs.readFileSync(tarball)).digest('hex');

    // Only this computer's checksum is changed in the copy; if that line changes shape, say so.
    const ownSum = new RegExp(`^(\\s*${macBranch}\\)[^\\n]*\\bsum=)[0-9a-f]{64}`, 'gm');
    assert.equal(mac.match(ownSum)?.length, 1, `the ${macBranch} line of mac-start.command is where this check expects it`);
    fs.writeFileSync(path.join(dir, 'mac-start.command'), mac.replace(ownSum, `$1${sum}`));

    // An old Node.js comes first on the PATH, whatever this machine has.
    sh('node', 'echo "old-node $*" >> "$STUB_LOG"\n[ "$1" = --version ] && { echo v18.19.0; exit 0; }\nexit 1');
    sh('curl', [
      'echo "curl $*" >> "$STUB_LOG"',
      'out=; while [ $# -gt 0 ]; do [ "$1" = -o ] && out="$2"; shift; done',
      '[ -n "$OFFLINE" ] && exit 6',
      '[ -n "$HALF" ] && { head -c 100 "$TARBALL" > "$out"; exit 18; }',
      '[ -n "$WRONG" ] && { echo not node > "$out"; exit 0; }',
      'cp "$TARBALL" "$out"',
    ].join('\n'));
    sh('npm', 'echo "npm $*" >> "$STUB_LOG"\nmkdir -p node_modules && : > node_modules/.package-lock.json');

    const run = (extra = {}) => {
      fs.writeFileSync(log, '');
      const r = spawnSync(bash, ['mac-start.command'], {
        cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000, encoding: 'utf8',
        env: { ...process.env, PATH: `${stubs}${path.delimiter}${process.env.PATH}`, HOME: tmp, STUB_LOG: log, TARBALL: tarball, ...extra },
      });
      const lines = fs.readFileSync(log, 'utf8').split('\n');
      const count = (word) => lines.filter((l) => l.startsWith(`${word} `)).length;
      return { code: r.status, out: r.stdout + r.stderr, curl: count('curl'), npm: count('npm'),
        launched: lines.some((l) => l === 'node app/launch.mjs') };
    };
    const marker = path.join(bridge, '.local', `deps-${deps}`);

    let r = run({ OFFLINE: '1' });
    assert.equal(r.code, 1, `offline with an old Node.js stops:\n${r.out}`);
    assert.equal(r.curl, 1, 'it tried to fetch Node.js');
    assert.equal(r.npm, 0, 'it did not go on to download the app parts');
    assert.equal(r.launched, false);

    r = run({ HALF: '1' });
    assert.equal(r.code, 1, `a fetch broken off half-way stops:\n${r.out}`);
    assert.equal(r.npm, 0);
    assert.equal(fs.existsSync(path.join(bridge, '.local', 'node')), false, 'the half download was not unpacked');

    r = run({ WRONG: '1' });
    assert.equal(r.code, 1, `a download that does not match the checksum stops:\n${r.out}`);
    assert.equal(r.npm, 0);
    assert.equal(fs.existsSync(path.join(bridge, '.local', 'node')), false, 'the wrong download was not unpacked');
    assert.deepEqual(fs.readdirSync(path.join(bridge, '.local')), [], 'and it was deleted');

    r = run();
    assert.equal(r.code, 0, `the next start goes through:\n${r.out}`);
    assert.equal(r.curl, 1, 'it fetched Node.js again');
    assert.equal(r.npm, 1, 'it downloaded the app parts once');
    assert.ok(r.launched, 'it started the app with the private Node.js');
    assert.ok(fs.existsSync(marker), `it wrote .local/deps-${deps}`);

    r = run();
    assert.equal(r.code, 0, r.out);
    assert.deepEqual([r.curl, r.npm, r.launched], [0, 0, true], 'a second start downloads nothing and starts the app');

    fs.rmSync(marker);
    r = run();
    assert.equal(r.code, 0, r.out);
    assert.deepEqual([r.curl, r.npm, r.launched], [0, 1, true], 'without the marker the app parts are downloaded again');
  } finally {
    await fsp.rm(tmp, { recursive: true, force: true });
  }
});
