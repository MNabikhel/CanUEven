// The shortcut, for real: made by CanUEven's own code, opened the way a double-click opens it, until the app's screen
// answers. Not part of "npm test", because the start file it opens fetches the app's parts from the internet. By hand:
//
//   cd bridge && node test/real-shortcut.mjs
//
//   Windows   Windows writes CanUEven.lnk into a made-up desktop, reads it back, and starts it
//   Mac       plutil looks at CanUEven.app in a made-up home folder, and macOS opens it (in Terminal, which opens a window)
//   Linux     gio starts the entry of the app menu in a terminal; without a screen in a virtual one (gio, xvfb-run and
//             xterm are needed)
// Then the folder gets another name, with odd letters in it: the shortcut is reported as pointing elsewhere, is changed
// when asked, and starts the app again.
//
// real-start.mjs can use the same steps on its own copy: import { tryShortcut }. Everything happens in a temporary
// folder with made-up values, removed at the end; nothing is put on the real desktop, in the real Applications or menu.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import assert from 'node:assert/strict';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeShortcut, removeShortcut, shortcutState } from '../app/shortcut.mjs';
import { cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const { platform } = process, windows = platform === 'win32', mac = platform === 'darwin';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const has = (program) => spawnSync('which', [program], { stdio: 'ignore' }).status === 0;
const KEY = 'made-up-key-0123456789abcdefghijk';

const answers = (port) => new Promise((r) => { const s = net.connect(port, '127.0.0.1', () => { s.destroy(); r(true); }).once('error', () => r(false)); });
/** The programs that listen on this port: only the one the shortcut started, on a port chosen for it. */
function listening(port) {
  if (windows) return [...new Set(String(spawnSync('netstat', ['-ano', '-p', 'TCP']).stdout).split('\n').map((l) => l.trim().split(/\s+/)).filter((l) => l[1]?.endsWith(`:${port}`) && l[3] === 'LISTENING').map((l) => l[4]))];
  if (mac) return String(spawnSync('/usr/sbin/lsof', ['-nP', '-t', `-iTCP:${port}`, '-sTCP:LISTEN']).stdout).split('\n').filter(Boolean);
  const inodes = new Set(['tcp', 'tcp6'].flatMap((f) => { try { return fs.readFileSync(`/proc/net/${f}`, 'utf8').split('\n').map((l) => l.trim().split(/\s+/)).filter((l) => l[3] === '0A' && parseInt(l[1].split(':')[1], 16) === port).map((l) => `socket:[${l[9]}]`); } catch { return []; } }));
  return fs.readdirSync('/proc').filter((pid) => /^\d+$/.test(pid) && (() => { try { return fs.readdirSync(`/proc/${pid}/fd`).some((fd) => { try { return inodes.has(fs.readlinkSync(`/proc/${pid}/fd/${fd}`)); } catch { return false; } }); } catch { return false; } })());
}

/** Opens the shortcut as a person does. Answers a function that tidies up what stood around it. */
function open(file, env) {
  if (windows) { execFileSync('cmd.exe', ['/d', '/s', '/c', `"start "" "${file}""`], { env, windowsVerbatimArguments: true }); return () => {}; }
  if (mac) { execFileSync('/usr/bin/open', [file], { env }); return () => {}; }
  // gio ends at once, and the virtual screen has to outlive it
  const screen = Boolean(env.DISPLAY || env.WAYLAND_DISPLAY), line = ['sh', '-c', 'gio launch "$1" && sleep 3600', 'sh', file];
  const child = spawn(screen ? line[0] : 'xvfb-run', screen ? line.slice(1) : ['-a', ...line], { env, detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
  return () => { try { process.kill(-child.pid, 'SIGTERM'); } catch { /* gone already */ } };
}

/** Windows may name one folder in two ways (RUNNER~1 and runneradmin): the name of the file itself, which has to be there. */
const real = (file) => fs.realpathSync.native(file).toLowerCase();
/** What Windows itself reads in a shortcut: with the Explorer's own object, as WScript.Shell reads "??" for letters of another language. */
const readBack = (file) => JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
  "[Console]::OutputEncoding=[Text.Encoding]::UTF8; $s=(New-Object -ComObject Shell.Application).NameSpace([string](Split-Path -LiteralPath $env:CUE_LINK)).ParseName([string](Split-Path -LiteralPath $env:CUE_LINK -Leaf)).GetLink; ConvertTo-Json @{target=$s.Path;folder=$s.WorkingDirectory}"],
  { env: { ...Object.fromEntries(Object.entries(process.env).filter(([n]) => !/^psmodulepath$/i.test(n))), CUE_LINK: file } }).toString());

/** The steps. project: a copy of CanUEven's folder, which may be renamed. temp: a folder for the made-up desktop and home.
 *  say: writes a line. Answers where the copy is now. What could not be seen on this computer is said as NOT SEEN. */
export async function tryShortcut({ project, temp, say, minutes = 12 }) {
  const home = path.join(temp, 'shortcut-home'), desktop = path.join(home, 'Desktop'), port = await freePort();
  fs.mkdirSync(desktop, { recursive: true });
  // The Mac's "open" hands no environment on, so the port and the rest stand in the copy's own settings file.
  const settings = (at) => path.join(at, 'bridge', '.env'), before = fs.existsSync(settings(project)) ? fs.readFileSync(settings(project)) : null;
  fs.writeFileSync(settings(project), `PORT=${port}\nHOST=127.0.0.1\nBRIDGE_TOKEN=${KEY}\nOPEN_BROWSER=0\nSTART_LM_STUDIO=0\nLLM_URL=http://127.0.0.1:9/v1\n`);
  const env = cleanEnv(windows ? {} : { HOME: home, XDG_DATA_HOME: undefined });
  const computer = (at) => ({ platform, project: at, local: path.join(at, 'bridge', '.local'), system: windows ? process.env : { ...process.env, HOME: home, XDG_DATA_HOME: undefined }, ...(windows && { desktop }) });
  const file = windows ? path.join(desktop, 'CanUEven.lnk') : mac ? path.join(home, 'Applications', 'CanUEven.app') : path.join(home, '.local', 'share', 'applications', 'canueven.desktop');

  let tidy = () => {};
  async function close() {
    // The start window waits for a key when its program was ended, and holds the folder: it goes first, as when a person closes it.
    if (windows) spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "Get-CimInstance Win32_Process -Filter \"Name='cmd.exe'\" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($env:CUE_FOLDER) -and $_.CommandLine.Contains('windows-start.bat') } | ForEach-Object { taskkill /PID $_.ProcessId /T /F }"],
      { env: { ...Object.fromEntries(Object.entries(process.env).filter(([n]) => !/^psmodulepath$/i.test(n))), CUE_FOLDER: path.basename(project) }, stdio: 'ignore' });
    for (const pid of listening(port)) if (windows) spawnSync('taskkill', ['/PID', pid, '/T', '/F'], { stdio: 'ignore' }); else try { process.kill(Number(pid), 'SIGTERM'); } catch { /* gone already */ }
    tidy(); tidy = () => {};
    for (let i = 0; i < 150; i++) { if (!(await answers(port))) return; await sleep(100); }
    throw new Error('the app still runs 15 seconds after it was closed');
  }
  /** Opens it and waits for the app's screen: true, or false where this computer has no Terminal to open it in. */
  async function starts() {
    const at = Date.now();
    tidy = open(file, env);
    while (!(await answers(port))) {
      if (Date.now() - at > minutes * 60000) {
        if (mac && spawnSync('/usr/bin/pgrep', ['-x', 'Terminal']).status !== 0) return false;
        throw new Error(`the app was not up ${minutes} minutes after its shortcut was opened`);
      }
      await sleep(500);
    }
    const page = await fetch(`http://127.0.0.1:${port}/k/${KEY}/panel`);
    assert.equal(page.status, 200); assert.match(await page.text(), /id="shortcut-home"/, "the app's screen is served");
    return Math.round((Date.now() - at) / 1000);
  }
  const check = (at) => {
    if (windows) { const link = readBack(file); assert.deepEqual([link.target, link.folder].map(real), [path.join(at, 'windows-start.bat'), at].map(real), 'Windows reads the right file in it'); }
    if (mac) { execFileSync('/usr/bin/plutil', ['-lint', path.join(file, 'Contents', 'Info.plist')]); assert.ok(fs.readFileSync(path.join(file, 'Contents', 'MacOS', 'start'), 'utf8').includes(at.replace(/'/g, `'\\''`)), 'it asks for the right file'); }
  };
  try {
    assert.deepEqual(await makeShortcut(computer(project)), { said: 'made' }); check(project);
    let seconds = await starts();
    say(seconds === false ? 'the shortcut was made and asks for the right file. NOT SEEN: the start, because Terminal did not open on this computer' : `the shortcut was made, and starts the app (up in ${seconds} s)`);
    await close();
    // on Windows something can hold the folder a moment longer
    const moved = path.join(path.dirname(project), "CanUEven moved & it's 100% 眼镜 (2)");
    for (let i = 0; ; i++) try { fs.renameSync(project, moved); break; } catch (e) { if (i > 40) throw e; await sleep(500); }
    project = moved;
    assert.deepEqual(shortcutState(computer(project)), { state: 'elsewhere', ask: 'point' });
    assert.deepEqual(await makeShortcut(computer(project)), { said: 'elsewhere' }, 'and is not changed unasked');
    assert.deepEqual(await makeShortcut(computer(project), { point: true }), { said: 'made' }); check(project);
    if (seconds !== false) { seconds = await starts(); say(`the folder got another name: the shortcut was changed when asked, and starts the app (up in ${seconds} s)`); await close(); }
    assert.deepEqual(removeShortcut(computer(project)), { said: 'removed' }); assert.equal(fs.existsSync(file), false);
    say('the shortcut was removed');
    return project;
  } finally {
    await close().catch((e) => say(e.message));
    if (before) fs.writeFileSync(settings(project), before); else fs.rmSync(settings(project), { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const root = fileURLToPath(new URL('../..', import.meta.url)), began = Date.now();
  const say = (text) => console.log(`[${String(Math.round((Date.now() - began) / 1000)).padStart(3)} s] ${text}`);
  const temp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'canueven-shortcut-')), project = path.join(temp, 'Can U Even (copy 1)');
  try {
    if (!windows && !mac) for (const p of ['gio', 'xterm', ...(process.env.DISPLAY || process.env.WAYLAND_DISPLAY ? [] : ['xvfb-run'])]) assert.ok(has(p), `this needs ${p}`);
    for (const p of execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root }).toString().split('\0')) {
      if (!p || !fs.statSync(path.join(root, p), { throwIfNoEntry: false })?.isFile()) continue;                                       // a link to the parts, or a file just deleted
      fs.mkdirSync(path.dirname(path.join(project, p)), { recursive: true }); fs.copyFileSync(path.join(root, p), path.join(project, p));
    }
    if (platform === 'linux' && !fs.existsSync(path.join(project, 'linux-start.sh'))) {
      fs.writeFileSync(path.join(project, 'linux-start.sh'), '#!/bin/bash\ncd "$(dirname "$0")" && exec /bin/bash ./mac-start.command\n');
      say('linux-start.sh is not in this version: one that runs mac-start.command stands in for it');
    }
    say(`the shortcut on ${os.type()} ${os.release()}, ${process.arch}`);
    await tryShortcut({ project, temp, say });
    say('All of it worked, except for what is marked NOT SEEN.');
  } catch (e) {
    console.error(`\nFAILED: ${e.message}`); process.exitCode = 1;
  } finally {
    try { fs.rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { console.error(`The temporary folder was not removed: ${e.message}`); }
  }
}
