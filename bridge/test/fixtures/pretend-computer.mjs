// Loaded before the bridge (node --import): it then sees the memory and the free disk space a check asks for.
// PRETEND: { memory, free } in bytes; free: null for a system that does not say.
import fs from 'node:fs';
import os from 'node:os';
const { memory, free } = JSON.parse(process.env.PRETEND);
if (memory) os.totalmem = () => memory;
if (free !== undefined) fs.statfsSync = () => { if (free === null) throw new Error('not known'); return { bavail: free, bsize: 1, blocks: 1e12 }; };
