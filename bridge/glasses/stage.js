// Speaking without notes. Points that tick themselves off when they have been said, a script that
// moves along with the voice, a report at the end, and any text sent from the computer as pages.
//
// What the microphone hears goes to the computer in pieces of a few seconds, comes back as words, is
// compared with the talk (stage-follow.js) and is then forgotten. The microphone goes on only when
// the wearer taps "with the microphone", and every screen says "Mic on" for as long as it is.
import { cut, wrap, widthOf, clock, inLanguage, LINE_WIDTH, LINES, STAY } from './text.js';
import { pointLines, readPoint, pointSpotter, scriptFollower, notHeard, countSpoken } from './stage-follow.js';
import { phraseCutter } from './stage-sound.js';

const QUIET_MS = 5 * 60000;                // nobody has spoken for this long: the microphone goes off
const LONGEST_MS = 2 * 3600000;            // and it never stays on longer than this
const START_MS = 8000;                     // how long the microphone may take to start
const NO_SOUND_MS = 6000;                  // the microphone is on and nothing arrives
const HEAR_MS = 25000;                     // how long the computer may take for one piece
const AHEAD = 14;                          // words the script may run ahead of what was last heard

const WORDS = {
  en: {
    choose: 'Which talk?', chooseKeys: 'Swipe: choose   Tap: open', opening: 'Opening...', gone: 'That talk is not there any more.\nSay "open my talk" to see the others.',
    points: '{n} points', words: '{n} words', minutes: '{n} min', withMic: 'Start, with the microphone', without: 'Start, without the microphone', rehearse: 'Rehearse, with a report',
    startKeys: 'Swipe: choose   Tap: start', left: '{t} left', over: '{t} over', spent: '{t}',
    starting: 'Mic starting...', on: 'Mic on', off: 'Mic off', noMic: 'Mic did not start', quietOff: 'Mic off: long silence', longOff: 'Mic off: 2 hours', noSound: 'Mic on: no sound comes', lost: 'Mic on: no computer',
    pointKeys: 'Tap: tick', scriptKeys: 'Swipe: move', pause: 'Paused', goOn: 'Go on', goOnMic: 'Go on, with the microphone', goOnNoMic: 'Go on, without the microphone', end: 'End and see the report',
    pauseKeys: 'Swipe: choose   Tap: do it', leaves: 'Double tap: leave it paused', rehearsal: 'Rehearsal', done: 'Done',
    time: 'Time: {t}', planned: 'Time: {t} of {p}', pace: '{n} words a minute', slow: 'slow', good: 'good', fast: 'fast', said: 'Ticked: {n} of {all}', place: 'Reached: {n}%',
    notTicked: 'Not ticked:', notHeard: 'Not heard:', all: 'Nothing was left out.', reportKeys: 'Swipe: more   Tap: close', closeKeys: 'Tap: close', textKeys: 'Swipe: turn the page', theEnd: '(end)',
    waits: 'Talk paused. Say "go on with my talk".', none: 'No talk is open.\nSay "open my talk".',
  },
  zh: {
    choose: '哪一个演讲？', chooseKeys: '滑动：选择   点一下：打开', opening: '正在打开……', gone: '找不到这个演讲了。\n可以说“打开我的演讲”。',
    points: '{n} 个要点', words: '{n} 字', minutes: '{n} 分钟', withMic: '开始，用麦克风', without: '开始，不用麦克风', rehearse: '排练，最后看报告',
    startKeys: '滑动：选择   点一下：开始', left: '还剩 {t}', over: '超时 {t}', spent: '{t}',
    starting: '麦克风正在打开', on: '麦克风开着', off: '麦克风已关', noMic: '麦克风没有打开', quietOff: '久无声音，麦克风已关', longOff: '满两小时，麦克风已关', noSound: '麦克风开着，没有声音', lost: '麦克风开着，连不上电脑',
    pointKeys: '点一下：打勾', scriptKeys: '滑动：移动', pause: '已暂停', goOn: '继续', goOnMic: '继续，用麦克风', goOnNoMic: '继续，不用麦克风', end: '结束，看报告',
    pauseKeys: '滑动：选择   点一下：确定', leaves: '点两下：先离开，保持暂停', rehearsal: '排练', done: '结束',
    time: '用时：{t}', planned: '用时：{t}，计划 {p}', pace: '每分钟 {n} 字', slow: '偏慢', good: '合适', fast: '偏快', said: '已打勾：{n}/{all}', place: '讲到：{n}%',
    notTicked: '没有打勾：', notHeard: '没有听到：', all: '没有遗漏。', reportKeys: '滑动：更多   点一下：关闭', closeKeys: '点一下：关闭', textKeys: '滑动：翻页', theEnd: '（完）',
    waits: '演讲已暂停。可以说“继续我的演讲”。', none: '没有打开的演讲。\n可以说“打开我的演讲”。',
  },
  'zh-Hant': {
    choose: '哪一個演講？', chooseKeys: '滑動：選擇   點一下：打開', opening: '正在打開……', gone: '找不到這個演講了。\n可以說「打開我的演講」。',
    points: '{n} 個要點', words: '{n} 字', minutes: '{n} 分鐘', withMic: '開始，用麥克風', without: '開始，不用麥克風', rehearse: '排練，最後看報告',
    startKeys: '滑動：選擇   點一下：開始', left: '還剩 {t}', over: '超時 {t}', spent: '{t}',
    starting: '麥克風正在打開', on: '麥克風開著', off: '麥克風已關', noMic: '麥克風沒有打開', quietOff: '久無聲音，麥克風已關', longOff: '滿兩小時，麥克風已關', noSound: '麥克風開著，沒有聲音', lost: '麥克風開著，連不上電腦',
    pointKeys: '點一下：打勾', scriptKeys: '滑動：移動', pause: '已暫停', goOn: '繼續', goOnMic: '繼續，用麥克風', goOnNoMic: '繼續，不用麥克風', end: '結束，看報告',
    pauseKeys: '滑動：選擇   點一下：確定', leaves: '點兩下：先離開，保持暫停', rehearsal: '排練', done: '結束',
    time: '用時：{t}', planned: '用時：{t}，計劃 {p}', pace: '每分鐘 {n} 字', slow: '偏慢', good: '合適', fast: '偏快', said: '已打勾：{n}/{all}', place: '講到：{n}%',
    notTicked: '沒有打勾：', notHeard: '沒有聽到：', all: '沒有遺漏。', reportKeys: '滑動：更多   點一下：關閉', closeKeys: '點一下：關閉', textKeys: '滑動：翻頁', theEnd: '（完）',
    waits: '演講已暫停。可以說「繼續我的演講」。', none: '沒有打開的演講。\n可以說「打開我的演講」。',
  },
};
const CHINESE = /[\u3400-\u9fff]/, OTHER = /[A-Za-z\u3040-\u30ff\uac00-\ud7a3]/g;
const mostlyChinese = (s) => CHINESE.test(s) && (s.match(/[\u3400-\u9fff]/g) ?? []).length >= (s.match(OTHER) ?? []).length / 5;
const fill = (s, more) => s.replace(/\{(\w+)\}/g, (_, k) => more[k]);

/** A long text over lines: [{ text, from }], from being the place of the line in the text. */
export function linesOf(text, width = LINE_WIDTH - 2) {
  const out = [];
  for (const m of String(text ?? '').matchAll(/[^\n]+/g)) {
    let line = '', from = m.index;
    const put = () => { if (line.trim()) out.push({ text: line.trimEnd(), from }); line = ''; };
    // between words, between Chinese characters, and inside a word that is longer than a line
    for (const part of m[0].matchAll(/[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]{1,40}[，。、！？；：）」』”]*\s*|\s+|[^][，。、！？；：）」』”]*/gu)) {
      if (line && widthOf(line + part[0].trimEnd()) > width) put();
      if (!line) { if (!part[0].trim()) continue; from = m.index + part.index; }
      line += part[0];
    }
    put();
  }
  return out;
}

export default {
  kind: 'stage',
  create(page) {
    const { now, open, leave, tell, redraw, get, post, takeOver, isOpen } = page;
    let lang = 'en', screen = '', at = 0, choices = [];                     // the screen shown: talks, start, run, pause, report, text
    let talks = [], talk = null, run = null, ended = null, report = null, text = null;
    let gen = 0;                                                           // a talk that was fetched for another screen is not shown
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
      try { heard = String((await post(`stage-hear?lang=${mostlyChinese(talk.heardAs ?? talk.text) ? 'zh' : 'other'}`, sound, HEAR_MS)).text ?? ''); } catch {
        if (run === r && r.mic === 'on') { r.lost = true; redraw(); }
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
    const spent = (r = run) => (r.pausedAt || now()) - r.from;
    function begin(how) {
      micOff(); ended = null;
      const script = talk.kind === 'script', known = talk.heardAs?.length === talk.text.length ? talk.heardAs : talk.text;
      const lines = script ? linesOf(talk.text) : pointLines(talk.text).map((l) => readPoint(l).show);
      run = { how, script, lines, from: now(), pausedAt: 0, mic: 'off', lost: false, spoken: 0, done: lines.map(() => false), at: 0,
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
      if (left < 0) return fill(t().over, { t: clock(Math.floor(-left / 5) * 5) });
      const step = left > 120 ? 10 : 5;
      return fill(t().left, { t: clock(Math.ceil(left / step) * step) });
    }
    const micNow = () => (run.mic === 'on' ? (run.lost ? t().lost : now() - run.soundAt > NO_SOUND_MS ? t().noSound : t().on) : { starting: t().starting, noMic: t().noMic, quietOff: t().quietOff, longOff: t().longOff }[run.mic] ?? t().off);
    function headLine(right) { const l = time(); return `${l}${' '.repeat(Math.max(3, LINE_WIDTH - widthOf(l) - widthOf(right)))}${right}`; }
    function runScreen() {
      const { lines, done } = run, room = LINES - 2, keys = `${micNow()}   ${run.script ? t().scriptKeys : t().pointKeys}`;
      if (run.script) {
        const from = Math.max(0, run.at - 1);
        return pad([headLine(`${Math.round((100 * (run.at + 1)) / lines.length)}%`), ...lines.slice(from, from + room).map((l, i) => `${from + i === run.at ? '>' : '  '} ${l.text}`)], keys);
      }
      const all = lines.length, some = room - 1, from = between(run.at - 2, Math.max(0, all - some));
      const rows = lines.slice(from, from + some).flatMap((s, i) => {
        const here = from + i === run.at, mark = `${here ? '>' : '  '} ${done[from + i] ? '[x]' : '[  ]'} `;
        if (!here) return [`${mark}${cut(s, LINE_WIDTH - 8)}`];
        const [first, second] = wrap(s, LINE_WIDTH - 8, 2);
        return second ? [`${mark}${first}`, `          ${second}`] : [`${mark}${first}`];
      });
      return pad([headLine(`${done.filter(Boolean).length}/${all}`), ...rows], keys);
    }
    function pause(last = false) {
      if (screen !== 'run') return;
      const mic = run.mic === 'on' || run.mic === 'starting';
      micOff('off', last);
      run.pausedAt = now();
      choices = mic || run.how !== 'silent' ? [['mic', t().goOnMic], ['silent', t().goOnNoMic], ['end', t().end]] : [['silent', t().goOn], ['end', t().end]];
      screen = 'pause'; at = 0;
    }
    function goOn(mic) {
      run.from += now() - run.pausedAt;
      for (const k of ['firstVoice', 'lastVoice']) if (run[k]) run[k] += now() - run.pausedAt;      // the pace leaves the pause out
      run.pausedAt = 0; screen = 'run';
      Object.assign(run, { voicedAt: 0, found: false, lost: false });
      if (mic) micOn();
    }
    function finish() {
      ended = run; run = null; screen = 'report'; at = 0;
      report = { title: `${ended.how === 'rehearse' ? t().rehearsal : t().done}: ${talk.title}`, lines: reportLines(ended) };
    }
    function reportLines(run) {
      const w = t(), plan = talk.minutes * 60, took = clock(Math.floor(spent(run) / 1000)), chinese = mostlyChinese(talk.text);
      const lines = [plan ? fill(w.planned, { t: took, p: clock(plan) }) : fill(w.time, { t: took })];
      const seconds = ((run.lastVoice ?? 0) - (run.firstVoice ?? 0)) / 1000;
      if (seconds >= 20 && run.spoken >= 30) {
        const pace = Math.round((run.spoken / seconds) * 60), [low, high] = chinese ? [160, 260] : [110, 165];
        lines.push(`${fill(w.pace, { n: pace })} (${pace < low ? w.slow : pace > high ? w.fast : w.good})`);
      }
      const listened = run.spoken > 0;
      const missed = run.script ? (listened ? notHeard(talk.text, run.follower) : []) : run.lines.filter((_, i) => !run.done[i]);
      if (run.script) lines.push(fill(w.place, { n: Math.round((100 * (run.at + 1)) / run.lines.length) }));
      else lines.push(fill(w.said, { n: run.done.filter(Boolean).length, all: run.lines.length }));
      if (missed.length) lines.push(run.script ? w.notHeard : w.notTicked, ...missed.map((s) => `- ${cut(s, LINE_WIDTH - 2)}`));
      else if (!run.script || listened) lines.push(w.all);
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
    const under = () => run && screen !== 'report';                        // a talk is under way, or paused
    function showText(tool) {
      const room = LINES - 2, lines = linesOf(tool.text).map((l) => l.text), pages = [];
      for (let i = 0; i < lines.length; i += room) pages.push(lines.slice(i, i + room));
      micOff(); run = ended = null;
      text = { title: tool.title, pages: pages.length ? pages : [['']] };
      screen = 'text'; at = 0;
    }
    // Something sent from the computer: the page asks for it, and the computer answers when there is one.
    let asking = false, askAfter = 0, waiting = null, shownId = '';
    async function askForMore() {
      asking = true;
      try {
        const { id, tool } = await get('stage-wait');
        if (id && id !== shownId) waiting = { id, tool };
        else if (id) await post('stage-got', { id });                      // shown already; the computer did not hear that
      } catch { askAfter = now() + 15000; } finally { asking = false; }
    }
    function showSent() {
      if (!waiting || (under() && isOpen())) return;                       // never over a talk
      const { id, tool } = waiting;
      if (!takeOver(() => { gen++; lang = tool.lang ?? lang; if (tool.do === 'text') showText(tool); else showTalk(tool.talk); })) return;
      waiting = null; shownId = id;
      Promise.resolve(post('stage-got', { id })).catch(() => {});
    }

    return {
      take(tool) {
        if (tool.do === 'goOn') {
          if (!under()) { lang = tool.lang; return tell(t().none); }
          lang = tool.lang; if (screen !== 'pause') { screen = 'run'; pause(); }
          return open();
        }
        micOff(); run = ended = null; gen++;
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
        if (screen === 'start') {
          const size = talk.kind === 'script' ? fill(w.words, { n: countSpoken(talk.text) }) : fill(w.points, { n: pointLines(talk.text).length });
          return pad([cut(talk.title), `${size}${talk.minutes ? `, ${fill(w.minutes, { n: talk.minutes })}` : ''}`, '', ...choices.map(([, s], i) => row(s, i))], w.startKeys);
        }
        if (screen === 'run') return runScreen();
        if (screen === 'pause') return pad([`${w.pause}   ${time()}`, cut(talk.title), '', ...choices.map(([, s], i) => row(s, i)), '', w.pauseKeys], w.leaves);
        if (screen === 'report') { const room = LINES - 2; return pad([cut(report.title), ...report.lines.slice(at, at + room)], report.lines.length > room ? w.reportKeys : w.closeKeys); }
        if (screen === 'text') { const count = `  ${at + 1}/${text.pages.length}`; return pad([cut(text.title, LINE_WIDTH - count.length) + count, ...text.pages[at]], at + 1 < text.pages.length ? w.textKeys : w.theEnd); }
        return '';
      },
      tap() {
        if (screen === 'talks') { fetchTalk(talks[at].id, talks.rehearse); return; }
        if (screen === 'start') { begin(choices[at][0]); return; }
        if (screen === 'pause') { const what = choices[at][0]; if (what === 'end') finish(); else goOn(what === 'mic'); return; }
        if (screen === 'report') { ended = report = null; screen = ''; return leave(); }
        if (screen === 'run') { if (run.script) moveScript(1); else tick(run.at, !run.done[run.at]); }
        else if (screen === 'text') at = between(at + 1, text.pages.length - 1);
      },
      up() { this.move(-1); },
      down() { this.move(1); },
      move(by) {
        if (screen === 'run') {
          if (run.script) moveScript(by * (run.mic === 'on' ? 1 : LINES - 4));
          else run.at = between(run.at + by, run.lines.length - 1);
          return;
        }
        const most = { talks: talks.length - 1, start: choices.length - 1, pause: choices.length - 1, text: (text?.pages.length ?? 1) - 1, report: Math.max(0, (report?.lines.length ?? 0) - (LINES - 2)) }[screen] ?? 0;
        at = between(at + by * (screen === 'report' ? LINES - 3 : 1), most);
      },
      /** A double tap in a talk only pauses it: nobody should lose their notes in front of people. */
      close() {
        if (screen === 'run') { pause(true); return STAY; }
        if (screen === 'pause') { gen++; return; }                         // off the display, still there for "go on with my talk"
        micOff(); gen++; run = ended = null; talk = null; report = null; text = null; screen = '';
      },
      /** The app went to the background with the microphone on: it is off, and the talk waits. */
      hushed() { if (screen !== 'run') return; pause(); return STAY; },
      away() { gen++; if (screen === 'run') pause(); micOff(); if (screen === 'opening') screen = ''; },
      note: () => (under() ? t().waits : ''),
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
