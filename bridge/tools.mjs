// Helper commands for a second window, while the bridge is running:
//   npm run qr         show the QR code the Even app scans to load the app on the glasses
//   npm run qr -- 2    the same for the second way of reaching this PC (see "npm run url")
//   npm run url        list the addresses the phone can use
//   npm run sim        open the Even Hub simulator (virtual glasses on this PC, using the PC microphone)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { phoneTargets, qrTerminal } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile?.(process.env.SETTINGS_FILE || path.join(here, '.env')); } catch { /* no .env file */ }
const require = createRequire(import.meta.url);
const [cmd, ...rest] = process.argv.slice(2);
const port = Number(process.env.PORT || 8787);

function token() {
  if (process.env.BRIDGE_TOKEN) return process.env.BRIDGE_TOKEN;
  try { return fs.readFileSync(path.join(here, '.bridge-token'), 'utf8').trim(); } catch {
    console.error('No bridge key yet. Start the bridge once first.');
    process.exit(1);
  }
}

async function targets() {
  let remoteUrl = '';
  try { remoteUrl = process.env.REMOTE_URL ? new URL(process.env.REMOTE_URL).origin : ''; } catch { /* the bridge reports a bad REMOTE_URL */ }
  const list = await phoneTargets({ port, token: token(), remoteUrl });
  if (!list.length) { console.error('This PC has no network connection. Connect it to Wi-Fi first.'); process.exit(1); }
  return list;
}

const runNode = (script, args) => process.exit(spawnSync(process.execPath, [script, ...args], { stdio: 'inherit' }).status ?? 1);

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
    console.error('The bridge is not running on this PC. Start it first (windows-start.bat or mac-start.command,\nor "npm start"), leave its window open, and then open the simulator again.');
    process.exit(1);
  }
  console.log('Opening the simulator. It shows the phone page on the left and the glasses display on the right.');
  console.log('Press Click, ask a question out loud (it uses this PC\'s microphone), and press Click again.\n');
  runNode(require.resolve('@evenrealities/evenhub-simulator/bin/index.js'), [`http://127.0.0.1:${port}/k/${token()}/`, ...rest]);
} else {
  console.log('Usage: node tools.mjs qr | url | sim');
  process.exit(1);
}
