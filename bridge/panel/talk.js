// Talk: a question said to the computer's own microphone, for someone without the glasses. Press to start, press to stop,
// 30 seconds at most. The display shows the glasses' own "Listening" the whole time the microphone is on. The sound goes to
// the address the phone sends its own to (ask-audio), and is kept nowhere.
//
// IT IS OFF. The microphone on the computer's page is new, and the owner decides about it: with false here the button does
// not exist, and no microphone is ever asked for (test/panel-talk.test.mjs). Before it is switched on: docs/security.md, "When the
// microphone is on".
export const TALK_ON = false;

import { pageLanguage } from '../glasses/language.js';

export const MOST_MS = 30000;
const SHORT = 16000 * 0.3;                                      // less than this is a slip of the hand
const W = {
  talk: ['Talk', '说话', '說話'], stop: ['Stop and send', '停止并发送', '停止並傳送'],
  here: ['Understood on this computer.', '在这台电脑上识别。', '在這台電腦上辨識。'],
  network: ['Understood on another computer in your network.', '在你网络里的另一台电脑上识别。', '在你網路裡的另一台電腦上辨識。'],
  program: ['Understood by a program you set up.', '由你设置的程序识别。', '由你設定的程式辨識。'],
  away: ['Your voice goes to {at}.', '你的声音会发送到 {at}。', '你的聲音會傳送到 {at}。'],
  asks: ['Your browser asks whether this page may use the microphone.', '浏览器正在询问是否允许这个页面使用麦克风。', '瀏覽器正在詢問是否允許這個頁面使用麥克風。'],
  no: ['This page may not use the microphone. Type instead. To allow it, look beside the address at the top of the browser. On a company computer, ask IT.',
    '这个页面不能使用麦克风。请改用打字。要允许它，请看浏览器顶部地址旁边。如果是公司的电脑，请问 IT 部门。', '這個頁面不能使用麥克風。請改用打字。要允許它，請看瀏覽器頂部網址旁邊。如果是公司的電腦，請問 IT 部門。'],
  none: ['No microphone was found on this computer. Type instead.', '这台电脑上没有找到麦克风。请改用打字。', '這台電腦上沒有找到麥克風。請改用打字。'],
  taken: ['The microphone did not start. Another program may be using it. Type instead, or try again.', '麦克风没有启动，可能正被别的程序使用。请改用打字，或者再试一次。', '麥克風沒有啟動，可能正被別的程式使用。請改用打字，或者再試一次。'],
  cannot: ['This browser cannot record on this page. Type instead.', '这个浏览器不能在这个页面录音。请改用打字。', '這個瀏覽器不能在這個頁面錄音。請改用打字。'],
  short: ['That was very short. Press Talk, speak, then press again.', '太短了。请按“说话”，说完再按一次。', '太短了。請按「說話」，說完再按一次。'],
  nothing: ['I heard nothing. Press Talk and try again.', '没有听到声音。请按“说话”再试一次。', '沒有聽到聲音。請按「說話」再試一次。'],
  wait: ['Talk has to wait.', '现在还不能说话。', '現在還不能說話。'],
};
const words = (key, values = {}) => W[key][{ zh: 1, 'zh-Hant': 2 }[pageLanguage()] ?? 0].replace('{at}', () => values.at ?? '');
/** Where the sound becomes text, in one line. */
export const whereHeard = (stt) => (stt?.mode === 'command' ? words('program') : !stt?.at || stt.at === 'here' ? words('here') : stt.at === 'network' ? words('network') : words('away', { at: stt.at }));
/** CanUEven's own window refuses every microphone, and stays so (app/main.cjs): no button there. */
export const mayTalk = () => TALK_ON && !/\bElectron\//.test(globalThis.navigator?.userAgent ?? '');

/** after: the element the button stands behind. stt(): what the computer says about its hearing. inSight(): is the display on
 *  the screen that is open. ready(): may a question be asked now. listens(on): the display shows "Listening", or no longer.
 *  send(pcm): asks what was said. inPage(text): the computer's own sentences in the language of the page. */
export function makeTalk({ after, stt, inSight, ready, listens, send, inPage = (text) => text }) {
  const row = document.createElement('p'), button = document.createElement('button'), line = document.createElement('span');
  row.id = 'talk-row'; row.className = 'buttons'; row.style.marginTop = '16px';
  Object.assign(button, { type: 'button', id: 'talk', className: 'btn' }); Object.assign(line, { id: 'talk-line', className: 'small soft' });
  line.setAttribute('role', 'status'); row.append(button, line); after.after(row);
  let turn = 0, on = null, told = '';                           // turn: a start that was given up finds another number here
  const draw = () => {
    row.setAttribute('lang', { zh: 'zh-Hans', 'zh-Hant': 'zh-Hant' }[pageLanguage()] ?? 'en'); row.translate = false;
    const name = words(on ? 'stop' : 'talk'), text = told || whereHeard(stt());
    if (button.textContent !== name) button.textContent = name;
    if (line.textContent !== text) line.textContent = text;
  };
  const tell = (text) => { told = text; draw(); };
  /** The microphone goes off, whatever else goes wrong. */
  function off() {
    const was = on; on = null; turn++;
    if (!was) return null;
    clearTimeout(was.timer);
    for (const track of was.stream?.getTracks() ?? []) { track.onended = null; track.stop(); }
    was.sound?.close().catch(() => {});
    if (was.shown) listens(false);
    return was;
  }
  function stop() {
    const was = off(); if (!was) return;
    const all = new Int16Array(was.pieces.reduce((n, p) => n + p.length, 0)); let at = 0;
    for (const p of was.pieces) { all.set(p, at); at += p.length; }
    if (all.length < SHORT) return tell(words('short'));
    tell(''); send(all.slice(0, 16000 * MOST_MS / 1000).buffer);
  }
  /** Off without sending: the page is left, or something else takes the display. */
  function cancel() { if (off()) tell(''); }
  async function start() {
    const now = stt();
    if (!now?.ok) return tell(`${words('wait')} ${now?.error ? inPage(now.error) : ''}`.trim());       // still being downloaded: how far it is
    if (!ready()) return;
    const media = globalThis.navigator?.mediaDevices;
    if (!media?.getUserMedia || typeof AudioWorkletNode !== 'function') return tell(words('cannot'));
    const mine = ++turn, here = { pieces: [], stream: null, sound: null, timer: 0, shown: false };
    on = here; tell(words('asks'));
    try {
      const stream = await media.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (mine !== turn) { for (const track of stream.getTracks()) track.stop(); return; }                // given up while the browser asked
      here.stream = stream;
      here.shown = true; listens(true); tell('');               // from the moment it is on, the display says so
      here.timer = setTimeout(stop, MOST_MS);
      for (const track of stream.getTracks()) track.onended = stop;                                      // pulled out, or switched off in the browser
      const sound = here.sound = new AudioContext();
      await sound.audioWorklet.addModule(new URL('./talk-worklet.js', import.meta.url).href);
      if (mine !== turn) return;
      const node = new AudioWorkletNode(sound, 'to-speech', { numberOfOutputs: 0 });
      node.port.onmessage = ({ data }) => { if (on === here) here.pieces.push(new Int16Array(data)); };
      sound.createMediaStreamSource(stream).connect(node);
      await sound.resume();
    } catch (e) {
      if (mine !== turn) return;
      off(); tell(words(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'no' : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? 'none' : e?.name === 'NotSupportedError' ? 'cannot' : 'taken'));
    }
  }
  button.onclick = () => (on ? (on.shown ? stop() : cancel()) : start());
  addEventListener('pagehide', cancel); document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && on) cancel(); });
  addEventListener('page-language', draw);
  draw();
  return { draw, cancel, listening: () => Boolean(on), heardNothing: () => tell(words('nothing')),
    /** The display went to another screen: the microphone does not stay on where nothing says so. */
    look() { if (on && !inSight()) cancel(); } };
}
