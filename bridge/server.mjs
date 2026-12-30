// The bridge: the part of CanUEven that the phone talks to.
//
// It runs on the computer next to LM Studio. It serves the page the Even app opens, turns
// microphone audio into text, asks the model, and returns the reply for the glasses
// display. It also serves the app's own screens (Home, Try it, Settings), but only to
// this computer.
//
// Privacy by design:
//   - By default it only talks to model and speech servers on this computer or the private
//     network (it refuses to start otherwise, unless ALLOW_REMOTE=1).
//   - A cloud service (PROVIDER=openai, anthropic or copilot) is used only if the owner chooses it.
//     Then the question's text goes to that service; audio never leaves this computer.
//   - Every request must carry the bridge key (part of the address in the code the phone scans).
//   - Questions, replies and audio are held in memory only. They are not logged unless
//     LOG_TEXT=1, and never while Work IQ is on.
//   - Work IQ (company information from Microsoft 365, through Microsoft's Work IQ program or
//     through LM Studio) is off unless the owner switches it on, and then only with the local
//     model. With it on, answers go to another device only over an encrypted connection. The
//     rules are in workiq.mjs.
//
// Settings come from the environment or from a ".env" file in this folder, which the
// Settings screen writes (see .env.example). All are optional.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  parseCommand, isLocalUrl, hostAllowed, isLoopbackAddress, newToken, tokenOk, wavFromPcm,
  hostOnInternet, hasSpeech, pcmToFloat32, cleanTranscript, cleanReply, noAnswer, phoneTargets, onlyEncrypted, onlyFromAnywhere, isLocalOnlyHost, qrSvg, isLocalHost, speechLanguages,
  likeliest, lanInterfaces, noNetwork, languageNote, nowNote, isChinese, forgetAfterMs, makeForgetting, cameOverVpn, splitReply,
  speechModelProblem, isWebPage, isRefusal, retryLater, oneAtATime, sttServerError, sttCommandError, isBatchFile, speechPartMessage, withoutPaths,
  openInBrowser, plainSaveError, writeText, fitsMemory, tooSmallForAModel, savedKey, AT_START, whisperFeatures, phonePage, phonePages } from './lib.mjs';
import { workIqConfig, withSource, programLookUp, NEEDS_ENCRYPTION, WORK_IQ_PROGRAM, LICENCE_FIRST } from './workiq.mjs';
import { workIqSetup } from './workiq-setup.mjs';
import { toolProgram, stopAllNow, STOPPED as WORK_IQ_STOPPED } from './mcp.mjs';
import { makeProvider } from './providers.mjs';
import { stopCopilot } from './copilot.mjs';
import { firstOf, makerOf } from './copilot-models.mjs';
import { fetchPart, partView, removePart, stopFetch, tidyPart } from './copilot-part.mjs';
import { dataPaths, loadSettings, settingsUnseen, withoutSecrets, saveSettings, readSettings, settingsView, settingsChanges, keyRemoval, keyToTry, refusedKey, chineseOf, DEFAULT_SYSTEM, SERVICES, serviceOf } from './settings.mjs';
import { startLmStudio, LMS_REFUSED, lmStudioStarting, lmStudioState, lmStudioForHere, isTranslated, onThisComputer, NOT_OPENED, suggestModel, smallerModel, freeSpace, tooFull, memoryHere, wantedContext } from './lmstudio.mjs';
import { NOTE_NAME, programOnDisk, windowChoice, windowView, windowNodeProblem, noted, noteReason, forgetNoWindow } from './app/window.mjs';
import { runningText, stateText } from './app/print.mjs';
import { say, startLanguage } from './app/say.mjs';
import { wordsIn } from './glasses/language.js';
import { ZH as SCREEN_ZH, FORMS as SCREEN_FORMS } from './panel/settings-words.js';
import { runningCopyAnswers, againNote, AGAIN_FRESH_MS } from './app/again.mjs';
import { checkForUpdate, downloadUpdate, updateState, forgetUpdate, isCheckout, updateSource, proxyInWay } from './update.mjs';
import { speechFetch } from './speech-get.mjs';
import { makeSeal } from './sealed.mjs';
import {
  APP_RULES, BUILDER, MAX_REQUEST, appRequest, appName, buildMessages, extractHtml, NOT_AN_APP, codeProblem, appProblem, withReporter, makeStore, newAppId,
} from './apps.mjs';
import { typedHere } from './features/reminders.mjs';
import { glassApps, appReminderCount } from './features/glassapps.mjs';
import { connectorsFor } from './connectors/index.mjs';
import { makeMaker, DECLINED, stoppedByWorkIq } from './builder/maker.mjs';
import { olderLine } from './features/older.mjs';
import { whoBuilds, sendToBuild, holdsBack, looksWith, lookFirst, DAY_MS, TODAY } from './builder/stays.mjs';
import { makeBuilder, buildChanges, chosen as chosenBuilder, builderView, bestOf, companyFor, nameOf, nobodyFor, notBuilt, apartFrom, apartWhy, sameBuilder, chosenModel as chosenBuildModel } from './builder/model.mjs';
import { wishFor, answerKind, changeFor, whereFor } from './builder/wish.mjs';
import { together, shapes } from './builder/together.mjs';
import { mayUse, OWN } from './assistant/allowed.mjs';   // chat: off means off
import { readReminders, switches } from './features/reminders.mjs';
import { sightOn, waitsForTap, askFirst, takeAsked, follow, stillAsAsked, forgetAsked } from './assistant/sight.mjs';
import { noMoreOf, pictureAgain, pictureHeld } from './features/photo.mjs';
import { onStep } from './features/steps.mjs';
import { shownApp } from './features/builder.mjs';
import { countingTakes } from './features/counting.mjs';
import { alongHeld } from './features/along.mjs';
import { bringBesides, wakeWaiting } from './features/stage.mjs';
import { carriedHeld, dropCarried } from './features/carried.mjs';
import { deskBefore, deskAgain, deskSaw, deskLeaves, answersHeld, onDraft, forDesk, textsHeld } from './features/desk.mjs';
import { whereIs } from './features/said.mjs';
import { againIn, putRightIn } from './features/talk.mjs';
import { fixesNote, passUsed } from './features/kept.mjs';
import { FEATURES, featureFor, featureRoute, forgetFeatures } from './features/index.mjs';
import { noteDeed, noteOrder, stillThere, takeDeed } from './features/takeback.mjs';
import { saysYes } from './features/closes-card.mjs';
import { ofAThing } from './features/thread.mjs';
import { wordsToHear as readWords, putRight } from './features/speech.mjs';
import { convert } from './features/taiwan.mjs';
import { MODEL, hearsAll, modelHere, fetchModel, removeDamaged, openModel } from './speech.mjs';
import { makeListening, finished, steady, soFar } from './listening.mjs';
import { makeChat } from './chat/index.mjs';   // chat:
import { makePages } from './pages.mjs';
import { timePutRight } from './assistant/whole.mjs';
import { AGAIN, askAgain, rightLanguage, nothingNew, nothingText, onlyNew, spokenAgain, correction, straight, opening } from './answers.mjs';
import { nothingDone } from './assistant/nothing.mjs';
import { wishes } from './talk/two.mjs';
import { wholeWish } from './talk/timer.mjs';
import { things } from './talk/on-list.mjs';
import { thing } from './talk/things.mjs';
import { SORT, untag, untagPartial, untagMessage, offers, offersBut, meantLine, above, lineAbove, didYouMean } from './assistant/meant.mjs';
import { formsOf, noteFor, firstNoteFor, offerOf, lineOf, isAsked, mayBeNone } from './assistant/reword.mjs';
import { framed, chatty, timerLine, whoFor, saidWho, WHO_MOST } from './assistant/frame.mjs';
import { timerCard } from './features/stated-time.mjs';
import { sizeRequest } from './features/size.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const paths = dataPaths(here);
loadSettings(paths.settings);

const env = process.env;
// The library that runs the speech models would send reports on its use to Microsoft: off, before it is
// loaded. ORT_DISABLE_TELEMETRY does it on Mac and Linux. On Windows this version does not read it; there the library
// does not sign up as a source of reports when it takes itself to be under its own tests. That switch is its own,
// not one it offers, so test/windows-reports.test.mjs sees that the library still has it. Programs started from here
// do not get it (settings.mjs, withoutSecrets). It changes nothing else: at 1.30.0 only core/platform/windows/
// telemetry.cc (the constructor) and core/platform/posix/telemetry.cc ask for it.
env.ORT_DISABLE_TELEMETRY = '1';
if (process.platform === 'win32') env.ORT_RUNNING_UNIT_TESTS = '1';
// ---- fixed while the bridge runs ------------------------------------------------------
const PORT = Number(env.PORT || 8787);
const HOST = env.HOST || '0.0.0.0';
/** Given by the computer (an environment variable; some programs set HOST), which wins over the settings file. */
const fromOutside = (name) => env[name] !== undefined && env[name] !== readSettings(paths.settings)[name];
/** What to do about a wrong setting, where it really is: Settings cannot be opened when CanUEven does not start. */
const correctIt = (name) => `${fromOutside(name)
  ? `It does not come from CanUEven's settings file but from an environment variable of this computer, with the name ${name}. Remove that variable`
  : `Correct the line that starts with ${name} in ${paths.settings}, or remove it`}, then start CanUEven again.`;
if (!Number.isInteger(PORT) || PORT < 0 || PORT > 65535) {               // 0, any free one, is for the checks
  console.error(`Refusing to start: PORT is "${env.PORT}", and it has to be a number from 1 to 65535. ${correctIt('PORT')}`);
  process.exit(1);
}
// HOST set to this computer's own address (a company laptop whose firewall question cannot be
// answered): the bridge takes no connection from another device, so no Wi-Fi code is offered.
const LOCAL_ONLY = isLocalOnlyHost(HOST);
const MAX_BODY = 2 * 1024 * 1024;          // 2 MB is about 60 s of 16 kHz audio
const MAX_AUDIO_BODY = 32000 * 31;         // 30 s of 16 kHz 16-bit sound, the page's limit, and a second
                                           // to spare: the page's last chunk can run a little past it
const LM_FETCH_EVERY_MS = Number(env.LM_FETCH_EVERY_MS) || 2000;   // how often a model download is looked at
const sdkPath = env.SDK_PATH || path.join(here, 'node_modules/@evenrealities/even_hub_sdk/dist/index.js');
const VERSION = JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8')).version;
// The standard built-in speech model, and the only one for languages the other (speech.mjs) cannot
// hear. Its name, its download in MB and the sizes of its files belong together: change them together.
const WHISPER = 'Xenova/whisper-base', WHISPER_MB = 77;
const WHISPER_BYTES = { 'onnx/encoder_model_quantized.onnx': 23200850, 'onnx/decoder_model_merged_quantized.onnx': 53707539 };
const WHISPER_JSON = ['config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json'];
/** The built-in speech model for these languages. better: the person chose "Hears better" in Settings,
 *  a model with a licence of its own: without that choice nothing of it is ever downloaded.
 *  STT_MODEL names another Whisper model instead. */
const speechModelFor = (languages, better, chosen = '') => chosen || (better && hearsAll(languages) ? MODEL.name : WHISPER);
const megabytes = (name) => ({ [MODEL.name]: MODEL.mb, [WHISPER]: WHISPER_MB }[name] ?? 0);

// ---- everything the Settings screen can change while the bridge runs -------------------
/** Work out the configuration from the settings. Throws a sentence a person can act on,
 *  so a bad setting is refused both at start and when it is changed in the app. */
function readConfig(env) {
  const provider = makeProvider(env);                                    // where the answers come from
  const llmUrl = (env.LLM_URL || 'http://127.0.0.1:1234/v1').replace(/\/$/, '');
  const sttUrl = (env.STT_URL || '').replace(/\/$/, '');
  const sttCmd = env.STT_CMD || '';
  const sttMode = sttUrl ? 'server' : sttCmd ? 'command' : 'built-in';
  const allowedHosts = (env.ALLOWED_HOSTS || '').split(',').map((s) => s.trim()).filter(Boolean);

  // refuse to send anything outside this PC or the private network
  // (speech never leaves it; the model only does when the owner chose a cloud service)
  for (const [name, url] of [...(provider.cloud ? [] : [['LLM_URL', llmUrl]]), ['STT_URL', sttUrl]]) {
    if (url && !isLocalUrl(url) && env.ALLOW_REMOTE !== '1') {
      throw new Error(`${name} (${url}) is not on this PC or the private network.\n`
        + 'Questions and speech would leave your network. If that is really intended, set ALLOW_REMOTE=1.');
    }
  }

  // the address the phone uses away from this PC's Wi-Fi (optional)
  let remoteUrl = '';
  if (env.REMOTE_URL) {
    let u = null;
    try { u = new URL(env.REMOTE_URL); } catch { /* reported below */ }
    if (!u || !/^https?:$/.test(u.protocol)) throw new Error(`REMOTE_URL (${env.REMOTE_URL}) is not a web address.`);
    if (u.protocol !== 'https:' && !isLocalHost(u.hostname)) {
      throw new Error(`REMOTE_URL (${env.REMOTE_URL}) must start with https://.\n`
        + 'Without it, questions and answers would cross the internet unencrypted.');
    }
    remoteUrl = u.origin;
    allowedHosts.push(u.hostname);
  }

  const languages = speechLanguages(env.STT_LANGUAGE);                   // what speech may be in; [] = any language
  const workIq = workIqConfig(env, { cloud: provider.cloud, llmUrl });      // null, or { via, tools, server or command }
  if (workIq && hostOnInternet(sttUrl)) {
    throw new Error(`Work IQ is on, so speech must be turned into text on this computer or in your own network.\nSTT_URL (${hostOnInternet(sttUrl)}) is on the internet. Open the settings file (bridge/.env) and take out the line that starts with STT_URL, or leave Work IQ off (the line WORK_IQ=1).`);
  }

  return {
    provider, builder: makeBuilder(env, provider, { workIq: Boolean(workIq) }), llmUrl, sttUrl, sttCmd, sttMode, allowedHosts, remoteUrl, workIq,
    system: env.SYSTEM || DEFAULT_SYSTEM,
    nameLanguage: !env.SYSTEM,                                           // with our own instruction, a Chinese question asks for a Chinese answer
    sttModel: sttMode === 'server' ? env.STT_MODEL || 'whisper-1' : speechModelFor(languages, env.BETTER_HEARING === '1', env.STT_MODEL),
    sttApiKey: env.STT_API_KEY || '',
    languages,
    sendAfterPause: env.SEND_AFTER_PAUSE === '1',                        // a question goes out by itself when the person stops speaking
    chinese: chineseOf(env),                                             // Simplified or Traditional characters
    logText: env.LOG_TEXT === '1' && !workIq,                              // company information is never printed
    showThinking: env.SHOW_THINKING === '1',
    think: env.THINK === '1' || env.SHOW_THINKING === '1',                // otherwise a local model that can think is asked to skip it
    forgetAfterMs: forgetAfterMs(env.FORGET_AFTER_MIN),
  };
}

let cfg;
try { cfg = readConfig(env); } catch (e) { console.error(`Refusing to start: ${e.message}`); process.exit(1); }

// ---- bridge key ---------------------------------------------------------------------
let oldKey;
try { oldKey = env.BRIDGE_TOKEN || savedKey(paths.token, AT_START); } catch (e) { console.error(`Refusing to start: ${e.message}`); process.exit(1); }
const TOKEN = oldKey || newToken();
/** Is it certain that nothing of a person is held, here or on a phone? Only on the very first start, before anything was asked and
 *  before any phone or glasses page came. Not certain is the rule: a phone keeps timers and lists that nobody can count from here. */
let untouched = !oldKey && ![paths.token, paths.seal, paths.kept, paths.apps].some((f) => fs.existsSync(f));
// pc/desk, pc/along: how an open page of this computer looks for texts, every few seconds
const TOUCHES_NOTHING = /^(?:pc\/(?:desk|along)|settings(?:\/models)?|start-lm-studio|lmstudio\/\w+|copilot\/\w+|workiq\/\w+|update\/\w+|holding\/told)$/;
let seal;
try { seal = makeSeal({ file: paths.seal, token: TOKEN, wasThere: Boolean(oldKey), given: Boolean(env.BRIDGE_TOKEN), log: (line) => log(line) }); } catch (e) { console.error(`Refusing to start: ${e.message}`); process.exit(1); }   // the code for the phone
/** A folder that cannot be written (or a full disk) is said in plain words, with the
 *  "Refusing to start" the start windows look for, rather than as a program error. */
function orRefuse(save) {
  try { save(); } catch (e) { console.error(`Refusing to start: ${plainSaveError(e, paths.dir)}`); process.exit(1); }
}
if (!oldKey) orRefuse(() => fs.mkdirSync(paths.dir, { recursive: true }));
/** A new key is saved by the copy that has the port, and only then: of two first starts at the
 *  same moment, the one that runs decides, and the other finds that key in the file. */
function saveNewKey() {
  if (oldKey) return;
  const damaged = fs.existsSync(paths.token);
  orRefuse(() => writeText(paths.token, TOKEN + '\n'));
  if (damaged) console.log('The file with the key to CanUEven (.bridge-token) was damaged, so there is a new key. If a phone was connected before, scan the new code on Home.');
}
// The errors from saving a file (Settings, a built app) that plainSaveError puts in plain words
const SAVE_FAILED = new Set(['ENOSPC', 'EDQUOT', 'EBUSY', 'EACCES', 'EPERM', 'EROFS', 'EEXIST', 'ENOTDIR']);

// ---- asking the model ----------------------------------------------------------------
/** Ask the model. With onProgress, the reply is streamed and onProgress({ thinking, answer })
 *  is called as it arrives. cancel is an AbortSignal: the phone went away, stop the model.
 *  Questions are answered one at a time, so the conversation stays in order. */
let history = [], lastUsed = 0;
// Every question has a name of its own (turn), which its entries in the conversation carry. The
// page sends it back to have that answer changed, or that question replaced. lastAsked is the last
// question, answered by the model or not, for "No, I said ...": in memory only, like the rest.
let lastAsked = null;                      // { turn, text, timers }: timers: the ones it has started, [{ seconds, label }]
/** The idle time counts from now: something was asked that did not go to the model as a question. */
const idleFromNow = () => { usedNow(); idleFrom(cfg.forgetAfterMs); };
const newTurn = (pc = false) => (pc ? 'c' : '9') + crypto.randomBytes(6).toString('hex').slice(1);      // pc: asked on this computer's own page, not on the glasses (sideOf in features/desk.mjs)
const answerOf = (turn) => (turn ? history.find((m) => m.turn === turn && m.role === 'assistant') : null);
/** The conversation as the model gets it: without what CanUEven notes on it. */
const forModel = (talk) => talk.map(({ role, content }) => ({ role, content }));
/** Takes a question that was misheard, and its answer, out of the conversation. */
const dropTurn = (turn) => inTurn(() => { for (let i = history.length - 1; i >= 0; i--) if (history[i].turn === turn) history.splice(i, 1); });
/** Out of the conversation, to keep it short. With Work IQ on no answer goes to the computer, so none is held for that. */
const dropOldest = (talk) => { const m = talk.shift(); if (!cfg.workIq) deskLeaves(m, talk); };
const inTurn = oneAtATime();
let workIqError = '';                      // why the last question could not use Work IQ, for the status
// the conversation leaves memory when the idle time after the last answer runs out
const forgetting = makeForgetting(() => forgetAll('idle'));
// Reset, the idle time, switching Work IQ and choosing another model all forget the same
// things: the conversation, and Work IQ's last error, which can quote the question and what
// Work IQ found. forgotten counts how often that happened, so that a question that was already
// running does not write Work IQ's error back afterwards (the conversation it writes to is
// the old list already, and the idle timer it starts again only forgets once more).
let forgotten = 0;
// A random mark that is new at every start and whenever the model, the service or Work IQ is changed. What a
// tool on the page holds (a practice talk, steps, a quiz) comes back with the mark it was made under, and with
// an old one it goes to no model: it can be from the time Work IQ was on (settingsChanged in features/said.mjs).
let since = crypto.randomUUID();
const COMES_BACK = ['practice', 'steps', 'quiz', 'shape'];              // the tools whose words the page sends back for a model
/** What the glasses get to show. The rules write their titles (购物清单) in Simplified: here they take the characters chosen in Settings. */
const titled = async (tool, ctx) => (!ctx.zh || !tool ? tool : { ...tool, ...(typeof tool.title === 'string' ? { title: await ctx.script(tool.title) } : {}), ...(tool.kind === 'did' && tool.also ? { also: await Promise.all(tool.also.map((t) => titled(t, ctx))) } : {}) });
const allTitled = async (also, ctx) => also && Promise.all(also.map(async (a) => ({ ...a, tool: await titled(a.tool, ctx) })));
// Timers stand still while the computer sleeps, so the clock is looked at too, when a request comes
// in (forgetAt; 0 while something is being answered). heldUntil: a picture waits at least so long for
// its question. answering: how many answers are being written; the idle time starts after the last.
// dueThen: when it is to be forgotten once nothing is being answered any more (0: nothing is held).
let forgetAt = 0, heldUntil = 0, answering = 0, dueThen = 0;
let longestHold = 0;                       // the longest a picture was ever given to wait
// These are times of the computer's clock, which can be set back: they move back with it (measured
// against time that only goes forward), or what is held would be kept for as long as the jump.
let clockSeen = Date.now(), clockRan = performance.now();
function caughtUp() {
  const at = Date.now(), ran = performance.now(), by = at - clockSeen - (ran - clockRan);
  clockSeen = at; clockRan = ran;
  if (by >= -2000) return;
  lastUsed += by;
  if (forgetAt) forgetAt += by;
  if (dueThen) dueThen += by;
  if (heldUntil) heldUntil += by;
}
/** Now, on the clock as it is after any such jump. */
function usedNow() { caughtUp(); lastUsed = Date.now(); }
function startAnswer() { caughtUp(); if (!answering++) dueThen = forgetAt; forgetAt = 0; forgetting.busy(); }
/** ms: the idle time starts again. Without it, for what is not part of the conversation, the time that was left goes on. */
function endAnswer(ms) { caughtUp(); answering--; if (ms === undefined) goOnTo(dueThen); else idleFrom(ms); }
function idleFrom(ms) { caughtUp(); goOnTo(Date.now() + Math.max(ms, heldUntil - Date.now())); }
function goOnTo(when) {
  if (answering) { dueThen = when; return; }
  // never further off than a whole wait: the computer's clock set back would keep the conversation for as long as it was set back
  forgetAt = when && Math.min(when, Date.now() + Math.max(cfg.forgetAfterMs, longestHold));
  if (forgetAt) forgetting.idle(forgetAt - Date.now());
}
const forgetIfOld = () => { caughtUp(); if (forgetAt && Date.now() > forgetAt) forgetAll('idle'); };
/** why: 'idle' (the time ran out), 'new' (a new conversation), 'everything' (asked for) or 'settings' (another model, Work IQ). */
// Another one with each "forget everything". A page that sees it change clears its timers, lists and steps, also one
// that was asleep when it was said, or since before a restart: the mark is kept on disk. It holds the time, nothing else.
const wipedFile = path.join(paths.kept, 'forgot-at');
let wiped = '';
try { wiped = fs.readFileSync(wipedFile, 'utf8').replace(/\D/g, '').slice(0, 16); } catch { /* never yet */ }
function markWiped() {
  wiped = String(Math.max(Date.now(), Number(wiped) + 1));
  // not written: after a restart the screens see the mark of before, or none, and clear themselves
  try { fs.mkdirSync(paths.kept, { recursive: true }); fs.writeFileSync(wipedFile, wiped, { mode: 0o600 }); } catch { /* as said */ }
}
function forgetAll(why) { if (why === 'everything') markWiped(); forgetAt = 0; dueThen = 0; heldUntil = 0; history = []; lastAsked = null; workIqError = ''; forgotten++; forgetting.stop(); unkept = false; forgetAsked(); if (why === 'settings') since = crypto.randomUUID(); forgetFeatures(why); maker.forget(why); if (why === 'everything') for (const [id, j] of jobs) if (j.state === 'failed') jobs.delete(id); helper.forget(why); }   // chat: helper

// Work IQ through Microsoft's own program (WORK_IQ_VIA=program): started when first needed,
// kept running between questions, and stopped when it is no longer wanted.
let workIqProgram = null;
function lookUpFor(workIq) {
  if (workIq?.via !== 'program') return null;
  const shown = workIq.command.join(' ');
  if (workIqProgram?.shown !== shown) { workIqProgram?.stop(); workIqProgram = toolProgram(workIq.command); }
  const lookUp = programLookUp(workIqProgram, workIq), told = (f) => (...a) => f(...a).catch((e) => { if (e.message === LICENCE_FIRST) setUpWorkIq.noTerms(); throw e; });
  return { ...lookUp, call: told(lookUp.call), check: told(lookUp.check) };      // the sentence names a button in Settings: it has to be there
}
function stopWorkIqProgram() { workIqProgram?.stop(); workIqProgram = null; }
/** The terms, the sign-in and the check in Settings, each on its own press (workiq-setup.mjs). */
const setUpWorkIq = workIqSetup({ command: () => { try { return env.WORK_IQ_CMD ? parseCommand(env.WORK_IQ_CMD) : WORK_IQ_PROGRAM; } catch { return []; } }, note: (what) => log(what) });
const workIqSetupView = () => { if (cfg.workIq?.via === 'program') setUpWorkIq.inUse(); return setUpWorkIq.view(); };
// Work IQ switched off or changed in Settings: a question that may use it ends at once, at the model too. Stopping
// the program is not enough: LM Studio looks up by itself, and an answer may be in the making from what was found.
let workIqChanged = new AbortController();
let workIqLeftAt = 0;                                                   // when it was last switched off or changed
// The moment Work IQ was last on (a time, nothing else) is kept beside the settings, so that a restart does not forget
// it. With it on at the start, or a note that cannot be read: now.
const workIqNote = path.join(paths.local, 'workiq-on-at');
function noteWorkIq() {
  workIqLeftAt = Date.now();
  try { fs.mkdirSync(paths.local, { recursive: true }); fs.writeFileSync(workIqNote, String(workIqLeftAt)); } catch { /* it holds until CanUEven is closed */ }
}
/** For one question. cancel: what the model is to be called off by. end(e): the error to show for e. */
function untilWorkIqChanges(workIq, cancel) {
  const off = workIq ? workIqChanged.signal : null;
  return {
    cancel: off ? AbortSignal.any([cancel, off].filter(Boolean)) : cancel,
    check() { if (off?.aborted && !cancel?.aborted) throw new Error(WORK_IQ_STOPPED); },
    end: (e) => (off?.aborted && !cancel?.aborted ? new Error(WORK_IQ_STOPPED) : e),
  };
}
// The bridge is exiting: timers no longer run, so the program is killed at once, and so is
// one that was told to stop a moment ago (Settings, a failed start) and is still running.
process.on('exit', () => { workIqProgram?.stop({ now: true }); workIqProgram = null; stopAllNow(); });

/** A model on the internet, or on a computer that is not in the own network. */
const far = (c) => c.provider.cloud || !isLocalUrl(c.llmUrl);
const sameService = (a, b) => a.provider.name === b.provider.name && (b.provider.cloud || a.llmUrl === b.llmUrl);
/** A question goes where it would have gone when it came in (then: the settings of that moment), or
 *  stays nearer: never to a service on the internet that was chosen since, while it waited its
 *  turn or while its speech was turned into text. */
function notElsewhere(then, zh) {
  if (then.unseen && cfg.provider.cloud) {
    const who = decliner(cfg.provider);
    throw Object.assign(new Error(!zh ? `Your AI is ${who} now. Ask again to send this there.` : cfg.chinese === 'traditional' ? `現在回答的是 ${who}。請再問一次，才會傳過去。` : `现在回答的是 ${who}。请再问一次，才会发过去。`), { status: 409 });
  }
  if (far(cfg) && !sameService(then, cfg)) throw new Error(zh ? '设置刚刚改了，请再问一次。' : 'The settings were just changed. Ask again.');
}

/** The settings a request comes in with. unseen: its page still names another AI than the company that answers now, so
 *  what is said there was not meant for that company, and no model gets it. The page looks again, and the next one goes. */
function cameInWith(req) {
  const shown = req.headers['x-canueven-shown'];
  return cfg.provider.cloud && shown && shown !== cfg.provider.name ? { ...cfg, unseen: true } : cfg;
}
// Other settings are heard of at once by an open page, with the question it keeps open here: it looks what they are.
// Also when it missed the change, and still names another AI than the company that answers.
bringBesides((ctx) => () => (ctx.cfg === cfg && !ctx.unseen ? null : { settings: true }));

function chat(text, options = {}) {
  return inTurn(() => answer(text, options));
}
async function answer(text, { onProgress = null, cancel = null, encrypted = false, cameIn = forgotten, zone = '', turn = '', cameWith = cfg, sort = false, system: own = '', joined = false, whole = '', offerTo = null }) {
  if (cancel?.aborted) throw new Error('The question was cancelled.');
  notElsewhere(cameWith, isChinese(text));
  const { provider, llmUrl, system = '', nameLanguage, chinese, forgetAfterMs, workIq, think } = { ...cfg, ...(own ? { system: own } : {}) };   // the settings as they are when the question starts
  // Work IQ may have been switched on while this question waited its turn: the rule that
  // another device gets answers only over an encrypted connection holds now, too.
  // A caller that does not say how the question came in counts as not encrypted.
  // Refused before the timer is touched, so the one set by the last answer still runs.
  if (workIq && !encrypted) return { reply: NEEDS_ENCRYPTION, model: '', usedWorkIq: false, refused: true };
  // "shorter" after an answer made from an app: it would work on the answer before, which is not the one meant
  if (unkept && aside && AGAIN.includes(spokenAgain(text))) return { reply: await inChosenScript(notKept(text), cfg.chinese), model: '', usedWorkIq: false, unsent: true };
  // a sentence that names an app, while the switch is on; of one with an order in it, the whole sentence counts
  const first = sightFirst((joined && whole && namesApp(whole)) ? whole : text, { system: own, joined });
  if (first && !first.under) return first;
  startAnswer();                                                          // no timer forgets the conversation while it is in use
  const era = forgotten;
  if (Date.now() - lastUsed > forgetAfterMs) history = [];                // forget an old conversation
  usedNow();
  // cameIn: what forgotten was when the question came in. Forgotten since then, while it waited its
  // turn: it still gets its answer, but it does not become part of the new conversation.
  const talk = cameIn === forgotten ? history : [];
  const mine = { role: 'user', content: text, turn };
  talk.push(mine);
  let sofar = '';                                                         // the answer as far as it has come
  const until = untilWorkIqChanges(workIq, cancel);
  while (talk.length > 10 || talk[0].role !== 'user') dropOldest(talk);       // keep it short; always start with a question
  try {
    const asBefore = forModel(talk);
    const note = nowNote(text, Date.now(), zone, chinese) + (nameLanguage ? languageNote(text, chinese) : '');     // for the model only: not shown, not kept
    await loadScripts();                                                  // the answer is written in the chosen characters, also while it streams
    const sorts = sort && !workIq;                                        // the model says "order" or "question" first (assistant/meant.mjs)
    // an order about a timer, a reminder or a list: asked to write it again in a form the rules know (assistant/reword.mjs)
    // What leaves this computer says nothing of what is kept or running here: elsewhere the forms are chosen by the
    // words alone, as if there were a timer and a list. offerOf throws away what does not fit
    const far = provider.cloud || !onThisComputer(llmUrl);
    // On this computer the model first fills in a short form: which deed, of what, how long or when. What holds against the
    // sentence is offered at once, in a line built here. Any other sentence is an ordinary question; only where the form
    // could not be asked for (a server that takes none, a plain question) do the plain forms below come in, as before
    // when a short request goes wrong, the question itself is still asked; it says what is wrong if that does too
    const asksOn = (e) => { until.check(); if (until.cancel?.aborted || e.slow || e.noLoad) throw e; return null; };
    const quiet = onProgress && ((p) => onProgress({ ...p, answer: '' }));
    const form = sorts && offerTo && !far ? await framed(text, { ask: provider.ask, model: `${llmUrl} ${since}`, offerTo, kept: offerTo.kept?.() ?? [], zone, carried: (line, holds) => offerOf(line, text, { ...offerTo, holds }), onProgress: quiet, cancel: until.cancel }).catch(asksOn) : null;
    until.check();
    if (form?.offers.length) {
      talk.splice(talk.indexOf(mine), 1);
      return { reply: meantLine(text, form.offers), model: form.model, usedWorkIq: false, order: true, meant: form.offers };
    }
    const forms = sorts && offerTo && !form ? await formsOf(text, far ? { ...offerTo, running: 1, listed: true } : offerTo) : [];
    const added = note + noteFor(forms, isChinese(text));
    const asked = added ? [...asBefore.slice(0, -1), { role: 'user', content: text + added }] : asBefore;
    // It may be an order: a short request asks that first. A line that may be offered is offered at once; anything else,
    // and the sentence is asked as before. Only to a model on this computer: nothing is sent anywhere else twice
    if (forms.length && !far) {
      const short = await provider.ask({ system: system + SORT, history: [{ role: 'user', content: text + note + firstNoteFor(forms, isChinese(text)) }], onProgress: quiet, cancel: until.cancel, needs: 1, think: false, most: 80 })
        .catch((e) => asksOn(e) ?? { message: { content: '' }, model: '' });
      const { said, message } = untagMessage(short.message);
      const line = said === 'order' && !short.refused && !noAnswer(message) ? lineOf(splitReply(message.content, message.reasoning_content || message.reasoning).answer) : '';
      const meant = line ? await offerOf(line, text, offerTo) : [];
      until.check();
      if (meant.length) {
        talk.splice(talk.indexOf(mine), 1);
        return { reply: meantLine(text, meant), model: short.model, usedWorkIq: false, order: true, meant };
      }
    }
    // while it streams, nothing is seen that is replaced later: an answer that may get the line above it is held
    const progress = onProgress && ((p) => { const now = sort && !workIq ? untag(p.answer) : null, held = forms.length && (now.said !== 'question' || mayBeNone(now.text)), said = held || (now && above(text, now.text, now.said)) ? '' : sorts ? untagPartial(p.answer) : p.answer; sofar = said && !opening(said) ? scriptNow(straight(said), chinese) : ''; onProgress({ ...p, answer: sofar }); });
    // a look-up in Work IQ is left to the model's own way of working; a plain question skips the thinking unless it is wanted
    const { message: written, model, tools, canThinkLess, refused, left = 0 } = await provider.ask({ system: sorts ? system + SORT : system, history: asked, onProgress: progress, cancel: until.cancel, needs: 1, ...(workIq ? { workIq, lookUp: lookUpFor(workIq) } : { think }) });
    const { said: verdict, message } = sorts ? untagMessage(written) : { said: '', message: written };
    until.check();
    // the oldest turns that the model had no room for are forgotten: with them, the next question would not fit either
    talk.splice(0, left);
    // a note about a model that only thought names "Thinking" only where switching it off would help:
    // only LM Studio without Work IQ reads that choice, and only for a model that can think less
    let reply = scriptNow(straight(cleanReply(message, { question: text, script: chinese, lessHelps: Boolean(canThinkLess && think) })), chinese);
    // cut off by the length limit: shown as unfinished, not as the whole answer ("...", as the
    // glasses already mark text cut to fit their display)
    if (message?.stopped === 'length' && splitReply(message.content, message.reasoning_content || message.reasoning).answer) reply += '...';
    // no answer came, only a note for the wearer (also when the service declined): keep neither it nor
    // the question, so the model does not see the note as its own words and copy it next time
    // the plain form that was asked for is never shown and never kept: it is checked, and offered to be tapped
    if (forms.length && !refused && !noAnswer(message)) {
      const written_ = splitReply(message?.content, message?.reasoning_content || message?.reasoning).answer;
      if (isAsked(verdict, written_)) {
        talk.splice(talk.indexOf(mine), 1);
        if (workIq) workIqError = '';
        const meant = await offerOf(lineOf(written_), text, offerTo);
        return { reply: meantLine(text, meant), model, usedWorkIq: false, order: true, meant: meant.length ? meant : null };
      }
    }
    // the answer arrives whole. After an order nobody took, or a claim, a line stands above it (assistant/meant.mjs);
    // where all of it claims or agrees to an order, it was not done, and neither is kept
    const kind = sort && !refused && !tools?.used?.length && !noAnswer(message) ? above(text, reply, verdict) : '';
    const order = kind === 'all';
    if (order || refused || noAnswer(message)) talk.splice(talk.indexOf(mine), 1);
    else { talk.push({ role: 'assistant', content: reply, turn, page: phonePage(), workIq: Boolean(tools?.used?.length) }); aside = false; unkept = false; }
    if (workIq) workIqError = '';
    // while Work IQ is on, every answer says whether it was looked up or is the model's own words
    const whole = kind === 'line' ? [lineAbove(text), reply, didYouMean(text, offersBut(text, mayUse(paths.kept), Boolean(form)))].filter(Boolean).join('\n\n') : reply;
    const said = scriptNow(withSource(whole, tools, Boolean(workIq)), chinese);
    // bare: without the line under it, which is CanUEven's own and no claim of the model's
    // the line about an empty app stands under an ordinary answer only, not under a failure or "nothing was done"
    const under = !refused && !noAnswer(message) && !kind ? first?.under : '';
    return { reply: under ? `${said}\n${under}` : said, ...(under ? { bare: said } : {}), model, usedWorkIq: Boolean(tools?.used?.length), order, offered: kind === 'line', looked: Boolean(form) };
  } catch (thrown) {
    const e = until.end(thrown);
    // Stopped with a tap (or the phone went away) while the answer was being written: what the
    // wearer has read stays part of the conversation, so that "why?" is understood. A question
    // that got no answer is not kept.
    const cut = !cancel?.aborted && sofar && (e.tooLong || e.slow);       // no room or no time left in the middle of its answer
    if ((cancel?.aborted || cut) && sofar) { talk.push({ role: 'assistant', content: `${sofar}...`, turn, page: phonePage(), workIq: Boolean(workIq) }); aside = false; }
    else if (talk.includes(mine)) talk.splice(talk.indexOf(mine), 1);
    // The wearer goes on reading it, marked as unfinished. With Work IQ on, nobody can say whether it was looked up: then the error is shown.
    if (e.tooLong && cut) talk.splice(0, talk.indexOf(mine));             // the next answer needs that room
    if (cut && !workIq) return { reply: `${sofar}...`, model: 'an answer that was cut off', usedWorkIq: false };
    // Not after Reset, the Work IQ switch or another model: what they forgot stays forgotten.
    // A question under way when Work IQ was switched off ends here too, with a plain sentence
    // for the wearer from mcp.mjs and no answer from Work IQ, and leaves no note on Home.
    if (workIq && !cancel?.aborted && era === forgotten) workIqError = e.message;
    throw e;
  } finally {
    usedNow();                                                // the idle time counts from the end of the answer
    endAnswer(forgetAfterMs);
  }
}

/** Who is named when a company's model declines. */
const decliner = (provider) => (provider.name === 'Anthropic' ? 'Claude' : provider.name.startsWith('GitHub') ? 'GitHub Copilot' : provider.name);

/** Has the model do something with an answer that is there: "more", "shorter", "simply",
 *  "mandarin" or "english" (answers.mjs). The new text takes the old one's place in the
 *  conversation, or is added to it. The answer comes from the conversation in memory, never from
 *  the phone: once that is forgotten (idle, a new conversation, another model or service),
 *  nothing of it goes anywhere. Answers { reply, model, question, workIq, gone, nothing }. */
function changeAnswer(how, turn, { onProgress = null, cancel = null, encrypted = false, cameWith = cfg }) {
  return inTurn(async () => {
    if (cancel?.aborted) throw new Error('The question was cancelled.');
    const { provider, system, chinese, forgetAfterMs, workIq, think } = cfg;
    if (workIq && !encrypted) return { reply: NEEDS_ENCRYPTION, model: '', refused: true };
    if (Date.now() - lastUsed > forgetAfterMs) history = [];
    const talk = history, old = answerOf(turn), at = talk.indexOf(old), question = talk[at - 1]?.content ?? '';
    if (!old) return { gone: true, reply: '', model: '' };
    notElsewhere(cameWith, isChinese(question));
    // an answer from a picture: more of it comes from the picture, and every version says that it can be misread
    const seen = old.seen, again = seen && how === 'more' && !provider.cloud && isLocalUrl(cfg.llmUrl) ? pictureAgain(seen) : null;
    const noMore = () => ({ nothing: true, reply: scriptNow(noMoreOf(isChinese(question)), chinese), model: '', question });
    if (seen && how === 'more' && !again) { await loadScripts(); idleFromNow(); return noMore(); }
    startAnswer();
    usedNow();
    const { system: rules, want } = askAgain(how, { question, answer: old.content });
    const more = how === 'more';
    let sofar = '';
    const until = untilWorkIqChanges(workIq, cancel);
    try {
      await loadScripts();
      const said = (words, partial) => { const s = scriptNow(straight(words), chinese); return more ? onlyNew(old.content, s, partial) : s; };
      const progress = (p) => { sofar = p.answer && !opening(p.answer) ? said(p.answer, true) : ''; onProgress?.({ ...p, answer: sofar }); };
      const before = !more ? [] : again ? again.history.map((m, i) => (i ? m : { ...m, content: [{ type: 'image_url', image_url: { url: again.picture } }, { type: 'text', text: m.content }] })) : forModel(talk.slice(0, at + 1));
      const send = (extra = '') => provider.ask({
        system: again?.rules ?? (more ? system : rules),
        history: [...before, { role: 'user', content: want + extra }],
        needs: more ? 3 : 1,                                              // for more: the question, its answer and what is wanted
        onProgress: progress, cancel: again ? AbortSignal.any([until.cancel, again.gone].filter(Boolean)) : until.cancel, ...(more && workIq ? { workIq, lookUp: lookUpFor(workIq) } : { think: more && think }),
      });
      const declined = () => new Error(`${decliner(provider)} declined to do that. The answer stays as it was.`);
      let { message, model, tools, refused, left = 0 } = await send();
      if (refused) throw declined();
      let text = splitReply(message?.content, message?.reasoning_content || message?.reasoning).answer;
      // a small model that kept to the old language gets one more try
      if (text && !rightLanguage(how, text)) {
        ({ message, model, tools, refused } = await send(how === 'mandarin' ? '\n\n（请用中文回答）' : '\n\n(Answer in English.)'));
        if (refused) throw declined();
        text = splitReply(message?.content, message?.reasoning_content || message?.reasoning).answer;
      }
      until.check();
      if (!text) throw new Error('The model wrote no answer this time. Try again.');
      const words = said(text, false), reply = words + (words && message?.stopped === 'length' ? '...' : '');
      if (nothingNew(how, old.content, reply) || !rightLanguage(how, reply)) return { nothing: true, reply: scriptNow(nothingText(how, question), chinese), model, question };
      // company information stays marked as that, however often it is put in other words
      const looked = Boolean(tools?.used?.length) || Boolean(old.workIq);
      if (more && !again) talk.splice(0, left);                             // what the model had no room for, as in answer()
      old.content = more ? `${old.content}\n\n${reply}` : reply;
      old.workIq = looked;
      if (seen) seen.turn.a = old.content;
      aside = history.findLast((m) => m.role === 'assistant') !== old;     // "keep that": this one, when it is the last
      return { reply: scriptNow(withSource(seen ? `${reply}\n${seen.note}` : reply, looked ? { used: ['earlier'] } : null, Boolean(workIq)), chinese), model, question, usedWorkIq: looked };
    } catch (thrown) {
      const e = until.end(thrown);
      if (again?.gone.aborted && !cancel?.aborted) return noMore();
      const cut = more && sofar && !cancel?.aborted && (e.tooLong || e.slow);   // as in answer()
      if (more && sofar && (cancel?.aborted || cut)) { old.content = `${old.content}\n\n${sofar}...`; old.workIq ||= Boolean(workIq); }   // stopped: what was read counts, and it may hold company information
      if (e.tooLong && cut && !again) talk.splice(0, talk.indexOf(old) - 1);
      if (cut && !workIq) return { reply: `${sofar}...${seen ? `\n${seen.note}` : ''}`, model: 'an answer that was cut off', question };
      throw e;
    } finally {
      usedNow();
      endAnswer(forgetAfterMs);
    }
  });
}

// The last thing answered is not in the conversation (a list, a timer): "keep that" then does not mean an older answer.
let aside = false;

// ---- "Send what your app holds?" (assistant/sight.mjs) ---------------------------------
// unkept: the last answer was made from an app. It was shown and is nowhere, so nothing can be done with it.
let unkept = false;
const notKept = (text) => (isChinese(text) ? '用应用内容得到的回答不会保存，所以无法修改。请再问一次。' : 'An answer made from an app is not kept, so it cannot be changed. Ask your question again.');
const sightCtx = () => ({ folder: paths.kept, appsFolder: paths.apps, cfg, simple: (s) => scriptNow(s, 'simplified') });
/** The switch is on and this sentence names an app that may have something to send: then nothing goes to the company
 *  before a tap. */
const namesApp = (text) => Boolean(!cfg.workIq && cfg.provider.cloud && sightOn(paths.kept, cfg) && waitsForTap(text, sightCtx()));
/** With the switch on, a sentence that names an app goes to no company: it is answered here, with a question that only a
 *  tap says yes to. null: the switch is off, or no app is named. joined: said in one breath with an order. */
function sightFirst(text, { system, joined }) {
  const { provider, workIq, chinese } = cfg;
  if (workIq || !provider.cloud || !sightOn(paths.kept, cfg)) return null;
  const got = askFirst(text, sightCtx(), { zh: isChinese(text), system });
  if (!got) return null;
  const zh = isChinese(text), say = (en, cn) => (zh ? scriptNow(cn, chinese) : en), name = got.name ?? '';
  const app = /\bapp$/i.test(name) ? name : `${name} app`, appZh = /(?:应用|應用)$/.test(name) ? `“${name}”` : `“${name}”应用`;
  // nothing saved in it: an ordinary question, with a line under its answer. Nothing of any app goes with it
  if (got.empty) return { under: say(`(Nothing from your ${app} was sent: it has nothing saved.)`, `（没有发送${appZh}里的任何内容：它没有保存任何东西。）`) };
  const reply = got.two ? say('That names more than one app. Ask about one app at a time. Nothing was sent.', '这句话提到了不止一个应用。请一次只问一个应用。什么都没有发送。')
    : got.long ? say(`Nothing was sent. Your ${app} holds too much to send at once, and which of it is newest cannot be told.`, `没有发送任何内容。你的${appZh}里内容太多，一次发不完，也无法分辨哪些是最新的。`)
    : got.nothing ? say(`Nothing was sent. Your ${app} holds nothing that may go to ${provider.name}.`, `没有发送任何内容。你的${appZh}里没有可以发给 ${provider.name} 的内容。`)
      : joined ? say('Your question was not sent: ask it in a sentence of its own.', '你的问题没有发送：请单独用一句话问它。')
        : say(`Send what your ${app} holds to ${provider.name}? ${got.cut ? `The newest ${got.count} of ${got.total} entries` : `${got.count} ${got.count === 1 ? 'line' : 'lines'}`}${got.part ? ', long texts only their end' : ''}.`, `把你的${appZh}里保存的内容发给 ${provider.name} 吗？${got.cut ? `共 ${got.total} 条，只发最新的 ${got.count} 条` : `共 ${got.count} 行`}${got.part ? '，长的文字只发末尾部分' : ''}。`);
  // an order in the same breath was not carried out here: it is said, and there is nothing to tap
  if (got.ticket && !joined && wishes(text) > 1 && nothingDone(text)) return { reply: say('Nothing was changed or sent. Say one thing at a time.', '什么都没有改动，也没有发送。请一次说一件事。'), model: '', usedWorkIq: false, unsent: true };
  aside = true; unkept = false;
  idleFromNow();
  return { reply, model: '', usedWorkIq: false, unsent: true, ...(got.ticket && !joined ? { sight: { ticket: got.ticket } } : {}) };
}
/** The person's tap. send: true lets out exactly what was asked about, once; anything else lets out nothing. The answer
 *  goes back to the screen that was tapped and nowhere else: not into the conversation, a file or the log. */
function sendSight(input, { cancel = null, onWords = null } = {}) {
  const { q, done, state, company, zh } = takeAsked(String(input?.ticket ?? ''), input?.send === true);
  const chinese = cfg.chinese, say = (en, cn) => ((q ? q.zh : zh ?? input?.language === 'zh') ? scriptNow(cn, chinese) : en);
  // a second tap, or an old card: what became of the question
  if (state === 'stopped') return { ok: true, stopped: true, reply: say('Nothing was sent.', '什么都没有发送。') };
  if (state === 'sending') return { ok: false, reply: say('Being sent.', '正在发送。') };
  if (state === 'sent') return { ok: false, reply: say(`Already sent to ${company}.`, `已经发送给 ${company}。`) };
  if (state === 'unsure') return { ok: false, reply: say(`No answer came from ${company}. Whether it arrived is not known.`, `没有收到 ${company} 的回答。是否送到，无法得知。`) };
  if (state === 'not') return { ok: false, reply: say('Nothing was sent. Ask again.', '什么都没有发送。请再问一次。') };
  if (!q) return { ok: false, reply: say('That question is no longer open. Ask again.', '这个问题已经不在了。请再问一次。') };
  if (input.send !== true) return { ok: true, reply: say('Nothing was sent.', '什么都没有发送。') };
  const seen = q.seen;                                                    // what happened to the request: { gone, status, theirs }
  // 'sent' when the company replied, or the request went out and nothing came back; 'unsure' when something else replied
  const went = () => (seen.theirs ? 'sent' : !seen.gone ? 'not' : seen.status ? 'unsure' : 'sent');
  return inTurn(async () => {
    const { provider, system, think } = cfg, changed = { ok: false, reply: say('Something changed since you were asked. Nothing was sent. Ask again.', '问过你之后有了变化。什么都没有发送。请再问一次。') };
    const stopped = () => q.stop.aborted && q.stop.reason === 'tap' && !seen.gone && !seen.theirs;
    const nothing = { ok: false, stopped: true, reply: say('Nothing was sent.', '什么都没有发送。') };
    if (stopped()) return nothing;
    if (cancel?.aborted || !stillAsAsked(q, sightCtx())) return changed;
    let sent = '';
    const note = () => (seen.theirs ? `\n${say(`(Sent to ${provider.name}: ${sent})`, `（已发送给 ${provider.name}：${sent}）`)}` : '');
    startAnswer();
    usedNow();
    try {
      await loadScripts();
      const words = q.text + nowNote(q.text, Date.now(), '', chinese) + (cfg.nameLanguage ? languageNote(q.text, chinese) : '');
      const { message, refused } = await follow(seen, () => provider.ask({
        system: q.system || system, history: [{ role: 'user', content: words }], needs: 1, think, cancel: AbortSignal.any([cancel, q.stop].filter(Boolean)),
        onProgress: onWords && ((p) => { if (p.answer && !opening(p.answer)) onWords(scriptNow(straight(p.answer), chinese)); }),
        // looked at again at the moment each request is built: what was taken back meanwhile does not go
        leaving: () => {
          const now = stillAsAsked(q, sightCtx());
          if (!now) throw Object.assign(new Error(changed.reply), { changed: true });
          sent = now.name;
          return [{ role: 'user', content: words + now.words }];
        },
      }));
      let reply = scriptNow(straight(cleanReply(message, { question: q.text, script: chinese })), chinese);
      if (message?.stopped === 'length' && splitReply(message.content, message.reasoning_content || message.reasoning).answer) reply += '...';
      // the answer arrives whole, with the line above it where any answer would get it (assistant/meant.mjs). The rule
      // reads the model's words alone: "Sent to", added below, would read as a deed
      if (!refused && above(q.text, reply)) reply = `${scriptNow(lineAbove(q.text), chinese)}\n\n${reply}`;
      seen.theirs = true;                                                 // an answer is here, however it was labelled
      unkept = !refused;
      aside = true;
      log(`a question about an app was sent to ${provider.name}`);
      return { ok: true, reply: reply + note() };
    } catch (e) {
      // taken back before anything went; after a first try had gone, that must not be said
      if (stopped()) return nothing;
      if ((e.changed || q.stop.aborted) && !seen.gone && !seen.theirs) return changed;
      // the company began to answer and the rest did not come or cannot be read: say that alone, not also "can't reach"
      if (seen.theirs && seen.status < 300) return { ok: false, reply: say(`The answer from ${provider.name} did not arrive whole.`, `${provider.name} 的回答没有完整收到。`) + note() };
      if (!seen.theirs && went() === 'sent') return { ok: false, reply: say(`Sent to ${provider.name}. No answer came back.`, `已发送给 ${provider.name}。没有收到回答。`) };
      if (went() === 'unsure') return { ok: false, reply: say(`No answer came from ${provider.name}. A web page or plain text replied instead (error ${seen.status}): your network may be in the way. Whether it arrived is not known.`, `没有收到 ${provider.name} 的回答。返回的是网页或纯文本（错误 ${seen.status}）：可能是你的网络挡住了。是否送到，无法得知。`) };
      return { ok: false, reply: (e.changed ? say('Something changed since you were asked. Ask again.', '问过你之后有了变化。请再问一次。') : e.message) + note() };
    } finally {
      endAnswer();
    }
  }).finally(() => done(went()));
}

// ---- features: what CanUEven does besides answering ("set a timer for five minutes") -------
/** What a feature gets to work with: see features/index.mjs. */
function featureContext({ text = '', typed = true, tools = false, about = null, card = '', due = null, has = [], timers = [], alarms = [], older = null, last = null, hour12, encrypted = false, sealed = false, here = false, zone = '', cancel = null, progress = null, turn = '', cameIn = forgotten, cameWith = cfg, before = null } = {}) {
  let kept = false;                                                        // did the feature make its answer part of the conversation
  let held = false;                                                        // did it want the model for a sentence that names an app (namesApp)
  const now = cfg, zh = isChinese(text), chinese = now.chinese;            // the settings as they are when the question starts
  return {
    page: phonePage(), text, zh, typed, tools, about, card, due, has, timers, alarms, older, last, hour12, encrypted, sealed, oldCodes: !seal.plainOff(), here, cancel, zone, aside, before, cfg: now, unseen: Boolean(cameWith.unseen), since, turn, features: FEATURES,
    lang: zh ? (chinese === 'traditional' ? 'zh-Hant' : 'zh') : 'en',
    mark: now.workIq ? withSource(zh ? '字' : 'x', null, true).split('\n').at(-1) : '',
    script: (t) => inChosenScript(t, chinese),
    talk: () => forModel(history),
    kept: () => kept,
    forget: forgetAll,
    wiped: () => wiped, workIqAt: () => workIqLeftAt,
    apps: () => appList().length + maker.names().filter((a) => !a.included).length,
    maker, builderView: () => builderView(env, now.builder), cameBuilder: cameWith.builder,   // a wish goes where it went when it was said
    model: async () => (await now.provider.model()).id,
    // in turn, so that it does not land between another question and its answer; not when the conversation
    // was forgotten after the question came in (cameIn)
    keepInTalk(q, a, seen = null) {
      kept = true;
      aside = false;
      unkept = false;
      const answered = { role: 'assistant', content: a, turn, page: phonePage(), seen };
      inTurn(async () => {
        if (cameIn !== forgotten) return;
        history.push({ role: 'user', content: q, turn }, answered);
        while (history.length > 10) dropOldest(history);
        usedNow(); idleFrom(now.forgetAfterMs);
      });
      return (a2) => { answered.content = a2; };                            // the rest of an answer that is still being written
    },
    stay(atLeast = 0) { longestHold = Math.max(longestHold, atLeast); usedNow(); heldUntil = Math.max(heldUntil, Date.now() + atLeast); idleFrom(now.forgetAfterMs); },
    folder: paths.kept, appsFolder: paths.apps,
    namesApp: () => namesApp(text), held: () => held,
    sendSight: (body) => sendSight(body, { cancel }),
    shows: (words) => progress?.({ thinking: '', answer: scriptNow(words, chinese) }),   // connect-more: a line while a service is slow
    hear: (pcm, languages, how) => hearIn(pcm, languages, cancel, how),
    later: (more = {}) => featureContext({ text, typed, encrypted, sealed, here, hour12, cameWith, ...more }),       // the same, with the settings as they are then, and not over when this request is
    hears: async (pcm) => (hasSpeech(pcm).speech ? cleanTranscript(await transcribe(pcm)) : ''),
    write: ({ system, want, enough = () => false, most = 2000, history: before = [], picture = '', show = false, unless = null, asIs = false, whole = false, ranOut = null, exact = false, free = null }) => {
      // every feature's way to the model: what was said names an app, so it waits for the question and the tap
      if (namesApp(text)) {
        held = true;
        return Promise.reject(Object.assign(new Error(zh ? '没有发送任何内容。你提到了一个应用：请单独用一句话问它。' : 'Nothing was sent. You named one of your apps: ask about it in a sentence of its own.'), { held: true }));
      }
      const work = async () => {
        // the settings can have changed while it waited: nothing goes to a service on the internet that is no longer chosen.
        // The model of now takes over when it is nearer; what was asked of a near one never moves to the internet.
        notElsewhere(cameWith, zh);
        notElsewhere(now, zh);
        const use = far(now) && !sameService(now, cfg) ? cfg : now;
        const off = AbortSignal.any([cancel, unless].filter(Boolean));       // the phone has gone away, or the feature no longer wants it
        if (off.aborted) throw new Error('The question was cancelled.');
        if (picture && far(use)) throw new Error('A picture is not sent to a cloud service.');
        const messages = [...before, { role: 'user', content: want + (zh && !asIs ? languageNote(text, chinese) : '') }];
        if (picture) messages[0] = { role: 'user', content: [{ type: 'image_url', image_url: { url: picture } }, { type: 'text', text: messages[0].content }] };
        const stop = new AbortController();
        let sofar = '', content, stopped = '';
        await loadScripts();
        startAnswer();
        let over = () => { over = () => {}; endAnswer(); };                 // once: when it is written, or when the next one may begin (free)
        free?.then(() => over());
        try {
          let message, refused;
          ({ message, refused } = await use.provider.ask({
            system, history: messages, think: false, most, needs: 1, exact,
            cancel: AbortSignal.any([off, stop.signal]),
            onProgress: ({ answer }) => { sofar = answer || ''; if (enough(sofar)) stop.abort(); else { const seen = typeof show === 'function' ? show(sofar) : show ? sofar : ''; if (seen) progress?.({ thinking: '', answer: scriptNow(seen, chinese) }); } },
          }));
          if (refused) throw new Error(`${decliner(use.provider)} declined to answer that.`);   // the note about it is no list, translation or line of a talk
          stopped = message?.stopped;
          content = `${message?.content ?? ''}${show && message?.stopped === 'length' ? '...' : ''}`;   // cut off: shown as unfinished
        } catch (e) {
          const cut = show && sofar && !off.aborted && (e.tooLong || e.slow);   // as in answer(): what is being read stays
          if (!cut && (!stop.signal.aborted || off.aborted)) throw e;   // stopped here on purpose: everything needed has arrived
          content = cut ? `${sofar}...` : sofar.slice(0, sofar.lastIndexOf('\n') + 1);           // without the line it was in the middle of
        } finally { over(); }
        if (stopped === 'length') ranOut?.();                              // the longest length allowed: the end is missing
        // the line it was in the middle of is no card, row, item or step
        if (stopped === 'length' && !show && !asIs && content.includes('\n')) content = content.slice(0, content.lastIndexOf('\n') + 1);
        if (whole && stopped === 'length') return '';
        const { answer: said } = splitReply(content, '', { tidy: false });
        return asIs ? said : inChosenScript(said, chinese);
      };
      if (!free) return inTurn(work);
      // free: from then on it is written beside what is asked next, as an app is built beside it. It holds nothing of the conversation
      let written;
      return inTurn(() => { written = work(); return Promise.race([written, free]); }).then(() => written);
    },
  };
}
const REMINDER_LINE_MS = 10000;            // longer than this, and what was to be kept in mind is offered as a note
/** The timers a page says it holds: with their names, and which are at a time of day or remind. */
const heldTimers = (timers) => timers.filter((t) => t && typeof t === 'object' && typeof t.label === 'string').slice(0, 8);
/** What the page with the tools says with a question: { about, card, has, timers, hour12 (does the phone write 3 PM?) } as JSON in base64 (headers take no Chinese). */
function fromTools(header) {
  if (!header) return {};
  let about = null, card = '', due = null, offered = [], has = [], timers = [], alarms = [], older = null, hour12;
  try { const said = JSON.parse(Buffer.from(header, 'base64').toString()); about = said.about ?? null; if (['meant', 'along', 'delete', 'offer'].includes(said.card)) card = said.card; if (typeof said.due?.app === 'string' && typeof said.due.text === 'string') due = { app: said.due.app, text: said.due.text.slice(0, 200) }; if (card === 'meant' && Array.isArray(said.offered)) offered = said.offered.filter((s) => typeof s === 'string' && s.trim() && s.length <= 500).slice(0, 4); if (Array.isArray(said.has)) has = said.has.filter((k) => typeof k === 'string').slice(0, 40); if (Array.isArray(said.timers)) timers = heldTimers(said.timers); alarms = timeReminders(said.alarms); if (typeof said.hour12 === 'boolean') hour12 = said.hour12; if (said.older) older = { timers: Number(said.older.timers) || 0, reminders: Number(said.older.reminders) || 0, list: said.older.list === true }; } catch { /* not ours: an ordinary question */ }
  return { tools: true, about, card, due, offered, has, timers, alarms, older, hour12 };
}
/** The reminders for a time of day a typed page on this computer holds: only for "cancel my 9:30 alarm" (features/stop-at.mjs). */
function timeReminders(list) {
  return (Array.isArray(list) ? list : []).filter((t) => t && Number.isInteger(t.clock) && typeof t.label === 'string').slice(0, 8).map(({ label, clock }) => ({ label, clock, at: true }));
}
/** The answer of a feature's own address ("do/name"), for the phone or for this computer's screens. */
/** Is a typed wish free to go to a cloud service that builds? Only with the page's own word for it: stays: false, from a
 *  page whose fields have all been empty (since) after Work IQ was last on. No mark, as from an old window, stays here. */
const freeWords = (body) => body?.stays === false && Number(body.since) > workIqLeftAt;
const stays = (body) => Boolean(cfg.builder?.provider.cloud) && !freeWords(body);
// A window that was open before this rule says nothing: nothing is sent, and it is told what to do. Its field keeps the words.
const OLD_WINDOW = 'Copy your words, reload this page, then press again.';
const newWindow = (body) => { if (cfg.builder?.provider.cloud && body?.since === undefined) throw Object.assign(new Error(OLD_WINDOW), { status: 409 }); };

async function featureAnswer(where, req, res, name, query) {
  const fn = featureRoute(where, req.method, name);
  if (!fn) return notFound(res);
  const cameWith = cameInWith(req);
  let body = null;
  if (req.method === 'POST') {
    const raw = await readBody(req, fn.most ?? MAX_BODY, 'That is too big to send.');
    try { body = /json/.test(req.headers['content-type'] || '') ? JSON.parse(raw.toString() || '{}') : raw; }    // an object, or the bytes as they came
    catch { throw Object.assign(new Error('That was not valid JSON.'), { status: 400 }); }              // its own message would put what was sent in the log
  }
  if (where === 'pc' && /^own-apps-(build|change)$/.test(name)) { newWindow(body); if (stays(body)) body = { ...body, stays: true }; }
  const gone = new AbortController();                                    // the phone left: stop the model
  res.on('close', () => { if (!res.writableEnded) gone.abort(); });
  // what went wrong can repeat what was said: it goes back to the asker, never into the log, LOG_TEXT=1 or not
  const got = await Promise.resolve(fn(featureContext({ encrypted: onThisPc(req) || arrivedEncrypted(req), sealed: Boolean(req.sealed), here: onThisPc(req), cancel: gone.signal, cameWith }), { query, body })).catch((e) => fromQuestion(Object.assign(e, { unlogged: true }))) ?? {};
  // Work IQ was switched on while this one waited (stage-wait is held open): another device gets nothing over the plain Wi-Fi any more
  if (cfg.workIq && !onThisPc(req) && !arrivedEncrypted(req)) return json(res, 403, { error: NEEDS_ENCRYPTION });
  return json(res, 200, got);
}

// ---- apps the AI builds ("create a ping pong game") ------------------------------------
// The model writes one HTML file; it is kept in the "apps" folder and only ever shown in
// a locked frame on this computer's screen (see apps.mjs). Builds run one at a time, in
// the background: a description comes in, and the app turns up in the list when it is done.
const appStore = makeStore(paths.apps);
const stayed = new Set();                  // marks of words for pages that failed under Work IQ: sent again, they stay. No words are held
const mark = (words) => crypto.createHash('sha256').update(words).digest('base64');
const jobs = new Map();                    // id -> { id, request, state: 'building' | 'failed', error, written, thinking, waiting, began, startedAt, change }
let buildQueue = Promise.resolve();
// The reply hit the length a build may have, so the app in it is unfinished. Room in LM Studio
// (its context length) would not help with that, and a cloud service has no such setting.
const RAN_OUT = 'The model ran out of room before the app was finished. Ask for something simpler, or choose a model that thinks less before it answers.';

/** One build at a time, whichever kind of app it is. */
function buildInTurn(fn) { const mine = buildQueue.then(fn); buildQueue = mine.catch(() => {}); return mine; }

// Apps that run on the glasses themselves (builder/ makes them, glassapps/ runs them)
const glass = glassApps({ appsFolder: paths.apps, folder: paths.kept });
sightOn(paths.kept, cfg);                                                 // chosen by hand while it was off: a yes for another service goes
const maker = makeMaker({
  store: glass.store, runner: glass.runner, inTurn: buildInTurn, before: (provider) => roomForBuilding(provider), log: (...said) => log(...said), builder: () => cfg.builder,
  here: (page) => pageHere(page),
  // looked at before a new version: a save that fails halfway leaves a second copy of the old one, and "undo" would go back to that
  writable: (id) => { for (const f of ['app.js', 'about.json']) { const file = path.join(paths.apps, id, f); writeText(file, fs.readFileSync(file, 'utf8')); } },
  told: (e) => (SAVE_FAILED.has(e.code) ? plainSaveError(e, paths.apps) : e.message),
  looksUp: () => { try { return connectorsFor(paths.kept).list().some((c) => !['calendar', 'example'].includes(c.kind)); } catch { return false; } },
  // what is connected, by name only: nothing in a connector is read for this
  async connected() {
    const all = connectorsFor(paths.kept), there = [];
    let list = [];
    try { list = all.list(); } catch (e) { log('the connections could not be read, so the app is built without them', `| ${e.message}`); }
    for (const c of list) {
      try { there.push({ id: c.id, name: c.name, tools: (await all.tools(c.id)).filter((t) => t.on) }); }
      catch (e) { log('a connected service does not answer, so the app is built without it', `| "${c.name}": ${e.message}`); }  // its name is the owner's own
    }
    return there;
  },
});

// chat: the line at the foot of the computer's page (chat/index.mjs), and all it may use of the bridge. Nothing here
// deletes, takes a key, or hands out the bridge key, an address or a path.
const CHAT_PC = new Set(['setup', 'own-apps', 'connect', 'shortcut', 'words', 'assistant-may', 'papers', 'kept'].map((n) => `GET ${n}`).concat(
  ['assistant-may', 'words', 'shortcut', 'own-apps-build', 'own-apps-change', 'own-apps-repair', 'own-apps-undo', 'own-apps-redo', 'own-apps-drop', 'glassapps-back', 'connect-example', 'connect-remove', 'connect-set', 'kept-switch', 'kept-save'].map((n) => `POST ${n}`)));
const CHAT_DO = new Set(['POST did-undo', 'POST did-seen']);              // the assistant's
async function chatFeature(method, name, body) {
  const key = `${method} ${name}`, where = CHAT_PC.has(key) ? 'pc' : CHAT_DO.has(key) ? 'phone' : '';
  // for Take back only: the made-up sample can be disconnected again, and one word removed, never anything else
  const tooMuch = (key === 'POST connect-remove' && !/^example(?:-\d+)?$/.test(body?.id)) || (key === 'POST words' && body?.removeAll !== undefined)
    || (key === 'POST kept-save' && body?.id !== undefined)
    || (key === 'POST assistant-may' && body?.appsSeen !== undefined);      // that switch is pressed in Settings only                  // a new note only: none is changed
  const fn = !tooMuch && where && featureRoute(where, method, name);
  if (!fn) throw new Error('That is not something the chat can do.');
  return (await fn(featureContext({ here: true, encrypted: true }), { query: new URLSearchParams(), body: body ?? null })) ?? {};
}
/** The glasses' own rules for a typed sentence: they only match here, and the chat decides whether to run. */
// a sentence about a list's lines: only then is the chat's rule told of the list this page holds
const LIST_TALK = /\b(?:remove|delete|cross off|take|tick|check off|bought|got)\b|\boff\b|\blist\b|清单|清單|删|刪|去掉|拿掉|划掉|勾|买了|買了/i;
// "add jam", "could you add stamps as well": with a list open on the page it is that list's. Only of what
// everybody buys, so that "add a button" stays a change to an app
const LIST_ADD = /^(?:(?:(?:can|could|would) you|please|and|also|then|oh),? +)*add +(.{1,60}?)(?:(?: +(?:too|as well|also|please))*)[.!?]*$|^(?:请|帮我|再|还要?|也)*(?:添加|加上?(?!油))(.{1,20}?)[吧啊。！]*$/i;
const addsBought = (text) => { const m = LIST_ADD.exec(String(text).trim()); return Boolean(m && things(m[1] ?? m[2])?.every((x) => thing(x) >= 0)); };
async function chatRules(text, at = {}) {
  const list = at.around?.list?.kind === 'list' && (LIST_TALK.test(text) || addsBought(text)) ? at.around.list : null;
  const ctx = featureContext({ text, typed: true, tools: true, ...(list ? { about: list, has: ['list'] } : {}), alarms: timeReminders(at.around?.alarms), ...(Array.isArray(at.around?.timers) ? { timers: heldTimers(at.around.timers) } : {}), here: true, encrypted: true, cancel: at.signal ?? null, zone: at.zone ?? '', hour12: at.hour12, turn: newTurn(true) }), cameIn = forgotten;
  ctx.desk = true;                                                         // the chat on the computer, not the glasses
  const open = at.away ? maker.current() : null;
  if (open) ctx.maker = { ...maker, current: () => ({ id: '', open: false }) };      // on a screen without an app: one is meant only by its name
  ctx.timersUnknown = !Array.isArray(at.around?.timers);                    // then nothing may say that there is none
  // an English screen is answered in English, also when speech is set to Mandarin only
  if (!ctx.zh && at.language === 'en') ctx.cfg = { ...ctx.cfg, languages: ['en'] };
  const wanted = await featureFor(text, ctx).catch(fromQuestion);
  // "make the text bigger" said beside an app's page is a change to that app, not to the letters on the glasses
  // of a list that is not there, the computer's own line says more: where to make one (chat/assistant.mjs)
  if (!wanted && open?.open) {                                              // on Try it this would have changed the open app: said with the answer
    const meant = changeFor(text, { names: maker.names(), current: open.id, open: true }) ?? (maker.recipeChange?.(open.id, text) ? {} : null);
    if (!meant || meant.undo || meant.redo) return null;
    maker.look(open.id);                                                   // nothing was done with it: said a second time, it is answered the same
    return { unnamed: maker.names().find((a) => a.id === open.id)?.name };
  }
  if (!wanted || (wanted.feature.name === 'size' && at.app) || wanted.asked?.none) return null;
  // What is switched off under "What the assistant may use" is left alone when typed here too.
  const off = chatOff(wanted);
  if (off) return { off };
  return {
    name: wanted.feature.name,
    spends: wanted.feature.name === 'builder' && ['build', 'change', 'answer', 'confirm', 'offer', 'might', 'yes'].includes(wanted.asked.do) && !wanted.asked.undo && !wanted.asked.redo,
    does: wanted.asked.do, app: wanted.asked.do === 'change' ? wanted.asked.id : undefined,
    async run() {
      aside = true;                                                       // as in ask-text
      ctx.before = deskBefore(history, ctx.turn);
      const answered_ = await ran(wanted, ctx).finally(idleFromNow).catch((e) => (e.held ? null : fromQuestion(e)));
      if (!answered_) return null;                                        // it names an app: the chat asks first, as for a question
      const { reply, tool: made, still, also: behind, ask } = await typedHere(answered_, wanted.asked, ctx), tool = await titled(made, ctx), also = await allTitled(behind, ctx);
      if (still) aside = ctx.aside;
      if (!ctx.kept() && cameIn === forgotten) deskSaw({ feature: wanted.feature.name, asked: wanted.asked, reply, tool: made, still }, ctx);
      const shown = (t) => ({ ...t, lang: t.lang ?? ctx.lang, ...(COMES_BACK.includes(t.kind) ? { since: ctx.since } : {}) });
      // the whole of what the rule made, for chat/assistant.mjs: also, an order done behind; ask, the question said with it
      return { reply: await ctx.script(reply), ...(tool ? { tool: shown(tool) } : {}), ...(also ? { also: also.map((a) => ({ ...a, tool: shown(a.tool) })) } : {}), ...(ask ? { ask } : {}) };
    },
  };
}
/** What of the things this rule would use is switched off: { en, zh }, or null. Connected services say so themselves. */
function chatOff({ feature, asked }) {
  // an app that listens for a sentence, switched off, hears none typed here
  const deaf = feature.name === 'hears' && (asked?.waits ?? []).find((w) => !mayUse(paths.kept)(`app:${w.app}`));
  if (deaf) return { en: deaf.it.app.name, zh: deaf.about?.zh?.name ?? deaf.it.app.name };
  const app = asked?.app?.id ?? (feature.name === 'builder' && asked?.do === 'change' ? asked.id : '') ?? '';
  const id = feature.name === 'kept' ? 'own:notes' : feature.name === 'papers' ? 'own:papers'
    : feature.name === 'basics' ? ({ timer: 'own:timers', list: 'own:lists' })[asked?.kind] : feature.name === 'app' && app && asked.do !== 'close' ? `app:${app}` : '';
  if (!id || mayUse(paths.kept)(id)) return null;
  const own = OWN.find((o) => o.id === id);
  const named = own ? null : asked.app ?? appList().concat(maker.names()).find((a) => a.id === app);
  return own ? { en: own.en, zh: own.zh } : { en: named?.name ?? 'That app', zh: named?.zh?.name ?? named?.name ?? '这个应用' };
}
/** For the chat on the computer, not the glasses: an AI told what it cannot do there guesses less. */
const CHAT_SYSTEM = 'You are the chat inside the app CanUEven on the person\'s computer. You cannot see or change their settings, calendar, lists, notes or what is on their glasses, unless it is given to you here. Never say that you did, will do or remember something. About CanUEven\'s own settings, privacy, price or versions do not guess: say "I am not sure. Look at the buttons below or in the help." Otherwise answer normally and briefly, in plain text, in the language of the question.';
/** An ordinary question, as one typed on this computer. */
async function chatAsk(text, { signal = null, onWords, language, came = chatMark(), joined = false, whole = '' } = {}) {
  // chosen while the sentence was being worked on: what was typed for this computer does not go to a service
  if (came.where !== chatWhere()) throw Object.assign(new Error(language === 'en' ? 'The AI was changed meanwhile. Send it again.' : '这期间换了 AI。请再发一次。'), { status: 409, said: true });
  const turn = newTurn(true);
  if (!joined) deskBefore(history, turn);                                // answered now: "that" is no longer what stood there
  passUsed(text);                                                        // so the same sentence said again is held again
  aside = true;
  const got = await chat(text, { joined, whole, system: cfg.system === DEFAULT_SYSTEM ? CHAT_SYSTEM : '', onProgress: onWords ? (p) => { if (p.answer) onWords(p.answer); } : null, cancel: signal, encrypted: true, cameIn: came.forgotten, turn, sort: true }).catch((e) => {
    if (e.code === 'unreachable' && !cfg.provider.cloud && lmStudioStarting(cfg.llmUrl)) e = Object.assign(new Error(LM_STARTING_ASKED), { code: e.code });
    else if (e.code === 'no model' && !cfg.provider.cloud && lmComing()) e = Object.assign(new Error(chatNotNow(language, { code: e.code })), { code: e.code });
    else if (e.noLoad && !e.code && !e.slow) { loadFailed = true; autoLoadFailedAt = Date.now(); e = new Error(NOT_LOADED); }        // as for the glasses (fromQuestion)
    else if (e.none && language !== 'en') e = Object.assign(new Error(e.none[language] ?? e.none.zh), { code: e.code, none: e.none });
    throw Object.assign(e, { said: true, question: true });
  });
  const meant = got.order || got.offered ? offers(text, mayUse(paths.kept)) : [];
  if (got.unsent) return { text: got.reply, usedWorkIq: false, unsent: true, send: got.sight?.ticket };
  return { text: got.order ? meantLine(text, meant) : got.reply, raw: got.bare ?? got.reply, usedWorkIq: got.usedWorkIq, order: Boolean(got.order), meant };
}
const chatWhere = () => (cfg.provider.cloud ? ({ anthropic: 'claude', copilot: 'copilot' }[serviceOf(env)] ?? 'chatgpt') : whereIs(cfg.llmUrl) === 'here' ? 'here' : 'far');
/** What the chat says for a question while the AI that was chosen is not there (llm: of the health answer), as the glasses do. '': it is there, or none was ever chosen. */
function chatNotNow(language, llm) {
  if (llm.ok || llm.none) return '';
  if (cfg.provider.cloud || !llm.code) return llm.error ?? '';
  if (llm.code === 'unreachable' && lmStudioStarting(cfg.llmUrl)) return LM_STARTING;
  if (llm.code === 'unreachable' && lmsRefused()) return LMS_REFUSED;
  if (llm.code !== 'unreachable' && !(llm.code === 'no model' && lmComing())) return llm.error;
  const said = needsAi(llm, '', Math.max(0, ['en', 'zh', 'zh-Hant'].indexOf(language)));
  return llm.code === 'unreachable' && onThisComputer(cfg.llmUrl) ? said.split('\n')[0] : said;       // the chat has the button under it: with more lines the conversation would open over Home, where that button is
}
const chatMark = () => ({ forgotten, where: chatWhere() });
const helper = makeChat({
  save: applySettings,
  /** Removes the address for away from home; answers how to put it back. The address stays here. */
  away: { async remove() { const was = (await settingsNow()).remoteUrl; await applySettings({ remoteUrl: '' }); return () => applySettings({ remoteUrl: was }); } },
  async settings() {
    const { keys, remoteUrl, ...rest } = await settingsNow();             // without the ends of keys and the away address
    return { ...rest, keys: Object.fromEntries(Object.entries(keys).map(([k, v]) => [k, Boolean(v)])), away: Boolean(remoteUrl), builds: { ...rest.builds, chosen: chosenBuilder(env), model: chosenBuildModel(env) } };
  },
  health, lm: { view: lmStudioView, start: startLm, reload: reloadLm }, update, updateView: () => updateView(), phone: pcView, simulator: openSimulator,
  pages: { list: appList, build: (wish) => startBuild(wish, '', { tapped: true }), unbuilt: (job) => pageUnbuilt(job, isChinese(job.request)), undo: undoPage },       // a press in the chat
  feature: chatFeature, rules: chatRules, ask: chatAsk,
  namesApp,                                                             // then no model sorts the sentence
  sight: async (input) => sendSight(input),                             // the two buttons under "Send what your app holds?"
  write: ({ system, user }, { signal } = {}) => featureContext({ here: true, encrypted: true, cancel: signal ?? null }).write({ system, want: user, asIs: true }),
  where: chatWhere, mark: chatMark, notNow: chatNotNow,
  wish: (text) => { const w = wishFor(text), want = w ? (w.where === 'computer' && !w.unclear ? w.wish : '') : appRequest(text); return want && whereFor(want) === 'computer' ? want : ''; },
  log: (line) => log(line),
  forgetAll: (why) => { forgetAll(why); if (why === 'new') listening.clear(); },
  forgetAfterMs: () => cfg.forgetAfterMs,
});

/** Work IQ is or was in use here: pages nobody marked may hold company information, so they are marked, on disk,
 *  since switching it off leaves no trace in the settings. */
let workIqKnown = false;
function markPages() {
  if (!cfg.workIq && !Object.keys(env).some((name) => /^WORK_IQ_/.test(name) && env[name])) return;
  workIqKnown = true;
  try { appStore.markUnknown(); } catch (e) { console.log(`The apps from before could not be marked: ${e.message}`); }     // they count as marked until the next start, which tries again
}
const pageStays = (page) => page.stays === true || (page.stays !== false && workIqKnown);
markPages();
if (cfg.workIq) noteWorkIq();
else try { workIqLeftAt = Number(fs.readFileSync(workIqNote, 'utf8')) || Date.now(); } catch (e) {
  // no note, but Work IQ has been set up here (by a version that wrote none): taken as today, once
  if (e.code !== 'ENOENT') workIqLeftAt = Date.now();
  else try { if (/^\s*WORK_IQ\w*=(?!\s*(?:0|false|off|no)?\s*$)/mi.test(fs.readFileSync(paths.settings, 'utf8'))) noteWorkIq(); } catch { /* no settings file yet */ }
}
holdsBack(() => Boolean(cfg.workIq) || Date.now() - workIqLeftAt < DAY_MS);
// In the day after it was switched off, a press on the computer's screen is shown the words first, and only the
// ticket that came with that question, for those very words, sends them. Once.
const looks = new Map();                   // ticket -> the hash of the words it was shown with
looksWith((body, words) => {
  if (!cfg.builder?.provider.cloud || cfg.workIq || body?.stays === true || Date.now() - workIqLeftAt >= DAY_MS) return false;
  const text = String(words ?? ''), hash = crypto.createHash('sha256').update(text).digest('hex');
  if (body?.look && looks.get(body.look) === hash) { looks.delete(body.look); return true; }
  const look = crypto.randomBytes(12).toString('hex');
  looks.set(look, hash);
  if (looks.size > 20) looks.delete(looks.keys().next().value);
  throw Object.assign(new Error(TODAY), { status: 409, look: { look, words: text, to: decliner(cfg.builder.provider), until: workIqLeftAt + DAY_MS } });
});

/** Start building an app, or changing the app with this id. Returns at once. */
const CANNOT_START = 'The new version had a mistake in its code and could not start. Ask again, or ask for something smaller.';
function startBuild(request, id = '', { stays = false, tapped = false, looked = false, then = cfg.builder } = {}) {
  const want = String(request ?? '').replace(/\s+/g, ' ').trim();
  if (!want) throw Object.assign(new Error('Describe what to build first.'), { status: 400 });
  if (want.length > MAX_REQUEST) throw Object.assign(new Error(`Keep the description under ${MAX_REQUEST} characters.`), { status: 400 });
  // One change at a time: a second one would take the first one's place in the list, and the
  // first one, when done, would leave the app looking finished (so Undo and Delete would work)
  // while the second was still being made, and the second would save without the first.
  if (id && jobs.get(id)?.state === 'building') {
    throw Object.assign(new Error('It is being changed right now. Wait for that to finish, then ask for the next change.'), { status: 409 });
  }
  const before = id ? appStore.get(id) : null;                            // "not here any more" if it was deleted
  if ([...jobs.values()].filter((j) => j.state === 'building').length >= 3) {
    throw Object.assign(new Error('Three apps are being built already. Wait for one to finish.'), { status: 429 });
  }
  const job = { id: id || newAppId(), request: want, state: 'building', error: '', written: 0, thinking: 0, waiting: true, startedAt: Date.now(), change: Boolean(id), here: null, tapped, looked, stays: stays === true || stayed.has(mark(want)) || Boolean(before && pageStays(before)) };
  whoBuilds(job, cfg.builder);                                            // refuses when it has to stay here and there is no model here
  for (const [other, j] of jobs) if ((j.unchosen || j.apart) && !j.change && j.request === want) jobs.delete(other);      // wished again: it is not there twice
  jobs.set(job.id, job);
  buildInTurn(async () => {
    let provider = job.here ?? cfg.builder.provider;
    job.waiting = false; job.began = Date.now();                          // its turn: until now it waited for the builds before it
    const t0 = Date.now();
    try {
      await roomForBuilding(provider);
      const current = before ? appStore.html(job.id) : '';
      // asked again each time: with Work IQ switched on meanwhile, nothing more goes to a cloud service
      const write = async (messages) => sendToBuild(provider = sameBuilder(then, whoBuilds(job, cfg.builder)).provider, job, {
        system: BUILDER, history: messages,
        // streamed, so a long build doesn't look stuck; a model that thinks first writes no code for a while
        onProgress: ({ thinking, answer }) => { job.thinking = thinking?.length || 0; job.written = answer?.length || 0; },
        most: provider.cloud ? 16000 : 8000, timeoutMs: 15 * 60000, effort: 'medium',
      });
      const { message, model, refused } = await write(buildMessages({ request: want, current })), local = !provider.cloud;
      if (refused) throw new Error(DECLINED);
      if (message?.stopped === 'length') throw new Error(RAN_OUT);
      let html = extractHtml(message?.content, { local });
      // A change to a whole page comes back as a whole page: a sentence with a tag in it, or one
      // button, would take the app's place.
      const WHOLE = /<!doctype html|<html\b/i;
      if (before && WHOLE.test(current) && !WHOLE.test(html)) throw new Error(NOT_AN_APP);
      const slip = codeProblem(html) || appProblem(html);
      if (slip) {
        // E.g. a missing bracket, or a library from the internet. The model gets one go at correcting
        // its own slip. If that does not work out, the first version is kept: opening it shows the
        // error and offers the fix. Only a slip that stops the code from starting at all rejects the
        // correction, so a correction is never thrown away for something smaller.
        job.fixing = true; job.written = 0; job.thinking = 0;
        log('the app\'s code has a mistake; the model is asked to correct it');
        try {
          const again = await write(buildMessages({ request: `Fix this mistake in the code. It stops the app from starting: ${slip}`, current: html }));
          if (again.message?.stopped === 'length') throw new Error(RAN_OUT);
          const corrected = extractHtml(again.message?.content, { local });
          if (!codeProblem(corrected)) html = corrected;
          else log('the correction has a mistake in it too; the first version is kept');
        } catch (e) { log('the correction did not work out; the first version is kept', job.stays ? '' : `| ${e.message}`); }
      }
      // A new app is kept with its mistake, and offers the fix. A change does not replace what worked.
      if (before && codeProblem(html)) throw new Error(CANNOT_START);
      const now = Date.now();
      appStore.save(job.id, {
        name: appName(html, before?.name || want), request: before?.request || want,
        changes: [...(before?.changes || []), ...(before ? [want] : [])].slice(-20),
        model, created: before?.created || now, updated: now, stays: job.stays,
      }, html, Boolean(before));                                          // a change keeps the earlier version, for Undo
      if (jobs.get(job.id) === job) jobs.delete(job.id);
      log(`app ${before ? 'changed' : 'built'} by ${model}: ${html.length} chars, ${Date.now() - t0} ms`, job.stays ? '' : `| "${want}"`);
    } catch (e) {
      const apart = apartFrom(e, cfg.builder);
      job.state = 'failed'; job.unchosen = Boolean(e.none) && !apart; job.apart = apart;
      if (job.stays) stayed.add(mark(want));
      job.error = apart ? apartWhy(e, cfg.builder) : SAVE_FAILED.has(e.code) ? plainSaveError(e, paths.apps)               // the app could not be saved
        : /context|token/i.test(e.message) && !provider.cloud
          ? `${e.message} Giving the model a longer context length in LM Studio may help.` : e.message;
      log('app not built', job.stays ? '' : `| ${e.message}`);              // a service's error can quote the request
    }
  });
  return job;
}

/** As for an app of the glasses (builder/maker.mjs, unbuilt): is nobody there to build this page? It fails by itself, and waits on the screen Apps. */
async function pageUnbuilt(job, chinese) {
  const e = await nobodyFor(job.here ?? cfg.builder.provider), apart = e && apartFrom(e, cfg.builder);
  return e && { none: Boolean(e.none) && !apart, ...(apart ? { apart } : {}), text: notBuilt(e, !chinese ? 'en' : cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh', false, apart) };
}

/** How far a build is: waiting for its turn, thinking, or writing; and since when it has been worked on. */
const progressOf = (job) => ({ written: job.written, thinking: job.thinking, ...(job.waiting ? { waiting: true } : {}), ...(job.began ? { began: job.began } : {}) });

/** The apps for the screen: those being built first, then the saved ones, newest first. */
function appList() {
  const saved = appStore.list().map(({ id, name, request, model, created, updated, canUndo, stays, broken, about }) => {
    const job = jobs.get(id);
    return {
      id, name, request, model, created, updated, canUndo, ...(broken ? { broken, about } : { stays: pageStays({ stays }) }), state: job?.state === 'building' ? 'changing' : 'ready',
      ...(job?.state === 'building' ? { ...progressOf(job), ...(job.fixing ? { fixing: true } : {}) } : {}), ...(job?.state === 'failed' ? { error: job.error } : {}),
    };
  });
  const fresh = [...jobs.values()].filter((j) => !j.change)
    .map((j) => ({ id: j.id, name: j.request, request: j.request, state: j.state, error: j.error, ...(j.unchosen ? { unchosen: true } : {}), stays: j.stays, written: j.written, created: j.startedAt,
      ...(j.state === 'building' ? progressOf(j) : {}), ...(j.fixing && j.state === 'building' ? { fixing: true } : {}) }));
  return [...fresh.reverse(), ...saved];
}

// An app's frame is given a throwaway address, so its code never sees the bridge key.
const tickets = new Map();                 // ticket -> { id, until }
function ticketFor(id) {
  appStore.get(id);
  for (const [t, v] of tickets) if (v.until < Date.now()) tickets.delete(t);
  while (tickets.size >= 40) tickets.delete(tickets.keys().next().value);
  const ticket = crypto.randomBytes(18).toString('base64url');
  tickets.set(ticket, { id, until: Date.now() + 12 * 3600 * 1000 });
  return ticket;
}

/** Have LM Studio load the chosen model now (it loads on first use), so that the first
 *  real question isn't the slow one, and with room for a long request (see providers.mjs).
 *  again: also when it is in memory already, to give it that room. Nothing to do for a cloud service. */
let loading = '';                          // the model LM Studio is loading for us right now
let loadFailed = false;                    // the last load did not work: until one does, or the model is in memory anyway
const NOT_LOADED = 'LM Studio could not load the model. Ask again to try once more. If it fails again, choose another model in CanUEven on the computer.';
export async function loadModel({ again = false } = {}) {
  const { provider } = cfg;
  if (provider.cloud) return provider.load();
  const pending = provider.load({ again });                               // started at once, so that a question waits for it
  pending.catch(() => {});
  const m = await provider.model().catch(() => null);
  if (m && (again || m.loaded !== true)) loading = m.id;
  try { const got = await pending; loadFailed = false; return got; }
  catch (e) { if (!e.code) loadFailed = true; throw e; }   // with a code nothing was loaded at all: no model there yet, or LM Studio quit meanwhile
  finally { if (m && loading === m.id) loading = ''; }
}

/** Building an app is one long request. A model that is in memory with less room than
 *  CanUEven asks for (LM Studio's own default, or what it was loaded with by hand) is loaded
 *  again with that room first. Once per model: where the computer cannot give the room, apps
 *  are built with what there is. LLM_CONTEXT=0 leaves the room to LM Studio altogether. */
const roomTried = new Set();
async function roomForBuilding(provider) {                                // the one that does this job: not always the one in the settings
  const own = provider !== cfg.provider, want = wantedContext(env);
  if (provider.cloud || !provider.look || !want) return;
  const m = (await provider.look().catch(() => null))?.model;
  if (!m || m.loaded !== true || !m.context) return;
  const more = Math.min(want, m.maxContext || want);
  if (m.context >= more || roomTried.has(m.id)) return;
  roomTried.add(m.id);
  log(`"${m.id}" is in memory with room for ${m.context} tokens; loading it again with room for ${more}, for building an app`);
  await (own ? provider.load({ again: true }) : loadModel({ again: true })).catch((e) => log(`it could not be loaded again (${e.message}); the app is built with the room there is`));
}

// ---- LM Studio, looked after from here --------------------------------------------------
// What the screens show about LM Studio, and the one download CanUEven can ask it for: a
// chat model, when it has none that fits. Which model is fixed in lmstudio.mjs (by this computer's
// memory); a page says only 'usual' or 'smaller'. LM Studio downloads it from its own catalogue.
let lmFetch = null;                        // { id, name, gb, jobId, state, got, total, perSecond, error }
// Why LM Studio's server could not be started, the last time that was tried (at start or by a
// button), so the screen can keep saying it instead of asking again whether it is running. Kept
// out of /health, which the phone reads too: it can quote what LM Studio's own program said.
let lmStartWhy = '';
export function noteLmStart(why) { lmStartWhy = why || ''; }
// LM Studio is installed, or opened for the first time, while Home is open: its server is started by itself, once.
// Not when it could have been started from the first look on, and not after its server was on: a person who
// switched it off wants it off.
let lmWas = '', lmAwaited = null;          // the state at the last look; are we waiting for lms to appear? null: not looked yet
function lmStudioNow(serverOn) {
  if (!onThisComputer(cfg.llmUrl)) return '';
  const is = lmStudioState(), came = is === 'ready' && lmAwaited === true && !serverOn;
  if (lmWas && is !== lmWas) lmStartWhy = '';      // why it could not be started before is out of date
  lmWas = is;
  lmAwaited = !serverOn && is !== 'ready' && lmAwaited !== false;
  if (!came || env.START_LM_STUDIO === '0') return is;
  log('LM Studio is here now: asking it to start its server');
  startLmStudio(cfg.llmUrl, { settleMs: 20000 }).then((r) => { noteLmStart(r.running ? '' : r.why); if (r.running && !cfg.provider.cloud) return loadModel(); }).catch(() => {});
  return is;
}
/** The models offered for a download: when LM Studio has none, or only ones too big for this computer and nothing was
 *  chosen in Settings. Then only one that does fit. */
function lmOffer(seen) {
  const usual = suggestModel(), smaller = smallerModel();
  // never one that cannot run here: on a very small computer nothing is offered (lib.mjs says what works instead)
  return seen.server && (seen.code === 'no model' || seen.model?.tooBig) && fitsMemory(usual.gb * 1e9, memoryHere()) ? { usual, smaller } : null;
}
/** This computer lets nobody start LM Studio's server from here: the person does it in LM Studio, or another AI answers. */
const lmsRefused = () => lmStartWhy === LMS_REFUSED && !lmStudioStarting(cfg.llmUrl);
async function lmStudioView() {
  const { provider } = cfg;
  if (provider.cloud) { lmAwaited = null; return { inUse: false }; }
  const seen = await provider.look();
  if (cfg.provider !== provider) return lmStudioView();        // a save finished meanwhile
  if (seen.server) lmStartWhy = '';                // it is running now: the reason is out of date
  const { name, gb, state, got, total, perSecond, error } = lmFetch ?? {};
  // nowhere to be found on this computer: the screens then offer the choice instead of a button that cannot work
  const is = seen.server ? (lmAwaited = false, '') : lmStudioNow(false), missing = !seen.server && is === 'none', unopened = !seen.server && is === 'unopened';
  const offer = lmOffer(seen), free = offer && freeSpace();
  return {
    inUse: true, ...seen, missing, unopened, get: missing || unopened ? (tooSmallForAModel(memoryHere()) ? { can: false, why: 'small' } : await lmStudioForHere()) : null, loading: Boolean(seen.model && loading === seen.model.id),
    memoryGb: Math.round(memoryHere() / 2 ** 30), wantedContext: wantedContext(env),
    suggestion: offer?.usual ?? null, smaller: offer?.smaller ?? null,
    // too little room for one of them: how much there is, and for which. CanUEven cannot know whether the models are
    // on another disk, so this is said and stops nothing.
    low: offer && tooFull(free, offer.usual.gb) ? { freeGb: free < 1e9 ? Number((free / 1e9).toFixed(1)) : Math.round(free / 1e9), smaller: Boolean(offer.smaller) && tooFull(free, offer.smaller.gb) } : null,
    download: lmFetch ? { name, gb, state, got, total, perSecond, error } : null,
    // asked to start its server (when CanUEven started, or by the button) and not done yet
    starting: !seen.server && lmStudioStarting(cfg.llmUrl), refused: !seen.server && !unopened && !missing && lmsRefused(),
    startWhy: seen.server ? '' : lmStudioStarting(cfg.llmUrl)
      ? 'LM Studio is starting its server. This can take a minute; this screen notices by itself when it is on.' : unopened ? NOT_OPENED : lmStartWhy,
  };
}
const LM_COMING = 'The computer is still downloading the AI.';
const lmComing = () => ['downloading', 'paused'].includes(lmFetch?.state);
async function startLmFetch(which = 'usual') {
  const stop = (message, status) => { throw Object.assign(new Error(message), { status }); };
  const { provider } = cfg;
  if (provider.cloud) stop('LM Studio is not in use: a cloud service is chosen in Settings.', 400);
  if (which !== 'usual' && which !== 'smaller') stop('That is not one of the models offered.', 400);
  if (lmFetch?.state === 'downloading' || lmFetch?.state === 'paused') return;
  const seen = await provider.look();
  if (!seen.server) stop(seen.problem, 409);
  const offer = lmOffer(seen);
  if (!offer) stop(seen.problem || 'LM Studio has a chat model already, so nothing is downloaded.', 409);
  const pick = offer[which];
  if (!pick) stop('There is no smaller model than the one offered.', 400);
  let begun;
  try { begun = await provider.fetchModel(pick.id); } catch (e) { stop(e.message, 400); }
  const job = { ...pick, jobId: begun.jobId || '', state: begun.done ? 'completed' : 'downloading', got: 0, total: 0, perSecond: 0, error: '' };
  lmFetch = job;
  log(`LM Studio was asked to download ${pick.id}`);
  if (begun.done) { loadModel().catch(() => {}); return; }
  let missed = 0;
  const timer = setInterval(async () => {
    if (lmFetch !== job) return clearInterval(timer);
    try {
      Object.assign(job, await cfg.provider.fetched(job.jobId));
      missed = 0;
    } catch (e) {
      if (++missed < 15) return;                                          // LM Studio was busy for a moment: ask again
      Object.assign(job, { state: 'failed', error: e.message });
    }
    if (job.state === 'downloading' || job.state === 'paused') return;
    clearInterval(timer);
    if (job.state === 'completed') { log(`LM Studio has downloaded ${job.id}`); loadModel().catch(() => {}); }
    else if (!job.error) { job.state = 'failed'; job.error = 'LM Studio could not finish the download. Check the internet connection and the free disk space, then try again.'; }
  }, LM_FETCH_EVERY_MS);
  timer.unref();
}

// ---- speech-to-text -----------------------------------------------------------------
const speechModels = new Map();            // model name -> promise of { hear, live }
// A failed download is not tried again for a while: the screens check the status every few
// seconds, and a blocked download on a company network can be recorded each time. Memory only.
// A network that said no is not asked again at all, not for a spoken question either: only after the
// next start, or when "Hears better" is chosen anew or "Try again" is pressed.
// It is tried again also when nobody looks at a screen or asks: the start window says so. Each time after twice the pause, an hour at most.
const speechRetry = retryLater({ waitMs: 5 * 60 * 1000, again: (name) => { if (cfg.sttMode === 'built-in' && cfg.sttModel === name) builtInAsr(name).catch(() => {}); } });
const heldBack = (name, force) => { const e = speechRetry.blocked(name); return e && (!force || e.refused) ? e : null; };
const downloadStarts = new Map();          // model name -> promise that resolves if its download begins
const downloading = new Map();             // models being downloaded right now -> how much is here, 0 to 1 (null: not known)
/** The built-in speech-to-text, ready to use: hear(audio, { languages, words }) answers
 *  { text, until }, and live says whether it is quick enough to listen along.
 *  force: a spoken question tries the download at once, even within the wait (not one that was refused). */
function builtInAsr(name = cfg.sttModel, { force = false } = {}) {
  if (speechModels.has(name)) return speechModels.get(name);
  let started;
  downloadStarts.set(name, new Promise((r) => { started = r; }));
  const ready = (name === MODEL.name ? betterSpeech : whisper)(name, force, started).finally(() => downloading.delete(name));
  speechModels.set(name, ready);
  ready.catch(() => speechModels.delete(name));                           // try again next time
  // week of use: once the better model is here the standard one is let go, or both would stay in memory
  // (about 1 GB for Whisper after its first recording). Needed for another language, it is opened again.
  if (name === MODEL.name) ready.then(letStandardGo, () => {});
  return ready;
}
/** One that is still being opened or downloaded is let go once it is here: taken out of the map before, the
 *  next recording in another language would open it, or download it, a second time beside the first. */
function letStandardGo() {
  const standard = speechModels.get(WHISPER);
  standard?.then(() => { if (cfg.sttModel === MODEL.name && speechModels.get(WHISPER) === standard) speechModels.delete(WHISPER); }, () => {});
}
const connections = new Map();             // model name -> its fetch, which knows what stopped it: the library drops that
/** The download of a speech model goes through the computer's proxy, where one is set (proxy.mjs), and trusts what the
 *  operating system trusts (speech-get.mjs). */
function speechGet(name) {
  // (the one that hears better gives a silent connection up after a minute by itself)
  const get = speechFetch({ onQuiet: name === MODEL.name ? null : (quiet) => { if (downloading.has(name)) sayQuiet(name, quiet); } });
  connections.set(name, get);
  return async (input, init) => {
    const r = await get(input, init);
    if (r.ok && downloading.get(name) === null) downloading.set(name, 0);  // it is really on its way
    return r;
  };
}
/** In the start window: a line for a person, in the computer's language, and one that can be sent to IT. The same cause
 *  is said once, however often it is tried again; "ready" is said in any case (sayHeard). */
const causesSaid = new Map();              // model name -> the causes that stand in the window already
function saidBefore(name, cause) {
  const said = causesSaid.get(name) ?? new Set(), before = said.has(cause);
  causesSaid.set(name, said.add(cause));
  return before;
}
const forIt = (server, code, lang) => console.log(`  ${say('For IT or a helper: server {0}, code {1}, Node.js {2}. Needed: huggingface.co and *.hf.co', lang).replace('{0}', server).replace('{1}', code).replace('{2}', process.versions.node)}`);
/** Nothing arrived for a minute, and it can take four more until that counts as failed. */
function sayQuiet(name, { server, looking }) {
  if (saidBefore(name, `quiet ${looking || server}`)) return;
  const lang = startLanguage();
  if (looking) return console.log('\n' + say('CanUEven is looking among the certificates this computer trusts. On a company computer that can take some minutes.', lang));
  console.log('\n' + say('Nothing has arrived from {0} for a minute. CanUEven waits a few minutes more, and says here what comes of it.', lang).replace('{0}', server));
  return forIt(server, 'NOTHING_YET', lang);
}
function sayWhyNot(name, plain, met, raw) {
  if (saidBefore(name, met ? [met.kind, met.server, met.from, met.code, met.lookUp].join(' ') : plain.message)) return;
  // the library's own words ("fetch failed") say nothing to a person: they go to this window only
  if (!met && raw) console.log(`The speech model download failed: ${raw}`);
  const lang = startLanguage();
  console.log('\n' + say('Speech-to-text: NOT READY. {0}', lang).replace('{0}', () => wordsIn(lang, SCREEN_ZH, SCREEN_FORMS)(plain.message)));
  if (met) forIt(met.from ? `${met.from} > ${met.server}` : met.server, met.code, lang);
}
/** One download of a speech model: said in the start window, and tried again only after a pause. */
async function fetchSpeech(name, force, started, get) {
  const before = heldBack(name, force);
  if (before) throw before;                                               // it failed a moment ago: not again on every status check
  const mb = megabytes(name);
  if (!causesSaid.has(name)) console.log(`Downloading the speech model ${name} from huggingface.co (one time${mb ? `, about ${mb} MB` : ''})...`);
  downloading.set(name, null);
  started();
  try { return await get(); } catch (e) {
    downloading.delete(name);
    if (name === MODEL.name && cfg.sttModel !== name) { console.log('The download of the speech model was stopped: it is no longer chosen in Settings.'); throw e; }
    // here: a file could not be written or opened. The connection has nothing to do with that
    const why = [e?.message, e?.code, e?.cause?.code].filter(Boolean).join(' '), here = e?.notOpened || Boolean(e?.syscall && !e.cause), met = here ? null : connections.get(name)?.met ?? null;
    const proxyKind = here ? '' : met?.proxyKind ?? '';
    const plain = e?.notOpened ? e : Object.assign(new Error(speechModelProblem(why, name, { mb, isDefault: Boolean(mb), proxy: await proxyInWay(`https://${met?.handed ? met.server : 'huggingface.co'}`), proxyKind, button: name === MODEL.name, met, offline: await noNetwork() })), { refused: !here && (met?.kind === 'refused' || isRefusal(why, proxyKind)) });
    speechRetry.failed(name, plain);
    sayWhyNot(name, plain, met, e?.notOpened ? '' : withoutPaths(e?.message ?? e));
    throw plain;
  }
}
let stillComing = false;                                                   // the start window said a part was on its way
function sayHeard() {
  causesSaid.clear();
  console.log('Speech-to-text: ready.');
  if (stillComing) console.log(say('The speech model is here. CanUEven is ready.'));
  stillComing = false;
}
/** The model's files are right, but it does not open (too little memory, for example): another
 *  download would not help. e: the library's own error, for this window only. */
function notOpened(e) {
  console.log(`The speech model could not be opened: ${withoutPaths(e?.message ?? e, 'the reason given names a folder of this computer, so it is left out here')}`);
  return Object.assign(new Error('The speech model could not be opened on this computer. Close CanUEven (its start window too) and start it again; if that does not help, restart the computer.'), { notOpened: true });
}
let translated = null;                                                     // asked once: the screens look every few seconds
const noSpeechPart = async (e) => new Error(speechPartMessage(e, process.platform, process.arch, await (translated ??= isTranslated())));
let betterChoice = null;                                                   // ends the download when the choice is taken back
async function betterSpeech(name, force, started) {
  let ort;
  try { ort = await import('onnxruntime-node'); ort = ort.default ?? ort; } catch (e) { throw await noSpeechPart(e); }
  const folder = path.join(paths.models, MODEL.folder);
  const choice = betterChoice = new AbortController(), wanted = () => { if (cfg.sttModel !== name) throw new Error('the choice was taken back'); };
  const fetched = !modelHere(folder, MODEL);
  if (fetched) await fetchSpeech(name, force, started, () => fetchModel(folder, { model: MODEL, get: speechGet(name), signal: choice.signal, progress: (part) => { wanted(); if (downloading.has(name)) downloading.set(name, part); } }));
  let speech, silent = false;
  try {
    speech = await openModel(folder, ort);
    if (!(await speech.works())) { silent = true; await speech.close(); throw new Error('the model answers nothing on this processor'); }
  } catch (e) {
    const plain = notOpened(e);
    if (!fetched && await removeDamaged(folder, MODEL, { silent })) return betterSpeech(name, force, started);   // its files were damaged, or the older ones that not every processor can use: once more from the start
    throw plain;
  }
  speechRetry.clear(name);
  if (fetched) sayHeard();
  return { hear: speech.hear, live: true };
}
// "My words" for Whisper: it is told the names as if they had just been said, and then hears them
// more often. In English that helps; in Mandarin the other words got a little worse, and other
// languages were not measured (docs/tested.md).
const NAMES_HELP = ['en'], MOST_NAME_TOKENS = 100;                         // Whisper takes 223 at most, and a long list distracts it
async function withNames(asr, sound, language, words) {
  const { tokenizer } = asr, id = (mark) => tokenizer.convert_tokens_to_ids([mark])[0];
  const names = [];
  for (const { word } of words) {
    if (/\p{Script=Han}/u.test(word)) continue;                           // written in Chinese: not for an English question
    const more = tokenizer.encode(`${names.length ? ',' : ''} ${word}`, { add_special_tokens: false });
    if (names.length + more.length > MOST_NAME_TOKENS) break;
    names.push(...more);
  }
  if (!names.length) return '';
  const start = [id('<|startofprev|>'), ...names, ...['<|startoftranscript|>', `<|${language}|>`, '<|transcribe|>', '<|notimestamps|>'].map(id)];
  const out = await asr.model.generate({ ...sound, decoder_input_ids: start, max_new_tokens: 224 });
  return tokenizer.decode(out.tolist()[0].slice(start.length).map(Number), { skip_special_tokens: true }).trim();
}
const whisperFolder = path.join(paths.models, ...WHISPER.split('/'));
/** The standard model's files that are not as they should be, by facts and not by the library's words. */
function whisperFiles(names = [...Object.keys(WHISPER_BYTES), ...WHISPER_JSON]) {
  const damaged = [], missing = [];
  for (const name of names) {
    const file = path.join(whisperFolder, name);
    try {
      if (name in WHISPER_BYTES ? fs.statSync(file).size !== WHISPER_BYTES[name] : !JSON.parse(fs.readFileSync(file, 'utf8'))) damaged.push(name);
    } catch (e) {
      if (e.code === 'ENOENT') missing.push(name);
      else if (e instanceof SyntaxError || e.code === 'EIO') damaged.push(name);   // a file that another program holds for a moment is not damaged
    }
  }
  return { damaged, missing, whole: !damaged.length && !missing.length };
}
/** The library goes on without some of the small files, and then writes wrong words without a word about it
 *  (without generation_config.json: "Commission" for nearly everything). So they are looked at before a load is
 *  believed. The two large files are not, here: a model that opens has them, also a newer one with other sizes. */
const whisperSmallFiles = () => whisperFiles(WHISPER_JSON).whole;
/** Parts of a download that was cut off: the library writes into such files and never comes back to them. */
function clearHalfDownloads() {
  for (const dir of [whisperFolder, path.join(whisperFolder, 'onnx')]) {
    try { for (const name of fs.readdirSync(dir)) if (/\.tmp\./.test(name)) fs.rmSync(path.join(dir, name), { force: true }); } catch { /* no folder yet, or in use: it only takes up room */ }
  }
}
/** The speech library saves its files through streams on which nobody listens for errors, and Node.js ends a
 *  program for that: a full disk would end CanUEven. So somebody listens, on the files of the models only. The
 *  first error is kept: it says more than what the library hears afterwards. */
let fileError = null, listens = false;
function hearFileErrors() {
  if (listens) return;
  listens = true;
  const open = fs.createWriteStream;
  fs.createWriteStream = (file, ...rest) => {
    const stream = open(file, ...rest);
    if (String(file).startsWith(paths.models + path.sep)) stream.on('error', (e) => { fileError ??= e; });
    return stream;
  };
}
/** A network's sign-in page that the library kept as a file of the model: taken away, or the model would be taken for
 *  damaged and could not be fetched again after signing in. Answers whether there was one. */
function removeWebPages(folder) {
  let any = false;
  for (const dir of [folder, path.join(folder, 'onnx')]) {
    let names = [];
    try { names = fs.readdirSync(dir); } catch { continue; }
    for (const file of names.map((n) => path.join(dir, n))) {
      try {
        const start = Buffer.alloc(500), open = fs.openSync(file, 'r');
        try { fs.readSync(open, start); } finally { fs.closeSync(open); }
        if (isWebPage(start.toString('utf8'))) { fs.rmSync(file, { force: true }); any = true; }
      } catch { /* a folder, or held by another program */ }
    }
  }
  return any;
}
let whisperRepaired = false;                                              // the large files: once per start
const THEIRS_WAIT_MS = 10000;                                             // for the file a model in STT_MODEL lacks
async function whisper(name, force, started) {
  const before = heldBack(name, force);
  if (before?.notOpened) throw before;                                    // 77 MB are not read again on every status check
  const cannot = (e) => { const plain = notOpened(e); speechRetry.failed(name, plain); return plain; };
  // Its picture library (sharp) is left out: "overrides" in package.json puts a tiny part in its place, one that
  // exports something, or the library refuses to load. CanUEven gives it sound only.
  let tf;
  try { tf = await import('@huggingface/transformers'); } catch (e) { throw await noSpeechPart(e); }
  hearFileErrors();
  tf.env.cacheDir = paths.models;
  tf.env.fetch = speechGet(name);
  // Tried and taken back: without the encoder's memory arena it needs about 0.7 GB less, but a short question takes about
  // 0.3 s longer (16% of the hearing, 4 cores).
  const load = () => (name === WHISPER ? openQuick(tf, name) : tf.pipeline('automatic-speech-recognition', name, { dtype: 'q8' }));   // any other model is theirs: opened as it always was
  tf.env.allowRemoteModels = false;                                       // use the copy on disk: no network at all
  const standard = name === WHISPER && !env.STT_MODEL;                    // a model somebody named in STT_MODEL is theirs: never judged or deleted
  let asr, fetched = false;
  try {
    if (standard && !whisperSmallFiles()) throw new Error('a file of the speech model is not here, or is damaged');
    asr = await load();
  } catch (e) {
    if (standard) {
      const { damaged, missing, whole } = whisperFiles();
      if (before && !whole) throw before;                                 // it failed a moment ago: nothing is touched again yet
      if (damaged.length) {
        const large = damaged.some((file) => file in WHISPER_BYTES);
        if (large && whisperRepaired) throw cannot(e);
        whisperRepaired ||= large;
        console.log('The speech model on this computer is damaged. Fetching it again...');
        for (const file of damaged) {                                     // those files only: what is good stays
          try { fs.rmSync(path.join(whisperFolder, file), { force: true }); } catch { /* in use: said below */ }
        }
      } else if (missing.length && !causesSaid.has(name) && fs.existsSync(whisperFolder)) console.log('A part of the speech model is not on this computer. Fetching what is missing...');
      const now = whisperFiles();
      if (now.damaged.length || !now.missing.length) throw cannot(e);     // a download changes nothing: the library opens the files that are here
      clearHalfDownloads();
    }
    asr = await fetchSpeech(name, force, started, async () => {
      tf.env.allowRemoteModels = true;
      fileError = null;
      try {
        const loaded = await load();
        if (standard && !whisperSmallFiles()) throw new Error('a part of it did not arrive');   // refused, and passed over by the library
        return loaded;
      } catch (e) {
        if (fileError) throw fileError;
        if (removeWebPages(path.join(paths.models, ...name.split('/')))) throw new Error('a web page arrived');
        throw standard && whisperFiles().whole ? notOpened(e) : e;        // it arrived whole
      } finally { tf.env.allowRemoteModels = false; }
    });
    fetched = true;
  }
  // A model named in STT_MODEL is theirs: nothing of it is judged or deleted. But a Whisper model that was saved
  // without generation_config.json is asked for it once more; without an answer it is used as it is, as before.
  const theirs = path.join(paths.models, ...name.split('/')), without = () => fs.existsSync(path.join(theirs, 'config.json')) && !fs.existsSync(path.join(theirs, 'generation_config.json'));
  if (!standard && (asr.model.config?.model_type ?? 'whisper') === 'whisper' && without()) {
    tf.env.allowRemoteModels = true;
    // a network that never answers must not hold speech back: without the file by then, it is used as it is
    const again = load(), enough = new Promise((r) => setTimeout(r, THEIRS_WAIT_MS).unref());
    try { asr = await Promise.race([again, enough.then(() => (without() ? asr : again))]); } catch { /* as before */ } finally { tf.env.allowRemoteModels = false; }
    removeWebPages(theirs);                                               // a sign-in page is no file of a model
    if (without()) console.log(`The speech model ${name} has no file generation_config.json on this computer, so what it writes may be wrong. To try to fetch it: connect to the internet, then close CanUEven and start it again.`);
  }
  speechRetry.clear(name);
  // warm up so the first question is not slow (a model for many languages is told which, or it says it assumes English)
  try { await asr(new Float32Array(16000), asr.model.generation_config?.lang_to_id ? { language: 'en' } : {}); } catch (e) {
    const plain = cannot(e);
    if (fetched) console.log(`Speech-to-text: NOT READY. ${plain.message}`);   // this window said it would tell
    throw plain;
  }
  if (fetched) sayHeard();
  return {
    live: false,                                                          // it takes a second or more for each look at the sound
    async hear(audio, { languages = [], words = [], scores = false } = {}) {
      let read = null;
      const sound = () => (read ??= readOnce(asr, audio));
      const guess = await languageGuess({ tf, asr }, sound, languages, scores), { language } = guess;
      // the library's own way for what is not Whisper (STT_MODEL), and for more than Whisper takes at once
      if (asr.model.config?.model_type !== 'whisper' || audio.length > 30 * 16000) {
        const out = await asr(audio, { chunk_length_s: 30, ...(language ? { language } : {}) });
        return { text: out.text ?? '', until: 0, ...guess };
      }
      const told = NAMES_HELP.includes(language) ? await withNames(asr, await sound(), language, words) : '';
      if (told) return { text: told, until: 0, ...guess };
      const out = await asr.model.generate({ ...await sound(), ...(language ? { language } : {}) });
      const [text] = asr.tokenizer._decode_asr([{ tokens: out.tolist()[0], stride: [audio.length / 16000, 0, 0] }], { time_precision: 0.02, force_full_sequences: false });
      return { text, until: 0, ...guess };
    },
  };
}
/** Opens the standard model so that it does nothing twice; what it writes stays the same (test/measure/hearing-same.mjs).
 *  Its table of words is stored packed, and was unpacked again for every piece of a word it wrote (20 ms each time): the
 *  option has that done once, while it is opened, for about 0.15 GB of memory. And its first half handed out six more
 *  tables at each question that nobody reads: it is asked for the one that is used. */
async function openQuick(tf, name) {
  const asr = await tf.pipeline('automatic-speech-recognition', name, { dtype: 'q8', session_options: { extra: { session: { disable_quant_qdq: '1' } } } });
  const first = asr.model.sessions?.model, needed = 'last_hidden_state';
  if (first?.outputNames?.includes(needed)) { const run = first.run.bind(first); first.run = (sound) => run(sound, [needed]); }   // another version of the library may look different inside: then it reads as before
  return asr;
}
/** Whisper's first half, which turns the sound into what the words are written from. It takes more than half of
 *  the time, however short the question is, so it is done once: for the language and for the words. */
async function readOnce(asr, audio) {
  const input_features = await whisperFeatures(asr.processor.feature_extractor, audio);
  const { encoder_outputs } = await asr.model._prepare_encoder_decoder_kwargs_for_generation({ model_inputs: { input_features }, generation_config: {} });
  if (!asr.model.forward_params.includes('encoder_outputs')) asr.model.forward_params.push('encoder_outputs');   // or the library leaves it out, and does it again
  return { input_features, encoder_outputs };
}
/** Is the standard model here? It goes on hearing while the one that was chosen instead is on its
 *  way, or cannot be fetched. */
const standardHere = () => fs.existsSync(path.join(paths.models, ...WHISPER.split('/'), 'onnx', 'decoder_model_merged_quantized.onnx'));
/** What is said while a speech model is on its way. */
function gettingReady(name) {
  const part = downloading.get(name), mb = megabytes(name);
  return `Getting the speech model ready (a one-time download${mb ? ` of about ${mb} MB${part ? `, ${Math.floor(part * 100)}% done` : ''}` : ''}). Typed questions already work.`;
}
/** The model, or an error that says it is being downloaded: nobody waits minutes in front of "Thinking...".
 *  After a download that failed, "on its way" is said only if something arrives; else why it failed. */
const ARRIVES_MS = 3000;
async function readyAtOnce(name) {
  const failed = speechRetry.last(name);
  const ready = builtInAsr(name, { force: true });                        // a question may try a failed download again at once
  await Promise.race([ready.catch(() => {}), downloadStarts.get(name)]);
  for (let i = 0; failed && i < ARRIVES_MS / 50 && downloading.has(name) && downloading.get(name) === null; i++) await Promise.race([ready.catch(() => {}), new Promise((r) => { setTimeout(r, 50); })]);
  if (failed && downloading.has(name) && downloading.get(name) === null) { ready.catch(() => {}); throw failed; }
  if (downloading.has(name)) { ready.catch(() => {}); throw Object.assign(new Error(gettingReady(name)), { soon: true }); }
  return ready;
}
async function speechNow(name) {
  if (name !== MODEL.name) return builtInAsr(name, { force: true });       // a question may try a failed download again at once
  if (!standardHere()) return readyAtOnce(name);
  const better = builtInAsr(name).catch(() => null);
  await Promise.race([better, downloadStarts.get(name)]);
  return (downloading.has(name) ? null : await better) ?? builtInAsr(WHISPER);
}

/** Which of the allowed languages a recording is in. Whisper is asked once for its first
 *  word, which is always a language mark, and the likeliest of the allowed ones is taken.
 *  (Left to itself, the speech library assumes English.) Returns null for an English-only model. */
/** And how sure that is: { language, ahead }. ahead is how far it is in front of the next
 *  one (2.3 is ten times as likely); Infinity when there was nothing to choose.
 *  all: also { scores }, one for each language the model knows. They are there anyway once it is asked; when there was
 *  nothing to choose it is asked for them (0.06 s on 4 cores). */
async function languageGuess({ tf, asr }, sound, allowed, all = false) {
  const marks = asr.model.generation_config?.lang_to_id;
  if (!marks || asr.model.generation_config.is_multilingual === false) return { language: null, ahead: Infinity };
  const known = (allowed.length ? allowed : Object.keys(marks).map((m) => m.slice(2, -2))).filter((c) => marks[`<|${c}|>`] !== undefined);
  if (known.length < 2 && !all) return { language: known[0] ?? null, ahead: Infinity };
  const first = asr.tokenizer.convert_tokens_to_ids(['<|startoftranscript|>'])[0];
  const out = await asr.model({ ...await sound(), decoder_input_ids: new tf.Tensor('int64', [BigInt(first)], [1, 1]) });
  const scores = out.logits.data;
  const score = (c) => scores[marks[`<|${c}|>`]], language = known.length ? likeliest(known, score) : null;
  return { language, ahead: known.length < 2 ? Infinity : score(language) - Math.max(...known.filter((c) => c !== language).map(score)),
    ...(all ? { scores: Object.fromEntries(Object.keys(marks).map((m) => [m.slice(2, -2), scores[marks[m]]])) } : {}) };
}

/** Write Chinese in the characters chosen in the settings. Whisper and the model mix
 *  Simplified and Traditional as they please. Other text is returned unchanged, and so is
 *  Japanese (kana next to the kanji): converting it would change its kanji into Chinese ones. */
let scripts = null;
// Where the converter writes a wrong or unusual character. Answers and a person's own notes pass through here: only what
// cannot change what a sentence means belongs in this list, never one word for another (the screens have their own list).
const CHARACTERS = [[/臺/g, '台'], [/賬/g, '帳'], [/版本里(?!程)/g, '版本裡'], [/加里面(?!包)/g, '加裡面'], [/“/g, '「'], [/”/g, '」']];
async function loadScripts() {
  try {
    scripts ??= { simplified: (await import('opencc-js')).Converter({ from: 'tw', to: 'cn' }), traditional: convert };
  } catch {}                                                              // the converter is missing: text stays as it is
}
// the converter is loaded once, so a streamed answer can be converted piece by piece without waiting
function scriptNow(text, chinese) {
  if (!scripts || !/[㐀-鿿]/.test(text) || /[\u3040-\u30ff]/.test(text)) return text;
  try { const out = scripts[chinese](text); return chinese === 'traditional' ? CHARACTERS.reduce((t, [a, b]) => t.replace(a, b), out) : out; } catch { return text; }
}
async function inChosenScript(text, chinese) {
  if (!/[㐀-鿿]/.test(text)) return text;                                 // nothing to convert: the converter takes a tenth of a second to load
  await loadScripts();
  return scriptNow(text, chinese);
}

/** The first question after a start waited half a second before the model saw it: the converter of Chinese characters was
 *  loaded and the rules were made ready while the wearer waited. That is done once the start is over, with two ordinary
 *  questions that no feature wants, one feature at a time, so that a page that asks for something is not held up.
 *  Not once somebody has asked: the features remember what was asked last. */
async function warmUp() {
  await speechModels.get(cfg.sttModel)?.catch(() => {});
  await loadScripts();
  scriptNow('设', cfg.chinese);                                             // Traditional chosen: its large table now. Chosen later, the first such sentence waits about 0.1 s for it
  for (const text of ['What is the capital of France?', '法国的首都是什么？']) {
    for (let twice = 0; twice < 2; twice++) for (const feature of FEATURES) {     // twice: a rule is made fast the second time it is used
      await new Promise(setImmediate);
      if (lastAsked) return;
      await featureFor(text, Object.assign(featureContext({ text }), { maker: { ...maker, passed() {} } }), [feature]);      // nobody said it: an app just opened stays the one meant
    }
  }
}

const oneRecording = oneAtATime();        // one recording at a time
let recordingsWaiting = 0;
/** cancel: the question was given up; a recording still waiting its turn is then not listened to. */
function transcribe(pcm, cancel = null) {
  recordingsWaiting++;
  return oneRecording(async () => {
    if (cancel?.aborted) throw new Error('The phone has gone away.');
    return transcribeNow(pcm, cfg);
  }).finally(() => { recordingsWaiting--; });
}
// Listening along (listening.mjs). No look at the sound so far starts while a question is being
// read, and the computer rests as long as the last one took.
let nextLook = 0;
const listening = makeListening({
  most: MAX_AUDIO_BODY,
  async hear(pcm, parts) {
    const { sttMode, sttModel, languages, chinese } = cfg;
    if (recordingsWaiting || Date.now() < nextLook || sttMode !== 'built-in' || !(await liveSpeech())) return null;
    recordingsWaiting++;
    try {
      return await oneRecording(async () => {
        const began = Date.now();
        const out = await (await builtInAsr(sttModel)).hear(pcmToFloat32(pcm), { languages, words: readWords(paths.kept), parts });
        nextLook = Date.now() + (Date.now() - began);
        const whole = cleanTranscript(await inChosenScript(putRight(out.text, readWords(paths.kept)), chinese));
        return { until: out.until, whole, text: soFar(whole) };
      });
    } finally { recordingsWaiting--; }
  },
});
/** Is the speech model on, and one that is quick enough to listen along? Never waits for a download. */
async function liveSpeech() {
  if (cfg.sttMode !== 'built-in' || cfg.sttModel !== MODEL.name) return false;
  const ready = speechModels.get(MODEL.name);
  return Boolean(ready && (await Promise.race([ready.then((s) => s.live, () => false), new Promise((r) => setTimeout(r, 0, false))])));
}
/** A recording for a feature, in one of these languages whatever Settings says: { text, language, ahead }.
 *  Only the built-in speech model can tell which of several it is; language is then null elsewhere.
 *  others: what other people say. A program set up with STT_CMD may send sound anywhere, so it does
 *  not get theirs: the built-in model hears it, or nothing does.
 *  scores: also how much it sounds like each language, where Whisper hears it. */
function hearIn(pcm, languages, cancel = null, { others = false, zh = false, scores = false } = {}) {
  recordingsWaiting++;
  return oneRecording(async () => {
    if (cancel?.aborted) throw new Error('The phone has gone away.');     // nobody waits for this any more
    const own = others && cfg.sttMode === 'command';
    const now = own ? { ...cfg, sttMode: 'built-in' } : cfg, only = languages.length === 1 ? languages[0] : null;
    // only Chinese is put in the chosen characters: Japanese uses some of them too
    const chinese = (language) => (!language || language === 'zh' ? now.chinese : 'as it is');
    if (now.sttMode !== 'built-in') return { language: only, ahead: 0, text: await transcribeNow(pcm, { ...now, languages, chinese: chinese(only) }) };
    // the one that hears better knows five languages: for any other one Whisper does it, downloaded when it is first needed
    const other = now.sttModel === MODEL.name && !hearsAll(languages), words = readWords(paths.kept);
    // with a speech program nothing fetched the built-in model at the start: nobody waits minutes for it here
    const asr = other ? readyAtOnce(WHISPER) : own && now.sttModel !== MODEL.name ? readyAtOnce(now.sttModel) : speechNow(now.sttModel);
    const out = await (await asr.catch((e) => { throw own ? needsBuiltIn(e, zh) : e; })).hear(pcmToFloat32(pcm), { languages, words, scores });
    const language = only ?? out.language ?? null;
    return { language, ahead: only ? 0 : out.ahead ?? 0, ...(out.scores ? { scores: out.scores } : {}), text: await inChosenScript(putRight(out.text, words), chinese(language)) };
  }).finally(() => { recordingsWaiting--; });
}
// Why a speech server of your own could not turn the last recording into text: its front page can
// answer while its key is wrong. Home says it until a recording works again.
let sttTrouble = '';
async function transcribeNow(pcm, settings) {
  try {
    const text = await transcribeWith(pcm, settings);
    sttTrouble = '';
    return text;
  } catch (e) { if (settings.sttMode === 'server') sttTrouble = `The last recording was not turned into text. ${e.message}`; throw e; }
}
async function transcribeWith(pcm, { sttMode, sttModel, sttUrl, sttCmd, sttApiKey, languages, chinese }) {
  const words = readWords(paths.kept);                                    // "My words", from the screen My things
  if (sttMode === 'built-in') {
    const { text } = await (await speechNow(sttModel)).hear(pcmToFloat32(pcm), { languages, words });
    return inChosenScript(putRight(text, words), chinese);
  }
  const wav = wavFromPcm(pcm);
  if (sttMode === 'server') {
    const fd = new FormData();
    fd.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
    fd.append('model', sttModel);
    if (languages.length === 1) fd.append('language', languages[0]);      // otherwise the server works it out
    let r;
    try {
      r = await fetch(`${sttUrl}/audio/transcriptions`, {
        // a redirect is not followed: it would carry the recording to an address STT_URL never named
        method: 'POST', body: fd, signal: AbortSignal.timeout(60000), redirect: 'manual',
        headers: sttApiKey ? { Authorization: `Bearer ${sttApiKey}` } : {},
      });
    } catch (e) { throw new Error(sttServerError(e, sttUrl)); }
    if ((r.status >= 300 && r.status < 400) || r.type === 'opaqueredirect') {
      await r.body?.cancel().catch(() => {});
      throw new Error(`The speech-to-text server at ${sttUrl} tried to pass the recording on to another address, so it was not sent. Set STT_URL to the speech server's own address.`);
    }
    if (r.status === 401 || r.status === 403) {
      throw new Error(sttApiKey ? 'The speech-to-text server did not accept STT_API_KEY. Check it in bridge/.env.'
        : 'The speech-to-text server asks for a key. Put it in STT_API_KEY in bridge/.env.');
    }
    if (!r.ok) throw new Error(`The speech-to-text server could not turn the recording into text (it answered ${r.status}).`);
    let heard;
    try { heard = await r.json(); } catch (e) {
      if (e?.name === 'TimeoutError') throw new Error(sttServerError(e, sttUrl));   // the minute ran out while it answered
      heard = null;
    }
    if (typeof heard?.text !== 'string') throw new Error('The speech-to-text server sent something that is not a transcript. Check STT_URL.');
    return inChosenScript(putRight(heard.text, words), chinese);
  }
  const [cmd, ...args] = parseCommand(sttCmd);
  if (isBatchFile(cmd)) {                                                  // refused before the recording is written
    throw new Error('STT_CMD points at a .bat or .cmd file, which Windows starts only through its command window. Point STT_CMD at the program itself (the .exe).');
  }
  fs.mkdirSync(paths.temp, { recursive: true });                          // inside the project folder, like everything else
  const f = path.join(paths.temp, `g2-${crypto.randomBytes(8).toString('hex')}.wav`);
  fs.writeFileSync(f, wav, { mode: 0o600 });
  recordings.set(f, null);
  const failed = (e) => new Error(sttCommandError(e));                    // never its own message: that holds the recording's path
  let heard;
  try {
    heard = await new Promise((res, rej) => {
      // execFile can also throw at once (an empty command; on Windows a .bat or .cmd file)
      // SIGKILL: a program that lets the other signals pass would hold the recording for as long as it likes. The minute is
      // kept here, and what it prints is let go of with it, so that a program it started cannot hold the answer back either.
      try {
        let over = null;
        const child = execFile(cmd, [...args, f], { env: withoutSecrets(process.env), killSignal: 'SIGKILL' }, (e, out) => { clearTimeout(over); if (e) rej(failed(e)); else res(out); });
        over = setTimeout(() => { child.stdout?.destroy(); child.stderr?.destroy(); child.kill('SIGKILL'); }, 60000);
        recordings.set(f, child);
      }
      catch (e) { rej(failed(e)); }
    });
  } finally {
    try {
      fs.rmSync(f, { force: true });                                      // the recording never stays on disk
      recordings.delete(f);
    } catch { /* still held open (Windows): removed when the bridge stops, or at its next start */ }
  }
  return inChosenScript(putRight(heard, words), chinese);
}
function needsBuiltIn(e, zh) {
  return new Error(zh ? `别人说的话只用 CanUEven 内置的语音识别，不会交给你的语音程序。内置的还没有准备好。${e.message}`
    : `What others say is heard only by the speech recognition built into CanUEven, not by your speech program. The built-in one is not ready. ${e.message}`);
}
// Recordings handed to the speech-to-text command right now, with the command reading each.
// If the bridge is stopped meanwhile, both go with it.
const recordings = new Map();
process.on('exit', () => {
  for (const [file, child] of recordings) {
    try { child?.kill('SIGKILL'); } catch { /* already gone */ }
    try { fs.rmSync(file, { force: true }); } catch { /* nothing more can be done on the way out */ }
  }
});
/** A recording left by a bridge that could not tidy up (killed, or the computer lost power). */
function removeLeftRecordings() {
  let names = [];
  try { names = fs.readdirSync(paths.temp); } catch { return; }           // no folder: nothing was left
  for (const name of names) {
    if (/^g2-[0-9a-f]{16}\.wav$/.test(name)) try { fs.rmSync(path.join(paths.temp, name), { force: true }); } catch { /* in use: next time */ }
  }
}

/** A file half written when CanUEven was stopped can hold a key or a person's words, and no "delete" knows it. */
function removeLeftHalves(dir) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const at = path.join(dir, e.name);
    if (e.isDirectory()) removeLeftHalves(at);
    else if (/\.(?:json|txt|html)(?:\.\d+)?\.(?:new|tmp|part)$/.test(e.name)) try { fs.rmSync(at, { force: true }); } catch { /* in use: next time */ }
  }
}

/** .env, .bridge-token and .bridge-seal hold keys. Half saved, one is removed. Made by hand (a copy of .env.example), one is often
 *  readable by every user of the computer: that is taken away. Windows goes by the folder's rights. */
function ownFilesOnly(...files) {
  for (const file of files) {
    try { fs.rmSync(`${file}.new`, { force: true }); } catch { /* in use: next time */ }
    if (process.platform !== 'win32') try { fs.chmodSync(file, 0o600); } catch { /* not there, or not ours to change */ }
  }
}

// ---- status -------------------------------------------------------------------------
/** Which connected services get words from a question (names only), and may a cloud model be told what the services answer?
 *  While Work IQ is on, that is a service named in the question (features/connect.mjs). */
function servicesNow() {
  try { const c = connectorsFor(paths.kept); return { outside: c.outside(), told: c.mayTell(cfg) }; } catch { return { outside: [], told: false }; }   // a damaged file: its screen says so
}
// quick: for the first look of this computer's screen, which is not kept waiting for a slow or silent LM Studio,
// nor for a speech model still being opened. What the settings alone say is in the answer; llm.checking,
// stt.checking: that one is not known yet, and the screen asks again.
const SOON_MS = 300;
let stillAsking = null;                  // the question for the model that a quick answer did not wait for: the next look takes it over
async function health(quick = false) {
  const { provider, llmUrl, sttMode, sttModel, sttUrl, languages, chinese, showThinking, workIq, sendAfterPause } = cfg;
  const out = {
    ok: false, showThinking,
    off: FEATURES.flatMap((f) => (f.ready && !f.ready(featureContext()) ? [f.name] : f.lacks?.(featureContext()) ?? [])),      // features and single examples that cannot be used now, for the examples of what to say (glasses/sayings.js)
    services: servicesNow(),
    ...(workIqLeftAt ? { workIqAt: workIqLeftAt } : {}),
    workIq: workIq ? { on: true, via: workIq.via, ...(workIq.server ? { server: workIq.server } : {}), ...(workIqError ? { error: workIqError } : {}) } : { on: false },
    llm: { provider: provider.name, cloud: provider.cloud, ...(provider.cloud ? {} : { url: llmUrl, at: whereIs(llmUrl) }), ok: false },
    stt: { mode: sttMode, at: sttMode === 'server' ? whereIs(sttUrl) : 'here', model: sttMode === 'command' ? undefined : sttModel, languages, chinese, sendAfterPause: false, ok: false },
  };
  let timer;
  const soon = quick ? new Promise((r) => { timer = setTimeout(r, SOON_MS, null); }) : null;   // one wait for both
  try {
    const asked = stillAsking?.provider === provider ? stillAsking.asked : provider.model();
    const m = await (quick ? Promise.race([asked, soon]) : asked);
    if (!m) {
      out.llm.checking = true;
      const mine = stillAsking = { provider, asked }, over = () => { if (stillAsking === mine) stillAsking = null; };
      asked.then(over, over);
    } else {
      Object.assign(out.llm, { ok: true, model: m.id, loaded: m.loaded, note: m.note, loading: loading === m.id });
      if (m.loaded === true) loadFailed = false;
      else if ((loadFailed || provider.loadFailed?.()) && !out.llm.loading && m.loaded === false) Object.assign(out.llm, { ok: false, code: 'not loaded', error: NOT_LOADED });
    }
  } catch (e) { out.llm.error = !provider.cloud && e.code === 'no model' && lmComing() ? LM_COMING : e.message; if (e.code) out.llm.code = e.code; if (e.none) out.llm.none = e.none; }   // code: "token", "no model", "model gone" or "unreachable", for the screen; none: nothing was chosen yet (providers.mjs)
  if (!provider.cloud && (out.llm.ok || (out.llm.code && out.llm.code !== 'unreachable'))) { lmStartWhy = ''; lmAwaited = false; }   // its server answered: why it could not be started is out of date
  try {
    if (sttMode === 'built-in') {
      const speech = builtInAsr(sttModel);
      const opened = Promise.race([speech.catch(() => {}), downloadStarts.get(sttModel)]).then(() => true);   // a load from disk is waited for; a download is not
      // (the pause lets one that is open already be seen as open, also when the wait is over)
      if (quick && !await Promise.race([opened, soon.then(() => new Promise((r) => { setImmediate(r, null); }))])) { out.stt.checking = true; return out; }
      await opened;
      const standard = sttModel === MODEL.name && standardHere();         // it does the work meanwhile
      if (downloading.has(sttModel)) {
        const part = downloading.get(sttModel), done = part ? `, ${Math.floor(part * 100)}% done` : '', mb = megabytes(sttModel);
        if (standard) out.stt.note = `The speech model that hears better is being downloaded (once, about ${mb} MB${done}). Until it is here, the standard one is used.`;
        else {
          out.stt.loading = true;
          throw new Error(gettingReady(sttModel));
        }
      } else {
        try { await speech; } catch (e) {
          if (!standard) throw e;
          await builtInAsr(WHISPER);
          out.stt.note = `The standard speech model is used. ${e.message}`;
        }
      }
    } else if (sttMode === 'server') {
      // any answer counts, a redirect too (a root page that sends on to /docs); its page is not
      // wanted, and left unread it would hold the connection open until it is cleaned away
      const r = await fetch(sttUrl, { redirect: 'manual', signal: AbortSignal.timeout(3000) });
      await r.body?.cancel().catch(() => {});
      if (sttTrouble) out.stt.note = sttTrouble;
    }
    out.stt.ok = true;
    if (out.llm.error === LM_COMING) out.llm.error += ' Timers, lists and counters work now.';      // they have to be heard
    out.stt.sendAfterPause = sendAfterPause && await liveSpeech();        // what the display says while listening
  } catch (e) { out.stt.error = sttMode === 'server' ? `Can't reach the speech-to-text server at ${sttUrl}.` : e.message; }
  finally { clearTimeout(timer); }
  if (sttMode === 'built-in' && sttModel === MODEL.name && speechRetry.last(sttModel) && !downloading.has(sttModel)) out.stt.failed = true;   // Settings has "Try again"
  out.ok = out.llm.ok && out.stt.ok;
  return out;
}

// ---- the app's own screen on this PC ----------------------------------------------------
let phoneSeenAt = 0;                       // when another device last used the bridge key
const phoneWays = { open: 0, old: 0, sealed: 0, encrypted: 0 };   // when it last came that way. 'open' and 'old' are with a code from before (glasses/line.js): 'open' can be read along, 'old' is encrypted
let phoneHost = '';                        // the address of this computer it asked for
let phoneSeenSafelyAt = 0;                 // the same, but only over an encrypted connection
let phoneOldCodeAt = 0;                    // when another device last came with a key that is not this bridge's: an old code
let phoneRefusedAt = 0;                    // when another device was last turned away: Work IQ is on, and it came in over plain Wi-Fi
// The phone's sign of life brings back a model LM Studio put away. When that load fails (no
// room on this computer, LM Studio's own guard), it is not tried again on every sign of life,
// only after a pause; a question, Reload and a change in Settings still try at once.
const AUTO_LOAD_PAUSE_MS = 5 * 60 * 1000;
let autoLoadFailedAt = 0;                  // when loading on the phone's sign of life last failed
/** The ways the phone can reach this computer. With Work IQ on, only the encrypted ones.
 *  Listening to this computer only, just the address away from the Wi-Fi is left: a program on
 *  this computer that serves it (such as "tailscale serve") still reaches the bridge. */
async function targets(safely = Boolean(cfg.workIq)) {
  const all = await phoneTargets({ port: PORT, code: seal.code(), remoteUrl: cfg.remoteUrl });
  return onlyEncrypted(onlyFromAnywhere(all, LOCAL_ONLY), safely);
}
/** With Work IQ on, answers can hold company information, so another device gets them only
 *  over an encrypted connection: through the https address (served by a program on this
 *  computer, such as "tailscale serve"), or over a private VPN such as Tailscale.
 *  Plain Wi-Fi is neither. */
function arrivedEncrypted(req) {
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  if (cfg.remoteUrl.startsWith('https://') && host === new URL(cfg.remoteUrl).hostname && isLoopbackAddress(req.socket.remoteAddress)) return true;
  return cameOverVpn({ local: req.socket.localAddress, remote: req.socket.remoteAddress, interfaces: lanInterfaces() });
}
const startPage = `http://localhost:${PORT}/k/${TOKEN}/panel`;           // the app's screen, for this PC only
const appPage = `http://127.0.0.1:${PORT}/k/${TOKEN}/`;                  // the page the glasses app is made of

/** CanUEven's own window: switched on or off in Settings, used from the next start (see app/window.mjs). */
const windowNote = path.join(paths.dir, NOTE_NAME);
const inOwnWindow = env.APP_WINDOW === '1';                              // the window started this bridge: then APP_WINDOW is not the owner's choice
function windowNow() {
  return windowView({
    choice: windowChoice({ OWN_WINDOW: env.OWN_WINDOW, APP_WINDOW: inOwnWindow ? '' : env.APP_WINDOW }),
    noted: noted(windowNote), onDisk: programOnDisk(path.join(here, 'node_modules', 'electron')), why: noteReason(windowNote),
    tooOld: windowNodeProblem({ base: here }),                           // the same check the start file makes before fetching it
  });
}

/** Apply what the Settings screen sent: check it, save it, and use it from the next question on.
 *
 *  One save at a time, and the one that came in last is the one that counts. A save can wait
 *  minutes for its check (a cloud service, LM Studio, the Work IQ program starting). If another
 *  came in meanwhile and both went on side by side, the slower one would finish last and put
 *  its older choices back into use, while the file and the Settings screen show the newer ones:
 *  Work IQ could stay on after it was switched off. So a save that comes in calls off every
 *  earlier one that is not finished. That one drops its check, saves nothing and says so, and
 *  the new one does not wait for it: switching Work IQ off stays a matter of a moment. */
const oneSave = oneAtATime();
let newestSave = null;                                                    // calls off the save that came in last, when the next one comes
let savesUnderWay = 0;                                                    // for a Settings screen whose save was overtaken: it shows the settings once this is 0
const OVERTAKEN = 'The settings were saved again from another window while this change was being checked, so this change was not saved. Reload this page to see the settings as they are now (or close it and open CanUEven again), then save again if something is still missing.';
function applySettings(input) {
  const mine = new AbortController();
  newestSave?.abort();
  newestSave = mine;
  savesUnderWay += 1;
  return oneSave(() => applySettingsNow(input, mine.signal)).finally(() => { savesUnderWay -= 1; });
}
async function applySettingsNow(input, overtaken) {
  const tooLate = () => Object.assign(new Error(OVERTAKEN), { status: 409 });
  if (overtaken.aborted) throw tooLate();
  if (input.mark !== undefined && input.mark !== markOf(settingsView(env))) throw tooLate();      // another window saved since this page was filled in
  // A check is waited for only until a newer save comes in.
  const called = new Promise((_, no) => overtaken.addEventListener('abort', () => no(tooLate()), { once: true }));
  called.catch(() => {});
  const unlessOvertaken = (check) => Promise.race([check, called]);
  // the model that builds apps is chosen on the screen Apps, apart from everything else
  const { changes, cloud } = input.build ? { changes: buildChanges(input.build, env), cloud: false } : input.removeKey !== undefined ? { changes: keyRemoval(input.removeKey, env, readSettings(paths.settings), chosenBuilder(env)), cloud: false } : settingsChanges(input, env);
  // the window: only a change is written down, so that "never chose" stays what it is
  const wantsWindow = typeof input.ownWindow === 'boolean' && input.ownWindow !== windowNow().on ? input.ownWindow : null;
  if (wantsWindow !== null) changes.OWN_WINDOW = wantsWindow ? '1' : '0';
  // APP_WINDOW=0 in the settings file is how earlier versions asked for the browser, and would
  // undo the tick: the line goes. One set outside the file is left as it is.
  if (wantsWindow && readSettings(paths.settings).APP_WINDOW === '0') changes.APP_WINDOW = '';
  // APP_WINDOW=1 says the window started this bridge: that stays, whatever the file held
  const unset = (vars, name) => { if (name !== 'APP_WINDOW' || vars.APP_WINDOW === '0') delete vars[name]; };
  const next = { ...env };
  for (const [name, value] of Object.entries(changes)) { if (value) next[name] = value; else unset(next, name); }
  /** What was only tried, or is not in use any more: GitHub's program ends once it is done with its answer. */
  const retire = (c) => { c?.provider.retire?.(); c?.builder.provider.retire?.(); };
  // the Work IQ program that was tried goes, and the one in use so far (if any) is the one in use again
  const programAsBefore = () => { if (cfg.workIq?.via === 'program') lookUpFor(cfg.workIq); else stopWorkIqProgram(); };
  const bad = (e) => { retire(fresh); return overtaken.aborted ? tooLate() : Object.assign(new Error(refusedKey(e, (input.build ?? input).apiKey)), { status: 400 }); };
  let fresh;
  try { fresh = readConfig(next); } catch (e) { throw bad(e); }
  // GitHub Copilot: the company behind the model is named everywhere, so a model is chosen and saved with the choice
  for (const [which, name, part] of [[cloud && next.PROVIDER, 'LLM_MODEL', 'provider'], [input.build && next.BUILD_PROVIDER, 'BUILD_MODEL', 'builder']]) {
    if (which !== 'copilot' || next[name]) continue;
    const provider = part === 'builder' ? fresh.builder.provider : fresh.provider;
    try { next[name] = changes[name] = part === 'builder' ? bestOf(which, (await unlessOvertaken(provider.choices())).map((m) => m.id)) : (await unlessOvertaken(provider.model())).id; } catch (e) { throw bad(e); }
    retire(fresh);
    fresh = readConfig(next);
  }
  const otherModel = fresh.provider.name !== cfg.provider.name || (next.LLM_MODEL || '') !== (env.LLM_MODEL || '');
  // A cloud service is tried before anything is saved: is the key accepted, does the model exist?
  // Only when the service, its key or the model changes: a new language is saved even while the
  // service cannot be reached.
  if (cloud && (otherModel || cloud.keyName in changes)) { try { await unlessOvertaken(fresh.provider.model()); } catch (e) { throw bad(e); } }
  if (input.build && fresh.builder.own) {
    try { await unlessOvertaken(fresh.builder.provider.model()); } catch (e) { throw bad(e); }
  }
  // So is Work IQ, when it is switched on or something it depends on changes: does Microsoft's
  // program start and have the tool, or does LM Studio allow it?
  const otherWorkIq = JSON.stringify(fresh.workIq) !== JSON.stringify(cfg.workIq);
  if (cfg.workIq?.via === 'program') setUpWorkIq.inUse();                // on already: nothing more is asked of anybody
  if (fresh.workIq?.via === 'program') {
    if (otherWorkIq && !setUpWorkIq.ready()) throw Object.assign(new Error(setUpWorkIq.view().first), { status: 400 });      // nothing of Microsoft's is started or fetched before that
    if (otherWorkIq) {
      try { await unlessOvertaken(lookUpFor(fresh.workIq).check()); }
      catch (e) { programAsBefore(); throw bad(e); }
    }
  } else if (fresh.workIq && (otherWorkIq || otherModel || 'LLM_API_KEY' in changes)) {
    try { await unlessOvertaken(fresh.provider.checkWorkIq(fresh.workIq, { cancel: overtaken })); } catch (e) { throw bad(e); }
  }
  if (overtaken.aborted) { if (fresh.workIq?.via === 'program') programAsBefore(); throw tooLate(); }   // the check passed, but too late
  try { saveSettings(paths.settings, changes); }
  catch (e) { throw SAVE_FAILED.has(e.code) ? Object.assign(new Error(plainSaveError(e, path.dirname(paths.settings))), { status: 500 }) : e; }
  autoLoadFailedAt = 0; loadFailed = false;                               // something changed: the phone's sign of life may try again
  for (const [name, value] of Object.entries(changes)) { if (value) env[name] = value; else unset(env, name); }
  if (input.removeKey === 'copilot') { stopCopilot(); await removePart(paths.local); log('GitHub\'s program for Copilot was removed'); }   // it is of no use without the key
  if (wantsWindow) forgetNoWindow(windowNote);                            // asked for again: the next start tries once more
  if (otherWorkIq && (cfg.workIq || fresh.workIq)) noteWorkIq();
  retire(cfg);
  cfg = fresh;
  sightOn(paths.kept, cfg);                                               // another service, address or key: the switch for the apps is off again
  markPages();
  if (otherWorkIq) { workIqChanged.abort(); workIqChanged = new AbortController(); }
  if (otherWorkIq && cfg.workIq) maker.halt((job) => job.to, (job) => stoppedByWorkIq(job.to));   // a cloud service at work on an app
  if (cfg.workIq?.via !== 'program') stopWorkIqProgram();
  // Work IQ is on: a phone that was let in over plain Wi-Fi until now gets no more answers. Home
  // says so at once, not only after the phone's next sign of life, up to half a minute later.
  if (cfg.workIq && phoneSeenAt > phoneSeenSafelyAt) { phoneRefusedAt = phoneSeenAt; phoneSeenAt = phoneSeenSafelyAt; }
  if (cfg.sttModel !== MODEL.name) {
    betterChoice?.abort(new Error('the choice was taken back'));          // taken back: out of memory, and chosen again it is tried at once
    if (!downloading.has(MODEL.name)) speechModels.delete(MODEL.name);    // a download stops by itself (betterSpeech); there is never a second one next to it
    speechRetry.clear(MODEL.name); causesSaid.delete(MODEL.name);
  }
  else if (cfg.sttMode === 'built-in') {
    if (input.setUpHearing === true) { speechRetry.clear(MODEL.name); causesSaid.delete(MODEL.name); }   // pressed for: also a network that said no is asked once more
    builtInAsr(MODEL.name).catch(() => {});                               // chosen: the download starts now, not at the first question
  }
  listening.clear();                                                      // a recording under way is sent whole, under the settings as they are now
  if (otherWorkIq) { dropCarried(); forgetAll('settings'); }                                           // answers from Work IQ are not carried over, either way
  if (otherModel) {
    forgetAll('settings');                                                // a new model starts a new conversation
    loadModel().catch(() => {});                                          // get it into memory now, not at the first question
  }
  wakeWaiting();                                                          // the pages that are open (bringBesides)
  log(`settings changed: ${Object.keys(changes).filter((n) => !/KEY/.test(n)).join(', ')}`);
}

// quick: for the first look at the screen Settings. models: null then, and the screen asks again for the list.
/** What is saved, as a short mark: a page sends it back with its save. Not the keys, and not the model that builds apps: those are saved apart. */
const markOf = ({ keys, usual, ...saved }) => crypto.createHash('sha256').update(JSON.stringify([saved, windowNow().on])).digest('hex').slice(0, 16);
const settingsNow = async (quick = false) => {
  let models, asked;
  do {
    asked = cfg;
    let soon;
    models = await (quick ? Promise.race([asked.provider.list(), new Promise((r) => { soon = setTimeout(r, SOON_MS, null); })]) : asked.provider.list());
    clearTimeout(soon);
  } while (asked !== cfg);   // a save finished meanwhile: the list of the service now in use
  const view = settingsView(env), { cloud, name, company } = builderView(env, cfg.builder);
  return { ...view, mark: markOf(view), better: { name: MODEL.name, here: modelHere(path.join(paths.models, MODEL.folder), MODEL) }, names: Object.fromEntries([view.model, ...Object.values(view.usual)].filter(Boolean).map((id) => [id, nameOf(id)]).concat(view.copilotModel ? [[view.copilotModel, `${nameOf(view.copilotModel)} (${makerOf(view.copilotModel)})`]] : [])), builds: { cloud, name, company }, copilot: partView(paths.local), window: windowNow(), models, saving: savesUnderWay > 0 };
};

/** For the Settings screen: try an API key and list the models it can use, so the model is
 *  picked from a list. Nothing is saved, no question is sent, and the key is not logged. */
async function cloudChoices(input) {
  const { which, service, key } = keyToTry(input, env);
  let provider;
  try {
    provider = makeProvider({ ...env, PROVIDER: which, [service.keyName]: key, LLM_MODEL: '' });
    const models = await provider.choices();
    return { models, usual: service.usual, ...(which === 'copilot' ? { first: firstOf(models.map((m) => m.id)), left: { kept: models.kept, off: models.off, other: models.other } } : {}), best: bestOf(which, models.map((m) => m.id)) };
  } catch (e) { throw Object.assign(new Error(refusedKey(e, input.apiKey)), { status: 400 }); } finally { provider?.retire?.(); }
}

// Updates. Nothing here runs by itself: GitHub is contacted only when the owner presses a
// button on the Settings screen. A downloaded version is installed at the next start.
const projectDir = path.join(here, '..');
let fetchingUpdate = false, updateCount = null;                              // updateCount: files checked so far, of how many
const updateView = () => ({ version: VERSION, checkout: isCheckout(projectDir), busy: fetchingUpdate, ...(fetchingUpdate && updateCount ? { count: updateCount } : {}), ...updateState(paths.local, VERSION) });
async function update(what) {
  const fail = (e, status = 400) => Object.assign(new Error(e.message ?? e), { status });
  if (fetchingUpdate) throw fail('A new version is being downloaded right now.', 409);
  let source;
  try { source = updateSource(env); } catch (e) { throw fail(e); }
  if (what === 'check') {
    try { return await checkForUpdate({ current: VERSION, source }); } catch (e) { throw fail(e); }
  }
  if (what === 'forget') { forgetUpdate(paths.local); log('update: the downloaded version was thrown away'); return {}; }
  fetchingUpdate = true;
  try {
    const got = await downloadUpdate({ current: VERSION, projectDir, localDir: paths.local, source, onProgress: (done, total) => { updateCount = { done, total }; } });
    log(`update: version ${got.version} is downloaded and checked; it is installed at the next start`);
    return {};
  } catch (e) { log(`update: not downloaded (${e.message})`); throw fail(e); } finally { fetchingUpdate = false; updateCount = null; }
}

// Even's simulator: virtual glasses on this PC, for trying the app without the real ones.
const require = createRequire(import.meta.url);
let simulator = null;
function simulatorProgram() {
  const exe = process.platform === 'win32' ? 'evenhub-simulator.exe' : 'evenhub-simulator';
  try {
    const from = createRequire(require.resolve('@evenrealities/evenhub-simulator/bin/index.js'));
    return from.resolve(`@evenrealities/sim-${process.platform}-${process.arch}/bin/${exe}`);
  } catch { return null; }
}
function openSimulator() {
  if (simulator) return { already: true };
  const program = simulatorProgram();
  if (!program) throw Object.assign(new Error('The simulator is not installed for this kind of computer.'), { status: 400 });
  // a fixed command: the simulator, pointed at this bridge (SIMULATOR_ARGS is for the automated tests),
  // started without the cloud keys and the bridge key in its environment
  const child = spawn(program, [appPage, ...parseCommand(env.SIMULATOR_ARGS || '')], { stdio: 'ignore', env: withoutSecrets(process.env) });
  child.on('error', () => { if (simulator === child) simulator = null; });
  child.on('exit', () => { if (simulator === child) simulator = null; });
  simulator = child;
  return { already: false };
}
process.on('exit', () => { stopFetch(); stopCopilot({ now: true }); setUpWorkIq.stop(); });
process.on('exit', () => { try { simulator?.kill(); } catch { /* already gone */ } });
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(0));

// ---- HTTP ---------------------------------------------------------------------------
const baseHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const send = (res, code, type, body, extra = {}) => { res.writeHead(code, { 'Content-Type': type, ...baseHeaders, ...extra }); res.end(body); };
const json = (res, code, obj) => send(res, code, 'application/json; charset=utf-8', JSON.stringify(obj));
const notFound = (res) => send(res, 404, 'text/plain', 'not found');
// A phone that opens its page with a missing, old or wrong key is told what to do. Only for that page, opened by a
// browser; fixed words that name nothing. Every other address without the key stays "not found" (docs/security.md).
const OLD_CODE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>This code is old</title>'
  + '<body><p>This code is old. Scan the new one on your computer.</p><p lang="zh">这个二维码已失效。请扫描电脑上的新二维码。</p>';
const opensPage = (req, pathname) => req.method === 'GET' && /^\/k(\/[^/]*\/?)?$/.test(pathname) && /\btext\/html\b/.test(req.headers.accept || '');
const SODIUM = { 'glasses/sodium.js': fileURLToPath(import.meta.resolve('libsodium-wrappers')), 'glasses/sodium-core.js': fileURLToPath(import.meta.resolve('libsodium')) };   // for glasses/line.js
/** The scripts of the two pages, one file each. */
function scriptFile(address) {
  if (address === 'sdk.js') return sdkPath;
  if (SODIUM[address]) return SODIUM[address];
  return /^(?:panel|(?:glasses|panel)\/[a-z][a-z-]*)\.js$/.test(address) ? path.join(here, address) : undefined;
}
const pages = makePages(scriptFile);
const page = (req, res, file, extra = {}, head = '') => { const { body, headers } = pages.page(req, path.join(here, file), head); send(res, 200, 'text/html; charset=utf-8', body, { ...headers, ...extra }); };
const script = (req, res, address, version) => {
  const found = pages.script(req, address, version);
  return found ? send(res, 200, 'text/javascript; charset=utf-8', found.body, found.headers) : notFound(res);
};
// The app's own screen loads nothing from anywhere but this bridge.
/** The mark, a U filled to a level line, for the tab: the same as in the menu of panel.html, and light on a dark computer. */
const MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="#16181a" stroke-width="2"><style>@media (prefers-color-scheme:dark){svg{stroke:#eceeef}}</style><path d="M2 2v6a6 6 0 0 0 12 0V2M5 7h6"/></svg>';
const PANEL_RULES = { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };

function readBody(req, max = MAX_BODY, tooLong = 'That recording is too long.') {
  return new Promise((resolve, reject) => {
    const parts = []; let size = 0;
    const refuse = () => reject(Object.assign(new Error(tooLong), { status: 413 }));
    req.on('data', (c) => {
      size += c.length;
      if (size <= max) { parts.push(c); return; }
      parts.length = 0;                                    // over the limit: nothing is kept
      if (size > Math.max(max, MAX_BODY)) { refuse(); req.destroy(); }
    });
    // Up to MAX_BODY the rest is read to the end and dropped, so that the refusal and its
    // reason reach the phone instead of a cut connection.
    req.on('end', () => (size > max ? refuse() : resolve(Buffer.concat(parts))));
    req.on('error', reject);
  });
}
async function readJson(req) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) throw Object.assign(new Error('Send JSON.'), { status: 415 });
  try { return JSON.parse((await readBody(req)).toString() || '{}'); } catch { throw Object.assign(new Error('That was not valid JSON.'), { status: 400 }); }
}

/** A reply sent to the app piece by piece, one JSON object per line:
 *  {heard}, then {thinking} and {answer} while the model works, then {done, heard, reply}. */
function liveResponse(res) {
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', ...baseHeaders });
  const write = (obj) => { if (!res.writableEnded) res.write(JSON.stringify(obj) + '\n'); };
  let lastAt = 0, lastLine = '';
  return {
    write,
    progress({ thinking, answer }) {                                     // a few updates a second are plenty
      if (performance.now() - lastAt < 300) return;            // not Date.now: a clock set back would hold the rest of the answer back
      const line = JSON.stringify(answer ? { answer } : { thinking: thinking.replace(/\s+/g, ' ').slice(-600) });
      if (line === lastLine) return;
      lastAt = performance.now(); lastLine = line;
      if (!res.writableEnded) res.write(line + '\n');
    },
    end(obj) { write(obj); res.end(); },
  };
}

// then: the settings when the question came in. Words are printed only if both those and the ones of now
// allow it: a question asked while Work IQ was on stays unprinted, also when it has been switched off since.
const log = (line, text, then = cfg) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${line}${cfg.logText && then.logText && text ? ` ${text}` : ''}`);

/** True for a browser on this PC itself. It decides what a visitor may see and change
 *  beyond asking questions; access always needs the bridge key as well, because a proxy
 *  or tunnel on this PC makes every visitor look local. */
function onThisPc(req) {
  return !req.sealed && isLoopbackAddress(req.socket.remoteAddress)
    && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(String(req.headers.host).toLowerCase())
    && !req.headers['x-forwarded-for'] && !req.headers.forwarded;
}
/** A change must come from the page this bridge served, on this port: another web page open
 *  on this PC, even one another program serves on localhost, is refused. Browsers drop the
 *  default port from Origin and Host alike, so the two compare as they are. */
function fromOwnScreen(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const url = new URL(origin);
    return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      && url.host === String(req.headers.host || '').toLowerCase();
  } catch { return false; }
}

// chat: the next four were inside pcOnly: the chat does the same things
/** How the phone talks to this computer: 'open', 'old', 'sealed', 'encrypted', or '' when none is there. With two phones, the one that has to scan again. */
function phoneWayNow() {
  const here = Object.entries(phoneWays).filter(([, at]) => Date.now() - at < 75000).sort((a, b) => b[1] - a[1]).map(([way]) => way);
  const before = ['open', 'old'].filter((way) => !seal.plainOff() && here.includes(way));                      // plainOff: no code from before works any more
  return before[0] ?? here.find((way) => !['open', 'old'].includes(way)) ?? '';
}
/** How the phone reaches this computer, and what else the screen looks at. No address with the key. */
async function pcView() {
  const ways = await targets(), safe = cfg.workIq ? ways : await targets(true);
  return {
    safeWay: safe.some((t) => !t.otherVpn),                                  // is there an encrypted way for the phone? Settings says so before Work IQ is switched on
    // the address the phone used is none of this computer's any more: it went to another network
    addressChanged: Boolean(phoneHost && ways.length && !ways.some((t) => new URL(t.url).hostname === phoneHost)),
    phoneWay: phoneWayNow(), codeAt: seal.changedAt(),                       // codeAt: the code was used, so another one is shown now
    targets: ways.map(({ label, step, kind, otherVpn }) => ({ label, step, kind, otherVpn })), phoneSeenAt, phoneRefusedAt, phoneOldCodeAt,
    settingsShut: settingsUnseen(paths.settings), encryptedOnly: Boolean(cfg.workIq), localOnly: LOCAL_ONLY, port: PORT, platform: process.platform,
    simulator: { available: Boolean(simulatorProgram()), open: Boolean(simulator) }, version: VERSION,
    wishesTo: cfg.builder?.provider.cloud ? companyFor(cfg.builder) : '',      // wishes for apps leave this computer for this company
  };
}
async function startLm() {
  const started = await startLmStudio(cfg.llmUrl);
  if (started.running) autoLoadFailedAt = 0;
  noteLmStart(started.running ? '' : started.why);
  if (started.running && !cfg.provider.cloud) loadModel().catch(() => {});   // the server is on now: get the model into memory too
  return started;
}
async function reloadLm() {
  if (cfg.provider.cloud) throw Object.assign(new Error('LM Studio is not in use: a cloud service is chosen in Settings.'), { status: 400 });
  try { await loadModel({ again: true }); } catch (e) { throw Object.assign(new Error(e.message), { status: 400 }); }
  autoLoadFailedAt = 0;
}
function undoPage(id) {
  if (jobs.get(id)?.state === 'building') throw Object.assign(new Error('It is being changed right now. Undo when that is done.'), { status: 409 });
  appStore.undo(id);
  jobs.delete(id);
}

// Which companies this computer's screen has been told about, before or after they were chosen (panel/leaving.js):
// one that the settings file chose at the start is said once, on the screen.
const toldFile = path.join(paths.kept, 'cloud-told');
const told = () => { try { return fs.readFileSync(toldFile, 'utf8').split('\n').filter(Boolean); } catch { return []; } };
function tell(name) {
  if (!SERVICES[name]?.cloud || told().includes(name)) return;
  try { fs.mkdirSync(paths.kept, { recursive: true }); fs.writeFileSync(toldFile, `${[...told(), name].join('\n')}\n`, { mode: 0o600 }); } catch { /* said again at the next start */ }
}
const untold = () => {
  const answers = cfg.provider.cloud ? serviceOf(env) : '', builds = cfg.builder.own && cfg.builder.provider.cloud ? cfg.builder.service : '';
  return [answers && { to: answers, builds: false }, builds && { to: builds, builds: true }].find((c) => c && !told().includes(c.to)) || null;
};

/** What only this PC may see and do: the app's screen, the QR code, the settings, the simulator. */
async function pcOnly(req, res, route, query, version) {
  if (route === 'chat' || route.startsWith('chat/')) return helper.serve(req, res, route);   // chat:
  if (req.method === 'GET') {
    if (route === 'panel') return page(req, res, 'panel.html', PANEL_RULES);
    if (route === 'mark.svg') return send(res, 200, 'image/svg+xml', MARK);
    if (/^panel(?:\/.*)?\.js$/.test(route)) return script(req, res, route, version);
    if (route === 'pc') return json(res, 200, await pcView());
    if (route === 'qr.svg') {
      const target = (await targets())[Number(query.get('t')) || 0];
      return target ? send(res, 200, 'image/svg+xml', qrSvg(target.url)) : notFound(res);
    }
    if (route === 'settings') return json(res, 200, await settingsNow(query.has('quick')));
    // everything "forget everything" takes, counted, so that the line which offers it can name it all
    if (route === 'holding') return json(res, 200, { questions: history.filter((m) => m.role === 'user').length + answersHeld(), texts: textsHeld(), along: alongHeld(), carried: carriedHeld(), appReminders: appReminderCount(), building: maker.jobs().filter((j) => j.state === 'building' || j.state === 'asking').length, picture: pictureHeld(), untold: untold(), ...(untouched && !phoneOldCodeAt ? { nothing: true } : {}) });
    if (route === 'lmstudio') return json(res, 200, await lmStudioView());
    if (route === 'apps') return json(res, 200, { apps: appList() });
    if (route === 'copilot') return json(res, 200, partView(paths.local));
    if (route === 'workiq') return json(res, 200, workIqSetupView());
    if (route === 'update') return json(res, 200, updateView());
    if (route.startsWith('pc/')) return featureAnswer('pc', req, res, route.slice(3), query);
    return false;
  }
  if (req.method === 'POST' && route.startsWith('pc/')) return fromOwnScreen(req) ? featureAnswer('pc', req, res, route.slice(3), query) : send(res, 403, 'text/plain', 'not from this app');
  const app = route.match(/^apps(?:\/([a-f0-9]{12})\/(change|delete|open|undo))?$/);
  const upd = route.match(/^update\/(check|download|forget)$/);
  if (req.method !== 'POST' || !(app || upd || ['settings', 'settings/models', 'holding/forget', 'holding/told', 'simulator', 'start-lm-studio', 'lmstudio/download', 'lmstudio/reload', 'copilot/get', 'copilot/stop', 'copilot/remove', 'workiq/terms', 'workiq/signin', 'workiq/check', 'workiq/stop'].includes(route))) return false;
  if (!fromOwnScreen(req)) return send(res, 403, 'text/plain', 'not from this app');
  if (app) {
    const [, id, what] = app;
    if (!id) { const asked = await readJson(req); newWindow(asked); return json(res, 200, { ok: true, id: startBuild(asked.request, '', { stays: asked.stays === true || stays(asked), tapped: true, looked: !stays(asked) && lookFirst(asked, asked.request) }).id }); }
    let asked;
    if (what === 'change') return newWindow(asked = await readJson(req)), json(res, 200, { ok: true, id: startBuild(asked.request, id, { stays: asked.stays === true || stays(asked), tapped: true, looked: !stays(asked) && lookFirst(asked, asked.request) }).id });
    if (what === 'open') {
      if (jobs.get(id)?.state === 'failed') jobs.delete(id);              // a change that failed has been seen
      return json(res, 200, { ok: true, url: `/t/${ticketFor(id)}/` });
    }
    if (what === 'undo') {
      // seen: when the app that the window shows was last changed. An old window takes nothing back that it has not shown
      const { seen } = await readJson(req).catch(() => ({})), now = appStore.list().find((a) => a.id === id)?.updated;
      if (seen !== undefined && now && seen !== now) throw Object.assign(new Error('This app was changed somewhere else since you opened it. Open it again, look, and undo then if you still want to.'), { status: 409 });
      undoPage(id); return json(res, 200, { ok: true });
    }
    if (jobs.get(id)?.state === 'building') throw Object.assign(new Error('It is still being built. Delete it when that is done.'), { status: 409 });
    jobs.delete(id);
    appStore.remove(id);
    for (const [t, v] of tickets) if (v.id === id) tickets.delete(t);
    return json(res, 200, { ok: true });
  }
  if (upd) { const found = await update(upd[1]); return json(res, 200, { ok: true, ...found, ...updateView() }); }
  if (route === 'settings/models') return json(res, 200, { ok: true, ...(await cloudChoices(await readJson(req))) });
  if (route === 'holding/forget') { forgetAll('everything'); listening.clear(); return json(res, 200, { ok: true }); }
  if (route === 'holding/told') { tell(String((await readJson(req))?.to)); return json(res, 200, { ok: true }); }
  if (route === 'settings') {
    const asked = await readJson(req);
    await applySettings(asked);
    if (asked?.cloudOk === true) tell(String(asked.provider));
    if (asked?.build?.cloudOk === true) tell(String(asked.build.provider));
    return json(res, 200, { ok: true, ...(await settingsNow()) });
  }
  // Microsoft's Work IQ program: each step only on its own press, and only after "My company allows this"
  if (route === 'workiq/stop') return json(res, 200, setUpWorkIq.stop());
  if (route.startsWith('workiq/')) {
    const what = route.slice(7), asked = await readJson(req);
    if (asked?.company !== true && cfg.workIq?.via !== 'program') throw Object.assign(new Error('Tick "My company allows this" first.'), { status: 400 });
    if (what === 'terms' && asked?.accept !== true) throw Object.assign(new Error("Microsoft's terms are accepted only by a press on the button that says so."), { status: 400 });
    workIqSetupView();
    return json(res, 200, setUpWorkIq.go(what));
  }
  // GitHub's program for Copilot: fetched when the person presses for it, and never otherwise (copilot-part.mjs)
  if (route === 'copilot/get') { fetchPart(paths.local).then(() => { for (const c of [cfg.provider, cfg.builder?.provider]) c?.renew?.(); const { state, problem } = partView(paths.local); log(`GitHub's program for Copilot: ${state === 'here' ? 'downloaded' : problem || 'the download was stopped'}`); }); return json(res, 200, partView(paths.local)); }
  if (route === 'copilot/stop') { stopFetch(); return json(res, 200, partView(paths.local)); }
  if (route === 'copilot/remove') {
    if (env.COPILOT_REQUESTS_KEY) throw Object.assign(new Error('A key for GitHub Copilot is saved. Remove the key, and the program goes with it.'), { status: 409 });
    stopCopilot(); await removePart(paths.local); return json(res, 200, partView(paths.local));
  }
  if (route === 'simulator') return json(res, 200, { ok: true, ...openSimulator() });
  if (route === 'lmstudio/download') { await startLmFetch((await readJson(req))?.which); return json(res, 200, { ok: true, ...(await lmStudioView()) }); }
  if (route === 'lmstudio/reload') { await reloadLm(); return json(res, 200, { ok: true, ...(await lmStudioView()) }); }
  return json(res, 200, await startLm());
}

/** True for a request a browser sends for a page of another website. Such a page cannot read an answer,
 *  but with the key it could send questions and have things done. The page on the phone and on this
 *  computer come from CanUEven itself; a proxy that changes the address says the old one, or is named
 *  under Away from this Wi-Fi. */
function fromAnotherSite(req) {
  const origin = req.headers.origin;
  if (!origin || req.headers['sec-fetch-site'] === 'same-origin') return false;
  let url;
  try { url = new URL(origin); } catch { return true; }
  const own = [req.headers.host, req.headers['x-forwarded-host']].map((h) => String(h ?? '').toLowerCase().replace(/:(80|443)$/, ''));
  if (own.includes(url.host)) return false;
  // a page at the same name on another port is another website: the port has to be the one of REMOTE_URL, or for
  // a name under ALLOWED_HOSTS the usual one of http or https
  const remote = cfg.remoteUrl && new URL(cfg.remoteUrl);
  if (remote && url.hostname === remote.hostname) return url.host !== remote.host;
  return Boolean(url.port) || !cfg.allowedHosts.some((h) => h.toLowerCase() === url.hostname);
}

/** The same for a plain read, which changes nothing. Opening the page stays possible, however somebody came to it (by
 *  hand, from the scanned code, from a link): what opens is shown to the person, and the site before cannot read it.
 *  The browser says where a request comes from (Sec-Fetch-Site); over plain http it does not, and then Origin and
 *  Referer do, where they are sent. */
function readFromAnotherSite(req) {
  const site = req.headers['sec-fetch-site'], mode = req.headers['sec-fetch-mode'];
  if (site === 'same-origin' || site === 'none') return false;
  if (mode ? mode === 'navigate' && !/^(?:i?frame|object|embed)$/.test(req.headers['sec-fetch-dest'] ?? '') : /text\/html/.test(req.headers.accept ?? '')) return false;
  if (site) return true;
  let from = req.headers.origin;
  if (!from && req.headers.referer) { try { from = new URL(req.headers.referer).origin; } catch { return true; } }
  return Boolean(from) && fromAnotherSite({ headers: { ...req.headers, origin: from } });
}

// An open page is heard from every half minute (BEAT_MS in app.html). One that is not was closed, or loaded again under a new name
const heardFrom = new Map(), PAGE_GONE_MS = 45000;
function heard(page) { if (!page) return; heardFrom.delete(page); heardFrom.set(page, performance.now()); if (heardFrom.size > 50) heardFrom.delete(heardFrom.keys().next().value); }
const pageHere = (page) => performance.now() - (heardFrom.get(page) ?? -Infinity) < PAGE_GONE_MS;
async function api(req, res, route, query) {
  heard(phonePage());
  // v/<version>/<script>: who may have it is decided below, by the script, as without a version
  const [, version, named] = (req.method === 'GET' && route.match(/^v\/([0-9a-f]{16})\/(.+\.js)$/)) || [];
  route = named ?? route;
  if ((req.method === 'GET' || req.method === 'HEAD' ? readFromAnotherSite(req) : fromAnotherSite(req))) return send(res, 403, 'text/plain', 'not from this app');
  const t0 = Date.now(), cameWith = cameInWith(req);                       // the settings as they are when it comes in
  req.cameWith = cameWith;
  const local = onThisPc(req);
  const encrypted = local || arrivedEncrypted(req);
  if (!local || route === '' || route === 'index.html' || (req.method !== 'GET' && !TOUCHES_NOTHING.test(route))) untouched = false;
  // Work IQ is on and this device came in over a connection that is not encrypted: it gets no answers
  const refused = Boolean(cfg.workIq) && !encrypted;
  if (/^(?:do\/|ask-|chat(?:\/|$))/.test(route)) forgetIfOld();           // chat/: a sentence typed on the computer
  if (req.method === 'POST' && (route === 'ask-audio' || route === 'ask-text' || route === 'ask-again' || route.startsWith('chat/'))) {
    // In the day after Work IQ, words go to a company only from a page that shows that company as the one answering:
    // a page that still says "this computer" holds words that were meant for it.
    if (cfg.provider.cloud && !cfg.workIq && Date.now() - workIqLeftAt < DAY_MS && req.headers['x-canueven-shown'] !== cfg.provider.name) {
      const who = decliner(cfg.provider);
      req.resume();
      return json(res, 409, { error: `Your AI is ${who} now. Ask again to send this there. 现在回答的是 ${who}。请再问一次，才会发过去。` });
    }
  }
  // a device that is turned away is not "connected": Home says why instead
  if (!local) phoneWays[encrypted ? (req.sealed ? 'encrypted' : 'old') : req.sealed ? 'sealed' : 'open'] = Date.now();
  if (!local) { if (refused) phoneRefusedAt = Date.now(); else phoneSeenAt = Date.now(); if (encrypted) phoneSeenSafelyAt = phoneSeenAt; if (!refused) phoneHost = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, ''); }
  else if (await pcOnly(req, res, route, query, version) !== false) return;
  if (req.method === 'GET' && (route === '' || route === 'index.html')) return page(req, res, 'app.html');
  if (req.method === 'GET' && /^(?:sdk|glasses\/.*)\.js$/.test(route)) return script(req, res, route, version);
  if (req.method === 'GET' && route === 'health') {
    const h = await health(local && query.has('quick'));
    // CanUEven is starting LM Studio's server (the bridge answers before it is done): the
    // phone and the glasses say so, rather than ask for a button the computer says not to press
    if (!h.llm.cloud && h.llm.code === 'unreachable' && lmStudioStarting(cfg.llmUrl)) {
      h.llm.error = LM_STARTING;
      h.llm.starting = true;
    }
    if (wiped) h.wiped = wiped;
    if (!local) delete h.workIq.error;                                   // Work IQ's own words can hold company text: only this computer's screen shows them
    if (refused) h.workIq.needsEncryption = true;
    else if (!local && !req.sealed) h[encrypted ? 'oldCode' : 'open'] = true;      // a code from before, from anywhere or on the same Wi-Fi: the phone says so
    h.now = Date.now();                                                    // the phone says so when this computer's clock is off
    // The phone gives this sign of life while the app is open on the glasses. If LM Studio has
    // put the model away meanwhile (it does after an idle hour), bring it back before it is asked.
    // A load that failed is not tried again on every sign of life: only after a pause.
    if (!local && !refused && !h.llm.cloud && (h.llm.ok || h.llm.code === 'not loaded') && h.llm.loaded === false && !h.llm.loading && Date.now() - autoLoadFailedAt >= AUTO_LOAD_PAUSE_MS) {
      h.llm.loading = true;
      loadModel().then(() => { autoLoadFailedAt = 0; }, (e) => {
        if (e.code === 'unreachable') return;                              // tried again as soon as it is back
        if (!autoLoadFailedAt) log(`LM Studio could not load the model (${e.message}); trying again in 5 minutes or at the next question`);
        autoLoadFailedAt = Date.now();
      });
    }
    return json(res, 200, h);
  }
  if (route.startsWith('do/')) return refused ? json(res, 403, { error: NEEDS_ENCRYPTION }) : featureAnswer('phone', req, res, route.slice(3), query);
  if (req.method === 'POST' && route === 'reset') { forgetAll('new'); listening.clear(); return json(res, 200, { ok: true }); }
  if (req.method === 'POST' && (route === 'hear' || route === 'hear/forget')) return json(res, 200, await hearPiece(req, route, query, refused));
  if (req.method === 'POST' && (route === 'ask-audio' || route === 'ask-text' || route === 'ask-again')) {
    // The page stops recording at 30 seconds; the bridge holds to that too, whatever page sent it.
    let text = '', how = 'typed', known = '';
    let body = route === 'ask-audio'
      ? await readBody(req, MAX_AUDIO_BODY, 'That recording is longer than 30 seconds. Ask a shorter question.')
      : await readBody(req);
    const cameIn = forgotten;
    const gone = new AbortController();                                  // the phone left: stop the model
    res.on('close', () => { if (!res.writableEnded) gone.abort(); });    // before anything that waits: a close is told once
    if (route === 'ask-audio' && query.has('id')) {                       // the computer listened along: this is only the last piece
      const { id, from } = recordingPart(query);
      const all = await listening.take(id, from, body);
      if (!all) return json(res, 200, { resend: true });                   // it does not have the rest (any more): the page sends all of it
      ({ pcm: body, text: known } = all);
    }
    let again = '', turn = newTurn(local && !phonePage());               // the glasses' page names itself, also in the simulator here
    const misheard = (query.get('instead') || '').slice(0, 40);           // the misheard question this one takes the place of
    let instead = null;                                                   // ... and the timers that one has started
    let corrected = false;                                                // they are put right, not misheard: "undo" brings them back
    if (route === 'ask-text') {
      try { text = String(JSON.parse(body.toString() || '{}').text ?? '').trim(); } catch { /* bad JSON */ }
      if (!text) return json(res, 400, { error: 'Type a question first.' });
      // never cut without a word: a longer text is refused, and says how to get it read
      if (text.length > 4000) return json(res, 400, { error: isChinese(text) ? '太长了：一次最多 4000 个字。请分几次发送。' : 'That is too long: up to 4,000 characters are read at once. Send it in parts.' });
    }
    if (route === 'ask-again') {                                          // "Shorter" on the glasses' menu, a swipe past the end: { how, turn }
      let want = {}; try { want = JSON.parse(body.toString() || '{}') ?? {}; } catch { /* bad JSON */ }
      again = String(want.how ?? ''); turn = String(want.turn ?? ''); how = 'menu';
      if (!AGAIN.includes(again)) return json(res, 400, { error: 'That is not something an answer can be changed into.' });
    }
    // "?stream=auto": if "show thinking" is on in the settings, send the model's thinking and
    // answer as they arrive; otherwise one plain reply. "?stream=1" always sends them as they arrive.
    // "?stream=live" (the page on the phone): what was heard and the answer always arrive as they
    // come, with the turn's name and language; the thinking only if it is shown.
    const stream = query.get('stream'), page = stream === 'live';
    const live = stream === '1' || page || (stream === 'auto' && cfg.showThinking) ? liveResponse(res) : null;
    const about = (t) => (page ? { ...(cfg.forgetAfterMs > 0 ? { turn } : {}), lang: isChinese(t) ? (cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh') : 'en' } : {});
    // with Work IQ on, whether an answer was looked up is only known at its end: the page says so until then
    const open = () => (page && cfg.workIq ? { source: 'open' } : {});
    const progress = live && ((p) => { if (!page || p.answer || cfg.showThinking) live.progress(p); });
    const finish = (obj) => (live ? live.end({ done: true, ...obj }) : json(res, 200, obj));
    if (refused) {
      log('a question was not answered: Work IQ is on, and it did not arrive over an encrypted connection');
      return finish({ heard: '', reply: NEEDS_ENCRYPTION, refused: true });
    }
    if (route === 'ask-audio') {
      const { speech, seconds, peak } = hasSpeech(body);
      how = `audio ${seconds.toFixed(1)}s, level ${peak.toFixed(3)}`;
      const heardNothing = (why) => { log(`${how}: ${why}`); return finish({ heard: '', reply: "I didn't hear anything.", ...(page ? { silent: true } : {}) }); };
      if (!speech) return heardNothing('no speech');
      text = known || cleanTranscript(await transcribe(body, gone.signal).catch((e) => { if (gone.signal.aborted) return ''; return fromQuestion(e); }));
      if (gone.signal.aborted) return res.end();
      if (!text) return heardNothing('no words recognised');
      // Spoken while Work IQ was on, and it has been switched off or changed before the words were there: nothing of
      // them goes on, so no wish becomes an app without Work IQ's mark and no cloud service gets the question.
      if (workIqLeftAt > t0 - seconds * 1000) return finish({ heard: '', reply: WORK_IQ_STOPPED, ...(page ? { forget: true } : {}) });
    }
    if (gone.signal.aborted) return res.end();                           // stopped before the words were known: nothing is started
    if (!cameWith.unseen) notElsewhere(cameWith, isChinese(text));       // unseen: a timer needs no AI and is set; answer() and ctx.write refuse the rest
    const tools = fromTools(req.headers['x-tools']);
    // "yes" to "Did you mean ...?": the line on the display, as if it had been tapped. Of several, which one is asked, and nothing is done
    const yes = route !== 'ask-again' && tools.offered?.length && !maker.answering() && saysYes(text) ? tools.offered : [];
    if (yes.length > 1) {
      const { lang } = featureContext({ text: yes[0] });
      return finish({ heard: text, reply: await inChosenScript(isChinese(yes[0]) ? '要哪一个？现在还什么都没做。' : 'Which one? Nothing is done yet.', cfg.chinese), tool: { kind: 'meant', do: 'show', which: true, lang, offers: await Promise.all(yes.map(async (say) => ({ say, label: await inChosenScript(say, cfg.chinese) }))) } });
    }
    if (yes.length) text = yes[0];
    const lastDeed = takeDeed();                                          // what "undo" may take back: this sentence clears it
    for (const f of FEATURES) f.comesNext?.(text ?? '', route === 'ask-again' || misheard ? null : tools.about);   // what still writes for an earlier question makes way
    // "shorter" said to an open app, or "no, about birds" as the answer to its question, is for the app and not for the last answer
    const desk = route !== 'ask-again' && forDesk(text, tools.about);     // words for the computer are no answer to an app's question
    // "say it more simply" with the app that is talked about on the display means the app, not an older answer
    const onApp = ['app', 'builder'].includes(tools.about?.kind) && together.id() && String(tools.about.id) === together.id() && shapes(text);
    const goOn = tools.about?.stops === true && /keep (?:going|on)|go on|carry on|continue|继续|繼續/i.test(text);   // said to "Stop building this app?"
    const onIt = maker.current(shownApp(tools.about));
    const forApp = !desk && route !== 'ask-again' && (onApp || goOn || (maker.answering() && answerKind(text) !== 'other') || Boolean(changeFor(text, { names: maker.names(), current: onIt.id, open: onIt.open })));
    const before = deskBefore(history, turn);                             // what "put that on my computer" means (features/desk.mjs)
    const last = Date.now() - lastUsed <= cfg.forgetAfterMs ? lastAsked : null;
    const cameBefore = last && { turn: last.turn, text: last.text, timers: last.timers, ordered: last.ordered, answered: Boolean(answerOf(last.turn)) };
    if (route !== 'ask-again' && !forApp) {
      let said = spokenAgain(text) ?? againIn(text, featureContext({ text, ...tools, last: cameBefore }));
      if ((onStep(tools.about) || onDraft(tools.about) || tools.about?.kind === 'shape') && AGAIN.includes(said)) said = null;        // "continue", "shorter": for the step or the picture on the display (aboutStep, aboutShape, desk), not an older answer
      if (said === 'shorter' && tools.about?.kind !== 'photo' && sizeRequest(text)?.unread) said = null;      // "I can't read that": the letters are too small (features/size.mjs), not the answer too long
      if (said && countingTakes(text, { ...tools, last: cameBefore })) said = null;      // "resume", "start over": for the stopwatch or the count
      if (said && ofAThing(text, { ...tools, zh: isChinese(text) })) said = null;   // "make it longer" after a timer is the timer's (features/thread.mjs)
      // "keep going" with a paused timer on the display, or behind the first screen with no answer to go on with, is for the timer (talk/timer.mjs)
      const paused = tools.about?.kind === 'timer' ? tools.about.timers : !tools.about?.kind && !cameBefore?.answered && !tools.has?.includes('steps') ? tools.timers : null;
      if (said === 'more' && paused?.some((t) => t?.paused) && /继续|繼續|keep going|go on|carry on|continue|resume/i.test(text)) said = null;
      if (said === 'wrong') {
        if (last) await dropTurn(last.turn);
        const started = last?.timers;                                     // it must not ring for something that was never said
        lastAsked = null;
        aside = true;
        const reply = await inChosenScript(isChinese(text) ? '抱歉，请再说一遍。' : 'Sorry. Please say it again.', cfg.chinese);
        log(`${route === 'ask-text' ? 'typed' : how} -> misheard`);
        // the page takes them away without a word and shows the reply (glasses/timer.js)
        const wrong = started && tools.tools ? { tool: { kind: 'timer', do: 'stop', instead: started, lang: featureContext({ text }).lang } } : {};
        // what else that sentence did stays for "undo"; a timer that goes now must not be started again by it
        if (!wrong.tool) stillThere(lastDeed);
        return finish({ heard: text, reply, ...(page ? { forget: true, lang: about(text).lang } : {}), ...wrong });
      }
      if (said && said !== 'new' && unkept && aside && !pictureHeld()) {                 // "shorter" after an answer made from an app
        log(`${route === 'ask-text' ? 'typed' : how} -> ${said}: that answer is not kept`);
        return finish({ heard: text, reply: await inChosenScript(notKept(text), cfg.chinese), ...(page ? { forget: true, lang: about(text).lang } : {}) });
      }
      if (said && said !== 'new' && !(Date.now() - lastUsed <= cfg.forgetAfterMs && history.length) && !pictureHeld()) {   // "shorter", with no answer to shorten
        log(`${route === 'ask-text' ? 'typed' : how} -> ${said}: no answer yet`);
        return finish({ heard: text, reply: await inChosenScript(isChinese(text) ? '还没有回答。' : 'There is no answer yet.', cfg.chinese), ...(page ? { forget: true, lang: about(text).lang } : {}) });
      }
      // "make it shorter" after the calendar or a timer: what is on the display is not the model's, and an older answer is not meant
      if (said && said !== 'new' && aside && history.length && !pictureHeld()) {
        log(`${route === 'ask-text' ? 'typed' : how} -> ${said}: not an answer`);
        return finish({ heard: text, reply: await inChosenScript(isChinese(text) ? '只有 AI 的回答才能这样改。没有做任何更改。' : 'Only an answer from the AI can be changed like that. Nothing was changed.', cfg.chinese), ...(page ? { forget: true, lang: about(text).lang } : {}) });
      }
      if (said && said !== 'new' && last && answerOf(last.turn)) { again = said; turn = last.turn; }
      else {
        // "no, make it oat milk" after a note or a change to the list is for that note or list, not the sentence before it said again
        const theirs = fixesNote(text) || (!cameBefore?.answered && (tools.about?.last?.kind === 'list' || Boolean(tools.about?.held)));
        const meant = !theirs && !onDraft(tools.about) && (correction(text, last && timePutRight(wholeWish(last.text, last.turn))) || putRightIn(text, cameBefore?.answered ? last.text : ''));          // only a question, never an order: "No, I said Australia"
        if (meant) { corrected = true; instead = last.timers; await dropTurn(last.turn); text = await inChosenScript(meant, cfg.chinese); }
        if (misheard) { if (lastAsked?.turn === misheard) instead = lastAsked.timers; await dropTurn(misheard); }
        lastAsked = { turn, text };
      }
    }
    if (page) req.glassesText = text;      // a question that fails for want of an AI says what works without one
    if (again) {
      noteOrder(null);
      deskAgain(answerOf(turn));
      const before = answerOf(turn), q = before ? history[history.indexOf(before) - 1]?.content ?? '' : '';
      if (before) live?.write({ heard: q, again, ...about(q), ...open() });
      const changed = await changeAnswer(again, turn, { onProgress: progress, cancel: gone.signal, encrypted, cameWith }).catch(fromQuestion);
      if (changed.refused) return finish({ heard: '', reply: NEEDS_ENCRYPTION, refused: true });
      log(`${how} -> ${again}${changed.gone ? ': the conversation is no longer there' : ` -> ${changed.model} -> ${changed.reply.length} chars, ${Date.now() - t0} ms`}`);
      if (changed.gone) return finish({ heard: '', gone: true, reply: 'That conversation has been forgotten. Ask the question again.' });
      return finish({ heard: q, again, reply: changed.reply, ...(changed.nothing ? { nothing: true } : {}), ...(changed.usedWorkIq ? { workIq: true } : {}), ...about(q) });
    }
    // wrong: the timers of the misheard sentence go, also when this one starts none (app.html)
    live?.write({ heard: text, ...about(text), ...open(), ...(misheard && instead ? { wrong: instead } : {}) });
    // An app for the glasses is made by features/builder.mjs. One for the computer (a game that moves, for example) is a page here.
    const answers = !desk && maker.answering() && answerKind(text) !== 'other', wish = answers || desk ? null : wishFor(text), want = desk || answers || wish?.where === 'glasses' ? '' : wish?.wish ?? appRequest(text);
    if (want) {                                                           // "create a ping pong game": build it, don't chat about it
      let reply, tool = null;
      aside = true;
      try {
        // a sentence alone starts no build at a cloud service: that takes a press where its name and the words stand
        const company = cameWith.builder?.provider.cloud && !cfg.builder.workIq ? companyFor(cameWith.builder) : '';
        if (company) reply = isChinese(text)
          ? await inChosenScript(`还没有制作。请在电脑上打开“应用”，按“制作”。到那时这些话才会发给 ${company.replace(' and ', ' 和 ')}。`, cfg.chinese)
          : `Nothing is built yet. On the computer, open Apps and press Build: only then are your words sent to ${company}.`;
        else {
          const job = startBuild(want, '', { then: cameWith.builder }), not = await pageUnbuilt(job, isChinese(text));
          tool = not && { kind: 'builder', do: 'unbuilt', id: job.id, none: not.none, ...(not.apart ? { apart: not.apart } : {}), text: not.text, lang: !isChinese(text) ? 'en' : cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh' };
          reply = not ? not.text : isChinese(text)
            ? await inChosenScript('好的，正在制作。几分钟后，在电脑上的 CanUEven 里打开“应用”就能用。', cfg.chinese)
            : `Building it now. In a few minutes it will be under Apps in CanUEven on the computer.`;
        }
      } catch (e) { reply = e.message; }
      idleFromNow();
      log(`${route === 'ask-text' ? 'typed' : how} -> asked for an app`, `| "${text}"`, cameWith);
      return finish({ heard: text, reply, ...(tool ? { tool } : {}) });
    }
    const from = { ...tools, encrypted, sealed: Boolean(req.sealed), here: local, cancel: gone.signal, zone: query.get('zone') ?? '', turn, cameIn, cameWith, before: cameIn === forgotten ? before : null, last: cameBefore };
    const ctx = featureContext({ ...from, text, typed: route === 'ask-text', progress });
    ctx.lastDeed = lastDeed;
    ctx.corrected = corrected;                                            // "no, Friday": the sentence before this one, said again with that in it (features/reminders.mjs)
    // what may be offered for an order: what the rules make of a line, with no model to ask and nothing changed
    const offerTo = {
      // not with notes off, and not where their words may not be shown (features/kept.mjs): an offer says them
      kept: () => { const { on, encryptedOnly, unread } = switches(paths.kept); try { return on && !unread && (encrypted || !encryptedOnly) ? readReminders(paths.kept).filter((i) => i.at > Date.now()) : []; } catch { return []; } },
      may: mayUse(paths.kept), ctx, listed: Boolean(tools.has?.includes('list') || tools.about?.kind === 'list'), running: (tools.about?.timers ?? tools.timers ?? []).length,
      understand: (line) => featureFor(line, { ...featureContext({ ...from, text: line, typed: true }), write: () => Promise.reject(new Error('No model is asked about an offer.')) }),
    };
    // "三点该给花浇水了，帮我记着" (features/kept.mjs): the reminder to be tapped, or null, and then it is a note. Only the model on this
    // computer is asked, and nothing it says is passed on but a line that may be offered
    if (!cfg.provider.cloud && !cfg.workIq && onThisComputer(cfg.llmUrl)) ctx.reminderLine = async (said) => {
      // the wait is over when the time is, also while the model is being loaded or answers somebody else
      const over = AbortSignal.timeout(REMINDER_LINE_MS), tooLate = new Promise((_, no) => { over.addEventListener('abort', () => no(new Error('No line came in time.')), { once: true }); });
      const zh = isChinese(said), wrote = await Promise.race([ctx.write({ system: cfg.system + SORT, want: said + nowNote(said, Date.now(), ctx.zone, cfg.chinese) + firstNoteFor(['remind'], zh), most: 80, asIs: true, unless: over }), tooLate]);
      const { said: tag, message } = untagMessage({ content: wrote }), meant = tag === 'order' ? await offerOf(lineOf(message.content), said, offerTo) : [];
      return meant.length ? { reply: meantLine(said, meant), tool: { kind: 'meant', lang: ctx.lang, offers: await Promise.all(meant.map(async ({ say }) => ({ say, label: await ctx.script(say) }))) } } : null;
    };
    const wanted = await featureFor(text, ctx).catch(fromQuestion);
    const secret = wanted && (wanted.feature.quiet || wanted.feature.secret?.(wanted.asked, ctx));
    if (wanted) { unkept = false; aside = true; }                         // unless it goes into the conversation (keepInTalk)
    // null: it wanted the model for a sentence that names an app. That is asked about first, as a question (sightFirst)
    const answered_ = wanted && await notForUs(text, wanted, ctx).then((card) => card ?? ran(wanted, ctx)).finally(idleFromNow).catch((e) => (e.held ? null : fromQuestion(Object.assign(e, { unlogged: Boolean(secret) }))));
    if (answered_) {                                                      // "set a timer for five minutes": a tool on the glasses
      let { reply, tool, still, leave, also, under, ask } = await typedHere(answered_, wanted.asked, ctx);
      if (still) aside = ctx.aside;
      if (!ctx.kept() && cameIn === forgotten) deskSaw({ feature: wanted.feature.name, asked: wanted.asked, reply, tool, still }, ctx);
      // what "never mind" would take back next; with a question asked along, the words are about its answer
      const done = [tool, ...(tool?.kind === 'did' ? tool.also ?? [] : []), ...(also ?? []).map((a) => a.tool)].filter((t) => t && t.kind !== 'did');
      if (wanted.feature.name !== 'takeback') noteOrder(ask ? null : { feature: (wanted.asked.two?.order ?? wanted.asked).feature?.name ?? wanted.feature.name, tools: done }, ctx);
      noteDeed(done);
      const started = done.filter((t) => t.kind === 'timer' && t.do === 'start');      // several orders in one sentence too
      // "no, make that twelve" (talk/redo.mjs): the reminder said again takes the old one's place, and can be corrected in turn
      if (wanted.asked.redo && lastAsked?.turn === turn) {
        Object.assign(lastAsked, { text: started.length ? wanted.asked.redo : ctx.last.text, timers: ctx.last.timers });
        if (started.length) { instead = ctx.last.timers; corrected = true; }
      }
      if (started.length) {
        if (instead) Object.assign(started[0], { instead, ...(corrected ? { corrected } : {}) });   // the page takes those away (glasses/timer.js)
        if (lastAsked?.turn === turn) lastAsked.timers = started.flatMap((t) => t.timers ?? [t]).map(({ seconds, label }) => ({ seconds, label }));
      }
      // an order and a question in one sentence (features/talk.mjs): the order is done, now the question
      let looked = false;
      const whole = text;                                             // all that was said
      if (ask) {
        const answered = await chat(ask, { onProgress: progress, cancel: gone.signal, encrypted, cameIn, zone: ctx.zone, turn, cameWith, joined: true, whole }).catch((e) => {
          if (gone.signal.aborted) return fromQuestion(e);
          return { reply: e.message };                                    // what was ordered is done all the same
        });
        const text = answered.refused ? NEEDS_ENCRYPTION : answered.reply;
        looked = Boolean(answered.usedWorkIq);
        if (tool?.kind === 'meant') { tool = { ...tool, answer: text }; reply = [text, reply].join('\n\n'); under = text; }      // the answer first, and what may be tapped under it (glasses/meant.js)
        else if (under) under = text; else reply = [reply, text].filter(Boolean).join('\n\n');
        if (lastAsked?.turn === turn) lastAsked.ordered = true;          // "undo" right after is about the order (talk/)
      }
      tool = await titled(tool, ctx); also = await allTitled(also, ctx);
      const did = [wanted.asked.two?.order ?? wanted.asked].filter((d) => d?.feature), which = did.map((d) => d.feature.name).join(' and ') || wanted.feature.name, more = also ? { also: also.map((a) => ({ ...a, tool: { ...a.tool, ...(COMES_BACK.includes(a.tool.kind) ? { since: ctx.since } : {}) } })) } : {};
      log(`${route === 'ask-text' ? 'typed' : how} -> ${which}`, secret || did.some((d) => d.feature.quiet || d.feature.secret?.(d.asked, ctx)) ? '' : `| "${text}"`, cameWith);
      // timers or a list kept from before are not in that answer: said under it, never instead of it
      if (wanted.feature.name !== 'older') reply = [reply, olderLine(text, ctx)].filter(Boolean).join('\n');
      return finish({ heard: text, reply: await ctx.script(reply), ...more, ...(under ? { under: await ctx.script(under) } : {}), ...(looked ? { workIq: true } : {}), ...(leave && page ? { forget: true, lang: about(text).lang } : {}), ...(tool ? { tool: { ...tool, lang: tool.lang ?? ctx.lang, ...(COMES_BACK.includes(tool.kind) ? { since: ctx.since } : {}) } } : {}), ...(ctx.kept() || (ask && answerOf(turn)) ? about(text) : {}) });
    }
    if (spokenAgain(text) === 'new') {                                    // the ways to say it that touch.mjs does not know
      forgetAll('new');
      const reply = await inChosenScript(isChinese(text) ? '新对话。' : 'New conversation.', cfg.chinese);
      log(`${route === 'ask-text' ? 'typed' : how} -> new conversation`);
      return finish({ heard: text, reply, ...(page ? { forget: true, lang: about(text).lang } : {}) });
    }
    aside = true;                                                         // until its answer is in the conversation (answer)
    noteOrder(null, ctx);
    live?.write({ question: true });                                      // nothing is done for it: a lost answer may be asked for again
    const { reply, model, usedWorkIq, order, offered, looked, refused: refusedLater, unsent, sight, meant } = await chat(text, { onProgress: progress, cancel: gone.signal, encrypted, cameIn, zone: ctx.zone, turn, cameWith, sort: true, offerTo }).catch((e) => {
      // asked while CanUEven is still starting LM Studio's server: say so, as the health answer
      // does, rather than ask for a button the computer's screen says not to press (a new error:
      // a model load that failed the same way can share this one, and keeps its own words)
      if (e.code === 'unreachable' && !cfg.provider.cloud && lmStudioStarting(cfg.llmUrl)) e = Object.assign(new Error(LM_STARTING_ASKED), { code: e.code, soon: true });
      else if (e.none && isChinese(text)) e = Object.assign(new Error(e.none[cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh']), { code: e.code, none: e.none });
      return fromQuestion(e);
    });
    if (refusedLater) {                                                   // Work IQ was switched on while the question waited
      log('a question was not answered: Work IQ is on, and it did not arrive over an encrypted connection');
      return finish({ heard: text, reply: NEEDS_ENCRYPTION, refused: true });
    }
    if (unsent) {                                                          // "Send what your app holds?": the question, and its ticket for the tap
      log(`${route === 'ask-text' ? 'typed' : how} -> asked before anything of an app is sent`);
      const lang = about(text).lang ?? (isChinese(text) ? 'zh' : 'en');
      return finish({ heard: text, reply, ...(sight ? { sight, ...(tools.tools ? { tool: { kind: 'sight', ticket: sight.ticket, ask: reply, lang } } : {}) } : {}) });
    }
    log(`${route === 'ask-text' ? `typed ${text.length} chars` : `${how} -> ${text.length} chars`} -> ${model}${usedWorkIq ? ' with Work IQ' : ''} -> ${reply.length} chars, ${Date.now() - t0} ms`, `| "${text}" -> "${reply}"`, cameWith);
    if (order) {                                                          // not done: what is nearest is offered to be tapped
      const found = meant ?? offers(text, mayUse(paths.kept));
      const tool = found.length ? { tool: { kind: 'meant', lang: ctx.lang, offers: await Promise.all(found.map(async ({ say }) => ({ say, label: await ctx.script(say) }))) } } : {};
      return finish({ heard: text, reply: await ctx.script(meantLine(text, found)), ...tool });
    }
    const near = offered ? offersBut(text, mayUse(paths.kept), looked) : [];         // answered, not done: the same taps under it
    const taps = near.length ? { tool: { kind: 'meant', lang: ctx.lang, offers: await Promise.all(near.map(async ({ say }) => ({ say, label: await ctx.script(say) }))) } } : {};
    return finish({ heard: text, reply, ...taps, ...(usedWorkIq ? { workIq: true } : {}), ...(answerOf(turn) ? about(text) : {}) });
  }
  notFound(res);
}

/** Which recording a piece belongs to, and the byte it starts at. */
function recordingPart(query) {
  const id = String(query.get('id') ?? ''), from = Number(query.get('from') ?? 0);
  if (!/^[0-9a-f]{24}$/.test(id) || !Number.isSafeInteger(from) || from < 0) throw Object.assign(new Error('That is not a recording.'), { status: 400 });
  return { id, from };
}
/** A piece of a recording that is still going on, or word that it was called off. */
async function hearPiece(req, route, query, refused) {
  const { id, from } = recordingPart(query);
  const piece = await readBody(req, MAX_AUDIO_BODY, 'That recording is longer than 30 seconds. Ask a shorter question.');
  if (route === 'hear/forget') { listening.drop(id); return {}; }
  if (refused || !(await liveSpeech())) { listening.drop(id); return { off: true }; }
  if (!piece.length) return { got: 0 };                                   // the page asks first, before it sends any sound
  const { got, text, pause, quiet, over } = await listening.more(id, from, piece);
  if (over) return { over: true };
  return { got, text: steady(text, pause) ? text : '', ...(cfg.sendAfterPause ? { auto: true, ...(finished(text, pause, quiet) ? { done: true } : {}) } : {}) };
}

/** What the phone and the glasses say while CanUEven is starting LM Studio's server. */
const LM_STARTING = 'LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.';
/** The answer to a question asked meanwhile. It leaves out "nothing to press": the glasses put "Tap to try again." under it. */
const LM_STARTING_ASKED = 'LM Studio is starting its server on the computer. This can take a minute. Ask again in a moment.';

/** Marks an error from answering a question, so the window does not print what it says. */
/** What a rule does to a timer after a sentence with more in it ("play five more minutes, then Mummy tidies up"): the model on this
 *  computer says in a word whether that was meant for the glasses. On a clear no it is a card to be tapped, and nothing
 *  was done. Without a model in memory, with one that is busy, or with one elsewhere it is done as ever. */
const WHO_WAITS_MS = 4000;
const whoLate = { times: 0, at: 0 }, WHO_RESTS_MS = 30 * 60000;    // two answers in a row that came too late: a slow computer is left alone for half an hour, and timers start at once
async function notForUs(text, wanted, ctx) {
  const timer = chatty(text, wanted);
  if (!timer || (whoLate.times >= 2 && Date.now() - whoLate.at < WHO_RESTS_MS) || cfg.provider.cloud || !onThisComputer(cfg.llmUrl)) return null;
  const late = AbortSignal.timeout(WHO_WAITS_MS), { system, history: before } = whoFor(text), want = before.pop().content;
  const asked = cfg.provider.model().then((m) => (m && m.loaded !== false && !late.aborted ? ctx.write({ system, history: before, want, asIs: true, exact: true, most: WHO_MOST, unless: late }) : '')).then(saidWho).catch(() => null);
  const said = await Promise.race([asked, new Promise((done) => { late.addEventListener('abort', () => done(null), { once: true }); })]);
  Object.assign(whoLate, late.aborted ? { times: whoLate.times + 1, at: Date.now() } : { times: 0 });
  if (said !== false) return null;
  if (timer.do === 'start') return timerCard(text, [{ thing: timer.label, seconds: timer.seconds }], ctx);
  const found = [{ say: timerLine(timer, ctx.zh) }];
  return { ctx, reply: await ctx.script(meantLine(text, found)), tool: { kind: 'meant', lang: ctx.lang, offers: [{ say: found[0].say, label: await ctx.script(found[0].say) }] } };
}
/** A feature may give back a value or a promise, or throw: the caller takes all three alike. */
const ran = (wanted, ctx) => new Promise((resolve) => { resolve(wanted.feature.run(wanted.asked, ctx)); });
/** A question that needs the AI that is not there: what to do, and two things that work without it. script: 0 English, 1 simplified, 2 traditional. */
function needsAi(e, text, script = isChinese(text) ? (cfg.chinese === 'traditional' ? 2 : 1) : 0) {
  const part = lmFetch?.total > 100e6 ? Math.floor(100 * lmFetch.got / lmFetch.total) : 0;      // before that LM Studio still looks up what to fetch
  if (e.code === 'no model' && lmFetch?.state === 'paused') return ['That needs the AI, and its download is paused in LM Studio: go on with it there.\nTimers, lists and counters work now: “set a timer for 5 minutes”.',
    '这个问题要用 AI，但它的下载在 LM Studio 里暂停了：请在那里继续。\n计时、清单和计数器现在就能用：“定一个5分钟的计时器”。', '這個問題要用 AI，但它的下載在 LM Studio 裡暫停了：請在那裡繼續。\n計時、清單和計數器現在就能用：「定一個5分鐘的計時器」。'][script];
  if (e.code === 'no model') return [`That needs the AI, and the computer is still downloading it${part ? ` (${part}% done)` : ''}.\nTimers, lists and counters work now: “set a timer for 5 minutes”.`,
    `这个问题要用 AI，电脑还在下载它${part ? `（已完成 ${part}%）` : ''}。\n计时、清单和计数器现在就能用：“定一个5分钟的计时器”。`, `這個問題要用 AI，電腦還在下載它${part ? `（已完成 ${part}%）` : ''}。\n計時、清單和計數器現在就能用：「定一個5分鐘的計時器」。`][script];
  const elsewhere = !e.none && !onThisComputer(cfg.llmUrl);     // nothing on Home starts a server on another computer
  const what = elsewhere ? ['That needs the AI, and it is not answering: check that it is running on its computer.',
    '这个问题要用 AI，但它没有回应：请检查它所在的电脑上它是否在运行。', '這個問題要用 AI，但它沒有回應：請檢查它所在的電腦上它是否在執行。']
    : e.none ? ['That needs an AI, and none is chosen yet: choose one on CanUEven\'s Home screen on the computer.',
    '这个问题要用 AI，还没有选好：请在电脑上打开 CanUEven 的“主页”选一个。', '這個問題要用 AI，還沒有選好：請在電腦上打開 CanUEven 的「主頁」選一個。']
    : ['That needs the AI, and it is not answering: on CanUEven\'s Home screen on the computer, press Start LM Studio\'s server.',
      '这个问题要用 AI，但它没有回应：请在电脑上 CanUEven 的“主页”按“启动 LM Studio 的服务器”。', '這個問題要用 AI，但它沒有回應：請在電腦上 CanUEven 的「主頁」按「啟動 LM Studio 的伺服器」。'];
  const now = ['These work now: “set a timer for 5 minutes”, “what time is it”.', '现在可以说：“定一个5分钟的计时器”“现在几点”。', '現在可以說：「定一個5分鐘的計時器」「現在幾點」。'];
  return `${what[script]}\n${now[script]}`;
}

const fromQuestion = (e) => {
  // a mistake in the program is for the window; the person reads a sentence
  if ((e.name === 'TypeError' || e.name === 'ReferenceError') && /is not (?:a function|defined|iterable)|Cannot (?:read|set|convert)|undefined/.test(e.message)) {
    log(`a fault in CanUEven: ${e.name}`);
    e = new Error('That did not work. Try again. 没有成功，请再试一次。');
  }
  // The question found the model put away, and it would not load: the screens' own sentence rather than
  // LM Studio's words, and the health answer agrees until a load works (the reason goes to the window).
  if (e.noLoad && !e.code && !e.slow) {
    log(`LM Studio could not load the model (${e.message})`);
    loadFailed = true; autoLoadFailedAt = Date.now();
    e = new Error(NOT_LOADED);
  }
  throw Object.assign(e, { question: true });
};

// Someone who opened the bridge by the computer's name (my-mac.local) or a name not added in
// Settings sees this in the browser. Names are refused so that web pages cannot reach the bridge.
const WRONG_HOST = 'This address uses a name, and the bridge answers only at a number address (such as 192.168.1.20:8787), '
  + 'so that web pages cannot reach it. Open the CanUEven window on the computer and use the address shown under the code on Home. '
  + 'To use a name, such as a Tailscale https:// address, add it in Settings under Away from this Wi-Fi.';

const server = http.createServer((req, res) => asPage(req, res, handle));
const asPage = (req, res, work) => {
  const page = String(req.headers['x-page'] ?? '');
  return phonePages.run(/^[a-z0-9]{4,32}$/.test(page) ? page : '', answered, req, res, work);
};
/** A sealed request, opened (sealed.mjs): the same routes, and never those of this computer's own screen. */
async function handleSealed(req, res) {
  let url;
  try { url = new URL(req.url, 'http://bridge/k/'); } catch { return notFound(res); }
  const route = url.pathname.match(/^\/k\/(.*)$/)?.[1];
  return route === undefined ? notFound(res) : api(req, res, route, url.searchParams);
}
/** The page behind the code for the phone: its scripts and nothing else. What it asks comes sealed. */
function phonePageOnly(req, res, route) {
  if (req.method !== 'GET' || readFromAnotherSite(req)) return notFound(res);
  const [, version, named] = route.match(/^v\/([0-9a-f]{16})\/(.+\.js)$/) || [], address = named ?? route;
  if (route === '' || route === 'index.html') return page(req, res, 'app.html', {}, `<meta name="canueven-door" content="${seal.door()}">\n<link rel="modulepreload" href="{at}glasses/sodium.js">\n<link rel="modulepreload" href="{at}glasses/sodium-core.js">\n`);
  return /^(?:sdk|glasses\/.*)\.js$/.test(address) ? script(req, res, address, version) : notFound(res);
}
async function handle(req, res) {
  // how to reach CanUEven is explained only to somebody who has the key: without it nothing tells that it runs here
  if (!hostAllowed(req.headers.host, cfg.allowedHosts)) return send(res, 421, 'text/plain', keyIn(req.url.match(/^\/k\/([^/?]+)/)?.[1], req) ? WRONG_HOST : 'not found');
  let url;
  try { url = new URL(req.url, 'http://bridge'); } catch { return notFound(res); }     // "//[" is no address: not an error to tell about
  const { pathname, searchParams } = url;
  if (req.method === 'POST' && pathname === '/s') return await seal.serve(req, res, { answer: (q, r) => asPage(q, r, handleSealed), oldCode: () => { phoneOldCodeAt = Date.now(); }, most: 2 * MAX_BODY });
  const m = pathname.match(/^\/k\/([^/]+)\/(.*)$/), key = keyIn(m?.[1] ?? pathname.split('/')[2], req);
  if (m && !key && !onThisPc(req)) phoneOldCodeAt = Date.now();
  if (opensPage(req, pathname) && !key) return send(res, 404, 'text/html; charset=utf-8', OLD_CODE, { 'Content-Security-Policy': "default-src 'none'" });
  if (m) return key === 'page' ? phonePageOnly(req, res, m[2]) : key ? await api(req, res, m[2], searchParams) : notFound(res);
  const bare = pathname.match(/^\/k\/([^/]+)$/);                        // key without the final slash
  if (bare && key) return send(res, 302, 'text/plain', '', { Location: `/k/${bare[1]}/` });          // as it was given: the word of a page is not told the bridge key
  const frame = req.method === 'GET' && pathname.match(/^\/t\/([\w-]{20,})\/$/);   // a built app, for its locked frame
  const ticket = frame && onThisPc(req) && tickets.get(frame[1]);
  if (ticket && ticket.until > Date.now()) return send(res, 200, 'text/html; charset=utf-8', withReporter(appStore.html(ticket.id)), APP_RULES);
  notFound(res);
}
/** What a request may do by the key in its address. 'all': the bridge key. Before the first sealed connection phones with
 *  an old code still have it; from then on it is this computer's own, on every way in. 'page': the code for the phone. */
function keyIn(given, req) {
  if (tokenOk(given, TOKEN)) return onThisPc(req) || !seal.plainOff() ? 'all' : '';
  return seal.opens(given) ? 'page' : '';
}
async function answered(req, res, work) {
  try { await work(req, res); } catch (e) {
    // Why a question failed can repeat the question, or what Work IQ found: the asker gets the
    // reason, the window only says that it happened (the details need LOG_TEXT=1, Work IQ off).
    if (e.question && (e.code === 'unreachable' || (e.code === 'no model' && lmComing())) && req.glassesText !== undefined && !cfg.provider.cloud && e.message !== LM_STARTING_ASKED)
      e = Object.assign(new Error(needsAi(e, req.glassesText)), { code: e.code, question: true, noAi: true, unlogged: e.unlogged });
    if (res.destroyed) log('a question was stopped before the answer was finished');
    else if (e.question) log(`error: a question could not be answered (code ${e.status || 500}). The reason goes back to where it was asked.`, e.unlogged ? '' : `| ${e.message}`, req.cameWith);
    else log(`error: ${e.message}`);
    if (!res.headersSent) json(res, e.status || 500, { error: e.message, ...(e.look ? { look: e.look } : {}), ...(e.noAi ? { noAi: true } : {}), ...(e.soon ? { soon: true } : {}) });      // soon: what it needs is on its way
    else if (!res.writableEnded) res.end(JSON.stringify({ error: e.message, ...(e.noAi ? { noAi: true } : {}), ...(e.soon ? { soon: true } : {}) }) + '\n');   // a live reply that failed part-way
  }
}

/** How to give CanUEven another port by hand. */
function otherPort(port) {
  const after = ', and start CanUEven again. Then scan the new code on Home with the phone.'
    + (cfg.remoteUrl ? ' Your own address (REMOTE_URL) has to lead to the new number too.' : '');
  if (fromOutside('PORT')) return `change the environment variable PORT of this computer to ${port}${after}`;
  const hidden = process.platform === 'darwin' ? ' (Finder shows it after Command-Shift-.)' : '';
  const asIs = process.platform === 'win32' ? ' (in Notepad, choose "All files" when you save it, or its name gets .txt at the end)' : '';
  const line = !fs.existsSync(paths.settings) ? `make the text file ${paths.settings} with the line PORT=${port} in it${asIs}`
    : `open ${paths.settings}${hidden} in a text editor, ${readSettings(paths.settings).PORT === undefined ? `add the line PORT=${port}` : `change the line that starts with PORT to PORT=${port}`}`;
  return `${line}, save${after}`;
}

server.on('error', async (e) => {
  if (e.code === 'EACCES') {                                               // Windows keeps ranges of ports for itself (Hyper-V, WSL, Docker)
    console.error(`Refusing to start: This computer does not let CanUEven use its address (port ${PORT}). Windows, for example, can keep numbers for itself. To use another number, ${otherPort(PORT === 18787 ? 28787 : 18787)}`);
    process.exit(1);
  }
  if (['EADDRNOTAVAIL', 'ENOTFOUND', 'EAI_AGAIN'].includes(e.code)) {
    console.error(`Refusing to start: HOST is "${HOST}", and that is not an address of this computer now. ${correctIt('HOST')}`);
    process.exit(1);
  }
  if (e.code !== 'EADDRINUSE') { console.error(`Refusing to start: ${e.message}`); process.exit(1); }
  // Someone started CanUEven again while it is running (closed the browser tab, then
  // double-clicked the start file): bring its screen back instead of failing. The question
  // goes through CanUEven's own data folder, not the network: whatever holds the port is sent
  // nothing, so a program that is not CanUEven never sees the bridge key.
  const wantsScreen = !inOwnWindow && env.OPEN_BROWSER !== '0';          // OPEN_BROWSER=0: the person chose no browser
  if (await runningCopyAnswers(paths.local, PORT, 'here')) {
    if (inOwnWindow) {                                                     // the window's start screen recognises these words
      console.error(`CanUEven is already running, so port ${PORT} is already in use.`);
      process.exit(1);
    }
    // A new version was installed, at this start or by unpacking the ZIP over this folder, but the copy that
    // answered may be the old one. It took the note, so it is CanUEven and may be asked. Opened twice at once,
    // it is the new one. Without an answer it counts as the old one only right after an update.
    const itsVersion = () => fetch(new URL('update', startPage.replace('localhost', '127.0.0.1')), { signal: AbortSignal.timeout(3000) }).then((r) => r.json()).then((v) => v.version, () => '');
    const runs = await itsVersion();
    if (runs !== VERSION && (runs || env.CANUEVEN_UPDATED === '1')) {
      console.error(say('The new version is installed, but the copy that is running is still the old one. Close CanUEven (its start window too), then start it again.'));
      process.exit(1);
    }
    // Only now: an old copy would put its own page over the words above, and that looks as if all were well.
    if (wantsScreen) await runningCopyAnswers(paths.local, PORT, 'show');
    let key;                                                               // the running copy's: it may have saved it after this start looked
    try { key = env.BRIDGE_TOKEN || savedKey(paths.token); } catch (e) { console.error(`CanUEven is already running. ${e.message}`); process.exit(1); }
    if (!key) {
      console.error('CanUEven is already running, and the file with its key (.bridge-token) is gone. For a new key, close CanUEven (its start window too), then start it again.');
      process.exit(1);
    }
    // The running copy may be in the app's own window, which opens no browser, and this
    // start cannot tell: so promise nothing, only give the way in.
    if (wantsScreen) console.log(say('CanUEven is already running. If its screen does not come back by itself, copy this address into a web browser on this computer:'));
    else console.log(say('CanUEven is already running in another window. To see its screen, copy this address into a web browser on this computer:'));
    console.log(`  ${startPage.replace(TOKEN, () => key)}\n`);
    process.exit(0);
  }
  console.error(`Another program on this computer is using the address CanUEven needs (port ${PORT}), so it is already in use. It may be a CanUEven that was started from another folder: close its start window, then start this one again. Or keep both: ${otherPort(PORT < 65535 ? PORT + 1 : 18787)}`);
  process.exit(1);
});

const ownNote = againNote(paths.local, PORT);                              // how a second start asks this copy (app/again.mjs)

/** In the running copy: answer a second start, and show the screen when asked and allowed
 *  (the same rule as at start: in a start window, not in the app's own, not with OPEN_BROWSER=0). */
function answerSecondStart() {
  let ask, age;
  try { age = Date.now() - fs.statSync(ownNote).mtimeMs; ask = fs.readFileSync(ownNote, 'utf8').trim(); } catch { return; }
  try { fs.rmSync(ownNote, { force: true }); } catch { return; }
  if (age > AGAIN_FRESH_MS) return;                                        // nobody is waiting for it any more
  const opened = ask === 'show' && !inOwnWindow && openInBrowser(startPage, env);
  log(opened ? 'CanUEven was started again, so its screen opens again in the web browser.' : 'CanUEven was started again while it is running here.');
}

/** start.mjs says how the screen is shown in the web browser: what the window prints depends on whether that was tried. */
let openScreen = null;
export const showScreenWith = (open) => { openScreen = open; };
/** start.mjs asks for this where LM Studio answers: its model is loaded while the speech model is being opened, not after
 *  it. Not before the port is ours: a second start of CanUEven asks LM Studio for nothing. */
let atOnce = null, firstLoad = null;
export const loadAtOnce = () => { atOnce = () => {
  // with no model there yet nothing is asked for: that would count as one that could not be loaded
  cfg.provider.model().then((m) => { if (m.loaded === true) return; firstLoad = loadModel(); firstLoad.catch(() => {}); }).catch(() => {});
}; };

/** Resolves once the bridge is listening and has checked the model and speech-to-text. */
export const ready = new Promise((resolve) => {
  server.listen(PORT, HOST, async () => {
    saveNewKey();
    removeLeftRecordings();             // only now: a second copy that cannot get the port must not touch this one's recordings
    removeLeftHalves(paths.kept); removeLeftHalves(paths.apps);
    orRefuse(() => seal.keep());
    ownFilesOnly(paths.settings, paths.token, paths.seal); tidyPart(paths.local);
    answerSecondStart();                // a note left behind by a stopped second start is cleared here
    setInterval(answerSecondStart, 1000).unref();
    const ways = await targets();
    const { provider, llmUrl, workIq } = cfg;
    const opened = Boolean(openScreen?.(startPage));
    // the built-in speech model that is not on this computer yet (the standard one does the work while a chosen one comes)
    const coming = cfg.sttMode === 'built-in' && [WHISPER, MODEL.name].includes(cfg.sttModel) && !standardHere()
      && !(cfg.sttModel === MODEL.name && modelHere(path.join(paths.models, MODEL.folder), MODEL)) ? megabytes(cfg.sttModel) : 0;
    stillComing = coming > 0;
    console.log(runningText({ opened, screen: startPage, ways, localOnly: LOCAL_ONLY, workIq, coming, folder: path.join(here, '..') }));
    atOnce?.();
    const h = await health();
    // LM Studio being asked to start its server just now (by start.mjs) is not something to press a button for
    const lmComing = !provider.cloud && h.llm.code === 'unreachable' && lmStudioStarting(llmUrl);
    const state = stateText({ ...cfg, opened, lmComing, health: h });
    if (state) console.log(state);
    lookUpFor(workIq)?.offered().catch(() => {});                         // start the Work IQ program now, not at the first question
    resolve({ port: PORT, health: h, startPage, targets: ways, opened, firstLoad });
    warmUp().catch(() => {});            // a sentence that cannot be tried now is tried with the first question, as before
  });
});
