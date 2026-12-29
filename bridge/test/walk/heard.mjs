// Speech-to-text stand-in: "hears" what the file says.
import fs from 'node:fs';
process.stdout.write(fs.readFileSync(process.env.WALK_SAID, 'utf8'));
