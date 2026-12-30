// Stands in for the program that fetches the app's window, so the launcher's handling can
// be checked without a download. FAKE_FETCH says how the "download" goes.
const fs = require('node:fs');
const path = require('node:path');

const into = process.env.FAKE_FETCH_INTO;                                  // the "electron" folder of this test
const how = process.env.FAKE_FETCH || 'works';
// Between two pieces of a slow download: 1.6 seconds. The checks give 5 seconds of patience and
// then look at the folders every 1.25 seconds, so some looks find nothing new (that is what
// shows the waiting starts again with each piece), and no pause comes near the patience. The
// first piece comes at once: the patience also has to cover the start of this program, and
// how long that takes differs from one machine to the next.
const pause = 1600;
if (how === 'refused') {
  console.error('HTTPError: Response code 403 (Forbidden) for https://example.invalid/electron.zip\n    at FetchDownloader.download (file:///somewhere/FetchDownloader.js:48:23)');
  process.exit(1);
} else if (how === 'block page') {
  console.error('Error: Generated checksum for "electron.zip" did not match expected checksum.\n    at Hash.<anonymous> (/somewhere/sumchecker/index.js:133:20)');
  process.exit(1);
} else if (how === 'stuck') {
  setInterval(() => {}, 1000);                                             // accepts, and nothing ever arrives
} else if (how === 'slow') {
  // arrives in pieces, with pauses shorter than the patience of the caller
  const part = path.join(process.env.TMPDIR, 'electron.part');
  let pieces = 0;
  const piece = () => {
    fs.appendFileSync(part, 'x'.repeat(1000));
    if (++pieces < 6) return;
    clearInterval(timer);
    unpack();
  };
  const timer = setInterval(piece, pause);
  piece();
} else if (how === 'slow unpacking') {
  // arrives in pieces, then is unpacked in pieces several times its size, the way the real program is
  const part = path.join(process.env.TMPDIR, 'electron.part');
  const dist = path.join(into, 'dist');
  let pieces = 0;
  const piece = () => {
    if (pieces < 4) fs.appendFileSync(part, 'x'.repeat(1000));
    else { fs.mkdirSync(dist, { recursive: true }); fs.writeFileSync(path.join(dist, `piece-${pieces}`), 'y'.repeat(5000)); }
    if (++pieces < 7) return;
    clearInterval(timer);
    unpack();
  };
  const timer = setInterval(piece, pause);
  piece();
} else unpack();

function unpack() {
  fs.mkdirSync(path.join(into, 'dist'), { recursive: true });
  // FAKE_PROGRAM_RUNS: something the launcher can really start, which ends at once the way a second copy of the window does
  if (process.env.FAKE_PROGRAM_RUNS === '1') fs.writeFileSync(path.join(into, 'dist', 'electron'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  else fs.writeFileSync(path.join(into, 'dist', 'electron'), 'the program');
  fs.writeFileSync(path.join(into, 'path.txt'), 'electron');
}
