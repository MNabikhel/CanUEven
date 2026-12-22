import { touch, last, until, shot, play, wait } from './w.mjs'; import { fresh, show } from './lib2.mjs';
await fresh(); let n = await last(); await play('w1.room', 'w4.clean'); let t0 = Date.now(); await touch('tap'); console.log('== question, then 34 s of talk; tapped', t0 % 1e6); await until(/What you were asked/, n, 25000); await wait(2500); await shot('en-talk-after'); await show(n);
