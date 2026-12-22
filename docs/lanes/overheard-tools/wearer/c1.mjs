import { touch, last, until, shot, play, dump, wait, console_ } from './w.mjs';
const show = async (n) => { for (const e of (await console_()).filter((e) => e.id > n)) { const m = e.message.replace('[app] ', ''); console.log('  ', e.ts % 1e6, m.replace(/^display <- /, '').replace(/\\n(\\n)+/g, ' // ').replace(/\\n/g, ' / ')); } };
const back = async () => { await wait(1300); await touch('tap'); await wait(700); };
// a round: close and open again so that nothing of the round before is held
export async function fresh() { await touch('double'); await wait(2500); await play_open(); }
async function play_open() { let n = await last(); await touch('tap'); await until(/listening/, n); await play('la.clean'); await touch('tap'); await until(/Ask the people/, n, 30000); await wait(1500); n = await last(); await touch('tap'); await until(/MIC ON/, n, 15000); await wait(1300); }
for (const [name, files] of [['nothing answers', ['w2.room']], ['no question', ['w3.clean']]]) {
  await fresh(); const n = await last(); await play(...files); const t0 = Date.now(); await touch('tap'); await until(/What you were asked/, n, 9000); await wait(1000); await shot(`en-${name.replace(' ', '-')}`); console.log(`== ${name}, tapped at`, t0 % 1e6);
  for (const t of ['down', 'up', 'down', 'down']) { await wait(900); await touch(t); } await back(); await show(n);
}
