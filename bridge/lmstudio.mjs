// Starting LM Studio's server, so the owner doesn't have to find the switch.
// LM Studio installs a command-line tool, "lms", that can do it. The command is fixed:
// nothing a visitor sends ends up in it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { isLocalUrl } from './lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function serverAnswers(llmUrl) {
  try { await fetch(`${llmUrl}/models`, { signal: AbortSignal.timeout(2500) }); return true; } catch { return false; }
}

function run(file, args, timeoutMs) {
  return new Promise((resolve) => {
    let out = '', child;
    try { child = spawn(file, args, { windowsHide: true, timeout: timeoutMs }); } catch (e) { return resolve({ missing: e.code === 'ENOENT', out: e.message }); }
    child.stdout?.on('data', (d) => { out += d; });
    child.stderr?.on('data', (d) => { out += d; });
    child.on('error', (e) => resolve({ missing: e.code === 'ENOENT', out: e.message }));
    child.on('close', (code) => resolve({ ok: code === 0, out }));
  });
}

/** Ask LM Studio to start its server on this PC. Resolves to
 *  { running: true } or { running: false, why } with a sentence for the owner. */
export async function startLmStudio(llmUrl) {
  if (await serverAnswers(llmUrl)) return { running: true };
  const u = new URL(llmUrl);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) || !isLocalUrl(llmUrl)) {
    return { running: false, why: `The model server at ${llmUrl} is on another computer. Start it there.` };
  }
  const exe = process.platform === 'win32' ? 'lms.exe' : 'lms';
  let result = { missing: true };
  for (const lms of [path.join(os.homedir(), '.lmstudio', 'bin', exe), exe]) {
    if (path.isAbsolute(lms) && !fs.existsSync(lms)) continue;
    result = await run(lms, ['server', 'start', '--port', String(u.port || 80)], 90000);
    if (!result.missing) break;                                           // not installed there: try the next place
  }
  for (let i = 0; result.ok && i < 20 && !(await serverAnswers(llmUrl)); i++) await sleep(500);
  if (await serverAnswers(llmUrl)) return { running: true };
  const how = 'Open LM Studio, go to the Developer tab and switch the server on.';
  if (result.missing) return { running: false, why: `Couldn't find LM Studio on this computer. Install it from lmstudio.ai and open it once. ${how} Or use OpenAI or Anthropic with your own key: choose it in Settings.` };
  const said = String(result.out || '').trim().split('\n').pop().slice(0, 200);
  return { running: false, why: `LM Studio didn't start its server${said ? ` (it said: ${said})` : ''}. ${how}` };
}
