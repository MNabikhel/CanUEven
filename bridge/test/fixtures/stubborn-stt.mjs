// A speech program that lets the polite signal to stop pass, and never answers. STUBBORN_PID: where it says who it is.
import fs from 'node:fs';

process.on('SIGTERM', () => {});
fs.writeFileSync(process.env.STUBBORN_PID, String(process.pid));
setInterval(() => {}, 1000);
