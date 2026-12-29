// Speaking without notes. Points that tick themselves off when they have been said, a script that
// moves along with the voice, a report at the end, and any text sent from the computer as pages.
//
// What the microphone hears goes to the computer in pieces of a few seconds, comes back as words, is
// compared with the talk (stage-follow.js) and is then forgotten. The microphone goes on only when
// the wearer taps "with the microphone", and every screen says "Mic on" for as long as it is.
import { talkScene, questionScene } from './scenes.js';
import { canPaint } from './pick.js';
import { cut, cutDots, pixelsOf, clock, inLanguage, LINE_WIDTH, LINE_PIXELS, LINES, STAY } from './text.js';
import { pointLines, readPoint, pointSpotter, scriptFollower, notHeard, countSpoken } from './stage-follow.js';
import { phraseCutter } from './stage-sound.js';

const QUIET_MS = 5 * 60000;                // nobody has spoken for this long: the microphone goes off
const LONGEST_MS = 2 * 3600000;            // and it never stays on longer than this
const START_MS = 8000;                     // how long the microphone may take to start
const NO_SOUND_MS = 6000;                  // the microphone is on and nothing arrives
const WAIT_MS = 35000;                     // the computer answers "is there something for me?" within 25 s
const HEAR_MS = 25000;                     // how long the computer may take for one piece
const AGAIN_MS = 2000, TOO_MANY_MS = 1000;                     // a second tap within this time takes a tick back
const AHEAD = 14;                          // words the script may run ahead of what was last heard

const WORDS = {
  en: {
    choose: 'Which talk?', chooseKeys: 'Tap: open   Swipe: move', opening: 'Opening...', gone: 'That talk is not there any more.\nSay "open my talk" to see the others.',
    points: '{n} points', onePoint: '1 point', words: '{n} words', oneWord: '1 word', minutes: '{n} min', withMic: 'Start, with the microphone', without: 'Start, without the microphone', rehearse: 'Rehearse, with a report',
    startKeys: 'Tap: start   Swipe: move   Double tap: close', left: '{t} left', over: '{t} over', spent: '{t}',
    starting: 'Mic starting...', on: 'Mic on', off: 'Mic off', noMic: 'Mic did not start', quietOff: 'Mic off: long silence', longOff: 'Mic off: 2 hours', noSound: 'Mic on: no sound comes', lost: 'Mic on: no computer', noHearing: 'Mic on: hearing not ready',
    pointKeys: 'Tap: tick   Swipe: move   Double tap: pause', scriptKeys: 'Tap or swipe: move   Double tap: pause', pause: 'Paused', goOnMic: 'Go on (Mic on)', goOnNoMic: 'Go on (Mic off)', end: 'End and see the report', later: 'Leave it for now',
    pauseKeys: 'Tap: choose   Swipe: move   Double tap: leave', rehearsal: 'Rehearsal', done: 'Done',
    time: 'Time: {t}', planned: 'Time: {t} of {p}', pace: '{n} words a minute', slow: 'slow', good: 'good', fast: 'fast', said: 'Ticked: {n} of {all}', place: 'Reached: {n}%',
    notTicked: 'Not ticked:', notHeard: 'Not heard:', all: 'Nothing was left out.', soFar: 'Up to there, nothing was left out.', reportKeys: 'Swipe: more   Double tap: close', closeKeys: 'Double tap: close', textKeys: 'Swipe: turn the page', theEnd: '(end)   Double tap: close',
    kept: 'a paused talk ({t})', waits: 'Talk paused', none: 'No talk is open.\nSay "open my talk".',
  },
  zh: {
    choose: '哪一个演讲？', chooseKeys: '轻点：打开   滑动：移动', opening: '正在打开……', gone: '找不到这个演讲了。\n可以说“打开我的演讲”。',
    points: '{n} 个要点', onePoint: '1 个要点', words: '{n} 字', oneWord: '1 字', minutes: '{n} 分钟', withMic: '开始，用麦克风', without: '开始，不用麦克风', rehearse: '排练，最后看报告',
    startKeys: '轻点：开始   滑动：移动   点两下：关闭', left: '还剩 {t}', over: '超时 {t}', spent: '{t}',
    starting: '麦克风正在打开', on: '麦克风开着', off: '麦克风已关', noMic: '麦克风没有打开', quietOff: '长时间没声音，麦克风已关', longOff: '满两小时，麦克风已关', noSound: '麦克风开着，没有声音', lost: '麦克风开着，连不上电脑', noHearing: '麦克风开着，识别未就绪',
    pointKeys: '轻点：打勾   滑动：移动   点两下：暂停', scriptKeys: '轻点或滑动：移动   点两下：暂停', pause: '已暂停', goOnMic: '继续（麦克风开）', goOnNoMic: '继续（麦克风关）', end: '结束并看总结', later: '先离开',
    pauseKeys: '轻点：选择   滑动：移动   点两下：离开', rehearsal: '排练', done: '结束',
    time: '用时：{t}', planned: '用时：{t}，计划 {p}', pace: '每分钟 {n} 字', slow: '偏慢', good: '合适', fast: '偏快', said: '已打勾：{n}/{all}', place: '讲到：{n}%',
    notTicked: '没有打勾：', notHeard: '没有听到：', all: '没有遗漏。', soFar: '到这里为止没有遗漏。', reportKeys: '滑动：更多   点两下：关闭', closeKeys: '点两下：关闭', textKeys: '滑动：翻页', theEnd: '（完）   点两下：关闭',
    kept: '暂停的演讲（{t}）', waits: '演讲已暂停', none: '没有打开的演讲。\n可以说“打开我的演讲”。',
  },
  'zh-Hant': {
    choose: '哪一個演講？', chooseKeys: '輕點：打開   滑動：移動', opening: '正在打開……', gone: '找不到這個演講了。\n可以說「打開我的演講」。',
    points: '{n} 個要點', onePoint: '1 個要點', words: '{n} 字', oneWord: '1 字', minutes: '{n} 分鐘', withMic: '開始，用麥克風', without: '開始，不用麥克風', rehearse: '排練，最後看報告',
    startKeys: '輕點：開始   滑動：移動   點兩下：關閉', left: '還剩 {t}', over: '超時 {t}', spent: '{t}',
    starting: '麥克風正在打開', on: '麥克風開著', off: '麥克風已關', noMic: '麥克風沒有打開', quietOff: '長時間沒聲音，麥克風已關', longOff: '滿兩小時，麥克風已關', noSound: '麥克風開著，沒有聲音', lost: '麥克風開著，連不上電腦', noHearing: '麥克風開著，辨識未就緒',
    pointKeys: '輕點：打勾   滑動：移動   點兩下：暫停', scriptKeys: '輕點或滑動：移動   點兩下：暫停', pause: '已暫停', goOnMic: '繼續（麥克風開）', goOnNoMic: '繼續（麥克風關）', end: '結束並看總結', later: '先離開',
    pauseKeys: '輕點：選擇   滑動：移動   點兩下：離開', rehearsal: '排練', done: '結束',
    time: '用時：{t}', planned: '用時：{t}，計劃 {p}', pace: '每分鐘 {n} 字', slow: '偏慢', good: '合適', fast: '偏快', said: '已打勾：{n}/{all}', place: '講到：{n}%',
    notTicked: '沒有打勾：', notHeard: '沒有聽到：', all: '沒有遺漏。', soFar: '到這裡為止沒有遺漏。', reportKeys: '滑動：更多   點兩下：關閉', closeKeys: '點兩下：關閉', textKeys: '滑動：翻頁', theEnd: '（完）   點兩下：關閉',
    kept: '暫停的演講（{t}）', waits: '演講已暫停', none: '沒有打開的演講。\n可以說「打開我的演講」。',
  },
};
const CHINESE = /[\u3400-\u9fff]/, OTHER = /[A-Za-z\u3040-\u30ff\uac00-\ud7a3]/g;
const mostlyChinese = (s) => CHINESE.test(s) && (s.match(/[\u3400-\u9fff]/g) ?? []).length >= (s.match(OTHER) ?? []).length / 5;
const fill = (s, more) => s.replace(/\{(\w+)\}/g, (_, k) => more[k]);

const SCRAP = 60;                          // dots: "匙。", "old."

/** Texts side by side in one line: where they do not fit, the longest are shortened first, so that each is named. */
function together(texts, dots) {
  const gap = '   ', out = [...texts];
  let left = dots - pixelsOf(gap) * (texts.length - 1);
  texts.map((_, i) => i).sort((a, b) => pixelsOf(texts[a]) - pixelsOf(texts[b])).forEach((i, n) => {
    out[i] = cutDots(texts[i], Math.floor(left / (texts.length - n)));
    left -= pixelsOf(out[i]);
  });
  return out.join(gap);
}

/** A long text over lines: [{ text, from }], from being the place of the line in the text. */
export function linesOf(text, width = LINE_PIXELS - 20) {
  text = String(text ?? '');
  const out = [];
  for (const m of text.matchAll(/[^\n]+/g)) {
    let line = '', from = m.index;
    const put = () => { if (line.trim()) out.push({ text: line.trimEnd(), from }); line = ''; };
    // between words, between Chinese characters, and inside a word that is longer than a line
    for (const part of m[0].matchAll(/[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]{1,30}[，。、！？；：）」』”]*\s*|\s+|[^][，。、！？；：）」』”]*/gu)) {
      if (line && pixelsOf(line + part[0].trimEnd()) > width) put();
      if (!line) { if (!part[0].trim()) continue; from = m.index + part.index; }
      line += part[0];
    }
    put();
    // a paragraph does not end in a scrap of a word or two letters on its own line: the word before comes down to it
    const last = out.at(-1), before = out.at(-2);
    while (last && before && before.from >= m.index && pixelsOf(last.text) <= SCRAP) {
      const cut = before.text.search(/(?:[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]+|[^\s][，。、！？；：）」』”]*)$/u);
      if (cut > 0) {
        last.from = before.from + cut;
        last.text = text.slice(last.from, m.index + m[0].length).trim();
        before.text = before.text.slice(0, cut).trimEnd();
      } else break;
    }
  }
  return out;
}

/** A text on at most `most` lines; "..." when there is more. */
function onLines(text, width, most) {
  const lines = linesOf(text, width).map((l) => l.text);
  if (lines.length > most) lines[most - 1] = `${[...lines[most - 1]].slice(0, -3).join('').trimEnd()}...`;
  return lines.slice(0, most);
}

export default {
  kind: 'stage',
  create(page) {
    const { now, open, leave, tell, redraw, get, post, takeOver, isOpen, dues = () => [] } = page;
    let lang = 'en', screen = '', at = 0, choices = [];                     // the screen shown: talks, start, run, pause, report, text
    let talks = [], talk = null, run = null, ended = null, report = null, text = null;
    let shownAt = 0, gen = 0;                                                           // a talk that was fetched for another screen is not shown
    const t = () => inLanguage(WORDS, lang);
    const row = (s, i) => `${i === at ? '>' : '  '} ${cut(s, LINE_WIDTH - 4)}`;
    const pad = (lines, last) => [...lines, ...Array(Math.max(0, LINES - 1 - lines.length)).fill(''), last];
    const between = (n, most) => Math.max(0, Math.min(most, n));

    // ---- the microphone ------------------------------------------------------------
    let ear = 0;                                                           // which start of it is meant; a late answer to an older one is ignored
    /** last: the words just spoken still count (the wearer has stopped the talk). */
    function micOff(why = 'off', last = false) {
      ear++;
      if (!run) return;
      const was = run.mic === 'on' || run.mic === 'starting';
      run.cutter?.stop(last); run.cutter = null;
      if (was) run.mic = why;
      if (was && page.deaf) page.deaf();
    }
    async function micOn() {
      const mine = ++ear, r = run;
      const cutter = phraseCutter((sound, voiced) => understand(sound, voiced, r));
      Object.assign(r, { mic: 'starting', cutter, micAt: now(), soundAt: now(), voiceAt: now() });
      const on = await Promise.race([
        Promise.resolve(page.hear?.((pcm) => {
          if (mine !== ear) return;
          r.soundAt = now();
          cutter.take(pcm);
          if (cutter.speaking) { r.voiceAt = now(); r.firstVoice ??= now(); r.lastVoice = now(); }
        }) ?? false).catch(() => false),
        new Promise((done) => { setTimeout(() => done(false), START_MS); }),
      ]);
      if (mine !== ear) return;                                            // stopped, paused or closed meanwhile
      if (on) { r.mic = 'on'; Object.assign(r, { soundAt: now(), voiceAt: now() }); } else micOff('noMic');
      redraw();
    }
    /** One piece of sound: to the computer, back as words, compared, forgotten. */
    async function understand(sound, voicedThen, r) {
      let heard;
      try { heard = String((await post(`stage-hear?lang=${mostlyChinese(talk.heardAs ?? talk.text) ? 'zh' : 'other'}`, sound, AbortSignal.timeout(HEAR_MS))).text ?? ''); } catch (e) {
        // the computer is there, but with a speech program set up it has nothing that may hear the room
        if (run === r && r.mic === 'on') { r.lost = /built into CanUEven|内置的语音识别/.test(e?.message) ? 'hearing' : true; redraw(); }
        await new Promise((done) => { setTimeout(done, 2000); });          // not at once again
        return;
      }
      if (run !== r && ended !== r) return;                                // closed meanwhile
      r.lost = false;
      if (heard) {
        r.spoken += countSpoken(heard);
        if (r.spotter) for (const i of r.spotter.heard(heard)) tick(i, true, r);
        else {
          const before = r.follower.at, found = r.follower.heard(heard), moved = r.follower.at - before;
          if (found && moved > 0 && moved < 40 && voicedThen > r.voicedAt) r.pace = between(0.7 * r.pace + 0.3 * (moved / (voicedThen - r.voicedAt)), 6);
          r.found = found; r.voicedAt = voicedThen;
          // once can be a piece that was not understood; twice, the speaker is saying something else
          r.misses = found ? 0 : (r.misses ?? 0) + 1;
          if (found || r.misses === 2) follow(r, true);
        }
      }
      if (ended === r) report.lines = reportLines(r);                      // the last words came in after the end
      redraw();
    }

    // ---- a talk that is under way ----------------------------------------------------
    // in front of people the time runs on in a pause; in a rehearsal it stops
    const spent = (r = run) => (r.pausedAt && r.how === 'rehearse' ? r.pausedAt : now()) - r.from;
    function begin(how) {
      micOff(); ended = null;
      const script = talk.kind === 'script', known = talk.heardAs?.length === talk.text.length ? talk.heardAs : talk.text;
      const lines = script ? linesOf(talk.text) : pointLines(talk.text).map((l) => readPoint(l).show);
      run = { how, script, lines, seen: new Map(), read: new Set(), from: now(), pausedAt: 0, mic: 'off', lost: false, spoken: 0, done: lines.map(() => false), at: 0,
        spotter: script ? null : pointSpotter(pointLines(known)), follower: script ? scriptFollower(known) : null, pace: mostlyChinese(known) ? 4 : 2.4, voicedAt: 0, found: false };
      screen = 'run';
      if (how !== 'silent') micOn();
    }
    function tick(i, on, r = run) {
      if (r.done[i] === on) return;
      r.done[i] = on;
      if (!on) { r.spotter.again(i); r.at = i; return; }
      if (!r.done[r.at]) return;                                           // the one the wearer looks at is still to come
      const next = r.done.findIndex((d, n) => n > i && !d);
      r.at = next !== -1 ? next : r.done.includes(false) ? r.done.indexOf(false) : i;
    }
    /** The line of a script the speaker is in. Between two answers from the computer it moves on at
     *  the speaker's own pace while there is a voice, never far, and not when the words were others. */
    function follow(r, sure = false) {
      const { follower: f, lines, cutter } = r;
      const since = r.found && cutter ? Math.max(0, cutter.voiced - r.voicedAt) : 0;
      const word = f.words[Math.min(f.words.length - 1, Math.floor(f.at + Math.min(AHEAD, since * r.pace)))];
      if (!word) return;
      let line = lines.findLastIndex((l) => l.from <= word.from);
      if (f.at >= f.words.length) line = lines.length - 1;
      if (line < 0) line = 0;
      if (line > r.at || (sure && line < r.at - (r.misses ? 0 : 1))) r.at = line;     // a line back and forth would only be restless
    }
    function moveScript(by) {
      run.at = between(run.at + by, run.lines.length - 1);
      const from = run.lines[run.at].from, word = run.follower.words.findIndex((w) => w.from >= from);
      run.follower.move(word === -1 ? run.follower.words.length : word);
      run.found = false; run.voicedAt = run.cutter?.voiced ?? 0;
    }
    /** The clock in steps: each change is a message to the glasses. */
    function time() {
      const plan = talk.minutes * 60, s = Math.floor(spent() / 1000), left = plan - s;
      if (!plan) return fill(t().spent, { t: clock(Math.floor(s / 10) * 10) });
      if (left <= -5) return fill(t().over, { t: clock(Math.floor(-left / 5) * 5) });
      const step = left > 120 ? 10 : 5;
      return fill(t().left, { t: clock(Math.max(0, Math.ceil(left / step) * step)) });
    }
    const micNow = () => (run.mic === 'on' ? (run.lost ? (run.lost === 'hearing' ? t().noHearing : t().lost) : now() - run.soundAt > NO_SOUND_MS ? t().noSound : t().on) : { starting: t().starting, noMic: t().noMic, quietOff: t().quietOff, longOff: t().longOff }[run.mic] ?? t().off);
    function headLine(right) { const l = `${time()}   ${micNow()}`; return `${l}${' '.repeat(Math.max(3, Math.floor((LINE_PIXELS - pixelsOf(l) - pixelsOf(right)) / pixelsOf(' '))))}${right}`; }
    // A timer or reminder that is due does not cover the notes: it is one line at their edge until the
    // wearer turns on, and comes as a whole when the talk is paused or over (keepsClear).
    function dueLine() {
      const list = dues().filter((d) => !run.read.has(d.id));
      for (const d of list) if (!run.seen.has(d.id)) run.seen.set(d.id, now());
      return list.map((d) => d.text);
    }
    /** A tap or a swipe in the talk: a line that could be read by then has been. */
    function turned() { for (const [id, since] of run.seen) if (now() - since >= AGAIN_MS) run.read.add(id); }
    const reached = (r) => (r.lines.length < 2 ? 100 : Math.round((100 * r.at) / (r.lines.length - 1)));
    function runScreen() {
      const { lines, done } = run, room = LINES - 2, due = dueLine();
      const keys = due.length ? together(due, LINE_PIXELS) : run.script ? t().scriptKeys : t().pointKeys;
      if (run.script) {
        // the line to read is always the second one, so that the eye can stay there
        const from = run.at - 1;
        const words = pad([headLine(`${reached(run)}%`), ...(from < 0 ? [''] : []), ...lines.slice(Math.max(0, from), from + room).map((l) => `${l === lines[run.at] ? '>' : '  '} ${l.text}`)], keys);
        if (!due.length) return words;
        // what is due is a dim line at the lower edge, apart from the script, so that it is not read out with it
        const box = (y, h, text, dim) => ({ x: 16, y, w: 552, h, text, dim });
        return { words, texts: [box(4, 250, words.slice(0, -1).join('\n').trimEnd(), false), box(256, 32, keys, true)], pictures: [] };
      }
      const all = lines.length, mark = (i) => `${i === run.at ? '>' : '  '} ${done[i] ? '[x]' : '[  ]'} `;
      const long = onLines(lines[run.at], LINE_PIXELS - 50, 4), others = room - long.length;       // the chosen point in full
      const from = between(run.at - 1, Math.max(0, all - 1 - others));
      const rows = lines.slice(from, from + others + 1).flatMap((s, i) => (from + i === run.at ? long.map((l, n) => (n ? `          ${l}` : `${mark(run.at)}${l}`)) : [`${mark(from + i)}${onLines(s, LINE_PIXELS - 50, 1)[0]}`]));
      const words = pad([headLine(`${done.filter(Boolean).length}/${all}`), ...rows], keys);
      if (!canPaint()) return words;
      const plan = talk.minutes * 60;
      return talkScene({ time: time(), late: Boolean(plan) && spent() / 1000 > plan, count: `${done.filter(Boolean).length}/${all}`, now: lines[run.at], done: done[run.at], mic: micNow(), keys: due.length ? together(due, 548) : t().pointKeys,
        next: lines.map((l, i) => ({ l, i })).filter(({ i }) => i > run.at && !done[i]).map(({ l }) => l), words });
    }
    /** offs: the glasses came off, or the app went behind another one: the microphone is not offered as if it had stayed on. */
    function pause(last = false, offs = false) {
      if (screen !== 'run') return;
      run.withMic = !offs && (run.mic === 'on' || run.mic === 'starting');
      micOff('off', last);
      run.pausedAt = now();
      showPause();
    }
    function showPause() {
      // as it was before the pause. Where the microphone went off by itself, it can be asked for once more
      choices = [...(run.withMic ? [['mic', t().goOnMic]] : [['silent', t().goOnNoMic], ...(run.how !== 'silent' ? [['mic', t().goOnMic]] : [])]), ['end', t().end], ['later', t().later]];
      screen = 'pause'; at = 0; shownAt = now();
    }
    function goOn(mic) {
      if (run.how === 'rehearse') run.from += now() - run.pausedAt;
      for (const k of ['firstVoice', 'lastVoice']) if (run[k]) run[k] += now() - run.pausedAt;      // the pace leaves the pause out
      run.pausedAt = 0; screen = 'run';
      Object.assign(run, { voicedAt: 0, found: false, lost: false });
      if (mic) micOn();
    }
    function finish() {
      ended = run; run = null; screen = 'report'; at = 0;
      ended.took = Math.floor(((ended.pausedAt || now()) - ended.from) / 1000);      // the pause before the end does not count
      report = { title: `${ended.how === 'rehearse' ? t().rehearsal : t().done}: ${talk.title}`, lines: reportLines(ended) };
    }
    function reportLines(run) {
      const w = t(), plan = talk.minutes * 60, took = clock(run.took), chinese = mostlyChinese(talk.text);
      const lines = [plan ? fill(w.planned, { t: took, p: clock(plan) }) : fill(w.time, { t: took })];
      const seconds = ((run.lastVoice ?? 0) - (run.firstVoice ?? 0)) / 1000;
      if (seconds >= 20 && run.spoken >= 30) {
        const pace = Math.round((run.spoken / seconds) * 60), [low, high] = chinese ? [160, 260] : [110, 165];
        lines.push(`${fill(w.pace, { n: pace })} (${pace < low ? w.slow : pace > high ? w.fast : w.good})`);
      }
      const listened = run.spoken > 0;
      const missed = run.script ? (listened ? notHeard(talk.text, run.follower) : []) : run.lines.filter((_, i) => !run.done[i]);
      if (run.script) lines.push(fill(w.place, { n: reached(run) }));
      else lines.push(fill(w.said, { n: run.done.filter(Boolean).length, all: run.lines.length }));
      if (missed.length) lines.push(run.script ? w.notHeard : w.notTicked, ...missed.flatMap((s) => onLines(s, LINE_PIXELS - 20, 3).map((l, i) => `${i ? '  ' : '-'} ${l}`)));
      else if (!run.script || listened) lines.push(!run.script || run.at >= run.lines.length - 1 ? w.all : w.soFar);
      return lines;
    }

    // ---- what the computer sends ------------------------------------------------------
    function showTalk(got, rehearse = false) {
      micOff(); run = ended = null;
      talk = got; screen = 'start'; at = rehearse ? 2 : 0;
      choices = [['mic', t().withMic], ['silent', t().without], ['rehearse', t().rehearse]];
    }
    async function fetchTalk(id, rehearse) {
      const mine = ++gen;
      screen = 'opening';
      let got = null;
      try { got = (await get(`stage-talk?id=${encodeURIComponent(id)}`)).talk; } catch { /* said below */ }
      if (mine !== gen || screen !== 'opening') return;
      if (!got) { screen = ''; if (isOpen()) tell(t().gone); return; }
      showTalk(got, rehearse); redraw();
    }
    const under = () => Boolean(run);                                      // a talk is under way, or paused
    // what must not be covered by something sent: a talk (also behind a ringing timer), a pause, a report
    const taken = () => screen === 'run' || (isOpen() && ['pause', 'report', 'opening'].includes(screen));
    function showText(tool) {                                              // a paused talk stays behind it
      const room = LINES - 2, pages = [];
      let page = [];
      // an empty line between paragraphs stays, except at the top of a page
      for (const part of tool.text.split('\n')) {
        const lines = part.trim() ? linesOf(part, LINE_PIXELS).map((l) => l.text) : [''];
        lines.forEach((line, i) => {
          // the last line of a paragraph does not begin a page by itself: the line before comes with it
          if (i && i === lines.length - 1 && !page.length) page.push(pages.at(-1).pop());
          if (line || (page.length && page.at(-1))) page.push(line);
          if (page.length === room) { pages.push(page); page = []; }
        });
      }
      if (page.some(Boolean)) pages.push(page);
      ended = report = null;
      text = { title: tool.title, pages: pages.length ? pages : [['']] };
      screen = 'text'; at = 0;
    }
    // Something sent from the computer: the page asks for it, and the computer answers when there is one.
    let asking = false, round = 0, askAfter = 0, failed = 0, waiting = null, shownId = '';
    async function askForMore() {
      asking = true;
      const mine = ++round;                                                // an answer to an older question no longer counts
      let again = false; const since = now();
      try {
        const { id, tool, along } = await get(`stage-wait${page.other?.('along')?.asksWith?.() ?? ''}`, WAIT_MS);
        if (mine !== round) return;
        failed = 0;
        // what was taken along comes with the same answer and is handed on at once; new cards are asked for again right away
        // (a phone that slept in between reads it too late to know how long the set is still good: it asks once more)
        if (along && (now() - since > WAIT_MS + 5000 || (page.other?.('along')?.came?.(along) && !id))) again = true;
        if (id && id !== shownId) waiting = { id, tool };
        else if (id) { askAfter = now() + 5000; await tellShown(id); }     // shown already; the computer does not know, or waits for glasses
      } catch { if (mine === round) askAfter = now() + (++failed > 3 ? 15000 : 2000); }     // soon again after a short gap: Home takes a page that stays away for closed (gone.mjs)
      finally { if (mine === round) asking = false; }
      if (again) askForMore();
    }
    const tellShown = (id) => Promise.resolve(post('stage-got', { id, glasses: page.voice?.() ?? true })).catch(() => {});
    function showSent() {
      if (!waiting) return;
      const { id, tool } = waiting;
      waiting = null;
      // the display is taken: asked for again a little later, because the owner can take it back meanwhile
      if (taken() || !takeOver(() => { gen++; lang = tool.lang ?? lang; if (tool.do === 'text') showText(tool); else showTalk(tool.talk); })) { askAfter = now() + 5000; return; }
      shownId = id;
      tellShown(id);
    }

    return {
      take(tool) {
        if (tool.do === 'goOn') {
          if (!under()) { lang = tool.lang; return tell(t().none); }
          lang = tool.lang; if (run.pausedAt) showPause(); else pause();
          return open();
        }
        gen++;
        if (screen === 'run') pause();                                     // a paused talk waits until another one is opened
        lang = tool.lang;
        if (tool.do === 'talks') { talks = tool.talks; talks.rehearse = tool.rehearse; screen = 'talks'; at = 0; }
        else if (tool.do === 'text') showText(tool);
        else showTalk(tool.talk, tool.rehearse);
        return open();
      },
      screen() {
        const w = t();
        if (screen === 'talks') { const room = LINES - 2, from = between(at - 3, Math.max(0, talks.length - room)); return pad([w.choose, ...talks.slice(from, from + room).map((k, i) => row(k.title, from + i))], w.chooseKeys); }
        if (screen === 'opening') return w.opening;
        // choices, drawn like the answers of a quiz
        const drawn = (title, count, ask, keys, words) => (canPaint() ? questionScene({ title, count, ask, choices: choices.map(([, s]) => s), at, keys, page: screen, words }) : words);
        if (screen === 'start') {
          const script = talk.kind === 'script', n = script ? countSpoken(talk.text) : pointLines(talk.text).length;
          const size = n === 1 ? (script ? w.oneWord : w.onePoint) : fill(script ? w.words : w.points, { n });
          const about = `${size}${talk.minutes ? `, ${fill(w.minutes, { n: talk.minutes })}` : ''}`;
          return drawn(talk.title, '', about, w.startKeys, pad([cut(talk.title), about, '', ...choices.map(([, s], i) => row(s, i))], w.startKeys));
        }
        if (screen === 'run') return runScreen();
        if (screen === 'pause') return drawn(w.pause, time(), talk.title, w.pauseKeys, pad([`${w.pause}   ${time()}`, cut(talk.title), '', ...choices.map(([, s], i) => row(s, i))], w.pauseKeys));
        if (screen === 'report') { const room = LINES - 2; return pad([cut(report.title), ...report.lines.slice(at, at + room)], report.lines.length > room ? w.reportKeys : w.closeKeys); }
        if (screen === 'text') { const count = text.pages.length > 1 ? `  ${at + 1}/${text.pages.length}` : ''; return pad([cut(text.title, LINE_WIDTH - count.length) + count, ...text.pages[at]], at + 1 < text.pages.length ? w.textKeys : w.theEnd); }
        return '';
      },
      tap() {
        if (screen === 'talks') { fetchTalk(talks[at].id, talks.rehearse); return; }
        if (screen === 'start') { begin(choices[at][0]); return; }
        if (screen === 'pause') { const what = choices[at][0]; if (what === 'later') return leave(true); if (what === 'end') finish(); else goOn(what === 'mic'); return; }
        if (screen === 'report') { this.move(1); return; }
        if (screen === 'run') {
          turned();
          if (run.script) { moveScript(1); return; }
          // a second tap right after the first takes that tick back
          const i = run.tapped && now() - run.tapped.at < AGAIN_MS ? run.tapped.i : run.at;
          run.tapped = i === run.at && !run.done[i] ? { i, at: now() } : null;
          tick(i, !run.done[i]);
        }
        else if (screen === 'text') at = between(at + 1, text.pages.length - 1);
      },
      listens: () => (screen === 'start' && choices[at][0] !== 'silent') || (screen === 'pause' && choices[at][0] === 'mic'),
      up() { this.move(-1); },
      down() { this.move(1); },
      move(by) {
        if (screen === 'run') {
          turned();
          if (run.script) moveScript(by * (run.mic === 'on' ? 1 : LINES - 4));
          else { run.at = between(run.at + by, run.lines.length - 1); run.tapped = null; }
          return;
        }
        const most = { talks: talks.length - 1, start: choices.length - 1, pause: choices.length - 1, text: (text?.pages.length ?? 1) - 1, report: Math.max(0, (report?.lines.length ?? 0) - (LINES - 2)) }[screen] ?? 0;
        at = between(at + by * (screen === 'report' ? LINES - 3 : 1), most);
      },
      /** A swipe on the page's own screen: back to the paused talk. */
      back() { if (!run?.pausedAt) return false; showPause(); return open(); },
      /** A double tap in a talk pauses it, and one too many does nothing: nobody should lose their
       *  notes in front of people. A later one leaves; the talk waits on the first screen. */
      close() {
        if (screen === 'run') { pause(true); return STAY; }
        if (screen === 'pause' && now() - shownAt < TOO_MANY_MS) return STAY;
        gen++; ended = report = text = null; screen = '';
        if (!run) { micOff(); talk = null; }
      },
      /** The app went to the background with the microphone on: it is off, and the talk waits. */
      rest() { pause(false, true); redraw(); },
      away() { gen++; if (screen === 'run') pause(); micOff(); if (screen === 'opening') screen = ''; },
      keepsClear: () => screen === 'run',
      engaged: () => taken() || ['talks', 'start'].includes(screen),
      /** Asks the computer again at once, although a question is still open (along.js: its cards went, and may still be there). */
      askNow() { if (asking) askForMore(); },
      note: () => (run?.pausedAt ? t().waits : ''),
      swipes: () => Boolean(run?.pausedAt), fromHome: () => showPause(),
      keeps: () => (run ? fill(t().kept, { t: talk.title }) : ''),
      forget() { gen++; micOff(); run = ended = report = text = talk = waiting = null; talks = []; screen = ''; },
      tick() {
        if (!get) return;
        if (!asking && !waiting && now() >= askAfter) askForMore();
        showSent();
        if (screen !== 'run') return;
        if (run.mic === 'on' && now() - run.voiceAt > QUIET_MS) micOff('quietOff');
        else if (run.mic === 'on' && now() - run.micAt > LONGEST_MS) micOff('longOff');
        if (run.script && run.mic === 'on') follow(run);
      },
    };
  },
};
