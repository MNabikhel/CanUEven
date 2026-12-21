// The first hour and every day: "help" and "what can you do", "what do you hold?" and "forget
// everything", answered at once from facts, without the model. So they work while the model is
// not ready too. How far the phone got is kept here as well, for the steps on Home.
import { isLoopbackAddress } from '../lib.mjs';

// ---- what was asked for ---------------------------------------------------------------
const POLITE = /^(?:(?:hey|ok|okay|please|now|so|can you|could you|would you|i want you to|i'd like you to)[\s,]+)*/i;
const THESE = '(?:this|it|these|this app|this thing|the app|the glasses|these glasses|can you even|canueven)';
const TALK = '(?:the |this |our |my )?(?:whole )?(?:conversation|chat|history)';
const EN = [
  ['help', /^(?:help|help me|i need help|(?:show|open)(?: me)?(?: the)? help|what (?:else )?can you do(?: for me)?|what are you able to do|what (?:else )?can i (?:say|ask)(?: (?:to )?you)?|what (?:do|should) i say|what (?:else )?can (?:these|the|my) glasses do|show me what you can do)$/i],
  ['guide', /^(?:(?:show|start|repeat|open)(?: me)? )?(?:the )?(?:first steps?|tour|tutorial|introduction)(?: again)?$/i],
  ['hold', /^(?:what (?:do|did|have) you (?:hold|held|fold|keep|kept|store|stored|save|saved|remember|remembered|record|recorded)(?: (?:about|on|of) me)?|what do you (?:know about|have on) me|do you (?:keep|store|save|record|remember) (?:me|this|anything|everything|my (?:questions|voice|words|data)|what i (?:say|said|ask))|are you (?:recording|listening)(?: to)?(?: me)?(?: now| right now)?|where do my (?:questions|words) go|who can (?:see|hear|read) (?:this|me|my questions|what i (?:say|ask))|is (?:this|it) private)$/i],
  ['forget', /^(?:forget|delete|erase|clear|wipe) (?:everything|it all|all of it|all of this)(?: now)?$/i],
  ['new', new RegExp(`^(?:(?:forget|delete|erase|clear|wipe|end|reset) (?:${TALK}|(?:what|everything) (?:i|we)(?: have|'ve)?(?: just)? (?:said|asked|talked about))|(?:(?:start|begin)(?: a)? )?(?:new|fresh) (?:conversation|chat)|start over)$`, 'i')],
];
// Said in the middle of a conversation these are about its subject ("how does it work?"),
// so they are taken for a call for help only when nothing has been asked yet.
const EN_FIRST = new RegExp(`^(?:how (?:does|do) ${THESE} work|how (?:do|can) i use ${THESE}|what can i do(?: here| with ${THESE})?|(?:give me |show me )?(?:some )?examples|instructions)$`, 'i');
// One short word gives Whisper little to go on: "help" came out as "Hell" with three computer voices of
// three, and "hold" as "fold" (above) with two. Only as the whole of what was said, never typed.
const MISHEARD = /^(?:hell|helps|helped)$/i;
const ZH_POLITE = /^(?:请|麻烦你?|帮我|你?能不能|可以|可不可以|我想|我要)+/u;
const ZH = [
  ['help', /^(?:帮助|帮帮我|打开帮助|显示帮助|你(?:还)?(?:能|会|可以)(?:做|干)?(?:什么|些什么|哪些事)|你(?:还)?有(?:什么|哪些)功能|我(?:还)?(?:能|可以)(?:说|问)(?:你)?(?:什么|些什么))$/u],
  ['guide', /^(?:再)?(?:看|看看|显示|打开)?(?:一下|一遍)?(?:新手)?(?:教程|入门|第一步)$/u],
  ['hold', /^(?:你(?:都)?(?:保存|存|记住|记录|留)了?(?:我的?)?(?:什么|些什么|哪些东西)|你(?:知道|了解)我(?:的)?什么|你(?:在|会)(?:录音|听我说话)|我的问题(?:会)?(?:发|送|传)到哪里?|谁能(?:看到|听到)(?:我的问题|我说的话|这个)?|这(?:个)?(?:是)?(?:私密|保密)的)$/u],
  ['forget', /^(?:把)?(?:忘掉|忘记|删掉|删除|清除)(?:一切|所有|全部|所有东西|所有内容)|^(?:把)?(?:一切|全部|所有东西)(?:都)?(?:忘掉|忘记|删掉|删除|清除)$/u],
  ['new', /^(?:(?:忘掉|忘记|清除|删除|结束|重置)(?:这个|这次|刚才的|我们的)?(?:对话|谈话|聊天|聊天记录)|(?:忘掉|忘记)(?:我)?刚才说的(?:话)?|(?:开始)?(?:一个)?新的?(?:对话|聊天)|重新开始)$/u],
];
const ZH_FIRST = /^(?:(?:这个|这|眼镜)?(?:要)?怎么(?:用|使用)|使用说明)$/u;
// Traditional characters in the words above, so that one spelling of each pattern is enough
const PLAIN = Object.fromEntries('嗎吗 剛刚 幫帮 請请 煩烦 給给 顯显 開开 還还 會会 個个 麼么 問问 說说 話话 記记 錄录 刪删 關关 這这 誰谁 聽听 對对 談谈 結结 傳传 發发 鏡镜 東东 們们 裡里 裏里'.split(' ').map((p) => [...p]));
const plain = (s) => [...s].map((ch) => PLAIN[ch] ?? ch).join('');

/** What a sentence asks for: { do: 'help' | 'guide' | 'hold' | 'forget' | 'new' }, or null when it is
 *  an ordinary question ("help me with my homework", "forget it"). talking: something was asked before
 *  it. spoken: it went through speech-to-text, which can mishear. */
export function touchRequest(text, talking = false, spoken = false) {
  const whole = String(text ?? '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().replace(/[\s.!?,。！？，…]+$/u, '');
  if (!whole || whole.length > 80) return null;
  if (/[\u3400-\u9fff]/.test(whole)) {
    const s = plain(whole).replace(/\s/g, '').replace(ZH_POLITE, '').replace(/(?:吧|吗|呢|啊|谢谢)+$/u, '');
    const found = ZH.find(([, is]) => is.test(s));
    return found ? { do: found[0] } : !talking && ZH_FIRST.test(s) ? { do: 'help' } : null;
  }
  const s = whole.replace(POLITE, '').replace(/,? (?:please|thanks|thank you)$/i, '');
  if (spoken && MISHEARD.test(s)) return { do: 'help' };
  const found = EN.find(([, is]) => is.test(s));
  return found ? { do: found[0] } : !talking && EN_FIRST.test(s) ? { do: 'help' } : null;
}

// ---- what is true on this computer ------------------------------------------------------
const chineseOnly = (cfg) => cfg.languages?.length === 1 && cfg.languages[0] === 'zh';
const inChinese = (ctx) => ctx.zh || chineseOnly(ctx.cfg);
const langOf = (ctx) => (!inChinese(ctx) ? 'en' : ctx.cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh');
const isHere = (url) => { try { const h = new URL(url).hostname; return h === 'localhost' || isLoopbackAddress(h.replace(/^\[|\]$/g, '')); } catch { return false; } };
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** What can be said, as the glasses list it: [{ say, about, lines? }]. An example with lines is not
 *  asked by a tap: the lines are shown instead. Other features add theirs with examples(ctx, zh). */
export function helpItems(ctx, features = ctx.features ?? []) {
  const zh = inChinese(ctx), { cfg } = ctx, { provider, languages = [] } = cfg;
  const items = [{ say: zh ? '天空为什么是蓝色的？' : 'Why is the sky blue?',
    about: provider.cloud ? (zh ? `什么都可以问。${provider.name} 通过互联网回答。` : `Ask anything. ${provider.name} answers, over the internet.`)
      : isHere(cfg.llmUrl) ? (zh ? '什么都可以问，由你电脑上的模型回答。' : 'Ask anything. The model on your computer answers.')
        : (zh ? '什么都可以问，由你网络里的模型回答。' : 'Ask anything. The model on your own network answers.') }];
  if (cfg.workIq) items.push({ say: zh ? '我的下一个会议是什么时候？' : 'When is my next meeting?', about: zh ? '在 Microsoft 365 里查找。' : 'Looked up in Microsoft 365 with Work IQ.' });
  for (const feature of features) items.push(...(feature.examples?.(ctx, zh) ?? []));
  if (!zh && (!languages.length || languages.includes('zh'))) items.push({ say: '法国的首都是哪里？', about: 'Mandarin works too. Just speak it.' });
  if (zh && (!languages.length || languages.includes('en'))) items.push({ say: 'What is the capital of France?', about: '也可以说英语，直接说就行。' });
  items.push({ say: zh ? '做一个乒乓球游戏' : 'Create a ping pong game', about: zh ? '在电脑上做一个小应用。' : 'Builds a small app on the computer.',
    lines: zh ? ['说“做一个乒乓球游戏”，或者你想要的其他小应用。', '模型需要几分钟。做好后在电脑上的 CanUEven 里，打开 Apps 就能用。']
      : ['Say "create a ping pong game", or any small app you want.', 'It takes the model some minutes. Then the app is on the computer, in CanUEven under Apps.'] });
  items.push({ say: zh ? '触摸板怎么用' : 'How to use the touchpad', about: zh ? '点、按住、滑动。' : 'Tap, hold and swipe.',
    lines: zh ? ['点一下：开始说话。再点一下：发送。', '按住：按着说话，松开就发送。', '滑动：在清单和这样的页面里移动。', '点两下：关闭打开的东西；没有打开的东西时，离开应用。']
      : ['Tap: start talking. Tap again: send.', 'Hold: talk while you hold, let go to send.', 'Swipe: move in lists and pages like this.', 'Double tap: close what is open. With nothing open, leave the app.'] });
  items.push({ say: zh ? '你知道我什么？' : 'What do you know about me?', about: zh ? '现在有什么在内存或磁盘里。' : 'What is in memory or saved right now.' });
  items.push({ say: zh ? '忘掉一切' : 'Forget everything', about: zh ? '清除对话、计时和清单。' : 'Clears the conversation, timers and lists.' });
  return items;
}

/** What other features keep on the computer because the person asked, one line each. */
async function keptLines(ctx, features) {
  const lines = [];
  for (const feature of features) { const line = await Promise.resolve(feature.holds?.(ctx, inChinese(ctx))).catch(() => ''); if (line) lines.push(line); }
  return lines;
}
const questions = (ctx) => ctx.talk().filter((m) => m.role === 'user').length;

/** What CanUEven holds, in sentences. The page adds what it holds itself (a timer, a list). */
export async function heldLines(ctx, features = ctx.features ?? []) {
  const zh = inChinese(ctx), { cfg } = ctx, { provider } = cfg, n = questions(ctx), minutes = Math.round(cfg.forgetAfterMs / 60000), apps = ctx.apps?.() ?? 0;
  const kept = await keptLines(ctx, features);
  const onServer = cfg.sttMode === 'server' && !isHere(cfg.sttUrl);
  if (zh) {
    return [n ? `内存里：最近 ${n} 个问题和回答。${minutes} 分钟不用就会忘掉。` : '内存里：没有任何问题。',
      `麦克风：只有显示“Listening”时才开着。声音${onServer ? '由你设置的语音服务器' : '在你的电脑上'}变成文字，CanUEven 不保存声音。`,
      provider.cloud ? `问题会通过互联网发给 ${provider.name}，由它的条款决定保存什么。` : isHere(cfg.llmUrl) ? '问题只交给你电脑上的模型。' : '问题只交给你网络里的模型。',
      ...(cfg.workIq ? ['工作问题还会通过 Work IQ 在 Microsoft 365 里查找。'] : []),
      ...(cfg.logText ? ['LOG_TEXT 已打开：问题和回答会显示在电脑上 CanUEven 的窗口里。'] : []),
      ...kept, ...(apps ? [`磁盘上：你让它做的 ${apps} 个应用。`] : kept.length ? [] : ['磁盘上：你说过的话，CanUEven 一句也没有存。']),
      ...(provider.cloud ? [] : ['LM Studio 有自己的日志文件，里面可能有问题。']), '说“忘掉一切”就会清除。'];
  }
  return [n ? `In memory: your last ${many(n, 'question')} and the answers. Forgotten after ${many(minutes, 'minute')} without a question.` : 'In memory: no questions.',
    `Microphone: on only while the display says "Listening". Sound becomes text ${onServer ? 'on the speech server you set up' : 'on your computer'}, and CanUEven does not keep it.`,
    provider.cloud ? `Questions go to ${provider.name} over the internet. Its terms say what it keeps.` : isHere(cfg.llmUrl) ? 'Questions go only to the model on your computer.' : 'Questions go only to the model on your own network.',
    ...(cfg.workIq ? ['Work questions are also looked up in Microsoft 365, through Work IQ.'] : []),
    ...(cfg.logText ? ["LOG_TEXT is on: questions and answers are shown in CanUEven's window on the computer."] : []),
    ...kept, ...(apps ? [`On disk: ${many(apps, 'app')} you had built.`] : kept.length ? [] : ['On disk: nothing you said, from CanUEven.']),
    ...(provider.cloud ? [] : ['LM Studio writes log files of its own. They can hold questions.']), 'Say "forget everything" to clear it.'];
}

// ---- how far the phone got, for Home ----------------------------------------------------
const GLASSES = ['glasses', 'refused', 'browser', 'lost'], ASKED = ['', 'microphone', 'silent', 'failed', 'answered'];
let phone = { glasses: '', asked: '' };                    // the newest report; in memory only, and never what was asked
/** The page's own report. asked only moves on from "answered" when nothing has worked since the page opened. */
export function report(body) {
  if (!GLASSES.includes(body?.glasses) || !ASKED.includes(body?.asked ?? '')) throw Object.assign(new Error('That is not a report from the page.'), { status: 400 });
  phone = { glasses: body.glasses, asked: phone.asked === 'answered' ? 'answered' : body.asked || phone.asked };
}

export default {
  name: 'touch',
  match: (text, ctx) => touchRequest(text, Boolean(ctx?.talk?.().length), ctx?.typed === false),
  async run(asked, ctx, features = ctx.features ?? []) {
    const zh = inChinese(ctx), lang = langOf(ctx), script = async (v) => (typeof v === 'string' ? ctx.script(v)
      : Array.isArray(v) ? Promise.all(v.map(script)) : v && typeof v === 'object' ? Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await script(x)]))) : v);
    const done = async (reply, tool) => ({ reply, tool: { kind: 'touch', ...await script(tool), lang } });
    if (asked.do === 'help') {
      const items = helpItems(ctx, features);
      return done(`${zh ? '你可以说：' : 'You can say:'}\n${items.filter((i) => !i.lines).map((i) => `- ${i.say}`).join('\n')}`, { do: 'help', items });
    }
    if (asked.do === 'guide') {
      const text = zh ? '在眼镜上：点一下触摸板，说出问题，再点一下发送。' : 'On the glasses: tap the touchpad, say your question, tap again to send.';
      return done(text, { do: 'guide', text });
    }
    if (asked.do === 'hold') {
      const lines = await heldLines(ctx, features);
      return done(lines.join('\n'), { do: 'hold', lines });
    }
    const n = questions(ctx), all = asked.do === 'forget';
    ctx.forget();
    const lines = [n ? (zh ? `已忘掉：${n} 个问题和回答。` : `Forgotten: ${many(n, 'question')} and the answers.`) : (zh ? '没有问题需要忘掉。' : 'There were no questions to forget.')];
    if (all) {
      const kept = await keptLines(ctx, features), apps = ctx.apps?.() ?? 0;
      if (kept.length || apps) lines.push(zh ? '还留在电脑上，因为你要求过：' : 'Still on the computer, because you asked for it:', ...kept, ...(apps ? [zh ? `${apps} 个应用（在 Apps 里删除）` : `${many(apps, 'app')} (delete them under Apps)`] : []));
      if (ctx.cfg.provider.cloud) lines.push(zh ? `已经发给 ${ctx.cfg.provider.name} 的内容无法从这里删除。` : `What was already sent to ${ctx.cfg.provider.name} can't be deleted from here.`);
      else lines.push(zh ? 'LM Studio 自己的日志文件没有动。' : "LM Studio's own log files are not touched.");
    }
    return done(lines.join('\n'), { do: all ? 'forget' : 'new', lines });
  },
  phone: { 'POST seen': (ctx, { body }) => { if (!ctx.here) report(body); return {}; } },   // the simulator on this computer is not the phone
  pc: { 'GET setup': () => phone },
};
