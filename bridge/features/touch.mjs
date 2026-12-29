// The first hour and every day: "help" and "what can you do", "what do you hold?" and "forget
// everything", answered at once from facts, without the model. So they work while the model is
// not ready too. How far the phone got is kept here as well, for the steps on Home.
import { sent } from '../providers.mjs';
import { hostOnInternet, lanInterfaces, hasSpeech } from '../lib.mjs';
import { isHere, LEAVES, LEAVES_ALONE, ZH_LEAVES, ZH_LEAVES_ALONE } from './said.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { companyFor } from '../builder/model.mjs';
import { ZH as PRIVACY_ZH, goesToo } from '../glasses/privacy.js';
import { wordsIn } from '../glasses/language.js';
import { heardWords } from './interpreter.mjs';
import { GROUPS, SAYINGS } from '../glasses/sayings.js';
import { answersHeld } from './desk.mjs';
import { askedBefore, pictureHeld } from './photo.mjs';
import { inTaiwan } from './taiwan.mjs';

// ---- what was asked for ---------------------------------------------------------------
const POLITE = /^(?:(?:hey|ok|okay|please|now|so|can you|could you|would you|i want you to|i'd like you to)[\s,]+)*/i;
const APP = '(?:this|this app|this thing|the app|the glasses|these glasses|can you even|canueven)';
const THESE = `(?:it|these|${APP})`;
const TALK = '(?:the |this |our |my )?(?:whole )?(?:conversation|chat|history)';
const DROP = '(?:forget|delete|erase|clear|wipe)', MINE = '(?:questions|answers|voice|words|data|conversations?|recordings|chats?|notes)';
const EN = [
  ['help', /^(?:help|help me|i need help|(?:show|open)(?: me)?(?: the)? help|what (?:else )?can you do(?: for me)?|what (?:else )?can you help(?: me)? with|what are you able to do|what (?:else )?can i (?:say|ask)(?: to)? you|what (?:else )?can (?:these|the|my) glasses do|show me what you can do|show me around)$/i],
  ['guide', /^(?:(?:show|start|repeat|open)(?: me)? )?(?:the )?(?:first steps?|tour|tutorial|introduction)(?: again)?$/i],
  ['hold', new RegExp(`^(?:what (?:do|did|have) you (?:hold|held|fold|keep|kept|store|stored|save|saved|remember|remembered|record|recorded)(?: (?:about|on|of) me)?|what do you (?:know about|have on) me|do you (?:keep|store|save|record|remember) (?:me|this|anything|everything|my ${MINE}|what i (?:say|said|ask))|are you (?:recording|listening)(?: to)?(?: me)?(?: now| right now)?|is (?:the |your )?(?:microphone|mic) on(?: now| right now)?|where (?:do my ${MINE} go|are my ${MINE} (?:kept|saved|stored))|who can (?:see|hear|read) (?:my ${MINE}|what i (?:say|ask))|${LEAVES})$`, 'i')],
  ['forget', new RegExp(`^(?:${DROP} (?:everything|it all|all of it|all of this|everything (?:(?:that )?you (?:know|have|hold|keep|kept|saved|stored|remember) )?(?:about|on|of|from) me|(?:everything|all) (?:i|we)(?: have|'ve)?(?: just)? (?:said|asked|talked about)|(?:everything|all)(?: that)? i(?: have|'ve)? told you|(?:all )?(?:of )?my data|your memory)|forget all)(?: now)?$`, 'i')],
  ['new', new RegExp(`^(?:(?:${DROP}|end|reset) (?:${TALK}|what we(?: have|'ve)?(?: just)? (?:said|talked about))|(?:(?:start|begin)(?: a)? )?(?:new|fresh) (?:conversation|chat|topic)|start (?:over|again from the beginning)|change (?:the )?(?:topic|subject))$`, 'i')],
  ['model', /^(?:which|what) (?:ai |language )?model (?:is this|are you|do you use|are you using|is (?:this|it) using|am i (?:using|talking to))$/i],
  ['leave', new RegExp(`^how (?:do|can) i (?:leave|close|quit|exit|stop|get out of) ${APP}$`, 'i')],
];
// Said in the middle of a conversation these are about its subject ("how does it work?", "what
// should I say?"), so they are taken for these only when nothing has been asked yet.
const EN_FIRST = [
  ['help', new RegExp(`^(?:how (?:does|do) ${THESE} work|how (?:do|can) i use ${THESE}|what can i do(?: here| with ${THESE})?|what (?:else )?(?:can|do|should) i (?:say|ask)|(?:give me |show me )?(?:some )?examples|instructions)$`, 'i')],
  ['hold', new RegExp(`^(?:is (?:this|it) private|who can (?:see|hear|read) (?:this|me)|${LEAVES_ALONE})$`, 'i')],
  ['leave', /^how (?:do|can) i (?:leave|exit|quit)$/i],
];
// With a picture held, this one is about what is in it (a phone, a car)
const ITS_MODEL = /^(?:(?:which|what) model is this|这是(?:什么|哪个)模型)$/i;
// ... and so are these, but not "how do I use this app" or "how do the glasses work"
const USE_IT = /\b(?:it|this|these)(?: thing)?(?: work)?$|^(?:这个|这)?(?:要)?怎么(?:用|使用)$/i;
// One short word gives Whisper little to go on: "help" came out as "Hell" with three computer voices of
// three, and "hold" as "fold" (above) with two. Only as the whole of what was said, never typed.
const COURTESY = /^(?:(?:please|thanks|thank you|ok|okay|good ?night|请|請|谢谢|謝謝|晚安|好的?)[\s,.!，。！、]+|(?:请|請|谢谢|謝謝|晚安)(?=[忘删刪清把]))+/iu;
const COURTESY_END = /(?:[\s,.!，。！、]+(?:please|thanks|thank you|ok|okay|good ?night|请|請|谢谢|謝謝|晚安)|(?:谢谢|謝謝|晚安)(?:你)?)+$/iu;
const MISHEARD = /^(?:hell|helps|helped)$/i;
const ZH_POLITE = /^(?:请问?|麻烦你?|帮我|你?能不能|可以|可不可以|我想|我要)+/u;
const ZH_DROP = '(?:忘掉|忘记|忘了|删掉|删除|删了|清除|清空)', ZH_ALL = '(?:一切|所有|全部|所有的?(?:东西|内容|事|事情|数据|记录)|我的(?:所有)?数据)', ZH_TALK = '(?:对话|谈话|聊天|聊天记录)';
const ZH = [
  ['help', /^(?:帮助|帮帮我|打开帮助|显示帮助|你(?:还)?(?:能|会|可以)(?:帮我)?(?:做|干)?(?:什么|些什么|哪些事)|你(?:还)?有(?:什么|哪些)功能|我(?:还)?(?:能|可以)问(?:你)?(?:什么|些什么)|我(?:还)?(?:能|可以)对你说(?:什么|些什么))$/u],
  ['guide', /^(?:再)?(?:看|看看|显示|打开)?(?:一下|一遍)?(?:新手)?(?:教程|入门|第一步)$/u],
  ['hold', /^(?:你(?:都)?(?:保存|存|记住|记录|留)了?(?:我的?)?(?:什么|些什么|哪些东西)|你(?:知道|了解)我(?:的)?什么|你(?:在|会|有没有|没有)(?:录音|听|听我说话)|麦克风(?:现在)?(?:是)?开着的?|我的问题(?:会)?(?:发|送|传)到哪里?|谁能(?:看到|听到)(?:我的问题|我说的话)|[谁誰]能看到我的(?:[笔筆][记記]|[记記]事)|我的(?:[笔筆][记記]|[记記]事)都?(?:保存|存|放)在哪[里裡裏]?|你[会會]?(?:保存|存)我的(?:[笔筆][记記]|[记記]事)[吗嗎]?)$/u],
  ['hold', new RegExp(`^(?:${ZH_LEAVES})$`, 'iu')],
  ['forget', new RegExp(`^(?:${ZH_DROP}${ZH_ALL}|把?${ZH_ALL}(?:都|全)?${ZH_DROP})$`, 'u')],
  ['forget', new RegExp(`^${ZH_DROP}我(?:告诉|跟)(?:过)?你(?:说)?(?:过)?的?(?:一切|所有|全部)(?:的)?(?:东西|内容|事情?|话)?$`, 'u')],
  ['new', new RegExp(`^(?:(?:${ZH_DROP}|结束|重置)(?:这个|这次|刚才的|我们的|所有)?${ZH_TALK}|(?:忘掉|忘记|忘了)(?:我)?刚才说的(?:话)?|(?:开始|来)?(?:一?个)?新的?(?:对话|聊天|话[题題])|[换換]个话[题題]|重新开始)$`, 'u')],
  ['model', /^(?:你(?:用的)?是(?:什么|哪个)模型|这是(?:什么|哪个)模型|你(?:在)?用(?:的)?(?:什么|哪个)模型)$/u],
  ['leave', /^怎么(?:退出|关掉|关闭)(?:这个应用|应用)?$/u],
];
const ZH_FIRST = [['help', /^(?:(?:这个|这|眼镜)?(?:要)?怎么(?:用|使用)|使用说明|我(?:还)?(?:能|可以|该|应该)说(?:些)?什么)$/u], ['hold', new RegExp(`^(?:谁能(?:看到|听到)(?:这个)?|这(?:个)?(?:是)?(?:私密|保密)的|${ZH_LEAVES_ALONE})$`, 'iu')]];
// Traditional characters in the words above, so that one spelling of each pattern is enough
const PLAIN = Object.fromEntries('嗎吗 剛刚 幫帮 請请 煩烦 給给 顯显 開开 還还 會会 個个 麼么 問问 說说 話话 記记 錄录 刪删 關关 閉闭 這这 誰谁 聽听 對对 談谈 結结 傳传 發发 鏡镜 東东 們们 裡里 裏里 麥麦 風风 應应 該该 數数 據据 條条 離离 內内 電电 腦脑 雲云 聯联 網网 軟软 聲声 題题 資资'.split(' ').map((p) => [...p]));
const first = (list, s) => { const found = list.find(([, is]) => is.test(s)); return found ? { do: found[0] } : null; };
const plain = (s) => [...s].map((ch) => PLAIN[ch] ?? ch).join('');

/** What a sentence asks for: { do: 'help' | 'guide' | 'hold' | 'forget' | 'new' | 'model' | 'leave' }, or null when it is
 *  an ordinary question ("help me with my homework", "forget it"). talking: something was asked before
 *  it. spoken: it went through speech-to-text, which can mishear. picture: one is held, and "how do I use
 *  this?" is about what is in it; "how do I leave?" is not, whatever was asked before. */
export function touchRequest(text, talking = false, spoken = false, picture = false) {
  const whole = String(text ?? '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().replace(/[\s.!?,。！？，…]+$/u, '');
  if (!whole || whole.length > 80) return null;
  const early = (list, s) => { const found = first(list, s); return picture && found?.do === 'leave' ? found : talking || (picture && found?.do === 'help' && USE_IT.test(s)) ? null : found; };
  // "forget everything, please. Good night": manners around the order must not send it to a model instead
  const bare = whole.replace(COURTESY, '').replace(COURTESY_END, '').trim();
  if (bare !== whole && touchRequest(bare, talking, spoken, picture)?.do === 'forget') return { do: 'forget' };
  if (/[\u3400-\u9fff]/.test(whole)) {
    const s = plain(whole).replace(/\s/g, '').replace(ZH_POLITE, '').replace(/(?:吧|吗|呢|啊|谢谢)+$/u, '');
    return picture && ITS_MODEL.test(s) ? null : first(ZH, s) ?? early(ZH_FIRST, s);
  }
  const s = whole.replace(POLITE, '').replace(/,? (?:please|thanks|thank you)$/i, '');
  if (spoken && MISHEARD.test(s)) return { do: 'help' };
  return picture && ITS_MODEL.test(s) ? null : first(EN, s) ?? early(EN_FIRST, s);
}

// ---- what is true on this computer ------------------------------------------------------
const chineseOnly = (cfg) => cfg.languages?.length === 1 && cfg.languages[0] === 'zh';
const inChinese = (ctx) => ctx.zh || chineseOnly(ctx.cfg);
const langOf = (ctx) => (!inChinese(ctx) ? 'en' : ctx.cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh');
const who = (ctx, zh) => (isHere(ctx.cfg.llmUrl) ? (zh ? '你自己的电脑上' : 'on your own computer') : (zh ? '你自己的网络里' : 'on your own network'));
/** Who answers over the internet: the cloud service, or a model server there (ALLOW_REMOTE). '' when it is nearer. */
const farAway = ({ provider, llmUrl }) => (provider.cloud ? provider.name : hostOnInternet(llmUrl));
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

const MAX_SOUND = 32000 * 31;                              // 30 seconds of 16 kHz 16-bit sound, and a little
const MOST_EACH = 3;                                        // sentences listed for one feature, so that a group stays short
/** What can be said, in the groups help shows: [{ id, icon, title, about, items: [{ say, about, start?, like?, lines?, heading? }] }], the best
 *  first and only what these settings allow. One with start is said by the person, who ends the sentence ('': says all of
 *  it); like: an example of an end. lines: a tap shows them instead. Other features add theirs with says and group (index.mjs). */
export function helpGroups(ctx, features = ctx.features ?? []) {
  const zh = inChinese(ctx), { cfg } = ctx, { languages = [] } = cfg, far = farAway(cfg), groups = new Map(GROUPS.map((g) => [g.id, []]));
  const add = (id, ...items) => (groups.get(id) ?? groups.get('ask')).push(...items);
  add('ask', { say: zh ? '天空为什么是蓝色的？' : 'Why is the sky blue?',
    about: far ? (zh ? `什么都可以问。${far} 通过互联网回答。` : `Ask anything. ${far} answers, over the internet.`)
      : isHere(cfg.llmUrl) ? (zh ? '什么都可以问，由你电脑上的模型回答。' : 'Ask anything. The model on your computer answers.')
        : (zh ? '什么都可以问，由你网络里的模型回答。' : 'Ask anything. The model on your own network answers.') });
  if (cfg.workIq) add('mine', { say: zh ? '我的下一个会议是什么时候？' : 'When is my next meeting?', about: zh ? '在 Microsoft 365 里查找。' : 'Looked up in Microsoft 365 with Work IQ.' });
  if (!zh && (!languages.length || languages.includes('zh'))) add('ask', { say: '法国的首都是哪里？', about: 'Mandarin works too. Just speak it.' });
  if (zh && (!languages.length || languages.includes('en'))) add('ask', { say: 'What is the capital of France?', about: '也可以说英语，直接说就行。' });
  add('about', { say: zh ? '触控板怎么用' : 'How to use the touchpad', about: zh ? '轻点、按住、滑动。' : 'Tap, hold and swipe.', heading: true,
    lines: zh ? ['轻点：开始说话。再轻点：发送。', '按住：按着说话，松开就发送。', '滑动：在清单和页面里移动。', '点两下：关闭或返回。在首页点两下：退出应用。']
      : ['Tap: talk. Tap again: send.', 'Hold: talk, and let go to send.', 'Swipe: move. "Up", "Down" are swipes too.', 'Double tap: close or go back. With nothing open, leave the app.'] });
  // the order of the examples on the other screens, which is not that of who is asked first
  const place = (f) => { const at = SAYINGS.findIndex((s) => s.by === f.name); return at < 0 ? 99 : at; };
  for (const feature of [...features].sort((a, b) => place(a) - place(b))) {
    if (feature.ready && !feature.ready(ctx)) continue;
    for (const { en, zh: chinese, command, about, lines, group, like } of (typeof feature.says === 'function' ? feature.says(ctx) : feature.says ?? []).slice(0, MOST_EACH)) {
      const say = zh ? chinese : en, more = (zh ? about?.zh : about?.en) ?? '';
      if (!say) continue;
      add(group ?? feature.group, lines ? { say, about: more, lines: zh ? lines.zh : lines.en, heading: true } : command ? { say, about: more || (zh ? '轻点试试，或者自己说。' : 'Tap to try it, or say it yourself.') }
        : { say, about: more || (zh ? '用你自己的话说完。' : 'Finish it in your own words.'), start: /(?:\.\.\.|……)/.test(say) ? say : '', ...(like ? { like: zh ? like.zh : like.en } : {}) });
    }
  }
  const app = zh ? '给我做一个……的应用' : 'Make me an app that ...';
  add('apps', { say: app, start: app, like: zh ? '数俯卧撑' : 'counts my push-ups', about: zh ? '说出你想要的，就能做成眼镜上的应用。' : 'Say what you wish for, and get an app on your glasses.' });
  // an app of the wearer's own is changed by talking; with it open, this is what comes first
  const own = (ctx.maker?.names?.() ?? []).filter((a) => !a.included);
  const open = ctx.about?.kind === 'app' && own.some((a) => a.id === String(ctx.about.id));
  if (own.length) groups.get('apps')[open ? 'unshift' : 'push']({ say: zh ? '把数字改大一点' : 'make the numbers bigger', start: '',
    about: zh ? '修改你的应用：打开它，然后这样说。' : 'Change your app: open it, then say this.' });
  add('about', { say: zh ? '你保存了什么？' : 'What do you know about me?', about: zh ? '现在保存了什么，记住了什么。' : 'What is saved or remembered right now.' },
  // a tap only starts the recording: it is the last in the list, and one tap too many must not wipe everything
    { say: zh ? '忘掉一切' : 'Forget everything', start: '', about: zh ? '清除对话、计时和清单，无法恢复。只想换个话题？说“新对话”。' : 'Clears questions, timers and lists for good. Only a new subject? Say "new conversation".' });
  return [...GROUPS].sort((a, b) => (open ? (b.id === 'apps') - (a.id === 'apps') : 0)).map(({ id, icon, words }) => { const [title, about] = words[zh ? 'zh' : 'en']; return { id, icon, title, about, items: groups.get(id) }; }).filter((g) => g.items.length);
}
/** The same without the groups. */
export const helpItems = (ctx, features) => helpGroups(ctx, features).flatMap((g) => g.items);

/** What other features hold: lines: one for each. disk: only those about what stays on the computer because the
 *  person asked. gone: what to say once those in memory are forgotten. questions: how many are held outside the conversation. */
async function heldBy(ctx, features, why = '') {
  const all = [], say = (v) => (inChinese(ctx) ? v?.zh : v?.en);
  for (const feature of features) { const held = await (async () => feature.held?.(ctx, why))().catch(() => null); if (say(held)) all.push(held); }
  return { lines: all.map(say), disk: all.filter((h) => !h.memory), gone: all.map((h) => say(h.gone)).filter(Boolean), questions: all.reduce((n, h) => n + (h.questions ?? 0), 0) };
}
const SCREENS = { 'My things': '“我的内容”', Apps: '“应用”', Connectors: '“连接”' };   // as the Chinese screens call them
/** What stays on the computer, in one line: "what 14 apps have kept, 1 note", and the screens to delete it on. rest: what has only a sentence of its own. */
function inShort(disk, apps, zh) {
  const few = [...disk.filter((h) => h.few).map((h) => h.few), ...(apps ? [{ en: many(apps, 'app'), zh: `${apps} 个应用`, at: 'Apps' }] : [])], at = [...new Set(few.map((f) => (zh ? SCREENS[f.at] : f.at)))];
  return { what: few.map((f) => (zh ? f.zh : f.en)).join(zh ? '、' : ', '), at: at.length < 2 ? at.join('') : `${at.slice(0, -1).join(zh ? '、' : ', ')}${zh ? '和' : ' and '}${at.at(-1)}`, rest: disk.filter((h) => !h.few).map((h) => (zh ? h.zh : h.en)) };
}
const questions = (ctx) => ctx.talk().filter((m) => m.role === 'user').length + answersHeld();

/** The idle time after which the conversation is forgotten, as said. The timer can't be set for longer than 24 days. */
function span(ms, zh) {
  const minutes = Math.min(ms, 24 * 864e5) / 60000, [n, one, chinese] = minutes >= 2880 ? [minutes / 1440, 'day', '天'] : minutes >= 120 ? [minutes / 60, 'hour', '小时'] : [minutes, 'minute', '分钟'];
  return minutes < 1 ? (zh ? '不到一分钟' : 'less than a minute') : zh ? `${Math.round(n * 10) / 10} ${chinese}` : many(Math.round(n * 10) / 10, one);
}

/** What goes elsewhere beside the questions for the AI, in the words of the other screens (glasses/privacy.js). */
function elsewhere({ cfg, folder }, zh) {
  let services = { outside: [], told: false };
  if (folder) try { const c = connectorsFor(folder); services = { outside: c.outside(), told: c.mayTell(cfg) }; } catch { /* a damaged file: the screen Connectors says so */ }
  return { looks: services.outside.length > 0 || Boolean(cfg.workIq),
    too: goesToo({ llm: { cloud: cfg.provider.cloud, provider: cfg.provider.name }, services }, cfg.builder?.provider.cloud ? companyFor(cfg.builder) : '', zh ? wordsIn('zh', PRIVACY_ZH) : undefined) };
}

/** What CanUEven holds, in sentences: { lines, more }. lines: what is saved, what is remembered, where questions go. more: what
 *  starts a new screen. The page adds what it holds itself (a timer, a list) after the second line. */
export async function heldPages(ctx, features = ctx.features ?? []) {
  const zh = inChinese(ctx), { cfg } = ctx, { provider } = cfg, apps = ctx.apps?.() ?? 0, far = farAway(cfg), say = (en, chinese) => (!zh ? en : cfg.chinese === 'traditional' ? inTaiwan(chinese) : chinese);
  const { lines: kept, disk, questions: more } = await heldBy(ctx, features), n = questions(ctx) + more, short = inShort(disk, apps, zh), time = span(cfg.forgetAfterMs, zh);
  const onServer = cfg.sttMode === 'server' && !isHere(cfg.sttUrl), byCommand = cfg.sttMode === 'command', open = ctx.encrypted === false && !ctx.here;
  const { looks, too } = elsewhere(ctx, zh), only = looks || onServer || byCommand ? ['', ''] : ['only ', '只'], heardAt = onServer && hostOnInternet(cfg.sttUrl);
  // a voice that goes elsewhere is said with where the questions go
  const voice = heardAt ? say(`Your voice goes over the internet to the speech server you set up, ${heardAt}. CanUEven does not keep it.`, `声音会通过互联网发到你设置的语音服务器 ${heardAt}，在那里转成文字，CanUEven 不保存声音。`)
    : onServer ? say('Your voice becomes text on the speech server you set up, on your own network. CanUEven does not keep it.', '声音由你网络里你设置的语音服务器转成文字，CanUEven 不保存声音。')
      : byCommand ? say('Your voice becomes text by the command you set up. CanUEven does not keep it, and cannot know where the command sends it.', '声音由你设置的命令转成文字，CanUEven 不保存声音，也无法知道命令把它发到哪里。') : '';
  // what has no short form for the first line stands there itself, when it is all there is
  const alone = short.what ? [] : short.rest;
  return {
    lines: [
      ...(short.what ? [say(`Saved on your computer: ${short.what}.`, `保存在电脑上：${short.what}。`)] : alone.length ? [alone.join(zh ? '' : ' ')] : [say('Nothing you said is saved by CanUEven.', 'CanUEven 没有保存你说的话。')]),
      n ? say(`Your last ${n === 1 ? 'question and its answer' : `${n} questions and answers`} are remembered for ${time}.`, `最近的 ${n} 组问答会保留 ${time}。`) : say('No questions are remembered.', '没有记住任何问题。'),
      provider.cloud ? say(`Questions go to ${provider.name} over the internet. Its terms say what it keeps.`, `问题会通过互联网发给 ${provider.name}，由它的条款决定保存什么。`)
        : far ? say(`Questions go over the internet to the model server you set up, ${far}.`, `问题会通过互联网发给你设置的模型服务器 ${far}。`)
          : isHere(cfg.llmUrl) ? say(`Questions go ${only[0]}to the model on your computer.`, `问题${only[1]}交给你电脑上的模型。`) : say(`Questions go ${only[0]}to the model on your own network.`, `问题${only[1]}交给你局域网里的模型。`),
      ...(voice ? [voice] : []), ...too.map((line) => say(line, line)),
      ...(cfg.workIq ? [say('Work questions are also looked up in Microsoft 365, through Work IQ.', '工作问题还会通过 Work IQ 在 Microsoft 365 里查找。')] : []),
      ...(open && ctx.sealed ? [say('On this Wi-Fi your words are hidden from people who only listen, not from someone who tampers with the network.', '在这个 Wi-Fi 上，只是监听的人看不到你的话，但篡改网络的人仍然可以。')]
        : open ? [say('The connection between this phone and the computer is not encrypted.', '手机和电脑之间的连接没有加密。')] : []),
      ...(cfg.logText ? [say("Questions and answers also show in CanUEven's window on the computer (LOG_TEXT is on).", '问题和回答还会显示在电脑上 CanUEven 的窗口里（LOG_TEXT 已打开）。')] : []),
    ],
    more: [
      say('The microphone is on only while the display says so.', '麦克风只在屏幕上有提示时才开着。'),
      ...(voice ? [] : [say('Your voice becomes text on your computer. CanUEven does not keep it.', '声音在你的电脑上转成文字，CanUEven 不保存声音。')]),
      ...(provider.cloud ? [] : [say('LM Studio keeps its own log. It can hold your questions.', 'LM Studio 有自己的日志，里面可能有你的问题。')]),
      say('Say "forget everything" to clear questions, timers and lists here.', '说“忘掉一切”就会清除这里的问题、计时和清单。'),
      ...kept.filter((line) => !alone.includes(line)), ...(apps ? [say(`${many(apps, 'app')} under Apps, with the words you asked for ${apps === 1 ? 'it' : 'them'} in.`, `“应用”里有 ${apps} 个应用，以及你要求时说的话。`)] : []),
    ],
  };
}
/** The same in one list. */
export const heldLines = async (ctx, features) => { const { lines, more } = await heldPages(ctx, features); return [...lines, ...more]; };

// ---- how far the phone got, for Home ----------------------------------------------------
const GLASSES = ['glasses', 'refused', 'browser', 'lost'], ASKED = ['', 'microphone', 'silent', 'failed', 'answered'];
const HERE_MS = 75000, MOST_PAGES = 8;                     // a page gives a sign of life every 30 seconds
// The reports of the pages, in memory only, and never what was asked. One record for each page
// (a random name it gives itself): the code may be open on a phone and in a browser at once.
const pages = new Map();
let answered = false;                                      // a spoken question was answered since CanUEven started
let met = false;                                           // glasses have shown the page since CanUEven started
// When the phone's own browser last got through (its camera opens the code there), and over which ways in: Home
// says so when no Even app follows. An Even app that came makes it old news, also when that browser stays open.
let browser = { at: 0, ways: '' }, evenAppAt = 0;
export function report(body, now = Date.now(), ways = '') {
  const { glasses, asked = '', page = '' } = body ?? {};
  if (!GLASSES.includes(glasses) || !ASKED.includes(asked) || !/^[a-z0-9]{0,16}$/.test(page)) throw Object.assign(new Error('That is not a report from the page.'), { status: 400 });
  if (asked === 'answered') answered = true;
  if (glasses === 'glasses') met = true;
  const since = pages.get(page)?.glasses === glasses ? pages.get(page).since : now;
  if (glasses !== 'browser') { evenAppAt = now; browser = { at: 0, ways: '' }; } else if (!evenAppAt || since > evenAppAt) browser = { at: now, ways };
  pages.delete(page); pages.set(page, { glasses, asked, at: now, since });
  if (pages.size > MOST_PAGES) pages.delete(pages.keys().next().value);
}
/** How far the phone got: of the pages that are open now, the one that got furthest; else the last one. */
export function furthest(now = Date.now(), ways = '') {
  const all = [...pages.values()].reverse(), open = all.filter((p) => now - p.at < HERE_MS);
  const best = open.find((p) => p.glasses === 'glasses') ?? open[0] ?? all[0];
  return { glasses: best?.glasses ?? '', asked: answered ? 'answered' : best?.asked ?? '', met, browserAt: browser.ways === ways ? browser.at : 0 };
}
/** The ways in, as one text: when they change, what got through before says nothing any more. */
const waysNow = ({ cfg }) => JSON.stringify([lanInterfaces().map((a) => a.address).sort(), cfg.remoteUrl, Boolean(cfg.workIq)]);

export default {
  name: 'touch',
  match(text, ctx) {
    let asked = touchRequest(text, askedBefore(ctx?.talk?.() ?? []), ctx?.typed === false, pictureHeld());
    // with an app on the display, "what can I say?" is about the display, not about the talk before it
    if (!asked && ctx?.about?.kind === 'app') { const help = touchRequest(text, false, ctx.typed === false, pictureHeld()); if (help?.do === 'help') asked = help; }
    return asked && ctx?.features?.some((f) => f.claims?.(text, ctx)) ? null : asked;
  },
  async run(asked, ctx, features = ctx.features ?? []) {
    const zh = inChinese(ctx), lang = langOf(ctx), script = async (v) => (typeof v === 'string' ? ctx.script(v)
      : Array.isArray(v) ? Promise.all(v.map(script)) : v && typeof v === 'object' ? Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await script(x)]))) : v);
    const done = async (reply, tool) => ({ reply, tool: { kind: 'touch', ...await script(tool), lang } });
    if (asked.do === 'help') {
      const groups = helpGroups(ctx, features), said = groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.heading) })).filter((g) => g.items.length);
      return done([zh ? '你可以说：' : 'You can say:', ...said.map((g) => `${g.title}\n${g.items.map((i) => `- ${i.say}`).join('\n')}`)].join('\n\n'), { do: 'help', groups });
    }
    if (asked.do === 'guide') {
      const text = zh ? '在眼镜上：轻点触控板，说出问题，再轻点一下发送。' : 'On the glasses: tap the touchpad, say your question, tap again to send.';
      return done(text, { do: 'guide', text });
    }
    if (asked.do === 'hold') {
      const { lines, more } = await heldPages(ctx, features);
      return done([...lines, ...more].join('\n'), { do: 'hold', lines, more });
    }
    if (asked.do === 'model') {
      const id = await (async () => ctx.model())().catch(() => ''), { provider } = ctx.cfg;
      const text = !id ? (zh ? '现在没有可用的模型。电脑上的 CanUEven 会说明原因。' : 'No model is ready right now. CanUEven on the computer says why.')
        : provider.cloud ? (zh ? `模型是 ${provider.name} 的 ${id}。你的问题会通过互联网发给 ${provider.name}。` : `The model is ${id} from ${provider.name}. Your questions go to ${provider.name} over the internet.`)
          : farAway(ctx.cfg) ? (zh ? `模型是 ${id}，在 ${farAway(ctx.cfg)} 上。你的问题会通过互联网发到那里。` : `The model is ${id}, at ${farAway(ctx.cfg)}. Your questions go there over the internet.`)
          : zh ? `模型是 ${id}，在${who(ctx, true)}。` : `The model is ${id}, ${who(ctx)}.`;
      return done(text, { do: 'tell', text });
    }
    if (asked.do === 'leave') {
      // with an app open, "this app" is that one: how to leave CanUEven would not close it. The glasses themselves are another question
      const app = ctx.about?.kind === 'app' && !/glasses|even|眼镜|眼鏡/i.test(String(ctx.text ?? ''));
      const text = app ? (zh ? '点两下触控板，先关掉这段话。再点两下，就关闭应用。' : 'Double tap to put these words away. Double tap once more, and the app closes.') : pictureHeld() ? (zh ? '点两下触控板，会先忘掉图片。在首页再点两下，眼镜会先问你是否退出。' : 'A double tap forgets the picture first. After that, a double tap on the first screen leaves, and the glasses ask first.')
        : zh ? '在首页点两下触控板，眼镜会先问你是否退出。' : 'Double tap on the first screen. The glasses ask first.';
      return done(text, { do: 'tell', text });
    }
    const { gone, questions: more } = await heldBy(ctx, features, asked.do === 'forget' ? 'everything' : 'new'), n = questions(ctx) + more, all = asked.do === 'forget';   // asked before it is gone
    ctx.forget(all ? 'everything' : 'new');
    if (!all) {
      const lines = zh ? ['之前的问题都忘掉了。', ...gone, '如果有计时或清单，它们还在。'] : ['Earlier questions are forgotten.', ...gone, 'A timer or a list stays, if you had one.'];
      return done(lines.join('\n'), { do: 'new', lines });
    }
    const lines = [n ? (zh ? `${n} 个问题和回答已经清除。` : n === 1 ? 'Your last question and its answer are gone.' : `Your last ${n} questions and the answers are gone.`) : (zh ? '没有问题需要忘掉。' : 'There were no questions to forget.'), ...gone];
    const { disk: kept } = await heldBy(ctx, features), far = farAway(ctx.cfg), apps = ctx.apps?.() ?? 0;
    const stays = inShort(kept, apps, zh);
    if (stays.what) lines.push(zh ? `还留在电脑上：${stays.what}。在电脑上删除：${stays.at}。` : `Still on the computer: ${stays.what}. Delete ${/^1 [^,]+$/.test(stays.what) ? 'it' : 'them'} there: ${stays.at}.`);
    if (stays.rest.length) lines.push(zh ? '还留在电脑上：' : 'Still on the computer:', ...stays.rest);
    if (ctx.cfg.logText && n) lines.push(zh ? 'LOG_TEXT 已打开：电脑上 CanUEven 的窗口里还看得到之前的问题。' : "LOG_TEXT is on, so CanUEven's window on the computer still shows earlier questions.");
    if (far && n && (sent.toCompany || !ctx.cfg.provider.cloud)) lines.push(zh ? `已经发给 ${far} 的内容无法从这里删除。` : `What was already sent to ${far} can't be deleted from here.`);
    if (!ctx.cfg.provider.cloud) lines.push(zh ? 'LM Studio 可能有自己的日志。' : 'LM Studio may keep logs of its own.');
    return done(lines.join('\n'), { do: 'forget', lines, wiped: ctx.wiped?.() });
  },
  phone: {
    /** The end of a sentence that Help has begun, as words: the page puts the two together and asks. */
    'POST touch-hear': async (ctx, { body }) => {
      if (!Buffer.isBuffer(body)) throw Object.assign(new Error('That was no recording.'), { status: 400 });
      if (body.length > MAX_SOUND) throw Object.assign(new Error('That was longer than 30 seconds.'), { status: 413 });
      return { heard: hasSpeech(body).speech ? heardWords((await ctx.hear(body, ctx.cfg.languages)).text) : '' };   // a thank-you can be the end of the sentence
    },
    'POST seen': (ctx, { body }) => { if (!ctx.here) report(body, Date.now(), waysNow(ctx)); return {}; },   // the simulator on this computer is not the phone
  },
  pc: { 'GET setup': (ctx) => furthest(Date.now(), waysNow(ctx)) },
};
