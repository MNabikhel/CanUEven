// Plays the programs that the start files and app/fetch-parts.mjs run, so that nothing is
// downloaded: curl, tar, the checksum tool, npm, and a Node.js that is too old. standIns() puts
// them in a folder for the front of the PATH, on Windows as .cmd files. What each does is said
// in variables: CURL, CURL_WAITS, TAR, SUM_IS and NPM. Each writes down in STUB_LOG that it ran.
// OTHER_START: a second start has put its whole Node.js in place by the time curl or tar runs here.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const windows = process.platform === 'win32', me = fileURLToPath(import.meta.url);
/** A program called name in dir, that hands over to this file. */
function program(dir, name, line = `"${process.execPath}" "${me}" ${name}`) {
  fs.mkdirSync(dir, { recursive: true });
  if (windows) fs.writeFileSync(path.join(dir, `${name}.cmd`), `@${line.replaceAll('%', '%%')} %*\r\n`);
  else fs.writeFileSync(path.join(dir, name), `#!/bin/sh\nexec ${line} "$@"\n`, { mode: 0o755 });
}
export function standIns(dir, list = ['curl', 'tar', 'npm', 'node', ...(windows ? ['certutil'] : ['shasum', 'sha256sum'])]) {
  for (const name of list) program(dir, name);
}
/** The programs that ran, in order: "npm install --no-audit ...". */
export const ran = (log, name = '') => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '').split('\n').filter((l) => l.startsWith(name) && l);

if (process.argv[1] === me) {
  const { env } = process, [name, ...args] = process.argv.slice(2), after = (word) => args[args.indexOf(word) + 1];
  fs.appendFileSync(env.STUB_LOG, `${[name, ...args].join(' ')}\n`);
  // the folder the start file works in is bridge/
  const other = () => { if (!env.OTHER_START) return; const to = path.join(process.cwd(), '.local', 'node', ...(windows ? [] : ['bin'])); program(to, 'node', `"${process.execPath}"`); program(to, 'npm'); };
  const works = {
    node: () => (env.NODE_OLD && args[0] === '--version' ? 0 : 1),         // does not run at all, or with NODE_OLD is too old
    async curl() {
      if (env.CURL_WAITS) for (fs.writeFileSync(`${env.CURL_WAITS}.here`, ''); !fs.existsSync(env.CURL_WAITS);) await new Promise((r) => setTimeout(r, 50));
      if (Number(env.CURL)) other();
      if (env.CURL === '18') fs.writeFileSync(after('-o'), 'half');
      if (Number(env.CURL)) return Number(env.CURL);
      fs.writeFileSync(after('-o'), path.basename(args.at(-1)).replace(/\.(zip|tar\.gz)$/, ''));
    },
    certutil: () => console.log(env.SUM_IS), shasum: () => console.log(`${env.SUM_IS}  file`), sha256sum: () => console.log(`${env.SUM_IS}  file`),
    tar() {                                                               // node comes early in the archive, npm late
      const to = windows ? path.join(after('-C'), fs.readFileSync(args[1], 'utf8')) : path.join(after('-C'), 'bin');
      program(to, 'node', `"${process.execPath}"`);
      if (env.TAR === 'breaks') { other(); console.error('tar: npm: Cannot write: No space left on device'); return 1; }
      program(to, 'npm');
    },
    async npm() {
      const wait = async () => { for (fs.writeFileSync(`${env.GO}.here`, String(process.pid)); !fs.existsSync(env.GO);) await new Promise((r) => setTimeout(r, 50)); };
      if (args[0] === 'pack') {                                           // the one part that is tried first: NPM_PACK says how it goes
        if (env.NPM_PACK === 'waits') await wait();
        if (!env.NPM_PACK || env.NPM_PACK === 'waits') return 0;
        console.error(`npm error code ${env.NPM_PACK}`);
        return 1;
      }
      const say = (...lines) => console.error(lines.join('\n')), secret = path.join(process.cwd(), 'someone');
      const [how, more] = (env.NPM ?? 'works').split(' ');
      fs.mkdirSync('node_modules/one', { recursive: true });
      fs.writeFileSync('node_modules/one/index.js', 'half');
      if (how === 'waits') await wait();
      if (how === 'code') { say(`npm warn something ${secret}`, `npm error code ${more}`, `npm error path ${secret}`, `npm error A complete log of this run can be found in: ${secret}`); return 1; }
      if (how === 'silent') {                                             // what npm 10 does without internet
        fs.writeFileSync('run.log', '12 http fetch GET https://registry.npmjs.org/one attempt 1 failed with ENOTFOUND\n');
        say('npm error Exit handler never called!', `npm error A complete log of this run can be found in: ${path.resolve('run.log')}`);
        return 1;
      }
      if (how === 'full') say(`npm warn tar TAR_ENTRY_ERROR ENOSPC: no space left on device, write ${secret}`);
      fs.writeFileSync('node_modules/one/index.js', env.NPM_BRINGS ?? 'new');
      fs.writeFileSync('node_modules/one/package.json', '{"version":"1.0.0"}');
      fs.writeFileSync('node_modules/linux-setting', env.ONNXRUNTIME_NODE_INSTALL ?? 'not set');
      for (const system of ['darwin', 'linux', 'win32']) { const dir = `node_modules/onnxruntime-node/bin/napi-v6/${system}/x64`; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/speech.node`, system); }
      if (!args.includes('--omit=dev')) { fs.mkdirSync('node_modules/electron'); fs.writeFileSync('node_modules/electron/package.json', '{"version":"45.7.0"}'); } else fs.mkdirSync('node_modules/@electron');
      if (how !== 'no-record') fs.writeFileSync('node_modules/.package-lock.json', JSON.stringify({ packages: { 'node_modules/one': { version: '1.0.0' } } }));
      say('added 1 package');
    },
  };
  process.exitCode = (await works[name]()) ?? 0;
}
