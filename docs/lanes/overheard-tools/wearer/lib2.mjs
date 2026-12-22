import { touch, last, until, shot, play, dump, wait, console_ } from './w.mjs';
export const show = async (n) => { for (const e of (await console_()).filter((e) => e.id > n)) { const m = e.message.replace('[app] ', ''); console.log('  ', e.ts % 1e6, m.replace(/^display <- /, '').replace(/\\n(\\n)+/g, ' // ').replace(/\\n/g, ' / ')); } };
export const back = async () => { await wait(1300); await touch('tap'); await wait(700); };
// a round: close and open again so that nothing of the round before is held
export async function fresh(what = 'la.clean', re = /Ask the people/) { await touch('double'); await wait(2500); await play_open(what, re); }
async function play_open(what, re) { let n = await last(); await touch('tap'); await until(/listening/, n); await play(what); await touch('tap'); await until(re, n, 30000); await wait(1500); n = await last(); await touch('tap'); await until(/MIC ON/, n, 15000); await wait(1300); }
