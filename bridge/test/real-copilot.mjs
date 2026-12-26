// By hand, not part of "npm test":   node test/real-copilot.mjs
// Fetches GitHub's real program for Copilot (about 110 MB) into a folder of its own, as Settings does, and runs
// copilot.test.mjs with it. Nobody signs in and no question goes to GitHub: the service is a stand-in on this computer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fetchPart, loadPart, partView, removePart } from '../copilot-part.mjs';

const local = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven real copilot '));
let result = 1;
try {
  console.log('Fetching the program...');
  await fetchPart(local);
  if (partView(local).state !== 'here') throw new Error(partView(local).problem);
  console.log(`Here: ${(await loadPart(local)).program}`);
  result = spawnSync(process.execPath, ['--test', '--test-timeout=120000', fileURLToPath(new URL('./copilot.test.mjs', import.meta.url))], { stdio: 'inherit', env: { ...process.env, COPILOT_PART: path.join(local, 'copilot') } }).status ?? 1;
} catch (e) { console.error(`FAILED: ${e.message}`); }
await removePart(local);
console.log(`Left in its folder afterwards: ${fs.readdirSync(local).join(', ') || 'nothing'}`);
fs.rmSync(local, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
process.exit(result);
