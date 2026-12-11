// Settings, asked one at a time in this window ("npm run setup", or the settings file in
// the project folder). Answers are saved in ".env" in this folder, which stays on this PC
// and is never committed. An API key is typed hidden and never shown again.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = process.env.SETTINGS_FILE || path.join(here, '.env');
const say = (text = '') => console.log(text);

// ---- asking -------------------------------------------------------------------------
// In a real window each question waits for the keyboard. When answers are piped in
// (as the tests do), they are read up front, one per line.
const piped = process.stdin.isTTY ? null : fs.readFileSync(0, 'utf8').split(/\r?\n/);
function ask(question) {
  if (piped) { const a = (piped.shift() ?? '').trim(); process.stdout.write(`${question}\n`); return Promise.resolve(a); }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a.trim()); }));
}
/** Like ask, but what is typed or pasted is not shown. */
function askHidden(question) {
  if (piped) return ask(question);
  return new Promise((resolve) => {
    const stdin = process.stdin;
    let value = '';
    process.stdout.write(question);
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const finish = () => { stdin.setRawMode(false); stdin.pause(); stdin.off('data', onData); process.stdout.write('\n'); resolve(value.trim()); };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') return finish();
        if (ch === '\u0003') { stdin.setRawMode(false); process.stdout.write('\n'); process.exit(130); }   // Ctrl+C
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    };
    stdin.on('data', onData);
  });
}
const yes = (a) => /^y(es)?$/i.test(a);

// ---- the settings file --------------------------------------------------------------
let lines = [];
try { lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/); } catch { /* no settings saved yet */ }
if (lines.at(-1) === '') lines.pop();
const saved = parseEnv(lines.join('\n'));
const changes = new Map();                                   // name -> new value; '' removes the line
const now = (name) => (changes.has(name) ? changes.get(name) : saved[name] ?? '');
const quote = (v) => (/^[\w.:/@+=-]*$/.test(v) ? v : v.includes("'") ? JSON.stringify(v) : `'${v}'`);

function save() {
  const isLine = (name) => (l) => new RegExp(`^\\s*(export\\s+)?${name}\\s*=`).test(l);
  for (const [name, value] of changes) {
    const at = lines.findIndex(isLine(name));
    if (!value) { if (at >= 0) lines.splice(at, 1); } else if (at >= 0) lines[at] = `${name}=${quote(value)}`; else lines.push(`${name}=${quote(value)}`);
  }
  const temp = `${envFile}.new`;
  fs.writeFileSync(temp, lines.join('\n') + '\n', { mode: 0o600 });        // only this user may read it
  fs.renameSync(temp, envFile);
  fs.chmodSync(envFile, 0o600);
}

// ---- the choices --------------------------------------------------------------------
const services = {
  lmstudio: { label: 'LM Studio on this PC', note: 'private: nothing leaves this PC' },
  openai: {
    label: 'ChatGPT (OpenAI)', company: 'OpenAI', keyName: 'OPENAI_API_KEY', keysAt: 'https://platform.openai.com/api-keys',
    usual: 'gpt-6.3-astra', others: 'gpt-6.2-sol, gpt-6.1-terra, gpt-6-luna (cheapest)',
  },
  anthropic: {
    label: 'Claude (Anthropic)', company: 'Anthropic', keyName: 'ANTHROPIC_API_KEY', keysAt: 'https://platform.claude.com/keys/api-keys',
    usual: 'claude-opus-5-5', others: 'claude-sonnet-5-5 (faster, cheaper), claude-haiku-5-5 (fastest, cheapest)',
  },
};
const order = ['lmstudio', 'openai', 'anthropic'];
const which = (v) => ({ '': 'lmstudio', local: 'lmstudio', chatgpt: 'openai', claude: 'anthropic' }[v.toLowerCase()] ?? v.toLowerCase());
const ending = (key) => (key.length > 8 ? `ends in ...${key.slice(-4)}` : 'saved');

say('\nSettings for the G2 bridge');
say('Press Enter at any question to leave it as it is.\n');

// 1. where the answers come from
const before = which(saved.PROVIDER ?? '');
say('Where should the answers come from?');
order.forEach((id, i) => {
  const s = services[id];
  say(`  ${i + 1}. ${s.label}${s.note ? `  (${s.note})` : `  (cloud: needs your own ${s.company} API key; questions go over the internet)`}${id === before ? '   <- now' : ''}`);
});
let service = before;
const picked = await ask('Type 1, 2 or 3: ');
if (picked) {
  if (!order[Number(picked) - 1]) { say(`"${picked}" is not 1, 2 or 3. Nothing was changed.`); process.exit(1); }
  service = order[Number(picked) - 1];
}
const s = services[service];

if (service !== 'lmstudio') {
  if (service !== before) {
    say(`\n${s.label} is a cloud service. With this choice:`);
    say(`  - every question asked on the glasses, and every answer, is sent to ${s.company} over the internet;`);
    say(`  - it runs on your ${s.company} account and you pay ${s.company} for what is used;`);
    say('  - do NOT use it for company or confidential information unless your company has approved that.');
    say('  Speech is still turned into text on this PC. No audio is sent.');
    if (!yes(await ask('Type yes to choose it: '))) { say('Nothing was changed.'); process.exit(0); }
  }
  // 2. the key
  const have = now(s.keyName);
  say(`\nYour ${s.company} API key. Create one at ${s.keysAt}`);
  if (service === 'anthropic') say('(Or sign in on this PC with Anthropic\'s "ant auth login" command, and leave the key empty.)');
  const key = await askHidden(have ? `Paste a new key and press Enter, or just press Enter to keep the saved one (${ending(have)}). It is not shown: `
    : 'Paste the key and press Enter. It is not shown: ');
  if (key) changes.set(s.keyName, key);
  else if (!have && service === 'openai') { say('No key was given, so nothing was changed.'); process.exit(1); }
}
if (service !== before) { changes.set('PROVIDER', service === 'lmstudio' ? '' : service); changes.set('LLM_MODEL', ''); }

// 3. the model
const model = now('LLM_MODEL');
if (service === 'lmstudio') {
  say('\nWhich model? Leave it empty to use whichever model is loaded in LM Studio.');
  say('Otherwise type the model\'s name as LM Studio shows it, for example google/gemma-3-1b.');
} else {
  say(`\nWhich model? The usual one is ${s.usual}. Others: ${s.others}.`);
}
const newModel = await ask(`Model${model ? ` (now ${model}; type - for ${service === 'lmstudio' ? 'the loaded one' : 'the usual one'})` : ''}: `);
if (newModel) changes.set('LLM_MODEL', newModel === '-' ? '' : newModel);

// 4. show thinking
const thinking = now('SHOW_THINKING') === '1';
const t = await ask(`\nShow the model's thinking on the glasses while it works, then only the answer? (y/n, now ${thinking ? 'yes' : 'no'}): `);
if (t) changes.set('SHOW_THINKING', yes(t) ? '1' : '');

// 5. away from the Wi-Fi
const remote = now('REMOTE_URL');
say('\nAn address for using the glasses away from this PC\'s Wi-Fi (see "From anywhere" in README.md).');
const r = await ask(`It starts with https://${remote ? ` (now ${remote}; type - to remove it)` : '. Leave empty if you have none'}: `);
if (r === '-') changes.set('REMOTE_URL', '');
else if (r) {
  if (!/^https:\/\/[^/\s]+/i.test(r)) { say(`"${r}" does not start with https://. Nothing was changed.`); process.exit(1); }
  changes.set('REMOTE_URL', r);
}

// ---- check a cloud key before saving it -----------------------------------------------
if (service !== 'lmstudio' && (changes.has(s.keyName) || changes.has('LLM_MODEL') || service !== before)) {
  say(`\nChecking with ${s.company}...`);
  const set = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value));   // this window's own settings, if any
  const settings = { ...saved, ...set, ...Object.fromEntries(changes), PROVIDER: service };
  for (const name of [s.keyName, 'LLM_MODEL']) process.env[name] = settings[name] ?? '';
  let problem = '';
  try {
    const { makeProvider } = await import('./providers.mjs');
    const found = await makeProvider(settings).model();
    say(`It works. Model: ${found.id}`);
  } catch (e) { problem = e.message; }
  if (problem) {
    say(`That did not work: ${problem}`);
    if (!yes(await ask('Save the settings anyway? (y/n): '))) { say('Nothing was changed.'); process.exit(1); }
  }
}

// ---- save ---------------------------------------------------------------------------
const real = [...changes].filter(([name, value]) => (saved[name] ?? '') !== value);
if (!real.length) { say('\nNothing was changed.'); process.exit(0); }
save();
say('\nSaved. The settings are now:');
say(`  Answers come from:  ${s.label}${service === 'lmstudio' ? ' (private)' : ' (CLOUD)'}`);
if (service !== 'lmstudio') say(`  API key:            ${now(s.keyName) ? ending(now(s.keyName)) : 'none saved (uses the "ant auth login" sign-in)'}`);
say(`  Model:              ${now('LLM_MODEL') || (service === 'lmstudio' ? 'whichever is loaded in LM Studio' : s.usual)}`);
for (const id of order.filter((x) => x !== service && services[x].keyName && now(services[x].keyName))) {
  say(`  (Your ${services[id].company} API key is still saved on this PC for later. It is not used now.)`);
}
say(`  Show thinking:      ${now('SHOW_THINKING') === '1' ? 'yes' : 'no'}`);
say(`  Away from Wi-Fi:    ${now('REMOTE_URL') || 'not set'}`);
say('\nIf the bridge is running, close its window and start it again to use the new settings.\n');
