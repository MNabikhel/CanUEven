// Loaded into the computer program. (1) What other people say (captions) is heard by the stand-in too, not by the real speech model.
// (2) The included apps run in a thread of their own, which does not see the pretended clock: it is told how far that clock is ahead.
import { registerHooks } from 'node:module';
const CHANGES = { '/bridge/server.mjs': ["const own = others && cfg.sttMode === 'command';", 'const own = false;'], '/bridge/glassapps/box.mjs': ['const L = { ...LIMITS, ...limits };', 'const L = { skew: Date.now() - (performance.timeOrigin + performance.now()), ...LIMITS, ...limits };'] };
registerHooks({ load(url, context, next) {
  const r = next(url, context), file = Object.keys(CHANGES).find((f) => url.endsWith(f)); if (!file) return r;
  const s = String(r.source), [from, to] = CHANGES[file]; if (!s.includes(from)) throw new Error(`ears.mjs: ${file} changed`);
  return { ...r, source: s.replace(from, to) };
} });
