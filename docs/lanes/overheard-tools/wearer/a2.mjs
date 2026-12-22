import { touch, last, until, shot, play, dump, wait } from './w.mjs';
let n = await last(); await touch('tap'); console.log('start', Boolean(await until(/MIC ON|starting/i, n, 20000))); await wait(1500); await shot('en-empty');
await play('w1.clean'); const t0 = Date.now(); await touch('tap'); const q = await until(/What you were asked/, n, 40000); await shot('en-question'); await wait(1500); await dump(n); console.log('tap -> question', q && q.t - t0);
