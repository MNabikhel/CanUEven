// What the start window says, and how it is printed once CanUEven runs.
//
// Node.js waits for the terminal when it prints. A click in the classic Windows console, or
// Ctrl+S on a Mac or Linux, holds the output, and with it every answer to the glasses. So a
// small helper process (this same file) does the printing: the app writes to its input,
// which does not wait. Not a worker thread: with one, the app hung when it was closed while held.
import fs from 'node:fs';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { say } from './say.mjs';

const HELPER = 'print-helper', MOST = 65536, STUCK_MS = 500;
export const LEFT_OUT = '(some lines were left out while this window stood still)';

/** Has a helper print what is written to `streams` from now on. The ordinary printing comes back
 *  when the helper cannot start or ends. Returns the helper, or null. */
export function printApart(env, { program = process.execPath, streams = [process.stdout, process.stderr] } = {}) {
  let helper;
  try { helper = spawn(program, [fileURLToPath(import.meta.url), HELPER], { stdio: ['pipe', 'inherit', 'inherit', 'ipc'], env, windowsHide: true }); } catch { return null; }
  const usual = streams.map((s) => s.write);
  const waiting = [];                                                     // given to the helper, not yet printed
  let bytes = 0, moved = 0, leftOut = false, over = false;
  const back = () => {
    if (over) return;
    over = true;
    streams.forEach((s, i) => { s.write = usual[i]; s.on('error', () => {}); });   // the terminal may be gone too
    if (leftOut) waiting.push(Buffer.from(LEFT_OUT + '\n'));
    if (waiting.length) streams[0].write(Buffer.concat(waiting));
  };
  helper.on('error', back);
  if (!helper.pid) { over = true; return null; }
  helper.once('exit', back);
  helper.stdin.on('error', back);

  const give = (chunk) => {
    if (!bytes) moved = Date.now();
    bytes += chunk.length; waiting.push(chunk); helper.stdin.write(chunk);
  };
  // The helper says how many bytes it has printed.
  helper.on('message', (n) => {
    if (over) return;
    bytes -= n; moved = Date.now();
    while (n > 0) {
      if (waiting[0].length > n) { waiting[0] = waiting[0].subarray(n); break; }
      n -= waiting.shift().length;
    }
    if (!bytes && leftOut) { leftOut = false; give(Buffer.from(LEFT_OUT + '\n')); }
  });
  // Once a line was left out, so are the next ones until all has been printed: the note then stands where the gap is.
  for (const s of streams) s.write = (text, encoding, done) => {
    if (typeof encoding === 'function') [encoding, done] = [undefined, encoding];
    const chunk = ArrayBuffer.isView(text) ? Buffer.from(new Uint8Array(text.buffer, text.byteOffset, text.byteLength)) : Buffer.from(text, encoding ?? 'utf8');
    if (chunk.length) {
      if (leftOut || (bytes && bytes + chunk.length > MOST)) leftOut = true;
      else give(chunk);
    }
    if (done) process.nextTick(done);
    return true;
  };
  // A helper that still prints ends by itself; one that is held would not (on Windows).
  process.on('exit', () => { if (!over && bytes && Date.now() - moved > STUCK_MS) helper.kill('SIGKILL'); });
  helper.unref(); helper.stdin.unref?.(); helper.channel?.unref();
  return helper;
}

// ---- the helper -----------------------------------------------------------------------
// No signal handlers here: Ctrl+C and closing the window then end it even while it is held.
if (process.argv[2] === HELPER && process.send) {
  const queue = [];
  let busy = false, ended = false;
  // Printed off the main thread, so that the end of the app is noticed while held. Not on Windows:
  // only process.stdout prints more than plain ASCII right in its console.
  const put = process.platform === 'win32' ? (chunk, done) => process.stdout.write(chunk, () => done())
    : (chunk, done) => fs.write(1, chunk, 0, chunk.length, null, (e, n) => {
      if (e && e.code !== 'EAGAIN') process.exit(1);                      // no terminal any more
      if (e) setTimeout(put, 50, chunk, done);
      else if (n < chunk.length) put(chunk.subarray(n), done);
      else done();
    });
  const next = () => {
    const chunk = queue.shift();
    busy = Boolean(chunk);
    if (chunk) put(chunk, () => { process.send(chunk.length, () => {}); next(); });
    else if (ended) process.exit(0);
  };
  process.stdin.on('data', (chunk) => { queue.push(chunk); if (!busy) next(); });
  process.stdin.on('error', () => {});
  process.stdin.on('close', () => {                                        // the app has ended
    ended = true;
    if (!busy) process.exit(0);
    setTimeout(() => process.kill(process.pid, 'SIGKILL'), 1000);          // held: an ordinary exit would wait for the terminal
  });
}

// ---- the text ---------------------------------------------------------------------------
/** How to start it tomorrow: whoever began with a typed command never saw the folder. On a Mac and on Linux the home
 *  folder is "~". The folder is put in last, so nothing in its name is taken for a word or a sign of ours. */
export function nextTime(folder, { platform = process.platform, home = os.homedir(), lang } = {}) {
  const mine = `${home.replace(/\/+$/, '')}/`, shown = platform !== 'win32' && mine !== '/' && folder.startsWith(mine) ? `~/${folder.slice(mine.length)}` : folder;
  const file = { darwin: 'mac-start.command', win32: 'windows-start.bat' }[platform];
  return say(file ? 'Next time: open the folder {0} and double-click {1}.' : 'Next time: open the folder {0} and start {1}.', lang)
    .replace('{1}', file ?? 'linux-start.sh').replace('{0}', () => shown);
}

/** What the window says as soon as CanUEven runs. `opened`: the browser was asked to show the screen, which
 *  shows the rest (the phone's code and addresses too), so a few lines do. Otherwise everything is said here. */
export function runningText({ opened, screen, ways = [], localOnly, workIq, coming, folder, lang }) {
  const next = folder ? [nextTime(folder, { lang })] : [];
  // said in one breath with "running": the window must not look finished while a part is still on its way
  const still = coming ? [say('One part is still coming: the speech model (about {0} MB). You can already set up the rest.', lang).replace('{0}', coming)] : [];
  if (opened) return ['', say('CanUEven is running. Its screen opens in your web browser.', lang), ...still, say('Leave this window open: closing it stops CanUEven.', lang), ...next,
    say('No screen? Copy this address into a browser on this computer:', lang), `  ${screen}`,
    say('Keep that address to yourself: it holds the key to CanUEven.', lang), ''].join('\n');
  return ['', 'CanUEven is running.', ...still, '',
    `  App screen:     ${screen}`,
    '                  (on this computer only; it shows the QR code for the phone and the settings)',
    ...ways.map((w, i) => `  ${i ? '               ' : 'For the phone: '} ${w.url}   [${w.label.split(':')[0]}]`),
    ...(ways.length ? [] : [localOnly ? '  For the phone:  none. CanUEven listens only to this computer (HOST in the settings file), so the phone cannot reach it.'
      : workIq ? '  For the phone:  no encrypted connection is set up, and Work IQ needs one (see "From anywhere" in README.md)' : '  For the phone:  no network connection found on this computer']), ...(next.length ? ['', ...next] : [])].join('\n');
}

/** Said before Windows asks, on the first start only: a person who did not expect that window presses Cancel, and
 *  Windows does not ask again. Nothing where no phone can reach the computer. */
export function firstStartNote({ platform, localOnly, firstTime, lang }) {
  if (platform !== 'win32' || localOnly || !firstTime) return '';
  return ['', ...['Windows may now ask whether Node.js may be reached over the network. That is CanUEven, for your phone.',
    'On a computer from work: stop here and ask IT first. On your own, allow it for Private',
    'networks. If you press Cancel, everything on this computer still works.'].map((line) => say(line, lang)), ''].join('\n');
}

/** What follows once the model and speech-to-text were asked. With the screen open: only what is not
 *  ready and the safety notices, so often nothing (''). */
export function stateText({ opened, provider, llmUrl, lmComing, health: h, sttMode, sttModel, workIq, logText, lang }) {
  // nothing chosen yet: no address of a server, which would only puzzle
  const unchosen = !h.llm.ok && !lmComing && h.llm.error?.startsWith('No AI is chosen yet');
  const model = unchosen ? `  ${say('AI model: not chosen yet. Choose on the Home screen where the answers come from.', lang)}`
    : `  ${provider.cloud ? `Model:          ${provider.name} (cloud)` : `Model server:   ${llmUrl}`}: ${h.llm.ok ? `OK, will use "${h.llm.model}" (${h.llm.note})`
      : lmComing ? 'LM Studio is starting its server. This can take a minute, and there is nothing to press: the app notices by itself when it is on.' : `NOT READY. ${h.llm.error}`}`;
  const speech = `  Speech-to-text: ${sttMode}${sttMode === 'command' ? '' : ` (${sttModel})`}: ${h.stt.ok ? 'OK' : h.stt.loading ? 'being downloaded, this window says when it is ready.' : `NOT READY. ${h.stt.error}`}`;
  const notes = [
    ...(provider.cloud ? [
      `  CLOUD:          every question and answer is sent to ${provider.name} over the internet.`,
      '                  Do not use it for company or confidential information unless that is approved.',
      '                  Speech is still turned into text on this computer; no audio is sent.',
    ] : []),
    ...(workIq ? [
      `  WORK IQ:        on. Questions can use company information from Microsoft 365, through ${workIq.via === 'program'
        ? `Microsoft's Work IQ program (${workIq.command.join(' ')})` : `"${workIq.server}" in LM Studio`} (tools: ${workIq.tools.join(', ')}).`,
      '                  Answers go to the phone only over an encrypted connection, and are never printed here.',
    ] : []),
  ];
  const privacy = `  Privacy:        questions and replies are ${logText ? 'PRINTED BELOW because LOG_TEXT=1' : provider.cloud ? 'not logged or saved on this computer' : 'not logged or saved'}.`;
  if (opened) {
    const more = [...(h.llm.ok ? [] : [model]), ...(h.stt.ok ? [] : [speech]), ...notes, ...(logText ? [privacy] : [])];
    return more.length ? [...more, ''].join('\n') : '';
  }
  return ['', model, speech, ...notes, privacy, '                  Keep the addresses above private: they hold the key to CanUEven.', ''].join('\n');
}
