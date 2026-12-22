// A way to start CanUEven without its folder: on the desktop (Windows), in Applications in the home folder (Mac) or in
// the app menu (Linux). The one thing CanUEven writes outside its own folder, only after the person pressed the button
// for it, and removed the same way (features/shortcut.mjs, panel/shortcut.js).
//
// What it makes carries a mark. A file of that name without the mark is somebody else's: it is never replaced or removed.
// `o` everywhere: { platform, project: CanUEven's folder, system: the environment, local: bridge/.local }, and for the checks
// run (instead of PowerShell), desktop (instead of the real one) and wait (how long PowerShell may take).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { withoutSecrets } from '../settings.mjs';

export const MARK = 'Starts CanUEven. Made by CanUEven itself.';
const BUNDLE = 'com.canueven.start';
const START = { win32: 'windows-start.bat', darwin: 'mac-start.command', linux: 'linux-start.sh' };
const POWERSHELL_MS = 15000;
const home = (system) => system.HOME || os.homedir();
const startOf = (o) => path.join(o.project, START[o.platform]);

/** Can there be one: a system we know, with its start file, and a folder whose name fits on one line. */
export const possible = (o) => Object.hasOwn(START, o.platform) && !/[\x00-\x1f]/.test(o.project) && fs.existsSync(startOf(o));

// ---- Linux: an entry of the app menu ---------------------------------------------------
// Quoted twice, as the desktop entry rules ask: first the argument, then the text of the whole line. A % stands for
// something there, so it is doubled. /bin/bash in front: a ZIP can lose the mark that a file may be run.
const inEntry = (s) => `"${s.replace(/[\\"`$]/g, '\\$&').replace(/\\/g, '\\\\').replace(/%/g, '%%')}"`;
const entryLine = (o) => `Exec=/bin/bash ${inEntry(startOf(o))}`;
export const menuEntry = (o) => `[Desktop Entry]\n# ${MARK}\nType=Application\nName=CanUEven\nComment=Answers and your own apps for Even G2 glasses\n${entryLine(o)}\nTerminal=true\nCategories=Utility;\n`;

// ---- Mac: a small app that opens the start file ----------------------------------------
// /usr/bin/open does what a double-click does. If macOS asks about the start file, the answer is the person's.
export const macScript = (o) => `#!/bin/bash\n# ${MARK}\nexec /usr/bin/open '${startOf(o).replace(/'/g, `'\\''`)}'\n`;
// LSArchitecturePriority: without it, a Mac with an Apple chip can take an app that is only a script for one that needs Rosetta
export const MAC_ABOUT = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>CanUEven</string>
  <key>CFBundleIdentifier</key><string>${BUNDLE}</string>
  <key>CFBundleExecutable</key><string>start</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSArchitecturePriority</key><array><string>arm64</string><string>x86_64</string></array>
  <key>LSUIElement</key><true/>
</dict>
</plist>
`;

// ---- Windows: a .lnk file, which Windows itself writes ---------------------------------
// The folder's name goes in as a variable, never into the script, and what the script says comes back in plain ASCII.
// WScript.Shell knows only the letters of the PC's own language; for any other folder name there is the Explorer's
// own object, which fills a file that is there already.
export const POWERSHELL = [
  "$ErrorActionPreference='Stop'",
  "if ($env:CUE_PLAIN) { $s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:CUE_LINK); $s.TargetPath=$env:CUE_START }",
  "else { $s=(New-Object -ComObject Shell.Application).NameSpace([string]$env:CUE_TEMP).ParseName('CanUEven.lnk').GetLink; $s.Path=$env:CUE_START }",
  '$s.WorkingDirectory=$env:CUE_PROJECT', '$s.Description=$env:CUE_MARK', '$s.Save()',
  "[Uri]::EscapeDataString([Environment]::GetFolderPath('Desktop'))",
].join('\n');
const powershell = (script, system, wait = POWERSHELL_MS) => new Promise((resolve, reject) => {
  const program = path.join(system.SystemRoot || system.SYSTEMROOT || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  execFile(program, ['-NoProfile', '-NonInteractive', '-Command', script], { env: system, windowsHide: true, timeout: wait }, (e, out) => (e ? reject(e) : resolve(out)));
});

/** The texts in a .lnk file ({ about, folder }), or null when it is not one. Read here, so that looking whether
 *  the shortcut is there starts no program. The layout is Microsoft's [MS-SHLLINK]. */
export function readLink(b) {
  try {
    if (b.readUInt32LE(0) !== 0x4c || b.readUInt32LE(4) !== 0x21401) return null;
    const flags = b.readUInt32LE(20), said = [];
    let at = 0x4c;
    if (flags & 1) at += 2 + b.readUInt16LE(at);                            // the target, as Windows' own list
    if (flags & 2) at += b.readUInt32LE(at);                                // and where its disk is
    for (const bit of [4, 8, 16]) {                                         // description, relative path, working folder
      if (!(flags & bit)) { said.push(''); continue; }
      const size = b.readUInt16LE(at) * (flags & 128 ? 2 : 1); at += 2;
      if (at + size > b.length) return null;
      said.push(b.toString(flags & 128 ? 'utf16le' : 'latin1', at, at + size)); at += size;
    }
    return { about: said[0], folder: said[2] };
  } catch { return null; }                                                  // cut short
}

/** Has Windows write the shortcut inside our own folder: { link, desktop }. */
async function windowsLink(o, temp) {
  const link = path.join(temp, 'CanUEven.lnk'), plain = /^[\x20-\x7e]*$/.test(link + o.project);
  if (!plain) fs.writeFileSync(link, '');
  const env = { ...withoutSecrets(o.system), CUE_PLAIN: plain ? '1' : '', CUE_LINK: link, CUE_TEMP: temp, CUE_START: startOf(o), CUE_PROJECT: o.project, CUE_MARK: MARK };
  for (const name of Object.keys(env)) if (/^psmodulepath$/i.test(name)) delete env[name];       // a newer PowerShell's parts do not fit this one
  const desktop = decodeURIComponent(String(await (o.run ?? powershell)(POWERSHELL, env, o.wait)).trim());
  if (!desktop) throw new Error('no desktop');
  return { link, desktop: o.desktop ?? desktop };
}

// ---- the same for all three ------------------------------------------------------------
const noteFile = (o) => path.join(o.local, 'shortcut.json');
/** What the person said before: { said: 'made' | 'removed' | 'no' | 'refused', file, leave }. */
export function readNote(o) { try { const n = JSON.parse(fs.readFileSync(noteFile(o), 'utf8')); return n && typeof n === 'object' ? n : {}; } catch { return {}; } }
const writeNote = (o, more) => { try { fs.mkdirSync(o.local, { recursive: true }); fs.writeFileSync(noteFile(o), JSON.stringify({ ...readNote(o), ...more })); } catch { /* then the question comes once more */ } };

/** Where it stands or would stand. Windows says where the desktop is only to a program, so before that the usual places. */
function places(o) {
  const { system } = o;
  if (o.platform === 'darwin') return [path.join(home(system), 'Applications', 'CanUEven.app')];
  if (o.platform === 'linux') return [path.join(path.isAbsolute(system.XDG_DATA_HOME ?? '') ? system.XDG_DATA_HOME : path.join(home(system), '.local', 'share'), 'applications', 'canueven.desktop')];
  const noted = readNote(o).file, usual = o.desktop ? [o.desktop] : [system.OneDrive, system.OneDriveCommercial, system.USERPROFILE].filter(Boolean).map((d) => path.join(d, 'Desktop'));
  return [...(typeof noted === 'string' && path.basename(noted) === 'CanUEven.lnk' ? [noted] : []), ...usual.map((d) => path.join(d, 'CanUEven.lnk'))];
}

/** What stands at a place: null, or { ours, here, to }. to: what it starts, only to tell one from another. */
function look(o, file) {
  let stat;
  try { stat = fs.lstatSync(file); } catch (e) { return ['ENOENT', 'ENOTDIR'].includes(e.code) ? null : { ours: false }; }
  const text = (...p) => fs.readFileSync(path.join(file, ...p), 'utf8');
  try {
    if (o.platform === 'darwin') {
      if (!stat.isDirectory() || !text('Contents', 'Info.plist').includes(`<string>${BUNDLE}</string>`)) return { ours: false };
      const to = text('Contents', 'MacOS', 'start');
      return { ours: true, here: to === macScript(o), to };
    }
    if (!stat.isFile() || stat.size > 1e6) return { ours: false };
    if (o.platform === 'linux') {
      const lines = text().split('\n'), to = lines.find((l) => l.startsWith('Exec=')) ?? '';
      return lines.includes(`# ${MARK}`) ? { ours: true, here: to === entryLine(o), to } : { ours: false };
    }
    const link = readLink(fs.readFileSync(file));
    return link?.about === MARK ? { ours: true, here: link.folder.toLowerCase() === o.project.toLowerCase(), to: link.folder } : { ours: false };
  } catch { return { ours: false }; }
}
/** Is the start file the other shortcut leads to still there? Then this is a second copy, not a folder that moved. */
function stillThere(o, to) {
  const file = o.platform === 'win32' ? path.join(to, START.win32)
    : o.platform === 'darwin' ? /^exec \/usr\/bin\/open '(.*)'$/m.exec(to)?.[1].replace(/'\\''/g, "'")
      : /^Exec=\/bin\/bash "(.*)"$/.exec(to)?.[1].replace(/%%/g, '%').replace(/\\\\/g, '\\').replace(/\\(.)/g, '$1');
  return Boolean(file) && fs.existsSync(file);
}
const found = (o) => { for (const file of places(o)) { const at = look(o, file); if (at?.ours) return { file, ...at }; } return null; };

/** { state: 'none' | 'here' | 'elsewhere', ask: 'make' | 'point' | '' }. ask: what Home may ask the person. */
export function shortcutState(o) {
  const at = found(o), note = readNote(o);
  if (!at) return { state: 'none', ask: note.said ? '' : 'make' };
  return at.here ? { state: 'here', ask: '' } : { state: 'elsewhere', ask: note.leave === at.to ? '' : 'point', ...(stillThere(o, at.to) ? { copy: true } : {}) };
}

const remove = (thing) => fs.rmSync(thing, { recursive: true, force: true });
const beside = (file) => path.join(path.dirname(file), `.canueven-${crypto.randomBytes(6).toString('hex')}.tmp`);

/** Makes it: { said: 'made' | 'elsewhere' | 'foreign' | 'refused' }. One that starts another folder is changed only
 *  with point: true, after the person was asked. Whatever fails, nothing is left behind and no other way is tried. */
export async function makeShortcut(o, { point = false } = {}) {
  if (found(o)?.here) return { said: 'made' };
  const rubbish = [], empty = [];
  try {
    let file = places(o)[0], link = '';
    if (o.platform === 'win32') {
      fs.mkdirSync(path.join(o.local, 'tmp'), { recursive: true });
      const temp = fs.mkdtempSync(path.join(o.local, 'tmp', 'shortcut-')); rubbish.push(temp);
      const got = await windowsLink(o, temp);
      link = got.link; file = path.join(got.desktop, 'CanUEven.lnk');
    }
    const there = look(o, file);
    if (there && !there.ours) return { said: 'foreign' };
    if (there?.here) { writeNote(o, { said: 'made', file }); return { said: 'made' }; }
    if (there && !point) { writeNote(o, { file, leave: '' }); return { said: 'elsewhere' }; }
    const fresh = beside(file); rubbish.push(fresh);
    if (o.platform !== 'win32') {                                           // Windows always has a desktop
      for (let d = path.dirname(file); !fs.existsSync(d); d = path.dirname(d)) empty.push(d);
      fs.mkdirSync(path.dirname(file), { recursive: true });
    }
    if (o.platform === 'win32') fs.copyFileSync(link, fresh);
    else if (o.platform === 'linux') fs.writeFileSync(fresh, menuEntry(o), { mode: 0o644, flag: 'wx' });
    else {
      fs.mkdirSync(path.join(fresh, 'Contents', 'MacOS'), { recursive: true });
      fs.writeFileSync(path.join(fresh, 'Contents', 'Info.plist'), MAC_ABOUT);
      fs.writeFileSync(path.join(fresh, 'Contents', 'MacOS', 'start'), macScript(o));
      fs.chmodSync(path.join(fresh, 'Contents', 'MacOS', 'start'), 0o755);
    }
    if (!look(o, fresh)?.here) throw new Error('it came out wrong');        // a letter of the folder's name was lost, for example
    if (there && o.platform === 'darwin') {                                 // a folder does not replace a folder
      const old = beside(file); fs.renameSync(file, old);
      try { fs.renameSync(fresh, file); } catch (e) { fs.renameSync(old, file); throw e; }
      rubbish.push(old);
    } else fs.renameSync(fresh, file);
    empty.length = 0;
    writeNote(o, { said: 'made', file });
    return { said: 'made' };
  } catch {
    const at = found(o);
    writeNote(o, { said: 'refused', ...(at && { leave: at.to }) });         // Home does not ask for the same thing at every start
    return { said: 'refused' };
  } finally {
    for (const thing of rubbish) try { remove(thing); } catch { /* a scanner holds it */ }
    for (const d of empty) try { fs.rmdirSync(d); } catch { break; }
  }
}

/** Takes away what CanUEven made, and only that: { said: 'removed' | 'kept' }. */
export function removeShortcut(o) {
  const at = found(o);
  try {
    if (at && o.platform === 'darwin') {
      const old = beside(at.file); fs.renameSync(at.file, old);
      try { remove(old); } catch (e) { fs.renameSync(old, at.file); throw e; }
    } else if (at) fs.unlinkSync(at.file);
  } catch { return { said: 'kept' }; }
  writeNote(o, { said: 'removed', file: '' });
  const other = found(o);                                                   // a second computer's, which OneDrive brought here: no question about it
  if (other) writeNote(o, { leave: other.to });
  return { said: 'removed' };
}

/** "No, thanks": Home does not ask again. */
export function leaveShortcut(o) {
  const at = found(o);
  writeNote(o, at && !at.here ? { leave: at.to } : { said: 'no' });
  return { said: 'no' };
}
