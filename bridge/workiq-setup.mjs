// Settings, Work IQ, "Microsoft's Work IQ program on this computer": the terms, the sign-in and the check, each on a
// press of its own, so that nobody needs a terminal. Nothing here starts without its press (server.mjs, POST workiq/...).
//
//   terms    accepts Microsoft's terms, and only this step does. It uses the program's own tool for it, made for an app that
//            started it: "requires explicit user confirmation". The press on "I accept Microsoft's terms" is that.
//            Nothing else in CanUEven accepts them. The check may come first: for somebody who accepted them in a terminal
//            or for another app.
//   signin   Microsoft's program opens Microsoft's own window. What it prints is thrown away unread: it can hold the account.
//   check    one question that asks for nothing from the person's work. Of the answer only this is kept: there was one.
//            Save switches Work IQ on only after the last check passed (ready): not signed in, or refused by the company,
//            it would be on and answer nothing. Whoever has it on already keeps it as it is.
//
// Every step waits for "My company allows this". What the program says when it fails can hold an address, an account or
// an ID: it is read here for its kind, and only a sentence of CanUEven's own goes on, to the screen and to the log.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { codeFrom, endAll } from './app/fetch-parts.mjs';
import { shellLine, toolProgram } from './mcp.mjs';
import { withoutSecrets } from './settings.mjs';
import { NO_LICENCE } from './workiq.mjs';

export const TERMS_AT = 'https://github.com/microsoft/work-iq';
/** What the check asks. The screen shows the same words before the press. */
export const CHECK_QUESTION = "What is today's date?";
const MINUTE = 60000;
/** The start may have to download the program first; a sign-in can need a second device. */
const WAIT = { start: 20 * MINUTE, terms: 2 * MINUTE, signin: 20 * MINUTE, check: 4 * MINUTE };

const ASK_IT = 'Your company has not allowed this, or not for you. Ask IT to enable Work IQ and its permissions for you. CanUEven does not try to get around that.';
export const WHY = {
  licence: "Microsoft's program says that its terms are not accepted on this computer. Read them, then decide.",
  signin: "You are not signed in to Microsoft's program. Press Sign in to Microsoft, then check again.",
  unseen: "The sign-in ended, but Microsoft's program does not see it when CanUEven starts it. This is known to happen on some Windows computers. The guide has the lines for a terminal, and the other way, through LM Studio.",
  consent: ASK_IT,
  billing: 'Work IQ has no billing or no credits for you. That part is IT\'s: Microsoft bills Work IQ in Copilot Credits.',
  refused: 'Microsoft refused the question: your company has not allowed Work IQ for you, or has not set up its billing. Ask IT.',
  policy: 'A rule of your company refused this. Ask IT. CanUEven does not try to get around that.',
  blocked: 'The network refused the download, and CanUEven does not try to get around that. Ask IT to allow registry.npmjs.org.',
  offline: 'The internet was not reached. Check the connection, then try again. On a company computer, ask IT.',
  full: 'The disk is full. Free about 1 GB, then try again.',
  held: "This computer did not let Microsoft's program start, which a security tool can do. CanUEven does not try to get around that. Ask IT.",
  npx: 'The program that downloads parts (npx, which comes with Node.js) was not found. Close CanUEven and open it with its start file, then try again.',
  slow: 'No answer came in time. Try again later.',
  silent: 'Work IQ did not answer, and gave a reason CanUEven does not know. The guide has the line that shows it in a terminal.',
  terms: "Microsoft's program did not take the yes. Nothing was accepted by CanUEven. The guide has the line for a terminal.",
  unsure: "It is not clear whether Microsoft's program took your yes. Press the button again, or go to the check, which says if it is missing.",
  odd: 'Something came back, but no date, so CanUEven does not count it as an answer. The guide has the line that shows it in a terminal.',
  unsupported: "Microsoft's program does not run on this kind of computer.",
  window: "The sign-in did not finish. If Microsoft's window named a reason, such as a rule of your company, ask IT. Otherwise try again.",
};
/** What Save waits for, by the step that is next. */
export const FIRST = {
  terms: "To save, accept Microsoft's terms, then check Work IQ.",
  signin: 'To save, sign in to Microsoft, then check Work IQ.',
  check: 'To save, check Work IQ first.',
};
// In this order: a sentence about a missing consent also says "sign in", one about billing also says "Forbidden", and a
// network that is gone is told as a failed sign-in too. 65004 is the person's own no to Microsoft's question.
const KINDS = [
  ['licence', NO_LICENCE],
  ['offline', /no such host|name or service not known|ENOTFOUND|EAI_AGAIN|network is unreachable|connection (?:refused|reset|timed out)|actively refused|did not properly respond|SSL connection could not/i],
  ['billing', /QuotaExhausted|no AI credits|out of credits|billing|spending limit|Copilot Credits/i],
  ['policy', /AADSTS(?:53\d{3,4}|50105)\b|conditional access|blocked by (?:your )?(?:policy|admin|organi[sz]ation)/i],
  ['consent', /AADSTS(?:65(?!004\b)\d{3,4}|90094|500011|700016)\b|required scopes|admin(?:istrator)? (?:approval|consent)|consent (?:is )?required|has not consented|service principal/i],
  ['refused', /not entitled|\bforbidden\b|\b403\b/i],
  ['signin', /AADSTS\d+|re-?authenticate|auth login|not signed in|no account|authentication failed|(?:login|interaction)[_ ]required|\b401\b|unauthori[sz]ed|sign[- ]?in (?:to continue|required|again)|please sign in|need to (?:log|sign) in|token (?:has |is )?expired|cancell?ed authentication/i],
];
/** What kind of failure these words are, or 'silent'. */
export const kindOf = (words) => KINDS.find(([, form]) => form.test(String(words ?? '')))?.[0] ?? 'silent';
/** Was that an answer to the question about the date? A failure can come without being marked as one, so an answer has to
 *  hold the year, or the day of the month (a day more or less: the computer that answers can be in another time zone). */
export function holdsToday(text, now = Date.now()) {
  const days = [-1, 0, 1].map((d) => new Date(now + d * 24 * 60 * MINUTE));
  if (/\b(?:error|failed|failure|exception|unable to|sorry)\b/i.test(String(text))) return false;      // a number in it is no date then
  return days.some((d) => new RegExp(`(?<!\\d)(?:${d.getFullYear()}|0?${d.getDate()})(?!\\d)`).test(String(text)));
}

/** Why the program did not start: npm's own code where it could not be fetched, else what the starter says. */
export function whyNotStarted(e) {
  const words = String(e?.words ?? ''), code = codeFrom(words);
  if (/was not found on this computer/.test(e?.message ?? '')) return 'npx';
  if (code === 'ENOSPC' || code === 'EDQUOT') return 'full';
  if (/^E(?:401|403|407|451)$|CERT|SELF_SIGNED|UNABLE_TO/.test(code)) return 'blocked';
  if (/^(?:ENOTFOUND|EAI_AGAIN|ECONN|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|ERR_SOCKET|FETCH_ERROR)/.test(code)) return 'offline';
  if (/No compatible WorkIQ/i.test(words)) return 'unsupported';
  if (/Failed to start WorkIQ|blocked by (?:group policy|your)|EACCES|EPERM/i.test(words)) return 'held';
  return e?.slow || /did not start in time/.test(e?.message ?? '') ? 'slow' : 'silent';
}

const ODD = /[&|<>^%!"\r\n]/;                                          // what a Windows window could read as something else
/** The program's command for another of its orders: [..., 'mcp'] -> [..., 'auth', 'login']. null: a command of the
 *  owner's own (WORK_IQ_CMD) whose last word is not "mcp", or that a Windows window could read as something else. */
export function commandFor(command, order) {
  if (command?.at(-1) !== 'mcp' || command.length < 2) return null;
  const all = [...command.slice(0, -1), ...order];
  return all.some((a) => ODD.test(a)) ? null : all;
}
/** Windows: Microsoft's sign-in belongs to the window of the program that asks for it, so it needs one that can be seen.
 *  It closes by itself; after a failure it stays until a key is pressed, so that Microsoft's own words can be read.
 *  How the window ended says nothing: its exit code does not come back through "start /wait" (GitHub's Windows, Dec 30,
 *  2026: a window that was ended after a failure gave 0). So only a sign-in that ended well writes the file `mark`. */
export const signInLine = (command, mark) => `start "Microsoft sign-in" /wait cmd /s /c "call ${shellLine(command)} && echo ok>${shellLine([mark])} || (pause & exit 1)"`;
/** Where that file goes: a new name each time. A folder whose name the window could misread gives way to the one CanUEven runs in. */
export function markFor(folder = os.tmpdir()) {
  const name = `canueven-signed-in-${randomBytes(8).toString('hex')}`;
  return ODD.test(folder) ? name : path.join(folder, name);
}

/** command(): the program's command as it is now. note(sentence): for the log. running(): started for a step, or not. */
export function workIqSetup({ command, note = () => {}, make = toolProgram, platform = process.platform, start = spawn, wait = WAIT }) {
  let step = 'terms', doing = null, why = '', signed = false, refused = false, accepted = false, passed = false, went = '';      // accepted: the terms, by a press here; went: the last step, if it ended well
  const byHand = () => !commandFor(command(), ['auth', 'login']);
  /** May Save start the program? A command of the owner's own is theirs: it has no steps here. */
  const ready = () => passed || byHand();
  const view = () => ({ step, first: ready() ? '' : FIRST[step] ?? FIRST.check, doing: doing?.what ?? '', went, why: why && WHY[why], ...(accepted ? { accepted } : {}), ...(byHand() ? { hand: true } : {}), ...(platform === 'win32' ? { windows: true } : {}) });

  /** The program for one step. It goes when the step is over: the one that answers questions is another. */
  async function withProgram(mine, use) {
    const program = mine.program = make(command(), { startMs: wait.start });
    try {
      let tools;
      try { tools = await program.tools(); } catch (e) { return whyNotStarted(e); }
      return mine.stopped ? '' : await use(program, tools);
    } finally { program.stop(); }
  }
  const steps = {
    terms: (mine) => withProgram(mine, async (program, tools) => {
      const accept = tools.find((t) => t.name.toLowerCase().replace(/[-_.]/g, '') === 'accepteula');
      if (!accept) return 'terms';
      mine.sent = true;                                                  // from here on a lost reply says nothing about the yes
      const said = await program.call(accept.name, { eulaUrl: TERMS_AT }, { timeoutMs: wait.terms }).catch(() => null);
      if (!said) return 'unsure';
      if (said.failed) return 'terms';
      if (!mine.stopped) { step = 'signin'; refused = false; }
      accepted = true;
      return '';
    }),
    signin: async (mine) => {
      const line = commandFor(command(), ['auth', 'login']), env = withoutSecrets(), mark = platform === 'win32' ? markFor() : '';
      const child = mine.child = platform === 'win32' ? start(signInLine(line, mark), { shell: true, env, stdio: 'ignore', windowsHide: true })
        : start(line[0], line.slice(1), { env, stdio: 'ignore', detached: true });      // a group of its own, so that all of it can be ended
      let timer;
      const code = await new Promise((r) => { child.once('error', (e) => r(e?.code === 'ENOENT' ? 'npx' : 1)); child.once('exit', (c) => r(c ?? 1)); timer = setTimeout(() => { end(mine); r(1); }, wait.signin); timer.unref(); });
      clearTimeout(timer); mine.child = null;
      const good = mark ? fs.existsSync(mark) : !code;
      if (mark) try { fs.rmSync(mark, { force: true }); } catch { /* held by a virus scanner: it holds nothing but "ok" */ }
      if (!good) return code === 'npx' ? 'npx' : 'window';
      if (!mine.stopped) { step = 'check'; signed = true; passed = false; }      // it can be another account
      return '';
    },
    check: (mine) => withProgram(mine, async (program, tools) => {
      if (!tools.some((t) => t.name === 'ask')) return 'silent';
      const got = await program.call('ask', { question: CHECK_QUESTION }, { timeoutMs: wait.check, signal: mine.gone.signal }).catch((e) => ({ failed: true, text: e.message, slow: e.slow }));
      if (mine.stopped) return '';
      const said = kindOf(got.text);
      if (!got.failed && said === 'silent' && holdsToday(got.text)) { step = 'answered'; signed = false; refused = false; passed = true; return ''; }
      const kind = got.slow ? 'slow' : said === 'silent' && !got.failed && got.text.trim() ? 'odd' : said;
      passed = false;
      if (kind === 'licence') { refused = true; accepted = false; }
      step = kind === 'licence' ? 'terms' : kind === 'signin' ? 'signin' : 'check';
      return kind === 'signin' && signed && platform === 'win32' ? 'unseen' : kind;
    }),
  };
  function end(mine) {
    mine?.gone.abort(); mine?.program?.stop({ now: true });
    const child = mine?.child;
    if (!child) return;
    if (platform !== 'win32' && child.pid) try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone already */ }
    endAll(child, platform);
  }
  return {
    view,
    /** Begins a step; the screen asks view() how it goes. One at a time: a second press changes nothing. */
    go(what) {
      if (doing || byHand() || !steps[what] || (what === 'signin' && step === 'terms')) return view();      // no sign-in before the terms
      const mine = doing = { what, stopped: false, gone: new AbortController(), program: null, child: null };
      why = went = '';
      mine.done = Promise.resolve().then(() => steps[what](mine)).catch(() => 'silent').then((kind) => {
        if (mine.stopped) return;
        why = kind; went = kind ? '' : what; doing = null;
        note(kind ? `Work IQ, ${what}: ${WHY[kind]}` : { terms: "Microsoft's terms for Work IQ were accepted by a press in Settings", signin: 'The Microsoft sign-in window was closed', check: 'Work IQ answered the check' }[what]);
      });
      return view();
    },
    /** Called off by the person, or CanUEven is closing. What was reached before stays. */
    stop() { const mine = doing; if (mine) { mine.stopped = true; doing = null; went = ''; why = mine.sent && step === 'terms' ? 'unsure' : ''; end(mine); } return view(); },
    /** Work IQ is in use through this program already: what is left is the check, unless that said the terms are missing. */
    inUse() { if (refused) return; passed = true; if (step === 'terms' && !doing) step = 'check'; },
    /** A question or a save was told that the terms are missing: their button comes next. */
    noTerms() { refused = true; accepted = passed = false; if (!doing) { step = 'terms'; why = 'licence'; } },
    ready,
    done: () => doing?.done ?? Promise.resolve(),
  };
}
