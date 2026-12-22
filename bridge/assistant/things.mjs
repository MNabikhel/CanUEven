// "What do I have about the Berlin trip?": our own notes, papers and what apps have kept, looked through by
// code. No app is opened for it and none gets the words.
import { readKept, find } from '../features/kept.mjs';
import { findInPapers } from '../features/papers.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { keys } from './services.mjs';
import { usable, ofApp } from './apps.mjs';

const MOST = 6;
/** Short texts inside what an app kept that hold one of the words. */
export function textsIn(data, words, out = []) {
  const look = (v, deep) => {
    if (out.length >= MOST || deep > 6) return;
    if (typeof v === 'string') { const s = v.replace(/\s+/g, ' ').trim(); if (s.length > 1 && words.some((w) => s.toLowerCase().includes(w)) && !out.includes(s)) out.push(s.slice(0, 160)); }
    else if (v && typeof v === 'object') for (const x of Object.values(v)) look(x, deep + 1);
  };
  look(data, 0);
  return out;
}
export async function ownThings(about, ctx, may) {
  const steps = [], words = keys(about);
  if (may('own:notes')) steps.push({ of: { id: 'own:notes', kind: 'own', name: 'Notes', zh: '笔记' }, looks: true, async go() {
    const kept = readKept(ctx.folder);
    if (!kept.on || (kept.encryptedOnly && !ctx.encrypted)) return null;
    const got = find(kept.items, about, { part: true }).slice(0, 4);
    return got.length ? { reply: got.map((i) => i.text).join('\n') } : null;
  } });
  if (may('own:papers')) steps.push({ of: { id: 'own:papers', kind: 'own', name: 'Papers', zh: '文件' }, looks: true, async go() { const got = await findInPapers(ctx, about); return got.length ? { reply: got.join('\n') } : null; } });
  if (!words.length) return steps;
  const { store, runner } = glassApps(ctx);
  for (const a of usable(ctx, may)) steps.push({ of: ofApp(a), looks: true, async go() {
    if (!store.keptSize(a.id) || await runner.hidden(a.id, ctx.encrypted)) return null;
    const got = textsIn(store.kept(a.id), words);
    return got.length ? { reply: got.map((t) => `- ${t}`).join('\n'), looked: store.allowed(a.id).looked || store.stays(a.id) || store.knowsWork(a.id) } : null;
  } });
  return steps;
}
