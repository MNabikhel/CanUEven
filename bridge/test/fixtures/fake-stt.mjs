// Stands in for a speech-to-text command in the tests: ignores the WAV file and prints a fixed sentence.
// With FAKE_STT_ENV_LOG set, it also writes the names (never the values) of its environment to that file.
import fs from 'node:fs';

if (process.env.FAKE_STT_ENV_LOG) fs.writeFileSync(process.env.FAKE_STT_ENV_LOG, JSON.stringify(Object.keys(process.env)));
console.log('what comes after three');
