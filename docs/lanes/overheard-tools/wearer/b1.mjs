import { touch, last, until, shot, play, dump, wait } from './w.mjs'; import { execFileSync } from 'node:child_process';
// the bridge is stopped while listening, and tapped; then started again
let n = await last(); await play('w1.clean'); execFileSync('./down.sh', ['bridge']); await wait(500); await touch('tap'); const a = await until(/did not answer|Microphone off/, n, 30000); await wait(1000); await shot('bridge-gone'); await dump(n); console.log('---- starting the bridge again');
process.env.EXTRA = 'BETTER_HEARING=1'; execFileSync('./up.sh', ['bridge'], { stdio: 'ignore' }); await wait(9000); n = await last(); await touch('tap'); await until(/What you were asked|Ask the|did not/, n, 25000); await wait(1500); await dump(n);
