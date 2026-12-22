import { touch, last, until, shot, play, dump, wait } from './w.mjs';
let n = await last(); await touch('tap'); console.log(await until(/listening/, n)); await play('la.clean'); await touch('tap'); await until(/Ask the people|answered|error/, n, 40000); await shot('en-ask'); await dump(n);
n = await last(); await touch('tap'); await until(/MIC ON/, n, 20000); await wait(500); await shot('en-empty');
await play('w1.clean'); const t0 = Date.now(); await touch('tap'); await wait(300); await shot('en-writing'); const q = await until(/What you were asked/, n, 40000); await shot('en-question'); await wait(1500); await dump(n); console.log('tap -> question', q && q.t - t0);
