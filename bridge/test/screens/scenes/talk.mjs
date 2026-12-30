// Every screen of the tools that have to do with talking: captions and listening along, practice, help with a
// decision, the interpreter, and speaking without notes (with its talks, reports and sent texts). The real tools are
// driven by a clock, a microphone and a computer made here; a frame is taken at each state.
import { makeScreen } from '../capture.mjs';
import { homePicture } from '../../../glasses/voice.js';

const wait = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 4; i++) await wait(); };
const never = () => new Promise(() => {});
// the words app.html's own call() throws, in English also on a Chinese screen
const GONE = () => new Error("Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi? If so, scan the code again.");

/** A sound of a voice (ms long), or of a quiet room. */
function pcm(ms, level) {
  const out = new Int16Array(Math.round(ms * 16));
  for (let i = 0; i < out.length; i++) out[i] = Math.round((Math.sin(i / 7) + Math.sin(i / 3.1)) * 16384 * level * (level > 0.01 && i % 4000 > 3300 ? 0.03 : 1));
  return new Uint8Array(out.buffer);
}
const voice = (ms) => pcm(ms, 0.1), hush = (ms) => pcm(ms, 0.001);

/** The tools with a clock, a microphone and a computer of their own. reply(name, body): what the computer answers. */
function rig(lang, { mic = true, reply = () => ({}), get, ...more } = {}) {
  const g = { t: new Date(2026, 11, 23, 14, 0, 0).getTime(), onSound: null, reply };
  const made = makeScreen({
    lang, now: () => g.t,
    hear: typeof mic === 'function' ? mic : async (fn) => { if (!mic) return false; g.onSound = fn; return true; },
    deaf: () => {},
    post: async (name, body) => { const r = g.reply(name, body); const out = await r; if (out instanceof Error) throw out; return out; },
    get: get ?? (async () => ({})), ...more,
  });
  Object.assign(g, made);
  g.pass = (s) => { g.t += s * 1000; g.tools.tick(); };
  return g;
}

export default async function ({ add }) {
  for (const lang of ['en', 'zh']) {
    const zh = lang === 'zh', L = (en, cn) => (zh ? cn : en);
    const snap = (id, g, note = '') => add(id, lang, g.frame(), note);
    await captions(lang, zh, L, snap);
    await practice(lang, zh, L, snap);
    await decide(lang, zh, L, snap);
    await interpreter(lang, zh, L, snap);
    await stage(lang, zh, L, snap, add);
  }
}

// ---- captions and listening along --------------------------------------------------------
async function captions(lang, zh, L, snap) {
  const SAID = zh ? ['大家好，我们现在开始。', '会议改到星期四下午三点半，在214号会议室。', '请每个人带二十五份材料过来，打印店中午十二点关门，所以最好今天上午就去。', '玛丽亚，你能把预算发给我吗？', '我星期五之前要看到它，然后我们再讨论下一季度的计划和人员安排。', '午饭我们订了披萨。', '有人对花生过敏吗？', '那么今天就到这里。']
    : ['Hello everybody, let us start.', 'The meeting has moved to Thursday at 3:30 pm in room 214.', 'Please bring 25 copies each. The print shop closes at twelve, so it is best to go this morning before it gets busy.', 'Maria, could you send me the budget?', 'I need to see it by Friday, and then we can talk about the plan for next quarter and who does what.', 'We have ordered pizza for lunch.', 'Is anybody allergic to peanuts?', 'That is all for today.'];
  const HELD = [[], ['Thursday', '3:30 pm', 'room 214'], ['25 copies', 'twelve'], [], ['Friday'], [], [], []];
  const start = (listen) => ({ kind: 'captions', do: 'start', listen, lang });

  /** The microphone on, and `n` phrases heard. */
  async function on(n = 0, { listen = false, reply, ...more } = {}) {
    let i = 0;
    const g = rig(lang, { ...more, reply: (name, body) => reply?.(name, body) ?? (name.startsWith('captions-hear') ? { text: SAID[i % SAID.length], lang, held: HELD[i++ % HELD.length] } : { lines: [], here: true, words: '', after: '' }) });
    g.tools.take(start(listen)); g.tools.tap(); await settle();
    g.say = async (count) => { for (let k = 0; k < count; k++) { g.onSound(hush(2400)); g.onSound(voice(2000)); g.onSound(hush(1100)); g.t += 3000; await settle(); } };
    g.onSound?.(hush(300));
    await g.say(n);
    return g;
  }

  for (const listen of [false, true]) {
    const name = listen ? 'along' : 'cap';
    let g = rig(lang, {}); g.tools.take(start(listen)); snap(`${name}-ask`, g, 'before the microphone');
    g = rig(lang, { mic: never }); g.tools.take(start(listen)); g.tools.tap(); await settle(); g.tools.tick(); snap(`${name}-starting`, g);
  }
  let g = await on(0); snap('cap-waiting', g, 'on, nobody has spoken');
  g = await on(1); snap('cap-one', g, 'one phrase');
  g = await on(3); snap('cap-held', g, 'numbers held on the top line');
  g = await on(8); snap('cap-long', g, 'the display full');
  const LIKE = { code: 'es', en: 'Spanish', zh: L('Spanish', '西班牙语') };
  let foreign = 0; const WRONG = L(['Two years after the war, the enemy was there.', 'The party started in the first street at 10:30 in the morning.', 'And the people went to the water.'], ['两年以后战争结束了。', '聚会早上十点半在第一条街开始。', '人们去了水边。']);
  const spanish = (name) => (name.startsWith('captions-hear') ? { text: WRONG[foreign++ % WRONG.length], lang, held: [], like: LIKE } : null);
  g = await on(3, { reply: spanish }); snap('cap-like', g, 'a language that is not set in Settings');
  await g.say(2); snap('cap-like-later', g, 'the talk goes on, the hint does not come again'); g.tools.rest(); snap('cap-like-end', g, 'ended: what to say is still there');
  g.tools.up(); snap('cap-back', g, 'swiped up to read back');
  g = await on(0, { reply: (name) => (name.startsWith('captions-hear') ? { text: L('and then I think we should', '然后我觉得我们应该'), lang, held: [] } : null) });
  g.onSound(voice(2500)); await settle(); g.tools.tick(); snap('cap-unfinished', g, 'a phrase still being said');

  g = await on(1, {}); g.reply = () => GONE(); await g.say(1); g.tools.tick(); snap('cap-reaching', g, 'computer not answering');
  let open = null;
  g = await on(1);
  g.reply = () => new Promise((r) => { open = r; });
  for (let i = 0; i < 31; i++) { g.onSound(voice(3000)); g.onSound(hush(1000)); }
  g.reply = (name) => ({ text: SAID[1], lang, held: HELD[1] });
  open({ text: SAID[0], lang, held: [] }); await settle(); g.onSound(hush(100)); await settle(); g.tools.tick(); snap('cap-behind', g, 'phrases were given up');
  g = await on(2); g.t += 30 * 60000 - 45000; g.onSound(hush(100)); await settle(); g.tools.tick(); snap('cap-ends', g, 'the last minute before it stops by itself');
  g = await on(0, { listen: true }); snap('along-on', g, 'listening along: almost empty');
  g.onSound(voice(2000)); g.t += 30 * 60000 - 45000; g.onSound(hush(100)); g.tools.tick(); snap('along-ends', g);

  // a timer is up, and a second one: told beside "the microphone is on", until a swipe down
  const timer = (x, seconds, label) => x.tools.behind({ kind: 'timer', do: 'start', seconds, label, lang });
  for (const listen of [false, true]) {
    const name = listen ? 'along' : 'cap', x = rig(lang, { free: () => !x.onSound, reply: (what) => (what.startsWith('captions-hear') ? { text: SAID[1], lang, held: HELD[1] } : { lines: [SAID[1]], here: true, words: '', after: '' }) });
    timer(x, 5, L('pasta', '意大利面')); timer(x, 20, L('take the bread out of the oven', '把面包从烤箱里拿出来'));
    x.tools.take(start(listen)); x.tools.tap(); await settle(); x.onSound(hush(2400)); x.onSound(voice(2000)); x.onSound(hush(1100)); x.t += 6000; await settle(); x.tools.tick(); snap(`${name}-due`, x, 'a timer is up');
    if (!listen) { x.tools.tap(); await settle(); snap('cap-due-missed', x, 'what was missed, with a timer that is up'); x.tools.tap(); }
    x.t += 15000; x.onSound(hush(100)); x.tools.tick(); snap(`${name}-due-two`, x, 'a second one is up');
  }

  // what a tap brings up: what was missed
  g = await on(5, { reply: (name) => (name === 'captions-missed' ? never() : null) }); g.tools.tap(); await settle(); snap('cap-missed-busy', g);
  const missed = async (id, r, note) => { const x = await on(6, { reply: (name) => (name === 'captions-missed' ? r : null) }); x.tools.tap(); await settle(); snap(id, x, note); };
  await missed('cap-missed', { lines: zh ? ['会议改到星期四下午三点半，214室。', '每人带25份材料。'] : ['The meeting moved to Thursday 3:30 pm, room 214.', 'Bring 25 copies each.'], here: true, words: L('Maria, could you send me the budget?', '玛丽亚，你能把预算发给我吗？'), mark: '' }, 'summary and the last request');
  await missed('cap-missed-mark', { lines: zh ? ['会议改到星期四下午三点半，在三楼的214号会议室，请大家提前十分钟到场。', '每人带25份材料，打印店中午十二点关门。', '玛丽亚星期五之前要把预算发出来。', '午饭订了披萨。', '下一季度的计划下次讨论。'] : ['The meeting has moved to Thursday at 3:30 pm in room 214, and everybody should be there ten minutes early.', 'Bring 25 copies each; the print shop closes at twelve.', 'Maria owes the budget by Friday.', 'Pizza has been ordered for lunch.', 'The plan for next quarter comes next time.'], here: true, words: L('Maria, could you send me the budget and the plan for next quarter before the end of the week so that I can read it on the train?', '玛丽亚，你能在周末之前把预算和下一季度的计划发给我吗？这样我可以在火车上看一看。'), mark: L('(not from Work IQ)', '（未使用 Work IQ）') }, 'long summary with the Work IQ mark');
  await missed('cap-missed-nomodel', { lines: [], here: false, words: L('Maria, could you send me the budget?', '玛丽亚，你能把预算发给我吗？') }, 'no model on the computer');
  await missed('cap-missed-nosummary', { lines: [], here: true, words: '' }, 'model found nothing');
  await missed('cap-missed-noanswer', GONE(), 'computer did not answer');
  g = await on(0); g.tools.tap(); snap('cap-missed-nothing', g, 'tap before anything was said');

  // listening along: the last half minute
  const along = async (reply) => { const x = await on(0, { listen: true, reply }); for (let k = 0; k < 4; k++) { x.onSound(voice(4000)); x.onSound(hush(1000)); } return x; };
  g = await along((name) => (name === 'captions-hear' ? never() : null)); g.tools.tap(); await settle(); snap('along-writing', g);
  const long = SAID.slice(1, 5).join(zh ? '' : ' ');
  g = await along((name) => (name === 'captions-hear' ? { text: long, lang, held: [] } : null)); g.tools.tap(); await settle(); snap('along-heard', g, 'the newest at the bottom');
  g.tools.up(); snap('along-heard-back', g, 'swiped up');
  g = await along((name) => (name === 'captions-hear' ? { text: SAID[3], lang } : null)); g.tools.tap(); await settle(); snap('along-heard-short', g);
  g = await along((name) => (name === 'captions-hear' ? { text: '', lang } : null)); g.tools.tap(); await settle(); snap('along-nothing', g);
  g = await along((name) => (name === 'captions-hear' ? GONE() : null)); g.tools.tap(); await settle();
  for (let i = 0; i < 4; i++) { g.onSound(hush(100)); g.pass(2); await settle(); }
  snap('along-failed', g, 'could not be written out');
  let tries = 0;
  g = await on(0, { listen: true, reply: (name) => (name === 'captions-hear' ? (tries++ ? GONE() : { text: SAID[3], lang }) : null) });
  for (let k = 0; k < 10; k++) { g.onSound(voice(5000)); g.onSound(hush(1000)); }
  g.tools.tap(); await settle();
  for (let i = 0; i < 4; i++) { g.onSound(hush(100)); g.pass(2); await settle(); }
  snap('along-older-lost', g, 'the older part did not get through');

  const asked = async (id, r, note) => { const x = await along((name) => (name === 'captions-hear' ? { text: long, lang } : name === 'captions-asked' ? r : null)); x.tools.tap(); await settle(); x.tools.tap(); await settle(); snap(id, x, note); };
  await asked('along-asked-busy', never());
  await asked('along-asked', { words: L('Maria, could you send me the budget?', '玛丽亚，你能把预算发给我吗？'), after: L('I need to see it by Friday.', '我星期五之前要看到它。') });
  await asked('along-asked-none', { words: '' }, 'no clear question');
  await asked('along-asked-noanswer', GONE());

  // the microphone off, and why
  for (const why of ['left', 'worn', 'covered', 'display']) { g = await on(2); g.tools.rest(why); snap(`cap-off-${why}`, g); }
  g = await on(8); g.tools.up(); g.tools.close(); snap('cap-off-tap', g, 'a double tap while reading back');
  g = await on(0); g.tools.rest('left'); snap('cap-off-empty', g, 'nothing had been said');
  g = await on(8); g.tools.rest('left'); snap('cap-off-long', g, 'off with much to read');
  g = await on(2); g.t += 30 * 60000; g.tools.tick(); snap('cap-off-time', g);
  g = await on(2); g.onSound(hush(301000)); g.tools.tick(); snap('cap-off-quiet', g);
  g = await on(2); g.pass(7); snap('cap-off-sound', g);
  g = await on(2); g.reply = () => GONE(); await g.say(1); for (let i = 0; i < 4; i++) { g.onSound(hush(100)); g.t += 5000; await settle(); } snap('cap-off-lost', g);
  g = await on(2); g.reply = () => new Error(L('The speech model is still being fetched. Wait a minute, then start captions again.', '语音模型还在下载。请等一分钟，再重新打开字幕。'));
  for (let i = 0; i < 4; i++) { await g.say(1); g.t += 2000; } snap('cap-off-server-words', g, "the computer's own words as the reason");
  g = await on(2); g.reply = () => GONE(); await g.say(1); for (let i = 0; i < 4; i++) { g.onSound(hush(100)); g.t += 5000; await settle(); }
  g.reply = () => ({ text: SAID[4], lang, held: [] }); g.tools.tap(); await settle(); g.onSound(hush(2400)); g.onSound(voice(2000)); g.onSound(hush(1100)); await settle(); g.tools.tick(); snap('cap-again-gap', g, 'started again after a sentence was lost');
  g = await on(0, { mic: false }); snap('cap-off-mic', g);
  g = await on(0, { listen: true }); g.tools.rest('left'); snap('along-off', g);
}

// ---- practice ----------------------------------------------------------------------------
async function practice(lang, zh, L, snap) {
  const tool = (more = {}) => ({ kind: 'practice', lang, about: L('Asking my boss for a raise', '跟老板谈加薪'), who: L('Your boss', '老板'), role: 'boss', opener: L('Come in. You wanted to see me?', '请进。你找我有事吗？'), turns: 5, cloud: '', mark: '', ...more });
  const answer = L('I would like a raise. I took over the support team and we cut waiting times by half, so I think ten percent is fair.', '我想加薪。我接手了客服团队，把等待时间缩短了一半，所以我觉得百分之十比较合理。');
  const reply = L('I see. Money is tight this year. Why should I give it to you and not to somebody else in the team?', '明白了。今年预算很紧。为什么应该给你，而不是给团队里的别人？');
  const end = { good: L('You were concrete:', '你说得很具体：'), line: answer, weak: answer, better: L('You said "maybe" twice. Say it straight, like this:', '你说了 2 次“可能”。直接说会更有力，例如：'), say: L('I would like a ten percent raise, because we cut waiting times by half.', '我希望加薪百分之十，因为我们把等待时间缩短了一半。') };
  const make = async (more = {}, t = tool(), x = {}) => {
    const g = rig(lang, { reply: (name) => (name === 'practice-reply' ? { reply } : name === 'practice-end' ? end : name === 'practice-hear' ? { heard: answer } : {}), ...x, ...more });
    g.tools.take(t); return g;
  };
  const say = async (g) => { g.tools.typed(answer); await settle(); };

  let g = await make(); snap('prac-open', g, 'the opening line');
  g = await make({}, tool({ about: L('Telling my landlord that I am moving out at the end of next month and want the whole deposit back', '告诉房东我下个月底要搬走，并且希望把全部押金退给我，因为房子保持得很好'), who: L('The person the user has to talk to about the deposit and lease', '负责押金和租约的房东先生'), opener: L('Hello. I am very busy today, so please tell me quickly what it is that you wanted to talk about with me.', '你好。我今天很忙，请快一点告诉我，你到底想跟我谈什么事情。') })); snap('prac-open-long', g);
  g = await make({}, tool({ cloud: L('What you say is sent to OpenAI.', '你说的话会发送给 OpenAI。') })); snap('prac-open-cloud', g);
  g = await make({ mic: never }); g.tools.tap(); await settle(); g.tools.tick(); snap('prac-starting', g);
  g = await make(); g.tools.tap(); await settle(); g.tools.tick(); snap('prac-listening', g);
  g = await make(); g.tools.hold(); await settle(); g.tools.tick(); snap('prac-listening-held', g);
  g = await make(); g.tools.hold(); await settle(); g.tools.letGo(); g.tools.tick(); snap('prac-too-short', g);
  g = await make({ mic: false }); g.tools.tap(); await settle(); snap('prac-nomic', g);
  g = await make({ voice: () => false }); g.tools.tap(); snap('prac-types', g, 'no microphone at all');
  g = await make(); g.tools.tap(); await settle(); g.tools.rest(); snap('prac-stopped', g);
  g = await make(); g.tools.tap(); await settle(); g.tools.tap(); snap('prac-nothing', g, 'tap with no sound');
  g = await make({ reply: () => never() }); g.tools.tap(); await settle(); g.onSound(voice(1000)); g.tools.tap(); await settle(); snap('prac-hearing', g);
  g = await make({ reply: () => new Error(L('The computer took too long.', '电脑等了太久。')) }); g.tools.tap(); await settle(); g.onSound(voice(1000)); g.tools.tap(); await settle(); snap('prac-send-failed', g, 'the recording waits');
  g = await make({ reply: () => never() }); await say(g); snap('prac-thinking', g);
  g = await make({ reply: () => new Error(L('LM Studio is not running. Start it on the computer, load a model, and try again.', 'LM Studio 没有运行。请在电脑上打开它，加载模型，然后再试一次。')) }); await say(g); snap('prac-reply-failed', g);
  g = await make(); await say(g); snap('prac-turn', g, 'their answer');
  g = await make({}, tool({ mark: L('(not from Work IQ)', '（未使用 Work IQ）') })); await say(g); snap('prac-turn-mark', g);
  g = await make(); await say(g); g.tools.tap(); await settle(); g.tools.tick(); snap('prac-turn-listening', g);
  g = await make({ mic: false }); await say(g); g.tools.tap(); await settle(); snap('prac-turn-nomic', g);
  g = await make({}, tool({ turns: 1 })); await say(g); snap('prac-bye', g, 'the last line');
  g = await make({ reply: (name) => (name === 'practice-reply' ? { reply } : never()) }, tool({ turns: 1 })); await say(g); g.tools.tap(); await settle(); snap('prac-wait', g);
  g = await make({ reply: (name) => (name === 'practice-reply' ? { reply } : GONE()) }, tool({ turns: 1 })); await say(g); g.tools.tap(); await settle(); snap('prac-end-failed', g);
  g = await make({}, tool({ turns: 1, mark: L('(not from Work IQ)', '（未使用 Work IQ）') })); await say(g); g.tools.tap(); await settle(); snap('prac-result-good', g, 'what worked');
  g.tools.tap(); snap('prac-result-better', g, 'what to try');
  g.tools.tap(); snap('prac-menu', g);
  g.tools.down(); g.tools.tap(); snap('prac-tough-open', g, 'once more, tougher');
  await say(g); snap('prac-tough-turn', g);
  g = await make(); g.tools.typed(L('stop', '结束')); snap('prac-menu-short', g, 'ended before anything was answered');
  g = await make({ reply: () => ({ over: L('The settings were changed, so this practice has ended. Start it again.', '设置改过了，这次练习已经结束。请重新开始。') }) }); await say(g); snap('prac-over', g);
}

// ---- help with a decision ----------------------------------------------------------------
async function decide(lang, zh, L, snap) {
  const one = { kind: 'decide', lang, topic: L('The job offer', '要不要接受这份工作'), options: [] };
  const two = { kind: 'decide', lang, topic: '', options: zh ? ['坐火车', '开车'] : ['The red car', 'The blue car'] };
  const answers = zh ? ['工资更高。同事很好。离家近。', '每天要加班。通勤时间长。', '会错过学习新东西的机会。', '要放弃现在的团队。', '可能升职。', '公司可能裁员。我可能不适应新的管理方式，而且要从头开始建立信任，这需要很长时间。', '让他先问清楚再决定。']
    : ['Better pay. Nice people. It is close to home.', 'Long hours. The commute in winter.', 'I would miss the chance to learn something new.', 'I would give up my team.', 'A promotion.', 'The company could lay people off. I might not get on with the new way of managing, and I would have to build trust from nothing, which takes a long time.', 'Ask more questions first.'];
  const make = (tool = one, more = {}) => { const g = rig(lang, { reply: (name) => (name === 'practice-hear' ? { heard: answers[0] } : {}), ...more }); g.tools.take(tool); return g; };
  const type = (g, ...said) => { for (const s of said) g.tools.typed(s); };

  let g = make(); snap('dec-first', g);
  g = make({ ...one, topic: L('Move to Berlin with the whole family and start a new job there next summer', '明年夏天全家搬到柏林，并在那里开始一份新的工作，孩子也要转学') }); snap('dec-first-long-topic', g);
  g = make({ ...one, topic: '' }); snap('dec-first-no-topic', g);
  g = make(two); snap('dec-two-first', g);
  g = make(one, { mic: never }); g.tools.tap(); await settle(); g.tools.tick(); snap('dec-starting', g);
  g = make(); g.tools.tap(); await settle(); g.tools.tick(); snap('dec-listening', g);
  g = make(one, { reply: () => never() }); g.tools.tap(); await settle(); g.onSound(voice(1000)); g.tools.tap(); await settle(); snap('dec-hearing', g);
  g = make(one, { reply: () => GONE() }); g.tools.tap(); await settle(); g.onSound(voice(1000)); g.tools.tap(); await settle(); snap('dec-send-failed', g);
  g = make(one, { mic: false }); g.tools.tap(); await settle(); snap('dec-nomic', g);
  g = make(one, { mic: false }); type(g, answers[0]); g.tools.tap(); await settle(); snap('dec-nomic-second', g);
  g = make(); g.tools.hold(); await settle(); g.tools.letGo(); g.tools.tick(); snap('dec-too-short', g);
  g = make(); type(g, answers[0]); snap('dec-noted', g, 'what was heard above the next question');
  g = make(); type(g, ...answers.slice(0, 5)); type(g, answers[5]); snap('dec-noted-long', g);
  g = make(); type(g, ...answers); snap('dec-check', g, 'the last answer, shown once');
  g.tools.tap(); snap('dec-list', g, 'the list, first reason chosen');
  g.tools.tap(); snap('dec-list-star', g, 'marked as mattering most');
  for (let i = 0; i < 5; i++) g.tools.down(); snap('dec-list-middle', g);
  for (let i = 0; i < 20; i++) g.tools.down(); snap('dec-list-end', g);
  g = make(); type(g, ...answers); g.tools.tap(); for (let i = 0; i < 30; i++) g.tools.down(); snap('dec-list-bottom-nostar', g, 'at the end, nothing marked');
  g = make(); type(g, ...answers); g.tools.tap(); g.tools.tap(); for (let i = 0; i < 4; i++) g.tools.down(); g.tools.tap(); for (let i = 0; i < 30; i++) g.tools.down(); snap('dec-sum', g, 'what matters most');
  g = make(); type(g, ...answers); g.tools.tap(); for (let i = 0; i < 12; i++) { g.tools.tap(); g.tools.down(); } for (let i = 0; i < 20; i++) g.tools.down(); snap('dec-sum-many', g);
  g = make(two); type(g, ...answers.slice(0, 5)); g.tools.tap(); snap('dec-two-list', g);
  for (let i = 0; i < 6; i++) g.tools.down(); snap('dec-two-list-middle', g);
  g.tools.tap(); for (let i = 0; i < 30; i++) g.tools.down(); snap('dec-two-sum', g);
  g = make(); for (let i = 0; i < 7; i++) g.tools.down(); snap('dec-none', g, 'every question skipped');
}

// ---- the interpreter ---------------------------------------------------------------------
async function interpreter(lang, zh, L, snap) {
  const mine = lang;
  const THEM = {
    es: { code: 'es', name: L('Spanish', '西班牙语'), own: 'Español', type: 'O escriba aquí', listening: 'Escuchando', intro: 'Esta aplicación traduce lo que decimos.', online: '', dark: false, note: '' },
    ja: { code: 'ja', name: L('Japanese', '日语'), own: '日本語', type: '', listening: '聞いています', intro: '', online: '', dark: false, note: L('Japanese is often misheard: about 46 words in 100, and a small model translates it badly. Keep it short and check.', '日语常会听错（一百个词约错46个）。小模型的日语不好，请核对意思。请说短句。') },
    ar: { code: 'ar', name: L('Arabic', '阿拉伯语'), own: 'العربية', type: '', listening: 'أستمع', intro: '', online: '', dark: true, note: L('Arabic is often misheard: about 49 words in 100, and a small model translates it badly. Keep it short and check.', '阿拉伯语常会听错（一百个词约错49个）。请说短句。') },
  };
  const LIST = [['es', 'Spanish', '西班牙语'], ['fr', 'French', '法语'], ['de', 'German', '德语'], ['it', 'Italian', '意大利语'], ['pt', 'Portuguese', '葡萄牙语'], ['ja', 'Japanese', '日语'], ['ko', 'Korean', '韩语'], ['nl', 'Dutch', '荷兰语'], ['sv', 'Swedish', '瑞典语'], ['pl', 'Polish', '波兰语']].map(([code, en, cn]) => ({ ...THEM.es, code, name: L(en, cn) }));
  const theirs = L('Good morning. Where is the nearest station, please?', '早上好。请问最近的车站在哪里？');
  const heardTheirs = 'Buenos días. ¿Dónde está la estación más cercana, por favor?';
  const longTheirs = L('Good morning. I am looking for the nearest station, because my train leaves at 9:15 from platform 4 and I do not know this part of town at all. Somebody told me to go past the church and then turn left, but I cannot find the church either. Could you walk with me for a minute, or draw it on this map? I would be very grateful, and I am sorry to take up your time when you are clearly busy.', '早上好。我在找最近的车站，因为我的火车9点15分从4号站台出发，而我对这一带一点也不熟。有人告诉我走过教堂再向左拐，可是我连教堂也找不到。你能陪我走一分钟，或者在这张地图上画一下吗？非常感谢，看得出你很忙，耽误你的时间了，真不好意思。'.repeat(1));
  const my = L('I am allergic to peanuts.', '我对花生过敏。'), myOut = 'Soy alérgico a los cacahuetes.';
  const start = (them = THEM.es, more = {}) => ({ kind: 'interpreter', do: 'start', lang, mine, them, online: '', mark: '', ...more });
  const make = (tool = start(), over = {}, more = {}) => {
    const answers = {
      'interpret-hear': (name) => (/side=me/.test(name) ? { heard: my, side: 'me' } : { heard: heardTheirs, side: 'them' }),
      'interpret-say': (_n, b) => (b.to === tool.them?.code ? { text: myOut, parts: [], check: [], same: [] } : { text: b.text === myOut ? L('I am allergic to peanuts.', '我对花生过敏。') : theirs, parts: [], check: [], same: [] }),
      ...over,
    };
    const g = rig(lang, { ...more, reply: (name, body) => { const r = answers[name.split('?')[0]]; return typeof r === 'function' ? r(name, body) : r ?? {}; } });
    g.tools.take(tool); return g;
  };
  const speak = async (g) => { g.tools.tap(); await settle(); g.onSound?.(voice(1000), 'other'); g.tools.tap(); await settle(); await settle(); };
  const typed = async (g, text, side) => { g.tools.typed(text, side); await settle(); await settle(); };

  let g = make({ kind: 'interpreter', do: 'choose', lang, mine, languages: LIST, online: '', mark: '' }); snap('int-choose', g);
  for (let i = 0; i < 7; i++) g.tools.down(); snap('int-choose-scrolled', g);
  g = make(start(THEM.es, { online: 'OpenAI' })); snap('int-consent', g);
  g = make(start(THEM.es, { online: 'OpenAI + speech.a-very-long-server-name.example.com' })); snap('int-consent-long', g);
  g = make(); snap('int-ready', g, 'before the first word, painted');
  g = make(start(THEM.ja)); snap('int-ready-note', g, 'painted, with the note about the language');
  g = make(start(THEM.ar)); snap('int-ready-arabic', g);
  g = make(start(), {}, { hear: never }); g.tools.tap(); await settle(); g.tools.tick(); snap('int-starting', g);
  g = make(); g.tools.tap(); await settle(); g.tools.tick(); snap('int-listening', g);
  g = make(); g.tools.hold(); await settle(); g.tools.tick(); snap('int-listening-held', g);
  g = make(); g.tools.hold(); await settle(); g.tools.letGo(); g.tools.tick(); snap('int-too-short', g);
  g = make(start(), { 'interpret-hear': () => never() }); await speak(g); snap('int-hearing', g);
  g = make(start(), { 'interpret-say': () => never() }); await speak(g); snap('int-translating', g);
  g = make(); await speak(g); snap('int-theirs', g, 'their words in mine');
  g.tools.down(); snap('int-theirs-heard', g, 'second page: what was heard');
  g.tools.tap(); await settle(); g.tools.tick(); snap('int-listening-after', g, 'their last words under the sign');
  g = make(start(THEM.es, { mark: L('(not from Work IQ)', '（未使用 Work IQ）') }), { 'interpret-say': { text: longTheirs, check: ['9:15', '4'] } }); await speak(g); snap('int-theirs-long', g, 'page 1 of several');
  g.tools.down(); snap('int-theirs-long-2', g);
  g.tools.down(); snap('int-theirs-long-3', g);
  g = make(start(), { 'interpret-say': (_n, b) => (b.to === 'es' ? { text: myOut } : never()) }); await typed(g, my); snap('int-mine-checking', g);
  g = make(); await typed(g, my); snap('int-mine', g, 'typed, with what it means');
  g = make(start(), { 'interpret-hear': { heard: my, side: 'me' } }); await speak(g); snap('int-mine-spoken', g, 'spoken: heard and means');
  g = make(start(THEM.es, { mark: L('(not from Work IQ)', '（未使用 Work IQ）') }), { 'interpret-say': (_n, b) => (b.to === 'es' ? { text: 'Soy alérgico a las almendras. El tren sale a las 9:15 de la vía 4, Anna.', check: ['9:15'], same: ['Anna'] } : { text: L('I am allergic to almonds. The train leaves at 9:50 from platform 4, Anna.', '我对杏仁过敏。火车9点50分从4号站台出发。') }) });
  await typed(g, L('I am allergic to peanuts. The train leaves at 9:15 from platform 4, Anna.', '我对花生不过敏。火车9点15分从4号站台出发。')); snap('int-mine-check', g, 'CHECK and names');
  g.tools.down(); snap('int-mine-check-2', g);
  g = make(start(), { 'interpret-say': (_n, b) => (b.to === 'es' ? { text: myOut } : GONE()) }); await typed(g, my); snap('int-mine-noback', g);
  g = make(start(), { 'interpret-hear': { heard: longTheirs, side: 'me' }, 'interpret-say': (_n, b) => (b.to === 'es' ? { text: 'Buenos días. Busco la estación más cercana porque mi tren sale a las 9:15 de la vía 4 y no conozco esta parte de la ciudad. Alguien me dijo que pasara la iglesia y girara a la izquierda, pero tampoco encuentro la iglesia. ¿Podría acompañarme un minuto o dibujarlo en este mapa?' } : { text: longTheirs }) });
  await speak(g); snap('int-mine-long', g); g.tools.down(); snap('int-mine-long-2', g); g.tools.down(); snap('int-mine-long-3', g); g.tools.down(); snap('int-mine-long-4', g);
  const jaParts = [{ text: 'すみません。', say: 'sumimasen' }, { text: '駅は', say: 'eki wa' }, { text: 'どこ', say: 'doko' }, { text: 'ですか？', say: 'desu ka' }, { text: 'ピーナッツ', say: 'pīnattsu' }, { text: 'アレルギーが', say: 'arerugī ga' }, { text: 'あります。', say: 'arimasu' }];
  const jaBack = L('Excuse me. Where is the station? I have a peanut allergy.', '不好意思。车站在哪里？我对花生过敏。');
  g = make(start(THEM.ja), { 'interpret-say': (_n, b) => (b.to === 'ja' ? { text: jaParts.map((p) => p.text).join(''), parts: jaParts } : { text: jaBack }) }); await typed(g, jaBack); snap('int-mine-sound', g, 'how to read it aloud');
  g.tools.down(); snap('int-mine-sound-2', g);
  g = make(start(THEM.ar), { 'interpret-say': (_n, b) => (b.to === 'ar' ? { text: 'أنا أعاني من حساسية الفول السوداني.' } : { text: my }) }); await typed(g, my); snap('int-mine-dark', g, 'letters the glasses have not');
  g = make(start(THEM.ar), { 'interpret-hear': { heard: 'أين المحطة؟', side: 'them' }, 'interpret-say': { text: L('Where is the station?', '车站在哪里？') } }); await speak(g); g.tools.down(); snap('int-theirs-dark-heard', g);
  const phrase = { kind: 'interpreter', do: 'phrase', lang, mine, them: THEM.ja, online: '', mark: '', asked: jaBack, text: jaParts.map((p) => p.text).join(''), parts: jaParts };
  g = make(phrase, { 'interpret-say': { text: jaBack } }); await settle(); snap('int-phrase', g, '"how do I say" answered');
  g.tools.down(); snap('int-phrase-2', g);
  g = make({ ...phrase, them: THEM.es, asked: my, text: myOut, parts: [] }, { 'interpret-say': { text: my } }); await settle(); snap('int-phrase-short', g);

  g = make(start(), { 'interpret-hear': { heard: '' } }); await speak(g); snap('int-nothing', g);
  g = make(start(), { 'interpret-say': { text: '' } }); await speak(g); snap('int-failed', g);
  g = make(start(), {}, { hear: async () => false }); g.tools.tap(); await settle(); snap('int-nomic', g);
  g = make(start(), {}, { voice: () => false }); g.tools.tap(); snap('int-typeit', g);
  g = make(); g.tools.tap(); await settle(); g.tools.rest(); snap('int-stopped', g);
  g = make(start(), { 'interpret-hear': GONE() }); await speak(g); snap('int-resend', g, 'did not get through');
  g = make(start(), { 'interpret-say': new Error(L('The model could not be loaded on the computer. Open LM Studio, choose a smaller model, and try again.', '电脑上的模型加载不了。请打开 LM Studio，换一个小一点的模型，再试一次。')) }); await speak(g); snap('int-resend-heard', g, 'did not get through, with the words heard');
}

// ---- speaking without notes --------------------------------------------------------------
async function stage(lang, zh, L, snap, add) {
  const POINTS = { id: 'a'.repeat(12), title: L('Monday update', '周一例会'), kind: 'points', minutes: 5, text: zh ? '欢迎大家\n第三季度收入增长百分之十二\n成本和预算\n利兹的新办公室\n感谢团队\n下一步的计划' : 'Welcome everyone\nRevenue up 12 percent\nCosts | budget\nNew office in Leeds\nThank the team\nWhat happens next' };
  const LONG = { id: 'b'.repeat(12), title: L('Quarterly business review for the whole European sales and support organisation', '面向整个欧洲销售与客户支持部门的季度业务回顾会议'), kind: 'points', minutes: 20, text: zh ? '开场\n第三季度收入增长了百分之十二，主要来自续约和新的企业客户，特别是在德国和北欧地区，我们需要说明哪些增长可以持续，哪些只是一次性的订单，并且提醒大家明年的目标更高\n成本控制措施以及明年预算的主要变化和原因说明\n利兹新办公室的搬迁时间表、座位安排和远程办公政策\n感谢团队\n问答' : 'Opening\nRevenue rose 12 percent in the third quarter, mostly from renewals and new enterprise customers in Germany and the Nordics, and we should say which part of that growth will last and which was a one-off order, then remind everyone that the target for next year is higher\nCost control measures and the main changes to the budget for next year and why\nThe timetable for the move to the new Leeds office, seating and remote work\nThank the team\nQuestions' };
  const SCRIPT = { id: 'c'.repeat(12), title: L('Wedding speech', '婚礼致辞'), kind: 'script', minutes: 3, text: zh ? '大家晚上好。我叫小明，从六岁起就认识新郎了。\n有一次他冒着大雪开了两百公里，只为给我送一把备用钥匙。\n这件事足以说明他是什么样的人。现在说说新娘。\n因为她，他买了第二盆植物。第一盆是孤独死的。\n请大家举杯，祝这对幸福的新人。' : 'Good evening everyone. My name is Alex, and I have known the groom since we were six years old.\nHe once drove two hundred miles in the snow to bring me a spare key.\nThat tells you everything about him. Now, about the bride.\nShe is the reason he bought a second plant. The first plant died of loneliness.\nPlease raise your glasses to the happy couple.' };
  const open = (talk = POINTS, more = {}) => ({ kind: 'stage', do: 'open', lang, talk, ...more });
  const make = (talk = POINTS, more = {}, tool) => { const g = rig(lang, { reply: () => ({ text: '' }), ...more }); g.tools.take(tool ?? open(talk)); return g; };
  const run = async (talk = POINTS, how = 'mic', more = {}) => { const g = make(talk, more); if (how === 'silent') g.tools.down(); if (how === 'rehearse') { g.tools.down(); g.tools.down(); } g.tools.tap(); await settle(); g.tools.tick(); return g; };
  /** `n` pieces of speech, `gap` seconds apart, each heard as `text`. */
  const speak = async (g, text, n = 1, gap = 10) => { g.reply = () => ({ text }); for (let i = 0; i < n; i++) { g.onSound(voice(2500)); await wait(); g.onSound(hush(700)); await settle(); g.t += gap * 1000; } g.onSound(hush(100)); await settle(); g.tools.tick(); };

  // choosing a talk
  const talks = (zh ? ['周一例会', '婚礼致辞', '面向整个欧洲销售与客户支持部门的季度业务回顾会议和明年的计划', '预算', '新员工欢迎', '产品发布', '退休送别', '家长会', '项目总结'] : ['Monday update', 'Wedding speech', 'Quarterly business review for the whole European sales and support organisation', 'Budget', 'Welcome for new staff', 'Product launch', 'Farewell for Sam', 'Parents evening', 'Project wrap-up']).map((title, i) => ({ id: `${i}`.repeat(12), title }));
  let g = make(null, {}, { kind: 'stage', do: 'talks', lang, talks: talks.slice(0, 2) }); snap('stage-talks', g);
  g = make(null, {}, { kind: 'stage', do: 'talks', lang, talks }); for (let i = 0; i < 7; i++) g.tools.down(); snap('stage-talks-many', g);
  g = make(null, { get: () => never() }, { kind: 'stage', do: 'talks', lang, talks }); g.tools.tap(); g.tools.tick(); snap('stage-opening', g);
  g = make(null, { get: async () => { throw GONE(); } }, { kind: 'stage', do: 'talks', lang, talks }); g.tools.tap(); await settle(); snap('stage-gone', g);
  g = rig(lang); g.tools.take({ kind: 'stage', do: 'goOn', lang }); snap('stage-none', g);
  g = make(); snap('stage-start', g);
  g.tools.down(); g.tools.down(); snap('stage-start-rehearse', g);
  g = make(LONG); snap('stage-start-long', g);
  g = make({ ...SCRIPT, minutes: 0 }); g.tools.down(); snap('stage-start-script-noplan', g);

  // a talk with points
  g = await run(POINTS, 'mic', { mic: never }); snap('run-starting', g);
  g = await run(); snap('run-on', g, 'mic on, first point');
  g.tools.tap(); snap('run-ticked', g);
  g.t += 3000; g.tools.up(); snap('run-on-done-point', g, 'looking at a ticked point');
  g = await run(POINTS, 'silent'); snap('run-silent', g, 'mic off');
  g = await run(POINTS, 'mic', { mic: false }); snap('run-nomic', g);
  g = await run(); g.t += 100000; g.onSound(voice(100)); g.tools.tick(); snap('run-left-2min', g);
  g = await run(); g.t += 372000; g.onSound(voice(100)); g.tools.tick(); snap('run-over', g);
  g = await run({ ...POINTS, minutes: 0 }); g.t += 754000; g.onSound(voice(100)); g.tools.tick(); snap('run-noplan', g);
  g = await run(); for (let i = 0; i < 6; i++) { g.t += 3000; g.tools.tap(); } g.onSound(voice(100)); g.tools.tick(); snap('run-all-done', g);
  g = await run(LONG); g.tools.down(); snap('run-long-point', g);
  g.tools.down(); g.tools.down(); g.tools.down(); g.tools.down(); snap('run-last-point', g);
  g = await run(); g.pass(7); snap('run-nosound', g);
  g = await run(); g.t += 301000; g.onSound(hush(100)); g.tools.tick(); snap('run-quietoff', g);
  g = await run(); g.t += 2 * 3600000 + 1000; g.onSound(voice(500)); g.tools.tick(); snap('run-longoff', g);
  g = await run(); g.reply = () => GONE(); g.onSound(voice(2500)); await wait(); g.onSound(hush(700)); await settle(); g.tools.tick(); snap('run-lost', g);
  g = await run(); g.reply = () => new Error('A speech program is set up, so what is built into CanUEven is not used.'); g.onSound(voice(2500)); await wait(); g.onSound(hush(700)); await settle(); g.tools.tick(); snap('run-nohearing', g);
  // a timer is set first, then the talk begins; it runs out in the middle of it
  const withTimers = async (talk, ...timers) => { const g = rig(lang, { reply: () => ({ text: '' }) }); for (const [seconds, label] of timers) g.tools.behind({ kind: 'timer', do: 'start', lang, seconds, label }); g.tools.take(open(talk)); g.tools.tap(); await settle(); g.t += 61000; g.onSound(voice(100)); g.tools.tick(); return g; };
  g = await withTimers(POINTS, [60, L('pasta', '意面')]); snap('run-due', g, 'a timer is up, at the edge of the talk');
  g = await withTimers(POINTS, [30, L('take the roast out of the oven before it burns', '把烤肉从烤箱里拿出来免得烤焦')], [60, L('pasta', '意面')]); snap('run-due-two', g, 'two due at once');
  g = await withTimers(SCRIPT, [60, L('pasta', '意面')]); snap('script-due', g);

  // a script
  g = await run(SCRIPT); snap('script-first', g);
  g.tools.down(); g.tools.down(); g.tools.down(); snap('script-middle', g);
  for (let i = 0; i < 20; i++) g.tools.down(); snap('script-end', g);
  g = await run(SCRIPT, 'silent'); g.tools.down(); snap('script-silent', g, 'mic off: a swipe moves several lines');
  g = await run(SCRIPT); g.t += 250000; g.onSound(voice(100)); g.tools.tick(); snap('script-over', g);

  // paused
  g = await run(); g.tools.close(); snap('pause-mic', g);
  g = await run(POINTS, 'silent'); g.tools.close(); snap('pause-silent', g);
  g = await run(LONG, 'rehearse', { mic: false }); g.tools.close(); g.tools.down(); snap('pause-rehearsal-nomic', g);
  g = await run(); g.tools.close(); g.t += 2000; g.tools.down(); g.tools.down(); g.tools.tap();
  add('pause-home-note', lang, { picture: homePicture({ lang, time: '14:00', notes: g.tools.notes, words: '' }) }, 'the first screen while a talk waits');

  // reports
  const report = async (talk, how, speech, { ticks = 0, moves = 0, gap = 10, pieces = 4 } = {}) => {
    const x = await run(talk, how);
    for (let i = 0; i < ticks; i++) { x.t += 3000; x.tools.tap(); }
    if (speech) await speak(x, speech, pieces, gap);
    for (let i = 0; i < moves; i++) x.tools.down();
    x.t += 30000; x.onSound?.(hush(100)); x.tools.close(); x.t += 2000; x.tools.down();
    x.tools.up(); x.tools.up(); x.tools.up(); x.tools.down(); x.tools.tap(); await settle(); x.tools.tick();
    return x;
  };
  const words = (n) => (zh ? '好的我们接下来看一看这个问题'.repeat(9).slice(0, n) : 'so let us now have a look at that and see where we are with it today '.repeat(9).split(' ').slice(0, n).join(' '));
  g = await report(POINTS, 'silent', '', {}); snap('report-silent-none', g, 'nothing ticked');
  g.tools.tap(); snap('report-silent-none-2', g, 'after a tap');
  g = await report(POINTS, 'silent', '', { ticks: 6 }); snap('report-all', g, 'nothing left out');
  g = await report(POINTS, 'rehearse', words(zh ? 40 : 20), {}); snap('report-rehearsal', g, 'with a pace');
  g = await report(POINTS, 'mic', words(zh ? 14 : 9), { pieces: 4 }); snap('report-pace-slow', g);
  g = await report(POINTS, 'mic', words(zh ? 100 : 75), { pieces: 4 }); snap('report-pace-fast', g);
  g = await report(LONG, 'silent', '', {}); snap('report-long', g);
  g.tools.down(); snap('report-long-2', g);
  g.tools.down(); g.tools.down(); snap('report-long-3', g);
  g = await report({ ...POINTS, minutes: 0 }, 'silent', '', { ticks: 2 }); snap('report-noplan', g);
  g = await report(SCRIPT, 'mic', '', { moves: 30 }); snap('report-script-unheard', g, 'a script, nothing heard');
  g = await report(SCRIPT, 'rehearse', zh ? '大家晚上好我叫小明从六岁起就认识新郎了' : 'Good evening everyone my name is Alex and I have known the groom since we were six years old', { pieces: 1, moves: 30 }); snap('report-script-missed', g, 'sentences not heard');
  g = await report(SCRIPT, 'mic', zh ? '大家晚上好我叫小明从六岁起就认识新郎了' : 'Good evening everyone my name is Alex and I have known the groom since we were six years old', { pieces: 1 }); snap('report-script-sofar', g, 'stopped early');

  // text sent from the computer
  const text = (title, body) => make(null, {}, { kind: 'stage', do: 'text', lang, title, text: body });
  g = text(L('From the computer', '来自电脑'), L('Door code 4711.\nThe taxi comes at 7.', '门禁密码4711。\n出租车7点到。')); snap('sent-short', g);
  const longText = zh ? Array(6).fill('这是从电脑发到眼镜上的一段较长的文字，用来阅读笔记、地址或一段讲稿。每一页都在屏幕上停留，滑动翻页。').join('\n\n') : Array(6).fill('This is a longer piece of text sent from the computer to the glasses, for notes, an address or a part of a speech to be read. Each page stays until a swipe turns it.').join('\n\n');
  g = text(LONG.title, longText); snap('sent-long', g, 'first page, long title');
  for (let i = 0; i < 10; i++) g.tools.down(); snap('sent-long-end', g, 'last page');
}
