// Loaded into the computer program: what other people say (captions) is heard by the stand-in too, not by the real speech model.
import { registerHooks } from 'node:module';
registerHooks({ load(url, context, next) { const r = next(url, context); if (!url.endsWith('/bridge/server.mjs')) return r; const s = String(r.source), from = "const own = others && cfg.sttMode === 'command';"; if (!s.includes(from)) throw new Error('ears.mjs: server.mjs changed'); return { ...r, source: s.replace(from, 'const own = false;') }; } });
