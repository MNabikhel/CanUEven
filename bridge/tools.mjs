// Helper commands for a terminal, while the app or the bridge is running.
// (The app's own screen shows the QR code and opens the simulator without these.)
//   npm run qr         show the QR code the Even app scans to load the app on the glasses
//   npm run qr -- 2    the same for the second way of reaching this PC (see "npm run url")
//   npm run url        list the addresses the phone can use
//   npm run sim        open the Even Hub simulator (virtual glasses on this PC, using the PC microphone)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { phoneTargets, onlyEncrypted, onlyFromAnywhere, isLocalOnlyHost, qrTerminal, savedKey } from './lib.mjs';
import { savedCode } from './sealed.mjs';
import { dataPaths, loadSettings, withoutSecrets } from './settings.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const paths = dataPaths(here);
loadSettings(paths.settings);
const require = createRequire(import.meta.url);
const [cmd, ...rest] = process.argv.slice(2);
const port = Number(process.env.PORT || 8787);

function token() {
  let key;
  try { key = process.env.BRIDGE_TOKEN || savedKey(paths.token); } catch (e) { console.error(e.message); process.exit(1); }
  if (!key) { console.error('No bridge key yet. Start the bridge once first.'); process.exit(1); }
  return key;
}

async function targets() {
  let remoteUrl = '';
  try { remoteUrl = process.env.REMOTE_URL ? new URL(process.env.REMOTE_URL).origin : ''; } catch { /* the bridge reports a bad REMOTE_URL */ }
  // The bridge runs with Work IQ on only when WORK_IQ is 1 (any other value leaves it off, and a
  // setting that does not work stops the bridge), and then it refuses the unencrypted ways.
  const workIqOn = process.env.WORK_IQ === '1';
  // HOST set to this computer's own address: the bridge takes no connection from another device,
  // so only the address away from the Wi-Fi is left (the same rule and default as the bridge's).
  const localOnly = isLocalOnlyHost(process.env.HOST || '0.0.0.0');
  const reachable = onlyFromAnywhere(await phoneTargets({ port, token: token(), code: savedCode(paths.seal, token()) || undefined, remoteUrl }), localOnly);
  if (!reachable.length && localOnly) {
    console.error('CanUEven listens only to this computer (HOST in the settings file), so the phone cannot reach it over Wi-Fi.\n'
      + 'To use the phone, take the HOST line out of the settings file and start CanUEven again,\n'
      + 'or set up a way in from anywhere (see "From anywhere" in README.md).');
    process.exit(1);
  }
  const list = onlyEncrypted(reachable, workIqOn);
  if (!list.length && workIqOn) {
    console.error('Work IQ is on, so the phone can only use an encrypted connection, and none is set up on this computer. See "From anywhere" in README.md.');
    process.exit(1);
  }
  if (!list.length) { console.error('This PC has no network connection. Connect it to Wi-Fi first.'); process.exit(1); }
  return list;
}

// The simulator is not CanUEven's own program, so it gets the environment without CanUEven's keys.
const runNode = (script, args) => process.exit(spawnSync(process.execPath, [script, ...args], { stdio: 'inherit', env: withoutSecrets(process.env) }).status ?? 1);

if (cmd === 'url') {
  (await targets()).forEach((t, i) => console.log(`${i + 1}. ${t.label}\n   ${t.url}`));
} else if (cmd === 'qr') {
  const list = await targets(), t = list[(Number(rest[0]) || 1) - 1] ?? list[0];
  console.log('In the Even app: Even Hub tab, then Scan QR (top right).');
  console.log(`This code is for: ${t.label}.${list.length > 1 ? ' For another way, see "npm run url".' : ''}`);
  console.log('Keep it private: it holds the key to the bridge.\n');
  console.log(qrTerminal(t.url, { color: Boolean(process.stdout.isTTY) }));
  console.log(`\n${t.url}`);
} else if (cmd === 'sim') {
  try { await fetch(`http://127.0.0.1:${port}/k/${token()}/`, { signal: AbortSignal.timeout(5000) }); } catch {
    console.error('The bridge is not running on this computer. Start the app first (windows-start.bat, mac-start.command or\nlinux-start.sh, or "npm start"), and then open the simulator again.');
    process.exit(1);
  }
  console.log('Opening the simulator. It shows the phone page on the left and the glasses display on the right.');
  console.log('Press Click, ask a question out loud (it uses this PC\'s microphone), and press Click again.\n');
  runNode(require.resolve('@evenrealities/evenhub-simulator/bin/index.js'), [`http://127.0.0.1:${port}/k/${token()}/`, ...rest]);
} else {
  console.log('Usage: node tools.mjs qr | url | sim');
  process.exit(1);
}
