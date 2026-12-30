// Pure helpers for the bridge, kept apart from server.mjs so they can be unit-tested.
import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import dgram from 'node:dgram';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import qrcode from 'qrcode-generator';
import path from 'node:path';
import { replaceFile, PROXY } from './update.mjs';
import { proxyWords } from './proxy.mjs';
import { withoutSecrets } from './settings.mjs';            // settings.mjs uses this file too; both only call each other later

/** Split a command line into arguments, honouring "double" and 'single' quotes,
 *  so paths with spaces work: "C:\Program Files\whisper\whisper-cli.exe" -m model.bin -f */
export function parseCommand(str) {
  const out = [];
  let cur = '', quote = null, started = false;
  for (const ch of String(str).trim()) {
    if (quote) {
      if (ch === quote) quote = null; else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch; started = true;
    } else if (/\s/.test(ch)) {
      if (started || cur) { out.push(cur); cur = ''; started = false; }
    } else cur += ch;
  }
  if (started || cur) out.push(cur);
  return out;
}

/** True when the host part of a URL is this machine or a private-network address.
 *  Used to refuse sending speech or questions to an internet service by mistake. */
export function isLocalHost(hostname) {
  const h = String(hostname).toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost')) return true;
  if (net.isIPv4(h)) {
    const [a, b] = h.split('.').map(Number);
    return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
      || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127);
  }
  if (net.isIPv6(h)) return h === '::1' || /^f[cd]/.test(h) || /^fe[89ab]/.test(h);
  // a bare machine name ("my-pc") or mDNS name ("my-pc.local") can only resolve inside the network
  return !h.includes('.') || h.endsWith('.local');
}

export function isLocalUrl(url) {
  try { return isLocalHost(new URL(url).hostname); } catch { return false; }
}

/** The computer an address leads to when that is on the internet; '' for this computer and the private network. */
export function hostOnInternet(url) {
  try { return isLocalUrl(url) ? '' : new URL(url).hostname; } catch { return ''; }
}

/** The Host header must name this machine by IP address, "localhost", or a name the
 *  owner listed. This stops a web page from reaching the bridge through a look-alike
 *  domain that resolves to this PC (DNS rebinding). */
export function hostAllowed(hostHeader, extraNames = []) {
  if (!hostHeader) return false;
  let h = String(hostHeader).toLowerCase();
  if (h.startsWith('[')) h = h.slice(1, h.indexOf(']')); else h = h.replace(/:\d+$/, '');
  return h === 'localhost' || net.isIP(h) !== 0 || extraNames.map((n) => n.toLowerCase()).includes(h);
}

export function isLoopbackAddress(addr) {
  const a = String(addr || '').replace(/^::ffff:/, '');
  // an address, never a name: "127.example.com" is a name that can point anywhere
  return a === '::1' || (net.isIPv4(a) && a.startsWith('127.'));
}

export function newToken() {
  return crypto.randomBytes(24).toString('base64url'); // 192 bits, URL-safe
}
/** The bridge key in this file, or '': there is none yet, or the file holds something else (a power cut can leave zero bytes).
 *  Throws a plain sentence for a file that is there and cannot be opened: a new key in its place would shut out every phone. */
export function savedKey(file, tries) {
  let key;
  try { key = readText(file, tries).trim(); } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return '';         // a file in the way: making the folder says so
    throw new Error(`The file with the key to CanUEven cannot be opened: ${file}. Close other programs that use it, then start CanUEven again.`);
  }
  return /^[\w-]{16,}$/.test(key) ? key : '';
}

// ---- the files with what a person set or keeps -----------------------------------------------
/** The text in these bytes. Windows' own editors also save as UTF-16 ("Unicode"), and put a mark in front. */
export const asText = (bytes) => bytes.toString(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf16le' : 'utf8').replace(/^\uFEFF/, '');
/** A file as text. One that another program holds for a moment is tried again: tries 0 where a question waits.
 *  Only the error ENOENT means that there is nothing: after any other, nothing may be written over the file. */
export function readText(file, tries = 5) {
  for (let n = 0; ; n += 1) {
    try { return asText(fs.readFileSync(file)); } catch (e) {
      if (n >= tries || !shut(e)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);   // wait 0.1 s
    }
  }
}
/** So often a file that CanUEven cannot do without is tried at the start: five seconds. A sync program or a virus scanner
 *  holds one for a moment just then, when the computer has started too. */
export const AT_START = 50;
/** Is it there and only held, or closed to this user? Then nothing is known of what is in it. */
export const shut = (e) => ['EBUSY', 'EPERM', 'EACCES'].includes(e?.code);
/** The same for a file of plain lines. Only zero bytes (a power cut leaves them) is an empty one; zero bytes between
 *  other text is no text at all: DAMAGED. */
export function readLines(file, tries) {
  const text = readText(file, tries);
  if (!/[^\0]/.test(text)) return '';
  if (text.includes('\0')) throw Object.assign(new Error('damaged'), { code: 'DAMAGED' });
  return text;
}
/** Written beside the old file, for this user only, and then put in its place: a crash or a full disk leaves the old
 *  one whole, and what could not be saved is left in no file. */
export function writeText(file, text) {
  const fresh = `${file}.new`;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    fs.rmSync(fresh, { force: true });
    fs.writeFileSync(fresh, text, { mode: 0o600, flush: true });           // flush: really on the disk before it takes the old one's place
    replaceFile(fresh, file);
  } catch (e) {
    try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ }
    throw e;
  }
}
/** Deletes a file, or says in plain words that it is still there. */
export function removeFile(file) {
  try { fs.rmSync(file, { force: true }); }
  catch { throw Object.assign(new Error('The file could not be deleted. Close any program that has it open, then try again.'), { status: 500 }); }
}

/** Constant-time comparison, so response timing gives no hint about the key. */
export function tokenOk(given, expected) {
  const a = Buffer.from(String(given ?? '')), b = Buffer.from(String(expected ?? ''));
  return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** A key or token with a character none has (a curly quote from a chat, a hidden space): sent in a
 *  header it fails with words about "ByteString", so it is refused with these instead. */
export const oddKey = (key) => /[^\x21-\x7e]/.test(String(key ?? '').trim());
export const oddKeyWords = (what = 'key') => `That ${what} has a character in it that no ${what} has, often a quote mark from a chat or a document. Copy it again.`;

/** Wrap raw 16-bit mono PCM in a WAV header. */
export function wavFromPcm(pcm, rate = 16000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** Length in seconds and loudness (RMS, 0..1) of 16 kHz 16-bit mono PCM. */
export function pcmStats(pcm, rate = 16000) {
  const n = pcm.length >> 1;
  let sum = 0;
  for (let i = 0; i < n; i++) { const v = pcm.readInt16LE(i * 2) / 32768; sum += v * v; }
  return { seconds: n / rate, rms: n ? Math.sqrt(sum / n) : 0 };
}

/** Decide whether a recording contains speech, before spending time on it.
 *  Whisper invents words ("you", "and", whole sentences) when given silence or steady
 *  noise, and those would be sent to the model as if they were a question.
 *  Speech is loud in some 30 ms slices and quiet in others; silence and steady noise are not. */
export function hasSpeech(pcm, rate = 16000) {
  const frame = Math.round(rate * 0.03), n = pcm.length >> 1, levels = [];
  for (let i = 0; i + frame <= n; i += frame) {
    let sum = 0;
    for (let j = i; j < i + frame; j++) { const v = pcm.readInt16LE(j * 2) / 32768; sum += v * v; }
    levels.push(Math.sqrt(sum / frame));
  }
  const seconds = n / rate, judge = (part) => {
    const sorted = [...part].sort((a, b) => a - b), at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
    const floor = at(0.1), peak = at(0.95);
    return { speech: seconds >= 0.3 && peak >= 0.01 && peak >= 2 * floor, seconds, floor, peak };
  };
  const whole = judge(levels), size = 100;
  // One word and then 29 seconds of waiting: over the whole recording the word is too rare to count, so look at 3 seconds at a time.
  for (let i = 0; !whole.speech && levels.length > size && i < levels.length; i += size / 2) { const part = judge(levels.slice(Math.max(0, Math.min(i, levels.length - size)), i + size)); if (part.speech) return part; }
  return whole;
}

export function pcmToFloat32(pcm) {
  const n = pcm.length >> 1, out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = pcm.readInt16LE(i * 2) / 32768;
  return out;
}

/** The numbers Whisper reads, from the speech library's own part for them. Whisper wants 30 seconds, and the library
 *  works out the silence behind a short question as well. Silence is the same everywhere: one moment of it is enough.
 *  A moment is one column of 10 ms. With only a few hundred columns some numbers differ in their last digit from
 *  the library's, so 8 seconds are always worked out (test/measure/hearing-features.mjs compares them). */
const LEAST_FRAMES = 800;
export async function whisperFeatures(extractor, audio) {
  const { hop_length: hop, n_samples: whole, nb_max_frames: most } = extractor.config;
  const enough = Math.max(LEAST_FRAMES, Math.ceil(audio.length / hop) + 10) * hop;   // 0.1 s behind the sound: the last moment holds none of it
  const { input_features: short } = await extractor(audio, { max_length: Math.min(whole, enough) });
  const [, bands, frames] = short.dims;
  if (frames >= most) return short;
  const all = new Float32Array(bands * most);
  for (let b = 0; b < bands; b++) {
    all.fill(short.data[(b + 1) * frames - 1], b * most, (b + 1) * most);
    all.set(short.data.subarray(b * frames, (b + 1) * frames), b * most);
  }
  return new short.constructor('float32', all, [1, bands, most]);
}

/** Whisper marks non-speech as [BLANK_AUDIO], (silence), [Music] and so on; drop those.
 *  It also "hears" stock phrases in a recording with no words in it; drop those too. */
export function cleanTranscript(text) {
  const t = String(text ?? '').replace(/\[[^\]]*\]|\([^)]*\)|（[^）]*）|【[^】]*】/g, ' ').replace(/\s+/g, ' ').trim();
  // compare without punctuation, in any script (Chinese has no a-z to compare)
  const bare = t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
  if (NOT_A_QUESTION.has(bare) || SUBTITLE_CREDIT.test(bare)) return '';
  // noise often comes out as one of those said over and over: "you you you", "谢谢谢谢"
  if (REPEATED_FILLER.some((r) => r.test(bare))) return '';
  return t;
}
const NOT_A_QUESTION = new Set(['', 'you', 'and', 'the', 'so', 'uh', 'um', 'oh', 'i', 'a', 'bye', 'thank you', 'thanks for watching', 'thank you for watching',
  '谢谢观看', '謝謝觀看', '谢谢大家', '謝謝大家', '谢谢收看', '謝謝收看', '谢谢', '謝謝', '嗯', '呃', '啊',
  'thank you very much', 'thank you so much', 'thank you so much for watching', 'thanks for watching and see you next time', 'bye bye',
  'see you next time', 'ill see you next time', 'see you in the next video', 'please subscribe', 'please subscribe to my channel',
  '感谢观看', '感謝觀看', '多谢收看', '多謝收看']);
const REPEATED_FILLER = [...NOT_A_QUESTION].filter(Boolean).map((e) => {
  const x = e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^(?:${x})(?: ?(?:${x}))+$`);
});
// video subtitle credit lines, which Whisper learned from its training videos. Match whole
// credit phrasings, not single words: "how do I cancel a subscription" (怎么取消订阅) or
// "how do I add subtitles" (如何给视频加字幕) are real questions.
const SUBTITLE_CREDIT = /字幕(由|提供|制作|製作|志愿者|志願者|by)|(点赞|點贊|點讚) ?(订阅|訂閱)|(订阅|訂閱) ?(转发|轉發)|不吝(点赞|點贊|點讚)|(明镜|明鏡)(需要您的支持|与点点|與點點)|(欢迎|歡迎)(订阅|訂閱)(明镜|明鏡)|amaraorg|subtitles by the amara|yoyo television series exclusive|(优优|優優)(独播剧场|獨播劇場)/;

/** The languages speech may be in, from the STT_LANGUAGE setting: "en,zh" (the default),
 *  one code such as "en", or "auto" for any language. Returns a list of codes; an empty
 *  list means any language. */
export function speechLanguages(setting) {
  const s = String(setting ?? '').toLowerCase().trim();
  if (s === 'auto' || s === 'any') return [];
  const list = [...new Set((s || 'en,zh').split(/[\s,]+/).filter(Boolean))];
  for (const code of list) if (!/^[a-z]{2,3}$/.test(code)) throw new Error(`STT_LANGUAGE has "${code}", which is not a language code. Use for example en,zh.`);
  return list;
}

/** Pick the most likely language from a model's scores. scores: (code) => number. */
export function likeliest(codes, score) {
  let best = null, top = -Infinity;
  for (const code of codes) { const v = score(code); if (v > top) { top = v; best = code; } }
  return best;
}

/** How long the conversation is kept after the last answer, from the FORGET_AFTER_MIN
 *  setting (minutes), in ms. Anything that is not a number of minutes means the default
 *  10: a setting such as "ten" must not mean "never forget". */
export function forgetAfterMs(setting) {
  const n = Number(String(setting ?? '').trim() || NaN);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 60000) : 600000;
}

/** A certificate that is not yet or no longer good: far more often this computer's clock than the other end.
 *  fetch and the service libraries keep the reason in "cause". */
export function looksOutOfDate(error) {
  for (let e = error; e; e = e.cause) if (/^CERT_(HAS_EXPIRED|NOT_YET_VALID)$/.test(e.code ?? '')) return true;
  return false;
}
export const outOfDateWords = (name) => `${name} could not be reached safely: its certificate looks out of date to this computer. Check that the date and time on the computer are right (switch on automatic time), then try again.`;

/** Calls forget once the bridge has been idle for the given time, so a conversation leaves
 *  memory when the time runs out, not only when the next question comes.
 *  busy(): a question has started, so no earlier timer cuts it. idle(ms): it has ended.
 *  stop(): the conversation was cleared some other way. */
export function makeForgetting(forget) {
  let timer = null;
  const stop = () => { if (timer) clearTimeout(timer); timer = null; };
  return {
    busy: stop,
    stop,
    idle(ms) {
      stop();
      // setTimeout fires at once for more than about 24 days, so a long setting is capped there
      timer = setTimeout(() => { timer = null; forget(); }, Math.min(Math.max(ms, 0), 2 ** 31 - 1));
      timer.unref?.();                                                    // the bridge can still quit while it waits
    },
  };
}

/** The first line of a library's own words for the start window or a screen. A line that names a
 *  folder of this computer is not passed on: it often holds the name of the person. */
export function withoutPaths(message, instead = 'the speech model could not be opened') {
  const said = String(message ?? '').split(/\r?\n/).map((l) => l.trim()).find(Boolean) || 'no reason was given';
  return /[\\/]/.test(said.replace(/\bhttps?:\/\/[^\s"'`]+/g, '')) ? instead : said;
}

/** Is this a web page, where something else was asked for? A hotel or company network answers every address with its
 *  sign-in page until the person has signed in. No model file and no calendar begins like this. */
export const isWebPage = (text) => /^\uFEFF?\s*<(?:!doctype\s+html|html\b|head\b|body\b|title\b|script\b|meta\b|\?xml|!--)/i.test(String(text).slice(0, 500));

/** Did a network say no to a download? Then it is not asked again until the next start. */
const NOT_ALLOWED = /Forbidden access|Unauthorized access|\b40[137]\b/;
export const isRefusal = (message, proxyKind = '') => ['refused', 'sign-in'].includes(proxyKind) || (!proxyKind && NOT_ALLOWED.test(String(message ?? '')));
const onceAllowed = (button) => (button ? 'Once it is allowed, press Try again in Settings, under Hearing.' : 'Once it is allowed, start CanUEven again.');
const AGAIN = 'CanUEven tries again in a few minutes or when you ask a spoken question.';
const NEVER = 'CanUEven never goes on without this check.';
/** What stopped the download, and what to do next. met: from speech-get.mjs. at: the server to name. */
function connectionProblem(met, { at, proxy, button, offline }) {
  // the large files come from more than one server under hf.co (two were seen within an hour), so one name would not do for long
  const { kind, code, handed, from } = met, allow = at.endsWith('.hf.co') ? '*.hf.co' : at, ask = `On a company computer, ask IT whether ${allow} is allowed.`;
  // sent on to a server that is not one of Hugging Face's: the one to allow is the one that sent it there
  if (from) return [`${from} sent the download on to ${at}, a server that CanUEven does not know, and the file did not come from there`, 'Probably this network put its own sign-in page or block page there. '
    + (isRefusal('', met.proxyKind) || kind === 'refused' ? `On a company computer, ask IT whether ${from} is allowed. ${onceAllowed(button)}`
      : `Open any website in your browser and sign in if it asks, and ${AGAIN} On a company computer, ask IT whether ${from} is allowed.`)];
  if (kind === 'refused') return [handed ? `huggingface.co hands the file on to ${at}, and there the download was refused (a company network may block it)` : 'the download was refused (a company network may block it)', `${ask} ${onceAllowed(button)}`];
  if (kind === 'page') return [`this network showed a web page instead of the file from ${at}, as a sign-in page or a block page does`, `Open any website in your browser and sign in if it asks, and ${AGAIN} ${ask}`];
  if (kind === 'busy') return [`${at} is too busy right now`, 'Leave CanUEven open: it tries again in a few minutes or when you ask a spoken question.'];
  if (kind === 'cut') return [`the download from ${at} broke off on the way`, `${AGAIN} If it breaks off every time: ${ask.replace('On', 'on')}`];
  if (kind === 'invalid') return [`the certificate shown for ${at} is not in order (out of date, for example, or made for another server)`, `Check that the date and time on this computer are right. On a company computer, ask IT. ${NEVER} ${AGAIN}`];
  if (kind === 'unknown') return [`the certificate shown for ${at} is not known to this computer's Node.js, the program that runs CanUEven`, 'Company networks that check encrypted connections often use a certificate of their own. '
    + (met.lookUp === 'late' ? `CanUEven is still looking among the certificates this computer trusts: on a company computer that can take some minutes. ${AGAIN} ${NEVER}`
      : met.lookUp ? `CanUEven also looked among the certificates this computer trusts, and it is not there: ask IT. Once this computer trusts it, start CanUEven again. ${NEVER}`
      : `This Node.js is too old to look among the certificates this computer trusts: install the LTS version from https://nodejs.org, then start CanUEven again. On a company computer, ask IT first. ${NEVER}`)];
  if (offline && !handed) return ['this computer is not connected to any network', `Connect to the internet, and ${AGAIN}`];
  const reason = handed ? `huggingface.co answered, but it hands the file on to ${at}, and that server could not be reached` : 'huggingface.co could not be reached from this computer';
  if (proxy) return [reason, `${PROXY} On a company computer, ask IT whether this computer may reach ${at} without the proxy. ${AGAIN}`];
  if (handed) return [reason, `The internet works here, so a company network or a security program probably blocks that server: ask IT to allow ${allow} as well. ${AGAIN}`];
  // these say nothing about whether there is any internet; with the others somebody did answer, and hung up
  return [reason, /^(?:ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|ENETDOWN|ETIMEDOUT|UND_ERR_(?:CONNECT|HEADERS)_TIMEOUT)$/.test(code)
    ? `Open any website in your browser. If none opens, connect to the internet. If others open, this network probably blocks huggingface.co: on a company computer, ask IT to allow it. ${AGAIN}`
    : `Something on the way ended the connection, probably this network or a security program: on a company computer, ask IT to allow huggingface.co. ${AGAIN}`];
}
/** One plain sentence, with what to do next, for a speech model that could not be downloaded.
 *  message: the speech library's own error, such as "fetch failed", which says nothing to a
 *  person. Anything not recognised is kept (on one line), so nothing is lost, unless it names a folder.
 *  button: Settings has "Try again" for this model. met: what stopped the connection, where one was stopped (speech-get.mjs).
 *  offline: this computer is on no network at all. */
export function speechModelProblem(message, model, { isDefault = false, mb = 77, proxy = false, proxyKind = '', button = false, met = null, offline = false } = {}) {
  const at = met?.handed ? met.server : 'huggingface.co', text = String(message ?? '');
  const full = /ENOSPC|EDQUOT/.test(text);
  if (!met?.from && proxyKind === 'sign-in') return `The proxy on this network asks for a name and a password before it lets CanUEven reach ${at}, so nothing was sent. CanUEven does not go around it: ask IT how this computer signs in there. ${onceAllowed(button)}`;
  if (!met?.from && proxyKind === 'no way') return `The proxy on this network answered, but no connection to ${at} came about through it. The proxy or this network may block that server: on a company computer, ask IT to allow it. ${AGAIN}`;
  if (!met?.from && proxyKind) return proxyWords(proxyKind, at) + (proxyKind === 'refused' ? ` ${onceAllowed(button)}` : '');
  const noWay = /fetch failed|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|socket hang up|CERT_|certificate/i.test(text);
  const refused = !noWay && /\b(?:EACCES|EPERM|EROFS)\b/.test(text);          // the folder, or a program that guards it; not a connection a firewall refused
  if (met) {
    const [reason, next] = connectionProblem(met, { at, proxy, button, offline });
    return `The speech model${isDefault ? ` (about ${mb} MB)` : ''} is downloaded once from huggingface.co, and that did not work: ${reason}. ${next} Typed questions on Try it still work.`;
  }
  const page = /\bweb page\b/.test(text);                                        // see isWebPage
  const no = isRefusal(text);
  const busy = /\((?:429|5\d\d)\)|\b(?:429|5\d\d) from the server|Internal server error|Bad gateway|Service unavailable|Gateway timeout|Request timeout/i.test(text);
  const [gone, goOn] = connectionProblem({ kind: 'gone', code: 'ENOTFOUND' }, { at, proxy, offline });
  const reason = full ? 'the disk is full'
    : page ? 'this network showed a web page instead, as a sign-in page or a block page does'
    : refused ? 'this computer did not let CanUEven save it in its folder'
    : no ? 'the download was refused (a company network may block it)'
      : /Could not locate file/.test(text) ? (isDefault ? 'the speech model was not found there' : `the speech model named in STT_MODEL (${model}) was not found there`)
        : busy ? 'huggingface.co is too busy right now'
        : noWay
          ? gone
          : withoutPaths(text).replace(/^\w*Error:\s*/, '').slice(0, 160).replace(/\.$/, '');
  const wrongName = !isDefault && /Could not locate file/.test(text) && !full;
  const next = full ? 'Free some space on the disk, and CanUEven tries again in a few minutes or when you ask a spoken question. '
    : refused ? 'Move the CanUEven folder into your own user folder (not Documents or Desktop), then start CanUEven again. On a company computer, ask IT whether a security tool stopped it. '
    : wrongName ? 'Check the name in STT_MODEL in bridge/.env, or remove that line to use the standard speech model, then start CanUEven again. '
      : page ? 'Open any website in your browser and sign in if it asks, and CanUEven tries again in a few minutes or when you ask a spoken question. On a company computer, ask IT whether huggingface.co is allowed. '
    : no ? `On a company computer, ask IT whether huggingface.co is allowed. ${onceAllowed(button)} `
    : busy ? 'Leave CanUEven open: it tries again in a few minutes or when you ask a spoken question. '
    : noWay ? `${goOn} `
      : `${AGAIN} On a company computer, ask IT whether huggingface.co is allowed. `;
  return `The speech model${isDefault ? ` (about ${mb} MB)` : ''} is downloaded once from huggingface.co, and that did not work: ${reason}. `
    + `${next}Typed questions on Try it still work.`;
}

// Deleting bridge/node_modules makes the start files fetch the parts again on the next start:
// they skip that step only while node_modules/.package-lock.json is there. That advice is for
// what a start leaves alone: a program file a security tool may have taken away, or an optional
// part that never arrived. Ordinary files that are damaged are repaired by a start (app/parts.mjs).
const FETCH_AGAIN = 'close CanUEven, delete the folder node_modules inside the bridge folder, and start CanUEven again '
  + 'while connected to the internet (this takes a few minutes).';
const START_AGAIN = 'close CanUEven and start it again while connected to the internet (this can take a few minutes).';

/** Is this error one that the next start repairs: a file of a part that is here, but cut short or gone? */
function nextStartRepairs(error) {
  const text = String(error?.message ?? '').split('\n')[0];
  if (/\.(node|dll|dylib|exe|so)\b/i.test(text)) return false;             // a program file
  if (error instanceof SyntaxError || error?.code === 'ERR_INVALID_PACKAGE_CONFIG') return true;
  return /Cannot find (module|package) '(\.|\/|[a-z]:|file:)/i.test(text);          // one file, by its place; a whole part goes by its name
}

const TRANSLATED = "Spoken questions can't be turned into text yet: this Mac has Apple silicon, but the Node.js that runs CanUEven is one for Intel chips. "
  + 'Typed questions on Try it still work. To put it right: install the LTS version of Node.js from https://nodejs.org, then ' + FETCH_AGAIN
  + ' If this message comes back: in Finder, select Terminal (Applications, Utilities), press Command-I, untick "Open using Rosetta" and start CanUEven again.';

/** What to tell a person when the built-in speech library could not be loaded. Its runtime
 *  ships no part for Intel Macs, so there the library installs but can never load, and
 *  fetching it again would not help. Elsewhere the part is missing, most likely because an
 *  optional download was skipped or blocked when CanUEven was set up, or damaged.
 *  translated: this Mac has an Apple chip, and only the Node.js is one for Intel chips (lmstudio.mjs, isTranslated). */
export function speechPartMessage(error, platform = process.platform, arch = process.arch, translated = false) {
  if (platform === 'darwin' && arch === 'x64') {
    if (translated) return TRANSLATED;
    return "Spoken questions can't be turned into text on a Mac with an Intel chip: the speech part CanUEven uses "
      + 'works only on Macs with Apple silicon. Typed questions on Try it still work.';
  }
  if (nextStartRepairs(error)) return `The speech-to-text part of CanUEven is damaged. Typed questions on Try it still work. To repair it: ${START_AGAIN}`;
  return 'The speech-to-text part of CanUEven is missing; its download may have been blocked when CanUEven was set up. '
    + `Typed questions on Try it still work. To fetch it again: ${FETCH_AGAIN} On a company computer, ask IT if it is blocked again.`;
}

/** What to tell a person when the part for Claude (Anthropic's software) could not be loaded. */
export function claudePartMessage(error) {
  if (nextStartRepairs(error)) return `The part CanUEven needs to talk to Claude is damaged. Choose another model service in Settings, or repair it: ${START_AGAIN}`;
  return 'The part CanUEven needs to talk to Claude is missing; its download may have been blocked when CanUEven was set up. '
    + `Choose another model service in Settings, or fetch it again: ${FETCH_AGAIN}`;
}

/** One plain sentence for a file CanUEven could not save in its folder: a full disk, a folder
 *  this computer user may not write to, or a folder name that is taken by a file. What is not
 *  about a file keeps its own message. */
export function plainSaveError(e, folder) {
  if (e?.code === 'ENOSPC') return 'The disk is full. Free some space, then try again.';
  if (e?.code === 'EDQUOT') return 'There is no more room for your files on this computer. Free some space, then try again.';
  if (e?.code === 'EBUSY') return 'Another program is using the file. Close it or wait a moment, then try again.';
  if (['EACCES', 'EPERM', 'EROFS'].includes(e?.code)) {
    return `This computer did not let CanUEven save in its folder (${folder}). Move the CanUEven folder into your own user folder (not Documents or Desktop).`;
  }
  if (['EEXIST', 'ENOTDIR'].includes(e?.code)) {
    return `CanUEven cannot use ${folder} as its folder, because a file is in the way. Move or rename that file, then start CanUEven again.`;
  }
  if (e?.syscall && e.code) return `The file could not be saved (${e.code}). Try again. If it happens again, restart this computer.`;
  return e?.message;
}

/** One plain sentence for a speech-to-text server (STT_URL) that could not be asked.
 *  e: what fetch threw. A server that is up but slow ends in a TimeoutError, which is not the
 *  same as one that cannot be reached at all. */
export function sttServerError(e, url) {
  return e?.name === 'TimeoutError'
    ? 'The speech-to-text server took more than a minute. Try a shorter question or a smaller speech model.'
    : `Can't reach the speech-to-text server at ${url}.`;
}

/** One plain sentence for a speech-to-text command (STT_CMD) that did not give a transcript.
 *  e: the error from execFile. Its own message holds the whole command line, with the path of
 *  the recording, so it is never shown. */
export function sttCommandError(e) {
  if (e?.code === 'ENOENT') return 'The speech-to-text command in STT_CMD was not found on this computer. Check STT_CMD in bridge/.env.';
  if (e?.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') return 'The speech-to-text command printed far more than a transcript. Check that STT_CMD prints only the text it heard.';
  if (e?.killed) return 'The speech-to-text command took longer than a minute.';
  if (typeof e?.code === 'number') return `The speech-to-text command failed (exit code ${e.code}).`;
  if (e?.signal) return 'The speech-to-text command stopped before it finished.';
  return 'The speech-to-text command in STT_CMD could not be started. Check STT_CMD in bridge/.env.';
}

/** Windows starts a .bat or .cmd file only through its command window, which a program
 *  started without a shell cannot do (and a shell is not used, so nothing in the command
 *  line is ever run as a command of its own). */
export const isBatchFile = (program, platform = process.platform) => platform === 'win32' && /\.(bat|cmd)$/i.test(String(program ?? '').trim());

/** Remembers, in memory only, a download that failed, so it is not tried again on every
 *  status check (the screens ask every few seconds; on a company network each try can be
 *  recorded as a blocked download). blocked(name) gives the remembered error until waitMs
 *  has passed, then null; one that is marked refused (a network that said no) for good, until clear().
 *  last(name) gives it also after the wait, as long as nothing has worked since. */
export function retryLater({ waitMs, now = Date.now, again = null }) {
  const failures = new Map();              // name -> { error, until, times, timer }
  return {
    failed(name, error) {
      const was = failures.get(name), times = (was?.times ?? 0) + 1;
      clearTimeout(was?.timer);
      const timer = again && !error.refused && !error.notOpened ? setTimeout(again, Math.min(waitMs * 2 ** (times - 1), Math.max(waitMs, 3600000)) + 1000, name) : null;
      timer?.unref?.();
      failures.set(name, { error, until: now() + waitMs, times, timer });
    },
    blocked(name) {
      const f = failures.get(name);
      if (f?.error.refused || (f && now() < f.until && f.until - now() <= waitMs)) return f.error;    // further off: the clock was set back
      return null;
    },
    last: (name) => failures.get(name)?.error ?? null,
    clear(name) { clearTimeout(failures.get(name)?.timer); failures.delete(name); },
  };
}

/** Runs the tasks given to it one at a time, in the order they came. The value the queue
 *  waits on holds nothing, so a finished question, answer or transcript is not kept in
 *  memory after it has been handed to its caller. */
export function oneAtATime() {
  let tail = Promise.resolve();
  return (fn) => {
    const run = tail.then(fn);
    tail = run.then(() => {}, () => {});
    return run;
  };
}

/** The size of the smallest model Home offers to download (lmstudio.mjs, SUGGESTIONS), in bytes. */
const SMALLEST_OFFERED = 4.4e9;

/** Choose which model to ask.
 *  native: the body of LM Studio's GET /api/v1/models (or null if unavailable)
 *  openai: the body of GET /v1/models (or null)
 *  wanted: the model chosen in the settings (LLM_MODEL), if any
 *  memory: this computer's memory in bytes, if known. With nothing chosen and nothing loaded,
 *          a model that cannot fit in it is passed over.
 *  tooBig in the answer: nothing is chosen or loaded, and none of the models fits in this memory.
 *  Returns { id, loaded, note } or throws with a message a person can act on, also when LM
 *  Studio no longer has the model chosen in the settings (code "model gone"). */
export function pickModel({ native, openai, wanted, memory = 0 }) {
  const models = native?.models;
  if (Array.isArray(models)) {
    const llms = models.filter((m) => m.type === 'llm');
    if (wanted) {                                                        // with no chat model at all, what to do is below
      // By its key, the id it is loaded under, or one of its variants ("key@q4_k_m").
      const base = wanted.includes('@') ? wanted.slice(0, wanted.lastIndexOf('@')) : null;
      const m = llms.find((x) => x.key === wanted || x.loaded_instances?.some((i) => i.id === wanted)
        || x.key === base || (Array.isArray(x.variants) && x.variants.includes(wanted)));
      // Deleted or renamed in LM Studio since it was chosen: say so now, rather than have every
      // question fail with LM Studio's own words.
      if (!m && llms.length) { const name = shortName(wanted); throw Object.assign(new Error(`LM Studio no longer has ${name}. Choose another model on CanUEven's Home screen on the computer.`), { code: 'model gone', model: name }); }
      if (m) return m.loaded_instances?.length ? { id: wanted, loaded: true, note: 'chosen in the settings; loaded in LM Studio' }
        : { id: wanted, loaded: false, note: 'chosen in the settings; not loaded yet, LM Studio will load it on first use, which can be slow' };
    }
    const loaded = llms.find((m) => m.loaded_instances?.length);
    if (loaded) return { id: loaded.loaded_instances[0].id || loaded.key, loaded: true, note: 'loaded in LM Studio' };
    if (llms.length) {
      const fits = llms.find((m) => fitsMemory(m.size_bytes, memory));
      const first = fits ?? llms.reduce((a, b) => ((b.size_bytes || Infinity) < (a.size_bytes || Infinity) ? b : a));   // none fits: the smallest
      return { id: first.key, loaded: false, note: 'not loaded yet; LM Studio will load it on first use, which can be slow', ...(fits ? {} : { tooBig: true }) };
    }
    // no model that CanUEven could offer would fit either: say what works instead
    const none = !fitsMemory(SMALLEST_OFFERED, memory);
    throw Object.assign(new Error(none ? 'This computer has too little memory to run a model itself. You can use ChatGPT or Claude with your own key: choose it in Settings.'
      : 'LM Studio has no chat model yet. Home offers to download one; any chat model from LM Studio works too.'), { code: 'no model' });
  }
  if (wanted) return { id: wanted, loaded: null, note: 'chosen in the settings' };
  // Plain OpenAI-compatible server: the list has no type, so skip names that look like embedding models.
  const ids = (openai?.data ?? []).map((m) => m.id).filter(Boolean);
  const chat = ids.filter((id) => !/embed|bge-|e5-|gte-|rerank/i.test(id));
  if (chat.length) return { id: chat[0], loaded: null, note: 'first chat model the server lists' };
  throw new Error('The model server lists no chat model. Load one in LM Studio.');
}

/** The chat models LM Studio has, for the settings: [{ id, name, loaded, gb, tooBig }]. gb: its size, where LM Studio says it.
 *  memory: this computer's, where the models run here. tooBig: it may not fit in that. */
export function chatModels(native, memory = 0) {
  return (native?.models ?? []).filter((m) => m.type === 'llm').map((m) => {
    const loaded = Boolean(m.loaded_instances?.length);
    return { id: m.key, name: m.display_name || m.key, loaded, ...(m.size_bytes > 0 ? { gb: Math.max(0.1, Math.round(m.size_bytes / 1e8) / 10) } : {}), ...(!loaded && !fitsMemory(m.size_bytes, memory) ? { tooBig: true } : {}) };
  });
}

/** A model's name where there is little room, on the glasses above all: 32 characters. One that is known by its id only
 *  goes without the maker in front. */
export const shortName = (name) => { const n = String(name).replace(/[\p{C}\s]+/gu, ' ').trim().replace(/^.*\/(?=[^/])/, ''); return [...n].length > 32 ? `${[...n].slice(0, 31).join('').trim()}…` : n; };

/** A computer with no room for even the smallest model that is offered. */
export const tooSmallForAModel = (memory) => !fitsMemory(SMALLEST_OFFERED, memory);

/** Can a model of this size be loaded on a computer with this much memory? Unknown sizes count
 *  as fitting. A model takes about its file size, and the computer needs the rest for itself. */
export const fitsMemory = (sizeBytes, memory) => !(sizeBytes > 0 && memory > 0) || sizeBytes <= memory * 0.8;

/** What LM Studio's own list says about one model, by its key or by the id it is loaded under.
 *  context: the room it is loaded with, in tokens (0 when it is not loaded). */
export function modelFacts(native, id) {
  const m = (native?.models ?? []).find((x) => x.type === 'llm' && (x.key === id || x.loaded_instances?.some((i) => i.id === id)));
  if (!m) return null;
  const instance = m.loaded_instances?.find((i) => i.id === id) ?? m.loaded_instances?.[0] ?? null;
  return {
    key: m.key, name: m.display_name || m.key, sizeBytes: Number(m.size_bytes) || 0,
    instance: instance?.id || '', context: Number(instance?.config?.context_length) || 0, maxContext: Number(m.max_context_length) || 0,
    canThink: Boolean(m.capabilities?.reasoning),
    // The reasoning_effort that asks this model to think least, or '' when it cannot be asked:
    // some models can only think less ('low'), some always think, and an option a model does
    // not list could fail the question. An LM Studio that lists no options is asked as before.
    quickEffort: quickEffort(m.capabilities?.reasoning),
  };
}

function quickEffort(r) {
  if (!r) return '';
  if (!Array.isArray(r.allowed_options)) return 'none';
  return r.allowed_options.includes('off') ? 'none' : r.allowed_options.includes('low') ? 'low' : '';
}

/** The context lengths to try when CanUEven has LM Studio load a model: the wanted one (never
 *  more than the model allows), then half of that in case the computer has no room for it, and
 *  last 0, which leaves it to LM Studio's own setting. */
export function contextsToTry(max, wanted) {
  if (!(wanted > 0)) return [0];
  const top = max > 0 ? Math.min(wanted, max) : wanted;
  return [...new Set([top, Math.min(top, 8192)]), 0];
}

/** Separate a model's thinking from its answer.
 *  Reasoning models put their thinking in <think> tags inside the content, or in a
 *  separate field (LM Studio: reasoning_content). Works on a finished reply and on a
 *  reply that is still arriving (partial: true), where a tag may be cut in half.
 *  tidy: false gives the answer back exactly as the model wrote it, only trimmed: in the code
 *  of an app a backtick, a '#' at a line start, '**' or a blank line is part of the program. */
export function splitReply(content, reasoning = '', { partial = false, tidy = true } = {}) {
  let text = String(content ?? ''), thinking = String(reasoning ?? '');
  const think = (t) => { thinking += (thinking && t ? '\n' : '') + t; };
  text = text.replace(/<think>([\s\S]*?)<\/think>/gi, (_, t) => { think(t); return ''; });
  const closed = text.match(/^([\s\S]*)<\/think>/i);    // closing tag only: thinking started before the content
  if (closed) { think(closed[1]); text = text.slice(closed[0].length); }
  const open = text.search(/<think>/i);                 // opening tag only: still thinking, or ran out of tokens
  if (open !== -1) { think(text.slice(open + 7)); text = text.slice(0, open); }
  if (partial) { text = text.replace(/<\/?[a-z]{0,5}$/i, ''); thinking = thinking.replace(/<\/?[a-z]{0,5}$/i, ''); }
  if (!tidy) return { thinking: thinking.trim(), answer: text.trim() };
  text = tidyForGlasses(text).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return { thinking: thinking.trim(), answer: text };
}

/** A text counts as Chinese when it has no Japanese kana or Korean letters and at least as many
 *  Chinese characters as English words. One Chinese word in an English question does not count.
 *  The dot between parts of a foreign name (・) is left out of the kana: Chinese uses it too. */
export function isChinese(text) {
  const t = String(text ?? '');
  if (/[\u3040-\u30fa\u30fc-\u30ff\u31f0-\u31ff\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/.test(t)) return false;
  const han = (t.match(/[\u3400-\u9fff]/g) || []).length;
  if (han === 0) return false;
  return han >= (t.match(/[A-Za-z]+/g) || []).length;
}

/** Take out the markdown and formula markup models write although the glasses show plain text
 *  only: small models and Work IQ answers use it whatever the instruction says. Careful rather
 *  than thorough, so real text survives: '2*3*4', '$5', snake_case and __init__ stay as they are,
 *  and '- ' lists are left alone. Running it twice gives the same text as running it once (a
 *  Work IQ look-up answer is tidied, then tidied again as the reply). */
export function tidyForGlasses(text) {
  // Taking one mark out can uncover another ('#> x', '*`a`*'), so tidy until nothing changes.
  let now = String(text ?? '');
  for (let i = 0; i < 8; i++) { const next = tidyOnce(now); if (next === now) break; now = next; }
  return now;
}

function tidyOnce(text) {
  // Line breaks, fences, backticks and line-start marks go first, so what they uncover is seen.
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/^[ \t]*```[\w+#.-]*[ \t]*\r?$\n?/gm, '')                    // code fence lines, language tag too
    .replace(/`/g, '')
    .replace(/^[ \t]*(?:>(?:[ \t]+|$))+/gm, '')                            // quote marks
    .replace(/^#+\s*/gm, '')                                               // headings
    .replace(/^[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*\r?$\n?/gm, '')           // dividing lines
    .replace(/^\|?[ \t:]*---[-| \t:]*\r?$\n?/gm, '')                        // the line under a table's headings
    // links and pictures: their words, not the address. Only where the round brackets hold an
    // address: [2+3](4+5) and f[x](y) are sums, and taken for a link they would lose a factor.
    .replace(/!?\[([^[\]\n]*)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (all, words, address) => (LINK_ADDRESS.test(address) ? words : all))
    .replace(/\*\*\*([^*\n]+)\*\*\*/g, '$1')
    // bold, also across one line break. Two stars after a letter, a digit or a bracket, or before a space, are a power: 2**8
    .replace(/(?<![\w)\]])\*\*(?=\S)((?:[^*\n]|\*(?!\*))+(?:\n(?:[^*\n]|\*(?!\*))+)?)\*\*(?!(?<=[\w)\]]\*\*)[\w(])/g, '$1')
    // *italic* only where the stars hug a word at both ends, so '2*3*4' and '* item' stay
    .replace(/(^|[\s(])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?=[\s).,;:!?]|$)/gm, '$1$2')
    .replace(/~~([^~\n]+)~~/g, '$1')
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row) => row.split('|').map((c) => c.trim()).filter(Boolean).join(', '))
    // No formula rule, from here on, touches a Windows drive path (C:\photos\left.jpg,
    // C:\pi\notes, C:\Music\[Live]) or network path (\\srv\share\text{a}, \\srv\C$\pi), from its
    // start up to the first space: a path and a formula cannot be told apart by the backslash
    // itself, so these are found first and left as they are (windowsPaths, below, says which
    // count). A path with a space in a folder name is only looked after up to that space.
    .replace(/(?<!\\)\\[()[\]]/g, besidePaths(() => ''))                   // formula marks \( \) \[ \]
    .replace(DOLLAR_FORMULA, besidePaths((_, formula) => formula))         // $...$ only around a formula, not prices
    // The wrappers around words and brackets go before fractions, so \frac{\text{km}}{\text{h}}
    // has plain parts.
    // - a small space (\, \; \: \! and backslash-space) right before one of the formula
    //   commands tidied here (\text{, \frac{, \times, \pi and the like), as in 5\,\text{m}.
    //   Several in a row give one space; \! alone gives none. A path can have a backslash
    //   before a space, a semicolon or a '!' (C:\Temp\ and, C:\bin\;C:\tools, C:\Games\!2024,
    //   or Taxes\ 2024 typed for a Mac terminal), so these are left alone before anything else.
    // - \, and \: also right before a digit, as in 5\,000: a folder name hardly ever starts
    //   with a comma, and Windows does not allow a colon in one.
    //   A run of them starts only after something that is not a space or one of them, so a long
    //   run of spaces is looked at once, not again from every space.
    .replace(/(?<![ \t\\]|\\[,;: !])(?:[ \t]*\\[,;: !])+[ \t]*(?=\\(?:(?:text|textbf|textit|mathrm|mathbf|mathit|operatorname|frac|sqrt)\{|(?:times|cdot|pi|approx|leq?|geq?)(?![a-zA-Z])))/g,
      besidePaths((m) => (/\\[,;: ]/.test(m) ? ' ' : '')))
    .replace(/(?<![ \t\\]|\\[,:])(?:[ \t]*\\[,:])+[ \t]*(?=\d)/g, besidePaths(() => ' '))
    // - \left and \right only in a pair on one line, each right before a bracket or a dot:
    //   a folder named left(copy) has no \right) after it. The innermost pair goes first. Not
    //   with a bar: |x| alone on a line would then be taken for a table row and lose its bars.
    //   A dot counts only with no letter, digit or _ after it: left.jpg is a file's name.
    .replace(/(?<!\\)\\left([()[\]]|\.(?!\w))((?:(?!\\(?:left|right)(?:[()[\]]|\.(?!\w)))[^\n])*?)\\right([()[\]]|\.(?!\w))/g,
      besidePaths((_, open, inside, close) => `${open === '.' ? '' : open}${inside}${close === '.' ? '' : close}`))
    // - a word wrapper only with an opening brace right after its name, and nothing in braces
    //   inside: \text{speed} is speed, but \text{a{b}} is left as it is. Not with a bar inside
    //   either: \text{|x|} alone on a line would be taken for a table row and lose its bars.
    .replace(/(?<!\\)\\(?:text|textbf|textit|mathrm|mathbf|mathit|operatorname)\{([^{}|\n]*)\}/g, besidePaths((_, words) => words))
    .replace(/(?<!\\)\\frac\{([^{}]*)\}\{([^{}]*)\}/g, besidePaths(plainFraction))
    .replace(/(?<!\\)\\sqrt\{([^{}]*)\}/g, besidePaths((_, inside) => `sqrt(${inside})`))
    // \times is shown as the letter x, so it gets a space on each side: 2\times3 is 2 x 3, not
    // 2x3, and a\times b is not the name 'ax b'. None at the start or end of a line. The spaces
    // before it are taken as a whole run from where the run begins, or not at all: looked for
    // from every space of a long run, this took seconds on the kind of line a model stuck in a
    // loop writes.
    .replace(/(?:(?<![ \t])[ \t]+)?(?<!\\)\\times(?![a-zA-Z])[ \t]*/g, besidePaths((m, offset, all) =>
      `${offset === 0 || all[offset - 1] === '\n' ? '' : ' '}x${/^(?:\r?\n|$)/.test(all.slice(offset + m.length)) ? '' : ' '}`))
    // a folder can be called pi, ge, le or times too: D:\ge\reports is not D:>=\reports
    .replace(/(?<!\\)\\(cdot|pi|approx|leq?|geq?)(?![a-zA-Z])/g,
      besidePaths((_, c) => ({ cdot: '*', pi: 'pi', approx: '~=', le: '<=', leq: '<=', ge: '>=', geq: '>=' })[c]));
}

// What a link or a picture points to: a web or mail address, a place on the page, or a file. It
// starts like one (https://, mailto:, msteams:, www., /, ./, ../, #, C:\, \\server, localhost,
// 192.168.1.5) or has a file or site ending in it (cat.png, example.com/page). A sum in round
// brackets has neither. Without // only the kinds named here count, the ones a phone, a mail
// program or Microsoft 365 opens: any word and a colon would take the ratio in [k](a:b) for an
// address. A folder with no ending (docs/readme) reads like a/b and a name with a port
// (nas:8080) like 3:4, so a link to one of those is left as it was written.
const LINK_ADDRESS = /^(?:[a-z][a-z0-9+.-]*:\/\/|(?:mailto|tel|sms|sip|callto|skype|msteams|onenote|outlook|ms-[a-z-]+|file):|data:[\w.+-]+\/[\w.+-]+[;,]|www\.|\.{0,2}\/|#|[a-z]:[\\/]|\\\\|(?:localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?(?:[/?#]|$))|\.[a-z][a-z0-9]+(?:[/?#]|$)/i;

// A formula between dollar signs, $...$ or $$...$$ on one line. It has a backslash command in
// it, so that prices ($5 and $6) are not taken for one.
const DOLLAR_FORMULA = /\$\$?(?=[^\s$])((?:[^$\n\\]|\\(?![a-zA-Z]))*\\[a-zA-Z][^$\n]*?)(?<=[^\s$])\$\$?/g;
const DOLLAR_FORMULA_HERE = new RegExp(DOLLAR_FORMULA.source, 'y');

// What windowsPaths reads a text for: a Windows drive path (C:\...) or network path
// (\\server\...) up to the first space, the mark that opens a formula (\( or \[), or a dollar
// sign that could open one.
const PATH_OR_FORMULA = /(?<![\w\\])(?:[A-Za-z]:|\\\\[^\\\s]+)(?:\\[^\\\s]*)+|(?<!\\)\\([([])|\$\$?(?=[^\s$])/g;
const FORMULA_MARK = { '(': /(?<!\\)\\\(/g, ')': /(?<!\\)\\\)/g, '[': /(?<!\\)\\\[/g, ']': /(?<!\\)\\\]/g };
const NETWORK_PATH = /(?<![\w\\])\\\\[^\\\s]+\\/;
// Where a drive path starts, and the same right after the first sign of a $...$ span.
const DRIVE_PATH = /(?<![\w\\])[A-Za-z]:\\/;
const DRIVE_PATH_FIRST = /^\$\$?[A-Za-z]:\\/;

// The Windows paths in a text, found from left to right in one pass. Whichever starts first
// is taken whole:
// - a path, up to its first space: the bracket in C:\Music\[Live] opens no formula, and
//   x:\(a+b\) is read as a path too;
// - a formula between its two marks on one line, \( \), \[ \] or $ $: the f:\mathbb{R} in
//   \(f:\mathbb{R}\to\mathbb{R}\) is no drive, and the closing mark no part of a path.
// An opening mark has its closing mark only when no other opening mark of its kind comes
// first: in '\(a+b is in C:\scans\(1).pdf, and \(c\)' the first mark has none, and the path is
// kept. Two dollar signs are not read as a formula where the second belongs to a path: with a
// network path between them ($5 for \\srv\C$), or with a letter, a digit, a _ or a backslash
// right after the second ($C:\Users\$Recycle.Bin). Nor with a drive path between them, as in
// '$5, see C:\Tools\price.txt, or 50 US$': those are two prices around a file, in Chinese
// often with no space anywhere on the line, and read as a formula both would lose their
// dollar signs. The one exception is a letter and a colon right after the first sign, as in
// $f:\mathbb{R}$, unless that sign ends a price (5$C:\Temp\a.log). So '$g\circ f:\mathbb{R}$'
// is left as it was written, dollar signs included. The second sign of two that are no
// formula is not read as the first of a new pair: the dollar rule reads the same two as one
// match and goes on after it, so it does not do that either.
function windowsPaths(text) {
  const paths = [], seen = { '(': -1, ')': -1, '[': -1, ']': -1, '\n': -1 };
  // Where the line ends, or where the next formula mark of one kind stands, at or after
  // `from`. What was found is remembered until the reading has passed it, so that a long line
  // of marks is not read again from each of them.
  const next = (what, from) => {
    if (seen[what] < from) {
      let at;
      if (what === '\n') at = text.indexOf('\n', from);
      else { FORMULA_MARK[what].lastIndex = from; at = FORMULA_MARK[what].exec(text)?.index ?? -1; }
      seen[what] = at === -1 ? Infinity : at;
    }
    return seen[what];
  };
  let closed = 0;                                                          // where a $...$ span that is no formula ends
  PATH_OR_FORMULA.lastIndex = 0;
  for (let m; (m = PATH_OR_FORMULA.exec(text));) {
    const from = m.index + m[0].length;
    if (m[1]) {                                                            // \( or \[
      const end = next(m[1] === '(' ? ')' : ']', from);
      if (end < next('\n', from) && end < next(m[1], from)) PATH_OR_FORMULA.lastIndex = end + 2;
    } else if (m[0][0] === '$') {
      if (m.index < closed) continue;                                      // its closing sign opens no span of its own
      DOLLAR_FORMULA_HERE.lastIndex = m.index;
      const formula = DOLLAR_FORMULA_HERE.exec(text)?.[0];
      if (!formula) continue;
      const end = m.index + formula.length;
      const opens = DRIVE_PATH_FIRST.test(formula) && !/\w/.test(text[m.index - 1] ?? '');
      if (!/[\w\\]/.test(text[end] ?? '') && !NETWORK_PATH.test(formula) && (opens || !DRIVE_PATH.test(formula))) PATH_OR_FORMULA.lastIndex = end;
      else closed = end;
    } else paths.push(m);
  }
  return paths;
}

// A replace callback that leaves a match alone where it touches such a path. A new one is made
// for each replace, so the paths are looked for once, in the text that replace works on, and
// only when the rule found something at all.
function besidePaths(tidy) {
  let paths, i = 0;
  return (...args) => {
    const match = args[0], at = args[args.length - 2], text = args[args.length - 1];
    paths ??= windowsPaths(text);
    while (i < paths.length && paths[i].index + paths[i][0].length <= at) i++;
    return i < paths.length && paths[i].index < at + match.length ? match : tidy(...args);
  };
}

// \frac{a}{b} written as a/b, without changing its value: once the fraction bar is gone,
// \frac{6}{2+1} must read 6/(2+1), not 6/2+1. A part gets brackets unless it cannot be misread:
// - a top part can stay bare when it is one number or name, a number times a name, with a
//   minus in front or a simple power after (1/2, -1/2, 3.5/2, 2x/3, x^2/y, \pi/2), or one whole
//   bracket such as sqrt(2)/2. A sum, a difference, another fraction or a space gets brackets:
//   (2+4)/2, (a/b)/c, (2 x 3)/4.
// - a bottom part can stay bare only when it is one number, one letter or one named symbol
//   (1/2, x/y, 1/\pi), or one whole bracket with at most a function name in front (1/sqrt(2));
//   everything else gets brackets: 1/(2x), a/(b/c), 1/(x^2), 1/(n(n+1)).
// - dy/dx, d/dx and du/dt stay bare: the one case where two letters below are not bracketed,
//   because that is how everybody writes a rate of change and nobody reads it as d times x.
//   Only d alone or with one letter over d with one letter; d^2y/dx^2 keeps its brackets.
// A fraction right after a division sign (/, ÷ or \div) is divided by as a whole: 3/\frac{1}{2}
// is 3/(1/2), since 3/1/2 reads from left to right as 1.5, not 6. Before a division, a times
// sign, a plus or a minus a bare fraction needs nothing: reading from left to right already
// takes 1/2/3 as (1/2)/3 and 1/2 x 3 as (1/2) x 3, and a plus or a minus comes after both.
// A fraction inside another comes out first (its braces stop the outer one matching), so the
// outer one then sees a part with a slash and brackets it. A part that still holds braces
// (\frac{x^{2}}{y}) is not matched and stays as it is.
const fracTop = /^-?(?=[\d\\a-zA-Z])(?:\d+(?:\.\d+)?)?(?:[a-zA-Z]+|\\[a-zA-Z]+)?(?:\^(?:\d+|[a-zA-Z]))?$/;
const fracBottom = /^(?:\d+(?:\.\d+)?|[a-zA-Z]|\\[a-zA-Z]+)$/;

/** True when the whole text is one bracket, perhaps with a name in front: sqrt(2), (a+b), but not
 *  (a)(b). With functionsOnly, the name must be a function's (sqrt(2), not n(n+1)): under the bar,
 *  1/n(n+1) would read as (1/n)(n+1). */
function oneBracket(text, functionsOnly = false) {
  const open = (functionsOnly ? /^(?:sqrt|sin|cos|tan|log|ln|exp)?\(/ : /^-?[a-zA-Z]*\(/).exec(text);
  if (!open) return false;
  let depth = 0;
  for (let i = open[0].length - 1; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return i === text.length - 1;
  }
  return false;
}

function plainFraction(whole, top, bottom, offset, text) {
  top = top.trim(); bottom = bottom.trim();
  const rateOfChange = /^d[a-zA-Z]?$/.test(top) && /^d[a-zA-Z]$/.test(bottom);
  const fraction = `${fracTop.test(top) || oneBracket(top) ? top : `(${top})`}/${
    rateOfChange || fracBottom.test(bottom) || oneBracket(bottom, true) ? bottom : `(${bottom})`}`;
  // (looked for only in the few characters before the fraction and the blanks between: a search
  // through everything before it, for every fraction, took seconds on a long run of fractions)
  let before = offset;
  while (before > 0 && /\s/.test(text[before - 1])) before--;
  if (/(?:[/÷]|(?<!\\)\\div)$/.test(text.slice(Math.max(0, before - 5), before))) return `(${fraction})`;
  // What stands right next to it would otherwise be glued on: 2\frac{1}{2} is not 21/2, and
  // \frac{1}{2}x is not 1/2x. Braces around it are only grouping, and \cdot and the like
  // already stand between.
  const end = offset + whole.length;
  const touchesBefore = /[\w)\]}^]/.test(text[offset - 1] ?? '') &&
    !/\\(?:times|cdot|approx|leq?|geq?)$/.test(text.slice(Math.max(0, offset - 8), offset));
  const touchesAfter = /[\w([{^]/.test(text[end] ?? '') || /^\\(?:frac|sqrt|pi)(?![a-zA-Z])/.test(text.slice(end, end + 6));
  if (!touchesBefore && !touchesAfter) return fraction;
  // A whole number right before a number over a number is a mixed number: 2 1/2. Not when the
  // digits belong to something else: a power (10^2), a decimal (1.5) or another fraction.
  let start = offset;
  while (/\d/.test(text[start - 1] ?? '')) start--;
  if (start < offset && !/[\w.^/]/.test(text[start - 1] ?? '') && /^\d+$/.test(top) && /^\d+$/.test(bottom)) {
    return ` ${fraction}${touchesAfter ? ' ' : ''}`;
  }
  return `(${fraction})`;
}

/** A note for the end of a question in Chinese, sent to the model only (never shown or kept).
 *  The general rule in the instruction ("answer in the language of the question") is not enough
 *  for small models once a conversation has run in English: Gemma 3 1B answered Mandarin
 *  questions in English, and a note in the instruction did not change that; this note did.
 *  The other direction needed nothing, so an English or Japanese question that only names a
 *  Chinese word gets no note (see isChinese). script: 'simplified' or 'traditional'. */
export function languageNote(question, script = 'simplified') {
  if (!isChinese(question)) return '';
  return script === 'traditional' ? '（請用繁體中文回答）' : '（请用中文回答）';
}

/** The date and time for the model, when a question is about now ("what day is tomorrow", "今年"): it
 *  has no clock and makes a date up. '' for other questions. For the model only: not shown, not kept.
 *  zone: the phone's time zone, used only when this computer knows it; it is not named to the model. */
export function nowNote(question, now = Date.now(), zone = '', script = 'simplified') {
  const q = String(question ?? '');
  if (!/\b(?:today|tonight|tomorrow|yesterday|now|this (?:week|month|year|morning|evening|weekend|season)|(?:next|last) (?:week|month|year)|until|ago|how old|what (?:year|day|date|month|time)|upcoming|currently|current|latest|till|the time(?: please)?$|tell me the time|how long have i (?:got|left))\b|今天|今晚|明天|昨天|后天|後天|前天|现在|現在|目前|这周|這週|本周|本週|下周|下週|上周|上週|这个月|這個月|今年|明年|去年|还有多久|還有多久|几岁|幾歲|多大了/i.test(q)) return '';
  const zh = isChinese(q), show = (timeZone) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'long', day: 'numeric', month: zh ? 'numeric' : 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
    if (!zh) return ` (Now it is ${p.weekday} ${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}.)`;
    const day = '日一二三四五六'[['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(p.weekday)];
    return script === 'traditional' ? `（現在是${p.year}年${p.month}月${p.day}日星期${day} ${p.hour}:${p.minute}。）` : `（现在是${p.year}年${p.month}月${p.day}日星期${day} ${p.hour}:${p.minute}。）`;
  };
  try { return show(zone || undefined); } catch { return show(undefined); }
}

const replyParts = (message) => splitReply(message?.content, message?.reasoning_content || message?.reasoning);

/** True when a chat-completion message holds no answer, only thinking or nothing at all.
 *  cleanReply then shows a note instead, and that note must not go back to the model as
 *  something it said. */
export function noAnswer(message) {
  return !replyParts(message).answer;
}

// Shown in place of an answer that did not come. They name what the wearer can change in
// Settings on the computer, and come in Chinese when the question was asked in Chinese.
// "Thinking" is named only where switching it off would have the model think less (see cleanReply);
// otherwise the only thing that helps is another model.
const NO_ANSWER = {
  english: {
    thought: '(The model used all its room for thinking and gave no answer. On the computer, in Settings, set "Thinking" to "Off", or choose another model.)',
    thoughtModel: '(The model used all its room for thinking and gave no answer. On the computer, in Settings, choose another model.)',
    empty: '(The model gave no answer. Ask again.)',
    emptyFrom: "({m} gave no answer. Ask again, or choose another model on CanUEven's Home screen on the computer.)",
  },
  simplified: {
    thought: '（模型把篇幅都用在思考上，没有给出回答。请在电脑上的“设置”里把“思考”设为“关”，或换一个模型。）',
    thoughtModel: '（模型把篇幅都用在思考上，没有给出回答。请在电脑上的“设置”里换一个模型。）',
    empty: '（模型没有回答，请再问一次。）',
    emptyFrom: '（{m} 没有回答。请再问一次，或者在电脑上 CanUEven 的“主页”换一个模型。）',
  },
  traditional: {
    thought: '（模型把篇幅都用在思考上，沒有給出回答。請在電腦上的「設定」裡把「思考」設為「關」，或換一個模型。）',
    thoughtModel: '（模型把篇幅都用在思考上，沒有給出回答。請在電腦上的「設定」裡換一個模型。）',
    empty: '（模型沒有回答，請再問一次。）',
    emptyFrom: '（{m} 沒有回答。請再問一次，或者在電腦上 CanUEven 的「主頁」換一個模型。）',
  },
};

/** Turn a chat-completion message into the text to show: the answer without the thinking.
 *  question and script ('simplified' or 'traditional') choose the language of the note shown
 *  when no answer came. lessHelps: "Thinking" in Settings made the model think, and switching it off
 *  would have this model think less. Not so for a cloud service, Work IQ, a model that always
 *  thinks, or when it is off already. model: the name of a local model, which can be changed on Home. */
export function cleanReply(message, { question = '', script = 'simplified', lessHelps = false, model = '' } = {}) {
  const { answer, thinking } = replyParts(message);
  if (answer) return answer;
  const notes = NO_ANSWER[isChinese(question) ? (script === 'traditional' ? 'traditional' : 'simplified') : 'english'];
  if (!thinking) return model ? notes.emptyFrom.replace('{m}', () => model) : notes.empty;
  return lessHelps ? notes.thought : notes.thoughtModel;
}

/** The bytes of a reply as they arrive. signal: what can stop the request; once it has, the reading ends with its reason.
 *  Node.js 20, and 22 before 22.23.4, can leave the next read unanswered for good when a request is stopped after its
 *  reply has arrived in full. Cancelling the reader answers it. */
export async function* replyBytes(body, signal) {
  if (!signal || !body.getReader) { yield* body; return; }
  const reader = body.getReader(), stop = () => { reader.cancel().catch(() => {}); };
  if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) return;
      yield value;
    }
  } finally { signal.removeEventListener('abort', stop); stop(); }
}

/** Read a streamed chat completion (server-sent events) and report progress.
 *  body: the response body (async iterable of bytes). onProgress({ thinking, answer }) is
 *  called as text arrives. signal: what stops the request. Resolves to a message object like a non-streamed reply. */
export async function readChatStream(body, onProgress, signal) {
  const decoder = new TextDecoder();
  let buffer = '', content = '', reasoning = '', finish = '', errorNext = false, usage = null, declined = false, ended = false;
  const calls = [];                          // tool requests, which arrive in pieces: [{ id, name, arguments }]
  // An error the server sends in place of the rest of the reply: thrown, so that half an
  // answer is not shown as if it were the whole of it. said is the server's own words.
  const failed = (said) => {
    const msg = String(said || 'an error').replace(/\s+/g, ' ').trim();
    return Object.assign(new Error(msg), { said: msg });
  };
  const line = (l) => {
    if (/^event:\s*error\s*$/.test(l)) { errorNext = true; return; }
    if (!l.startsWith('data:')) return;
    const data = l.slice(5).trim();
    ended ||= data === '[DONE]';
    if (!data || data === '[DONE]') return;
    let parsed;
    try { parsed = JSON.parse(data); } catch {
      if (errorNext) throw failed(data);
      return;
    }
    const error = parsed?.error;
    if (errorNext || (!parsed?.choices && error)) {
      throw failed(typeof error === 'string' ? error : error?.message ?? parsed?.message ?? data);
    }
    // "length": the reply was cut off by the length limit. It can come on a chunk with no text.
    finish = parsed?.choices?.[0]?.finish_reason || finish;
    usage = parsed?.usage ?? usage;                                       // comes last, on a chunk of its own
    const delta = parsed?.choices?.[0]?.delta;
    if (!delta) return;
    for (const piece of Array.isArray(delta.tool_calls) ? delta.tool_calls : []) {
      const call = calls[piece.index ?? 0] ??= { id: '', name: '', arguments: '' };
      call.id ||= piece.id ?? '';
      call.name += piece.function?.name ?? '';
      call.arguments += piece.function?.arguments ?? '';
    }
    const before = content.length + reasoning.length;
    content += delta.content ?? '';
    declined ||= Boolean(delta.refusal);                                  // OpenAI: the words of a refusal come in place of the answer
    reasoning += delta.reasoning_content ?? delta.reasoning ?? '';
    if (content.length + reasoning.length !== before) onProgress?.(splitReply(content, reasoning, { partial: true }));
  };
  for await (const chunk of replyBytes(body, signal)) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    lines.forEach((l) => line(l.trimEnd()));
  }
  line(buffer.trimEnd());
  // ended tidily with no end mark at all: the server was stopped in the middle, and half an answer (or half an app) is not the whole
  if (!finish && !ended) throw Object.assign(new Error('The reply ended early.'), { said: '' });
  const asked = calls.filter((c) => c?.name);
  return { content, reasoning_content: reasoning, ...(asked.length ? { tool_calls: asked } : {}), ...(finish === 'length' ? { stopped: 'length' } : {}), ...(declined || finish === 'content_filter' ? { declined: true } : {}), ...(usage ? { usage } : {}) };
}

/** This PC's addresses on its networks, with the name and hardware address (mac) of each connection. */
export function lanInterfaces() {
  return Object.entries(os.networkInterfaces()).flatMap(([name, list]) => (list ?? [])
    .filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, address: a.address, netmask: a.netmask, mac: a.mac })));
}
export const lanAddresses = () => lanInterfaces().map((a) => a.address);

/** The address of the network connection this PC uses by default (its Wi-Fi or cable),
 *  as opposed to virtual adapters from VPNs, Docker, WSL and the like.
 *  Asks the operating system which address it would use to reach 192.0.2.1, an address
 *  reserved for documentation that exists nowhere. Nothing is sent: "connecting" a UDP
 *  socket only looks up the route. Resolves to null when the PC has no network. */
export function defaultRouteAddress() {
  return new Promise((resolve) => {
    const sock = dgram.createSocket('udp4');
    const done = (value) => { try { sock.close(); } catch { /* already closed */ } resolve(value); };
    sock.once('error', () => done(null));
    try { sock.connect(9, '192.0.2.1', (failed) => { if (failed) return done(null); /* no network at all */ try { done(sock.address().address); } catch { done(null); } }); } catch { done(null); }
  });
}
/** Is this computer on no network at all, by cable or Wi-Fi? Nothing is sent to find out. */
export const noNetwork = async () => !(await defaultRouteAddress()) && !Object.values(os.networkInterfaces()).flat().some((a) => !a.internal && /^[23]/.test(a.address) && a.family === 'IPv6');

/** True for a connection whose name says it is a private VPN such as Tailscale
 *  (tailscale0, utunN on a Mac, "Tailscale" on Windows), ZeroTier or WireGuard. Such an
 *  address works from anywhere the VPN is on. The name decides, not the address: some
 *  hotspots and guest networks hand out Tailscale's 100.64.0.0/10 range on plain Wi-Fi,
 *  and that is not encrypted. */
export function isVpnAddress(address, name = '') {
  return /tailscale|zerotier|wireguard|^(wg|tun|utun|zt)\d*/i.test(name);
}

/** An IPv4 address as a number, or null for anything else. */
function ipv4Number(address) {
  return net.isIPv4(address) ? address.split('.').reduce((n, part) => n * 256 + Number(part), 0) : null;
}
/** True when both IPv4 addresses lie in the same network, given that network's netmask. */
function sameNetwork(a, b, netmask) {
  const [x, y, m] = [a, b, netmask].map(ipv4Number);
  return x !== null && y !== null && m !== null && ((x & m) >>> 0) === ((y & m) >>> 0);
}
const inTailscaleRange = (address) => sameNetwork(address, '100.64.0.0', '255.192.0.0');

/** True when a request came to this PC through a private VPN, so it was encrypted on the
 *  way. The address it was sent to (local) is not enough: a Mac or Linux computer also
 *  accepts packets for its VPN address through its Wi-Fi card, so a device on the same
 *  Wi-Fi could reach it unencrypted. The sender (remote) must not be on one of this PC's
 *  ordinary networks either, and for Tailscale it must be a Tailscale address itself. */
export function cameOverVpn({ local, remote, interfaces }) {
  const plain = (a) => String(a || '').replace(/^::ffff:/i, '');
  const [here, there] = [plain(local), plain(remote)];
  const via = interfaces.find((a) => a.address === here);
  if (!via || !isVpnAddress(via.address, via.name) || !net.isIPv4(there)) return false;
  // A sender inside the VPN's own network, where that network is narrower than an ordinary
  // one it overlaps, is answered through the VPN, so it is not a Wi-Fi sender.
  const narrower = (a) => sameNetwork(via.address, there, via.netmask) && ipv4Number(via.netmask) > ipv4Number(a.netmask);
  if (interfaces.some((a) => !isVpnAddress(a.address, a.name) && sameNetwork(a.address, there, a.netmask) && !narrower(a))) return false;
  return inTailscaleRange(here) ? inTailscaleRange(there) : true;
}

// Adapters that programs make for themselves, and names work VPNs are known by. Names are a guess, so
// they decide only the order and the label of a way, never whether it is offered or counts as encrypted.
const VIRTUAL = /^(?:docker|br-|virbr|veth|vmnet|vboxnet|podman|lxc|lxdbr|cni|bridge\d|vnic|vEthernet)|virtualbox|vmware|hyper-v|\bWSL\b|host-only/i;
const VPN_LIKE = /^(?:u?tun|tap|ppp|ipsec|gpd|cscotun|ztun|zcc)|vpn|anyconnect|globalprotect|pangp|fortinet|forticlient|zscaler|cloudflare/i;
const MOBILE = /^ww(?:an|p)|cellular|mobile broadband|mobilfunk/i;                 // a phone network's card: no way in for the phone, and no VPN
const OWN_VPN = /tailscale|zerotier|wireguard|^(?:wg|zt(?!un))/i;
/** The connections, those a phone most likely reaches first; none is left out. Each gets its sort: 'usual' (the
 *  connection this PC uses by default), 'ordinary', 'own vpn' (Tailscale and the like), 'other vpn', 'mobile'
 *  (a card for the mobile network), 'virtual', or 'no network' (169.254: nobody gave it an address). */
export function sortWays(list, usual) {
  const ORDER = ['usual', 'ordinary', 'own vpn', 'other vpn', 'mobile', 'virtual', 'no network'];
  const sort = ({ name, address, netmask, mac }) => {
    if (address.startsWith('169.254.')) return 'no network';
    // On a Mac, Tailscale is one of several "utun": its address tells it from a work VPN
    if (isVpnAddress(address, name) && (OWN_VPN.test(name) || (/^u?tun/i.test(name) && inTailscaleRange(address)))) return 'own vpn';
    if (VPN_LIKE.test(name)) return 'other vpn';
    // Hyper-V can take over the real network card: the default connection is then a "vEthernet"
    if (VIRTUAL.test(name)) return address === usual ? 'usual' : 'virtual';
    if (MOBILE.test(name)) return 'mobile';
    if (mac === '00:00:00:00:00:00' || netmask === '255.255.255.255') return 'other vpn';
    return address === usual ? 'usual' : 'ordinary';
  };
  return list.map((a) => ({ ...a, sort: sort(a) })).sort((a, b) => ORDER.indexOf(a.sort) - ORDER.indexOf(b.sort));
}

/** The ways the phone can reach this PC, best first. Each has a label for the start page,
 *  the first step to tell the user, and the address the QR code holds.
 *  code: the part of that address after the computer's (sealed.mjs), or the old kind, made from the bridge key alone. */
export async function phoneTargets({ port, token = '', code = `/k/${token}/`, remoteUrl = '', mine = lanInterfaces(), usual }) {
  const out = [];
  if (remoteUrl) {
    out.push({ kind: 'remote', label: `From anywhere: ${new URL(remoteUrl).host}`, url: `${remoteUrl}${code}`,
      step: 'Give the phone an internet connection (and switch on the VPN, if this address needs one).' });
  }
  const once = mine.filter((a, i) => mine.findIndex((b) => b.address === a.address) === i);
  for (const { address, name, sort } of sortWays(once, usual === undefined ? await defaultRouteAddress() : usual)) {
    const vpn = isVpnAddress(address, name);
    out.push({
      kind: vpn ? 'vpn' : 'wifi', url: `http://${address}:${port}${code}`,
      label: `${['other vpn', 'mobile', 'virtual'].includes(sort) ? 'Another connection, probably not for the phone' : vpn ? 'From anywhere, with the VPN on' : 'Same Wi-Fi'}: ${address} (${name})`,
      step: vpn ? 'Switch on the VPN (for example Tailscale) on the phone. Any internet connection will do.' : 'Put the phone on the same Wi-Fi as this computer.',
      ...(sort === 'other vpn' && { otherVpn: true }),
    });
  }
  return out;
}

/** Whether a HOST setting makes CanUEven listen to this computer only: a loopback address
 *  (brackets allowed, as in [::1]) or the name localhost. Then no phone reaches it over Wi-Fi. */
export function isLocalOnlyHost(host) {
  const h = String(host || '');
  return isLoopbackAddress(h.replace(/^\[|\]$/g, '')) || h.toLowerCase() === 'localhost';
}

/** Listening to this computer only, just the address away from the Wi-Fi is left: a program on
 *  this computer that serves it (such as "tailscale serve") still reaches the bridge. */
export function onlyFromAnywhere(list, localOnly) {
  return localOnly ? list.filter((t) => t.kind === 'remote') : list;
}

/** With Work IQ on, answers can hold company information, so the bridge answers another device
 *  only over an encrypted connection: the VPN, or an https address. The other ways are left out,
 *  so no one is handed a code the bridge would then refuse. */
export function onlyEncrypted(list, workIqOn) {
  return workIqOn ? list.filter((t) => t.kind === 'vpn' || (t.kind === 'remote' && t.url.startsWith('https://'))) : list;
}

// ---- QR code --------------------------------------------------------------------------
function qrModules(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return { n, dark: (r, c) => r >= 0 && c >= 0 && r < n && c < n && qr.isDark(r, c) };
}

/** A QR code as an SVG image, black on white with the quiet border scanners need. */
export function qrSvg(text) {
  const { n, dark } = qrModules(text);
  const margin = 4, size = n + margin * 2;
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!dark(r, c)) continue;
      let w = 1;
      while (dark(r, c + w)) w++;                       // one rectangle per run of dark squares
      d += `M${c + margin} ${r + margin}h${w}v1h-${w}z`;
      c += w - 1;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 10}" height="${size * 10}" shape-rendering="crispEdges">`
    + `<rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/** A QR code for a terminal window: two rows of squares per text line, drawn black on
 *  white whatever the window's own colours are. */
export function qrTerminal(text, { color = true } = {}) {
  const { n, dark } = qrModules(text);
  const margin = 4, lines = [];
  const on = color ? '\x1b[30;107m' : '', off = color ? '\x1b[0m' : '';
  for (let r = -margin; r < n + margin; r += 2) {
    let line = '';
    for (let c = -margin; c < n + margin; c++) {
      const top = dark(r, c), bottom = dark(r + 1, c);
      line += top && bottom ? '█' : top ? '▀' : bottom ? '▄' : ' ';
    }
    lines.push(on + line + off);
  }
  return lines.join('\n');
}

/** Opens an address in the computer's web browser, only for a person at a terminal window and
 *  unless OPEN_BROWSER=0. Says whether it should open in front of that person: not over SSH, on a Linux without
 *  a desktop, or with nothing to open it with. It is still tried there, and the caller says everything in the window. */
export function openInBrowser(url, env = process.env) {
  if (env.OPEN_BROWSER === '0' || !process.stdout.isTTY) return false;
  const seen = !process.env.SSH_CONNECTION && (process.platform !== 'linux' || ['DISPLAY', 'WAYLAND_DISPLAY', 'BROWSER'].some((name) => process.env[name]));
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try {
    // The browser gets the environment without CanUEven's keys, like every program it starts.
    const p = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true, env: withoutSecrets(process.env) });
    p.on('error', () => {});                                              // no browser to open: the address is printed
    p.unref();
    return Boolean(p.pid) && seen;
  } catch { return false; }
}

/** Which phone page a request comes from: the X-Page header, a name each page makes up when it is loaded. server.mjs runs
 *  each request in it. '' without one (the computer's own screens, an older page): then everything is everybody's. */
export const phonePages = new AsyncLocalStorage();
export const phonePage = () => phonePages.getStore() ?? '';
/** Is what waits (o) another phone's? A new conversation on this one leaves that alone. */
export const othersWait = (o) => Boolean(phonePage() && o?.page && o.page !== phonePage());
