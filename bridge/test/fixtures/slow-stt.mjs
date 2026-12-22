// Stands in for a slow speech-to-text command in the tests: notes its process id where
// SLOW_STT_PID says, then takes a few seconds before it prints a sentence.
import fs from 'node:fs';
if (process.env.SLOW_STT_PID) fs.writeFileSync(process.env.SLOW_STT_PID, String(process.pid));
setTimeout(() => console.log('what comes after three'), 8000);
