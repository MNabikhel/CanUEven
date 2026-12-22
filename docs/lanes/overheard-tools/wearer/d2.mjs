import { touch, last, until, shot, play, wait } from './w.mjs'; import { fresh, show } from './lib2.mjs';
await fresh(); let n = await last(); await play('w1.clean', 'w4.clean', 'w4.clean'); await touch('tap'); console.log('== question, then 68 s of talk'); await until(/What you were asked/, n, 15000); await wait(1000); await show(n);
