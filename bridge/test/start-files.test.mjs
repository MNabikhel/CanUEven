// The start files people double-click, read as text; the Mac file is also run with a stand-in
// for its download. start-runs.test.mjs runs the one of this computer through what can go wrong.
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
  const install = lines.findIndex((l) => /^call node app\\fetch-parts\.mjs start %DEPS%$/.test(l));
  assert.ok(install > 0, 'the file still downloads the app parts');
  assert.deepEqual(lines.filter((l) => /node --version\b/.test(l)), ['call node --version >nul 2>nul && set "SEEN=1"'], 'any Node.js at all is no longer enough to go on: it only chooses the words');
  assert.equal(gates.length, 2, 'the version is checked before and again after the fetch');
  assert.equal(gates[0][0], gates[1][0], 'both checks ask for the same version');
  const fetch = lines.findIndex((l) => /nodejs\.org\/dist/.test(l));
  assert.ok(gates[0][1] < fetch && fetch < gates[1][1] && gates[1][1] < install, 'the second check comes after the fetch and before the download of the app parts');
  assert.deepEqual(lines.slice(gates[1][1] + 1, gates[1][1] + 3), ['if errorlevel 1 goto not_running', 'if not errorlevel 0 goto not_running'], 'a failed second check stops the start, also a Node.js that crashes (a negative code)');

  // The check itself: run its expression against made-up Node.js versions.
  const passes = (version) => {
    let code;
    new Function('process', gates[0][0])({ versions: { node: version }, exit: (c) => { code = c; } });
    return code === 0;
  };
  for (const v of ['18.20.4', '20.16.0', '14.0.0']) assert.equal(passes(v), false, `${v} is too old`);
  for (const v of ['20.17.0', '20.18.1', '22.24.0', '24.0.0']) assert.equal(passes(v), true, `${v} is new enough`);
});

// Without these, curl waits without end for a server that says nothing. Its code is then 28, which has its sentence.
// Two minutes and not one: a company network can hold a whole file back while it looks at it, and only then pass it on.
test('Both start files give up on a download of Node.js that stands still', () => {
  for (const [name, line] of [['mac-start.command', /\bcurl -fL .*/g], ['windows-start.bat', /^call curl .*/gm]]) {
    const calls = read(name).match(line);
    assert.equal(calls?.length, 1, name);
    assert.match(calls[0], / --connect-timeout 20 --speed-limit 1000 --speed-time 120 /, name);
  }
  // wget goes on where it stopped at each try, so a line that often drops needs more than a few
  assert.match(read('mac-start.command'), /^  wget -T 120 -t 10 -O "\$1" "\$2"$/m, 'and wget, which would try 20 times for 15 minutes each');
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
  for (const f of ['darwin-arm64', 'darwin-x64', 'linux-x64', 'linux-arm64']) assert.ok(mac.includes(`node-$NODE_VERSION-${f}.tar.gz`), `the Mac file fetches ${f}`);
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
// tries follow the start files and package.json.
//
// There are many ways of writing a line that breaks one of these and that no rule here would
// recognise: a command that goes on over a second line, a step written inside { }, a condition
// that skips a step, a shell of one's own. So the file's lines are written down here, comment
// lines and empty lines aside, and the file has to match them one for one. Whoever changes the
// file on purpose changes these lines in the same commit, where a reviewer sees both. The rules
// after that say what has to hold even then. And the file is the only one in its folder: GitHub
// runs every file there, and this check reads this one.
const CHECKS_FILE = [
  'name: Checks',
  'on:',
  '  pull_request:',
  '  push:',
  '    branches:',
  '      - main',
  '  workflow_dispatch:',
  'permissions:',
  '  contents: read',
  'concurrency:',
  '  group: checks-${{ github.event.pull_request.number || github.run_id }}',
  '  cancel-in-progress: true',
  'jobs:',
  '  checks:',
  '    name: ${{ matrix.system }}, Node.js ${{ matrix.called }}, part ${{ matrix.part }}',
  '    runs-on: ${{ matrix.machine }}',
  '    timeout-minutes: 70',
  '    strategy:',
  '      fail-fast: false',
  '      matrix:',
  '        include:',
  "          - { system: Linux,   machine: ubuntu-latest,  node: '20.17.0', called: '20.17.0 (the oldest the app accepts)', part: '1/3' }",
  "          - { system: Linux,   machine: ubuntu-latest,  node: '20.17.0', called: '20.17.0 (the oldest the app accepts)', part: '2/3' }",
  "          - { system: Linux,   machine: ubuntu-latest,  node: '20.17.0', called: '20.17.0 (the oldest the app accepts)', part: '3/3' }",
  "          - { system: Linux,   machine: ubuntu-latest,  node: '22.24.0', called: '22.24.0 (what the start files fetch)', part: '1/2', start: true }",
  "          - { system: Linux,   machine: ubuntu-latest,  node: '22.24.0', called: '22.24.0 (what the start files fetch)', part: '2/2' }",
  "          - { system: Linux,   machine: ubuntu-latest,  node: 'lts/*',   called: 'newest long-term version', part: '1/2' }",
  "          - { system: Linux,   machine: ubuntu-latest,  node: 'lts/*',   called: 'newest long-term version', part: '2/2' }",
  "          - { system: Windows, machine: windows-latest, node: '22.24.0', called: '22.24.0 (what the start files fetch)', part: '1/3', start: true }",
  "          - { system: Windows, machine: windows-latest, node: '22.24.0', called: '22.24.0 (what the start files fetch)', part: '2/3' }",
  "          - { system: Windows, machine: windows-latest, node: '22.24.0', called: '22.24.0 (what the start files fetch)', part: '3/3' }",
  "          - { system: Windows, machine: windows-latest, node: 'lts/*',   called: 'newest long-term version', part: '1/2' }",
  "          - { system: Windows, machine: windows-latest, node: 'lts/*',   called: 'newest long-term version', part: '2/2' }",
  '    steps: &steps',
  '      - &code',
  '        name: Get the code',
  '        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
  '        with:',
  '          persist-credentials: false',
  '      - name: Get Node.js',
  '        uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0',
  '        with:',
  '          node-version: ${{ matrix.node }}',
  '          check-latest: true',
  '          package-manager-cache: false',
  '      - name: Install the parts (npm ci)',
  '        working-directory: bridge',
  '        env:',
  '          ONNXRUNTIME_NODE_INSTALL: skip',
  '        run: npm ci',
  '      - name: Run the checks (npm test)',
  '        working-directory: bridge',
  '        env:',
  '          CHECKS_PART: ${{ matrix.part }}',
  '        run: npm test',
  '      - name: Use the start file (first start, cut off, twice at once, update)',
  '        if: ${{ matrix.start }}',
  '        working-directory: bridge',
  '        run: node test/real-start.mjs',
  '      - name: Live a day with the app',
  '        if: ${{ matrix.start }}',
  '        working-directory: bridge',
  '        run: node test/real-day.mjs',
  '  mac-1:',
  '    name: ${{ matrix.system }}, Node.js ${{ matrix.called }}, part ${{ matrix.part }}',
  '    runs-on: ${{ matrix.machine }}',
  '    timeout-minutes: 70',
  '    strategy:',
  '      matrix:',
  '        include:',
  "          - { system: macOS,   machine: macos-latest,   node: '22.24.0', called: '22.24.0 (what the start files fetch)', part: '1/2', start: true }",
  '    steps: *steps',
  '  mac-1-came:',
  '    name: No Mac for part 1/2? Then once more',
  "    if: ${{ !cancelled() && needs.mac-1.result == 'cancelled' }}",
  '    needs: mac-1',
  '    runs-on: ubuntu-latest',
  '    timeout-minutes: 5',
  '    env:',
  "      MAC_PART: '1/2'",
  '    steps: &came',
  '      - *code',
  '      - name: Ask GitHub whether that Mac ever came',
  '        working-directory: bridge',
  '        run: node test/mac-never-came.mjs',
  '  mac-1-again:',
  '    name: ${{ matrix.system }}, Node.js ${{ matrix.called }}, part ${{ matrix.part }}, second try',
  "    if: ${{ !cancelled() && needs.mac-1-came.result == 'success' }}",
  '    needs: mac-1-came',
  '    runs-on: ${{ matrix.machine }}',
  '    timeout-minutes: 70',
  '    strategy:',
  '      matrix:',
  '        include:',
  "          - { system: macOS,   machine: macos-latest,   node: '22.24.0', called: '22.24.0 (what the start files fetch)', part: '1/2', start: true }",
  '    steps: *steps',
  '  mac-2:',
  '    name: ${{ matrix.system }}, Node.js ${{ matrix.called }}, part ${{ matrix.part }}',
  '    runs-on: ${{ matrix.machine }}',
  '    timeout-minutes: 70',
  '    strategy:',
  '      matrix:',
  '        include:',
  "          - { system: macOS,   machine: macos-latest,   node: 'lts/*',   called: 'newest long-term version', part: '2/2' }",
  '    steps: *steps',
  '  mac-2-came:',
  '    name: No Mac for part 2/2? Then once more',
  "    if: ${{ !cancelled() && needs.mac-2.result == 'cancelled' }}",
  '    needs: mac-2',
  '    runs-on: ubuntu-latest',
  '    timeout-minutes: 5',
  '    env:',
  "      MAC_PART: '2/2'",
  '    steps: *came',
  '  mac-2-again:',
  '    name: ${{ matrix.system }}, Node.js ${{ matrix.called }}, part ${{ matrix.part }}, second try',
  "    if: ${{ !cancelled() && needs.mac-2-came.result == 'success' }}",
  '    needs: mac-2-came',
  '    runs-on: ${{ matrix.machine }}',
  '    timeout-minutes: 70',
  '    strategy:',
  '      matrix:',
  '        include:',
  "          - { system: macOS,   machine: macos-latest,   node: 'lts/*',   called: 'newest long-term version', part: '2/2' }",
  '    steps: *steps',
  '  all:',
  '    name: All checks passed',
  '    if: ${{ always() }}',
  '    needs: [checks, mac-1, mac-1-again, mac-2, mac-2-again]',
  '    runs-on: ubuntu-latest',
  '    timeout-minutes: 5',
  '    steps:',
  '      - name: Every system passed',
  '        env:',
  '          RESULT: ${{ needs.checks.result }}',
  '          MAC_1: ${{ needs.mac-1.result }} ${{ needs.mac-1-again.result }}',
  '          MAC_2: ${{ needs.mac-2.result }} ${{ needs.mac-2-again.result }}',
  '        run: |',
  '          for got in "$RESULT" "$MAC_1" "$MAC_2"; do',
  '            case "$got" in',
  '              "success" | "success skipped" | "cancelled success") ;;',
  '              *) echo "At least one of the runs above failed or was stopped. Open it to see which check."; exit 1 ;;',
  '            esac',
  '          done',
  '          echo "Every run above passed."',
];

test('The checks on GitHub can only read the repository, are handed none of the owner\'s keys, and try the start files\' Node.js on Linux, Windows and macOS', () => {
  // GitHub runs every .yml and .yaml file in this folder, with whatever that file asks for, and
  // this check reads one of them. So there is only the one.
  assert.deepEqual(fs.readdirSync(path.join(root, '.github', 'workflows')).filter((name) => /\.ya?ml$/i.test(name)), ['checks.yml'],
    'checks.yml is the only .yml or .yaml file in .github/workflows: GitHub would run another one too, and no check looks at it. Put what it should do into checks.yml');
  const raw = read('.github/workflows/checks.yml');
  // A character that is not a plain one, or a line end that is neither Unix's nor Windows', could
  // hide a line from this check that GitHub would still read.
  assert.doesNotMatch(raw, /[^\x20-\x7e\r\n]|\r(?!\n)/, 'the file is written in plain letters, digits and signs only, without tabs, and with ordinary line ends');
  // Comment lines and empty lines are left out: a comment may name what the file must not do.
  const all = raw.split(/\r?\n/).map((line, i) => ({ line: line.replace(/ +$/, ''), number: i + 1 }));
  const kept = all.filter(({ line }) => line && !/^ *#/.test(line));
  const lines = kept.map(({ line }) => line);
  const text = lines.join('\n');

  // First, line for line.
  const longest = Math.max(lines.length, CHECKS_FILE.length);
  const at = Array.from({ length: longest }, (_, i) => i).find((i) => lines[i] !== CHECKS_FILE[i]);
  const shown = (line) => (line === undefined ? '(no line: the end)' : `"${line}"`);
  if (at !== undefined) assert.fail([
    '.github/workflows/checks.yml no longer matches the lines written down for it in bridge/test/start-files.test.mjs (CHECKS_FILE).',
    `The first difference, comment lines and empty lines aside${kept[at] ? `, is at line ${kept[at].number} of the file` : ''}:`,
    `  the file has:  ${shown(lines[at])}`,
    `  written down:  ${shown(CHECKS_FILE[at])}`,
    'If the change is meant, change the written-down lines to match in the same commit, so that a reviewer sees both.',
    'The rules further down in that check still have to hold: reading only, none of the owner\'s keys, every pull request, GitHub\'s own steps by their ids, "npm ci" and "npm test".',
  ].join('\n'));
  // From "run: |" to its end the file is a script, and there GitHub has no comment lines: it hands
  // a "#" line or a line of spaces to the shell as part of the script, or cannot read the file.
  // So that part is the written-down lines and nothing else, to the letter.
  const script = CHECKS_FILE.slice(CHECKS_FILE.indexOf('        run: |'));
  const ending = raw.replace(/(\r?\n)+$/, '').split(/\r?\n/).slice(-script.length);
  assert.deepEqual(ending, script, 'from "run: |" to the end, the file is a script: no comment line, no empty line and no space at a line\'s end there. GitHub would take such a line for part of the script, or could not read the file. Put a comment above "run: |"');

  // Then the rules, which hold even when the written-down lines are changed along with the file.
  // The lines under a heading: those that stand further right than it, up to the next that does not.
  const under = (heading) => {
    const from = lines.indexOf(heading), left = heading.search(/\S/);
    assert.ok(from >= 0, `the file has the line "${heading.trim()}"`);
    const rest = lines.slice(from + 1), stop = rest.findIndex((l) => l.search(/\S/) <= left);
    return rest.slice(0, stop < 0 ? rest.length : stop);
  };

  assert.doesNotMatch(text, /\\/, 'no "\\" outside a comment: inside quotes it could spell a word these rules look for without showing it');
  assert.doesNotMatch(text, /^\s*(- )?["'][^"'\n]*["']\s*:|^\s*(- )?[\w-]+[ \t]+:/m, 'every name stands plainly before its colon, not in quotes and with no space between');
  assert.deepEqual(under('permissions:'), ['  contents: read'], 'the one permission, for every run, is to read the repository');
  assert.equal(lines.filter((l) => /permissions/i.test(l)).length, 1, 'no run gives itself other permissions');
  assert.doesNotMatch(text, /secret|token/i, 'no secret and no sign-in is named');
  // What GitHub fills in, also on a comment line inside a script: only these.
  const filledIn = ['github.event.pull_request.number || github.run_id', 'matrix.system', 'matrix.called', 'matrix.machine', 'matrix.node', 'always()', 'needs.checks.result', 'matrix.start', 'matrix.part',
    ...[1, 2].flatMap((n) => [`!cancelled() && needs.mac-${n}.result == 'cancelled'`, `!cancelled() && needs.mac-${n}-came.result == 'success'`, `needs.mac-${n}.result`, `needs.mac-${n}-again.result`])];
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

  assert.deepEqual(lines.filter((l) => /\brun:/.test(l)).map((l) => l.trim()), ['run: npm ci', 'run: npm test', 'run: node test/real-start.mjs', 'run: node test/real-day.mjs', 'run: node test/mac-never-came.mjs', 'run: |'],
    'the commands are "npm ci", "npm test", the program that uses the start file, the one that lives a day with the app, the one that asks whether a Mac ever came, and the few lines that say whether every run passed');
  assert.doesNotMatch(text, /continue-on-error|\bshell:|\bdefaults:/, 'a step that fails is not passed over, and every command runs in the shell GitHub gives it');
  assert.deepEqual(lines.filter((l) => /\bif:/.test(l)), ['        if: ${{ matrix.start }}', '        if: ${{ matrix.start }}',
    ...[1, 2].flatMap((n) => [`    if: \${{ !cancelled() && needs.mac-${n}.result == 'cancelled' }}`, `    if: \${{ !cancelled() && needs.mac-${n}-came.result == 'success' }}`]), '    if: ${{ always() }}'],
  'these have a condition: the start file step, the day with the app, the second try of each Mac and the question before it, and the job that sums up, which always runs');
  const summing = under('        run: |').map((l) => l.trim());
  for (const line of summing) assert.match(line, /^(for got in "\$RESULT" "\$MAC_1" "\$MAC_2"; do|case "\$got" in|"success" \| "success skipped" \| "cancelled success"\) ;;|\*\) echo "[^"$`]*"; exit 1 ;;|esac|done|echo "[^"$`]*")$/, `the lines that sum up only compare, say and stop: "${line}"`);
  assert.deepEqual(summing.slice(0, -1).filter((l) => /exit|echo/.test(l)).length, 1, 'and they stop with an error unless every run passed');
  assert.ok(lines.includes('    needs: [checks, mac-1, mac-1-again, mac-2, mac-2-again]'), 'and every run is waited for');
  // What they say, for every way it can end. The second try of a Mac begins only when GitHub's list says that the first never came (mac-never-came.mjs).
  if (process.platform !== 'win32') {
    const ends = ['success', 'failure', 'cancelled', 'skipped'], green = new Set(['success skipped', 'cancelled success']), program = under('        run: |').map((l) => l.slice(10)).join('\n');
    const says = (RESULT, MAC_1, MAC_2) => spawnSync('bash', ['-e', '-c', program], { env: { PATH: process.env.PATH, RESULT, MAC_1, MAC_2 } }).status;
    for (const first of ends) for (const again of ends) { const mac = `${first} ${again}`, want = green.has(mac) ? 0 : 1; assert.equal(says('success', mac, 'success skipped'), want, mac); assert.equal(says('success', 'success skipped', mac), want, mac); }
    for (const other of ends) assert.equal(says(other, 'success skipped', 'success skipped'), other === 'success' ? 0 : 1, other);
  }
  // Every run does the same steps, and the second try of a Mac is the first one over again.
  assert.deepEqual(lines.filter((l) => /[&*](steps|code|came)\b/.test(l)).map((l) => l.trim()), ['steps: &steps', '- &code', 'steps: *steps', 'steps: &came', '- *code', 'steps: *steps', 'steps: *steps', 'steps: *came', 'steps: *steps']);
  const runs = (job) => under(`  ${job}:`).filter((l) => l.startsWith('          - {'));
  for (const n of [1, 2]) { assert.equal(runs(`mac-${n}`).length, 1); assert.deepEqual(runs(`mac-${n}-again`), runs(`mac-${n}`), `the second try of Mac ${n}`); assert.match(runs(`mac-${n}`)[0], new RegExp(`part: '${n}/2'`)); assert.ok(under(`  mac-${n}-came:`).includes(`      MAC_PART: '${n}/2'`)); }

  const fetched = read('mac-start.command').match(/^NODE_VERSION=v(\d+\.\d+\.\d+)$/m)[1];
  const oldest = `${JSON.parse(read('bridge/package.json')).engines.node.match(/^>=(\d+\.\d+)$/)[1]}.0`;
  const tries = (machine, node) => lines.some((l) => l.includes(`machine: ${machine},`) && l.includes(`node: '${node}',`));
  for (const machine of ['ubuntu-latest', 'windows-latest', 'macos-latest']) {
    assert.ok(tries(machine, fetched), `${machine} must try Node.js ${fetched}, which the start files fetch`);
    assert.ok(tries(machine, 'lts/*'), `${machine} must try the newest long-term Node.js, which README.md tells people to install`);
  }
  for (const machine of ['ubuntu-latest', 'windows-latest', 'macos-latest']) assert.ok(lines.some((l) => l.includes(`machine: ${machine},`) && l.endsWith(', start: true }')), `the start file is used on ${machine}`);
  // The check files are shared out between runs (CHECKS_PART in all.mjs). A part that nobody runs would leave its files out, with everything green.
  assert.deepEqual(lines.filter((l) => l.includes('CHECKS_PART')), ['          CHECKS_PART: ${{ matrix.part }}'], 'every run is given its own part, and is given it once');
  const shares = new Map();
  for (const line of ['checks', 'mac-1', 'mac-2'].flatMap(runs)) {
    const [, run, part] = line.match(/ (machine: [\w-]+, +node: '[^']+'), .* part: '([1-9]\/[1-9])'(?:, start: true)? \}$/) ?? assert.fail(`"${line.trim()}" names no part of the check files, such as part: '1/1'`);
    // The Macs are the exception: the two share the files, each on its own version of Node.js, because GitHub seldom has more of them free.
    // What that can miss: a fault that needs a Mac and the version the other one has. checks.yml says so too.
    const what = /macos/.test(run) ? 'the Macs' : run.replace(/ +/g, ' '); shares.set(what, [...(shares.get(what) ?? []), part]);
  }
  for (const [what, parts] of shares) {
    const of = Number(parts[0].slice(2));
    assert.deepEqual(parts.sort(), Array.from({ length: of }, (_, i) => `${i + 1}/${of}`), `${what}: together its runs must have every part of the check files, each once`);
  }
  assert.ok(tries('ubuntu-latest', oldest), `Node.js ${oldest}, the oldest that bridge/package.json accepts, must be tried`);
});

// The start files download the app parts again only when DEPS is raised, so a change to the
// parts in package-lock.json without a raised DEPS never reaches a computer that already has
// parts. The fingerprint leaves out the app's own version, as partsNeeded in update.mjs does,
// so raising the version alone changes nothing here.
const PARTS = { deps: '6', lock: '4777caa54a41584dc87c03f9859daacee5557b6cecc0eb4b64f77071b81c749e' };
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

test('Linux start file: may be run, has Unix line ends, and hands over to the Mac file, where the steps are', (t) => {
  const text = read('linux-start.sh');
  assert.ok(text.startsWith('#!/bin/bash\n') && !text.includes('\r'));
  assert.match(text, /exec bash "\$folder\/mac-start\.command" "\$@"/);
  assert.match(read('.gitattributes'), /^\*\.sh +text eol=lf$/m);
  for (const [, message] of text.matchAll(/^echo "([^"]+)"/gm)) assert.ok(read('mac-start.command').includes(message), 'both say the same when they stand alone');
  const listed = spawnSync('git', ['ls-files', '-s', 'linux-start.sh', 'mac-start.command'], { cwd: root, encoding: 'utf8' });
  if (listed.status !== 0 || !listed.stdout) return t.skip('not a Git checkout');
  for (const line of listed.stdout.trim().split('\n')) assert.match(line, /^100755 /, `Git keeps that it may be run: ${line}`);
});

// The Mac file is run here, by this computer's own bash and tools, through the branch of the
// file that fits this computer: a Mac's, or the Linux x64 one, which fetches Node.js the way
// the Mac branches do. Stand-ins replace curl, npm and an old Node.js, so nothing is
// downloaded; tar and the checksum are the real ones.
const macBranch = { 'darwin-arm64': 'Darwin-arm64', 'darwin-x64': 'Darwin-x86_64', 'linux-x64': 'Linux-x86_64', 'linux-arm64': 'Linux-aarch64' }[`${process.platform}-${process.arch}`];
const canRunMac = Boolean(macBranch) && spawnSync(bash, ['--version']).status === 0;
test(canRunMac
  ? 'Mac start file run with stand-ins: fetches once, fetches again after a broken or wrong download, stops when offline'
  : 'Mac start file run with stand-ins: only on a Mac or on Linux, with bash', { skip: !canRunMac && 'this computer is neither a Mac nor Linux, or it has no bash' }, async () => {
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
    for (const f of ['app/fetch-parts.mjs', 'package.json', 'package-lock.json']) fs.copyFileSync(path.join(root, 'bridge', f), path.join(bridge, f));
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
      return { code: r.status, out: r.stdout + r.stderr, curl: count('curl'), npm: count('npm install'),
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
    fs.rmSync(path.join(bridge, 'node_modules', '.canueven-fetched'));
    r = run();
    assert.equal(r.code, 0, r.out);
    assert.deepEqual([r.curl, r.npm, r.launched], [0, 1, true], 'without the marker and the note in the parts, they are downloaded again');
  } finally {
    await fsp.rm(tmp, { recursive: true, force: true });
  }
});

// Imports are resolved before the first line runs: one that an old Node.js does not have ends the
// start with a code error, and the sentence that says to update is never reached.
test('an old Node.js reaches the sentence that says to update', () => {
  const source = fs.readFileSync(new URL('../app/launch.mjs', import.meta.url), 'utf8');
  const OLD = { 'node:child_process': ['spawn', 'spawnSync'], 'node:url': ['fileURLToPath'] };   // names that were always there
  for (const [line, names, from] of source.matchAll(/^import\s+(.*?)\s*from\s*'([^']+)';|^import\s+'[^']+';/gm)) {
    assert.ok(from?.startsWith('node:'), `a file of its own would bring imports with it: ${line}`);
    for (const name of names.match(/\{(.*)\}/)?.[1].split(',').map((n) => n.trim().split(/\s/)[0]).filter(Boolean) ?? [])
      assert.ok(OLD[from]?.includes(name), `${name} from ${from} may be missing: import the module whole`);
  }
});

// The screen words that the guide and the front pages quote on the way to the first question are the app's own.
test('What Home and the glasses are quoted as saying in README and the guide is what the app says', () => {
  const home = read('bridge/panel/setup.js'), glasses = read('bridge/glasses/voice.js') + read('bridge/glasses/day.js');
  const found = { home: 0, glasses: 0 };
  for (const name of ['README.md', 'README.zh-CN.md', 'docs/guide.md']) {
    const text = read(name).replace(/\s+/g, ' ');
    for (const [, words] of text.matchAll(/Home (?:says|shows) \*\*([^*]+)\*\*/g)) {
      found.home++;
      assert.ok(home.includes(`'${words}'`), `${name}: Home never says "${words}"`);
    }
    for (const [, english, chinese] of text.matchAll(/glasses (?:show|say)s? \*\*([^*]+)\*\*|眼镜上显示“([^”]+)”/g)) {
      found.glasses++;
      const words = english ?? chinese;
      assert.ok(glasses.includes(`'${words}'`), `${name}: the glasses never say "${words}"`);
    }
  }
  assert.ok(found.home >= 2 && found.glasses >= 3, `the quoted words were found: ${JSON.stringify(found)}`);
  // and on a first set-up it is these two, not the words of a later day
  assert.ok(read('docs/guide.md').includes('**Connect your glasses**') && read('README.md').includes('**Tap and ask**'));
});

// "HEAD.zip" arrives under a name of 40 letters and digits; the branch's own ZIP is called CanUEven-main.zip, as its folder is.
// The guide also names two earlier versions by their commit, on purpose.
test('README and the guide: the ZIP of the main branch, the Mac way as open as the Windows one, and the way for somebody who has CanUEven already', () => {
  const branch = read('.github/workflows/checks.yml').match(/^ {6}- (\S+)\r?$/m)[1];
  for (const [name, links] of [['README.md', 5], ['README.zh-CN.md', 5], ['docs/guide.md', 1]]) {
    assert.deepEqual(read(name).match(/CanUEven\/archive\/(?![0-9a-f]{40}\.)[^)"\s]+/g), Array(links).fill(`CanUEven/archive/refs/heads/${branch}.zip`), name);
  }
  for (const name of ['README.md', 'README.zh-CN.md']) {
    for (const system of ['Windows', 'Mac']) assert.match(read(name), new RegExp(`<details open>\\r?\\n<summary><b>${system}</b>`), `${name}: ${system}`);
  }
  for (const [name, words] of [['README.md', 'Already have CanUEven?'], ['README.zh-CN.md', '已经有 CanUEven？'], ['docs/guide.md', 'Already have CanUEven?']]) assert.ok(read(name).includes(words), name);
  // three places in the guide send people who have it to Step 1
  assert.match(read('docs/guide.md'), /Do not download it again, unless another part of this guide sent you here:/);
});

// docs/apps.md counts the included apps and names the ones that listen while closed. An app added later changes both.
test('docs/apps.md counts and names the included apps, and those that listen while closed, as the code has them', () => {
  const dir = path.join(root, 'bridge', 'glassapps', 'included');
  const apps = fs.readdirSync(dir).map((id) => JSON.parse(fs.readFileSync(path.join(dir, id, 'about.json'), 'utf8')));
  // features/hears.mjs gives a closed app a sentence when it may hear and has lines in "hears": every included app may
  const listen = apps.filter((a) => [...(a.hears?.en ?? []), ...(a.hears?.zh ?? [])].length).map((a) => a.name).sort();
  const doc = read('docs/apps.md'), all = String(apps.length);
  assert.equal(doc.match(/comes with (\d+) small apps/)?.[1], all, 'the first line counts the included apps');
  assert.equal(doc.match(/^## The (\d+) apps that are included/m)?.[1], all, 'the heading counts them');
  for (const m of doc.matchAll(/(\d+) of the (\d+)\b/g)) assert.equal(m[2], all, `"${m[0]}" counts them`);
  assert.deepEqual(doc.match(/^(\d+) of the (\d+) included apps also do what you say while they are closed/m)?.slice(1), [String(listen.length), all], 'how many listen while closed');
  const table = doc.split('### Say it without opening the app')[1]?.split('While you see the picture')[0] ?? '';
  assert.deepEqual([...table.matchAll(/^\| \*\*(.+?)\*\* \|/gm)].map((m) => m[1]).sort(), listen, 'the table names the apps that listen while closed');
});

test('windows-start.bat with no folder for a new Node.js: the private one that did not run is not taken for a new one', () => {
  const bat = fs.readFileSync(new URL('../../windows-start.bat', import.meta.url), 'utf8').split(/\r?\n/);
  assert.ok(bat.indexOf('if not defined NEW if defined OLD set "STUCK=1"') < bat.indexOf('if not defined NEW goto not_fetched') && bat.includes('if not defined NEW if defined OLD set "STUCK=1"'));
  assert.ok(bat.includes('if defined NEW rmdir /s /q "%NEW%" 2>nul') && !bat.includes('rmdir /s /q "%NEW%" 2>nul'));
});
