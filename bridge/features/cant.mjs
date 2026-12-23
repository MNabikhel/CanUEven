// "Call mum", "turn on the lights", "order a pizza": asked for, and CanUEven does not have it. It says so, and names
// the nearest thing it does have, in words of the same subject. Nothing is done by this answer.
//
// Asked after every other feature, so that nothing that can be done is ever refused: an app that listens for the
// words, a connected service and "switched off" all come first. Where a connected service could still do it (Home
// Assistant for the lights, one added by its own address for anything), this says nothing and the sentence goes on
// as before. Only a whole order is taken: a question ("how do I call an option?") never is.
import { bareZh } from './said.mjs';
import { heard } from './chinese.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { SERVICES } from '../connectors/catalog.mjs';

const LEAD = /^(?:(?:hey|ok(?:ay)?|so|um+|uh|now|please|(?:can|could|will|would) you|i(?: want| need|'d like) you to)\b[ ,]*)+/i;
// what may follow an order and is no part of its name
const WHEN = /(?:[ ,]+(?:please|now|for me|thanks|thank you|right now|today|tonight|tomorrow|later|(?:at|on|in) (?:the )?(?:\d[\d:]*(?: ?[ap]\.?m\.?)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|(?:mon|tues|wednes|thurs|fri|satur|sun)day)))+$/i;
const WHO = '((?:my |the )?(?:mum|mom|dad|mother|father|wife|husband|boss|brother|sister|son|daughter|grandma|grandpa|doctor|dentist|office|[Mm]y [a-z]+)|(?!(?:It|Me|This|That|Of|To|An?|The)\\b)[A-Z][\\w\'-]*(?: [A-Z][\\w\'-]*)?)';
const NAMED = (verb) => new RegExp(`^${verb} ${WHO}$`);                                 // no "i": a name begins with a capital
const AT = '(?:(?: in| on| for| of) (?:the |my )?[a-z]+(?: room)?)?';
const HOME = `(?:(?:living room|kitchen|bedroom|bathroom|hall|office|desk|porch|garden) )?(?:lights?|lamps?|heating|heater|air ?con(?:ditioning|ditioner)?|ac|tv|telly|television|fan|radiator|blinds)`;
const MUSIC = `(?:music|songs?|jazz|radio|podcasts?|playlist|album|spotify)`;

const mine = (s) => s.replace(/\bmy\b/gi, 'your');
const remind = (what) => [`I can remind you to ${mine(what)}: say "remind me to ${what} at six".`];
const lower = (s) => s.replace(/^./, (c) => c.toLowerCase());
const onList = (what) => [`I can put it on your shopping list: say "add ${what} to my shopping list".`];

// could: the services in the short list that might do it (connectors/catalog.mjs). say(match, sentence): the words after "I can't do that yet."
const EN = [
  { could: [], re: [NAMED('[Cc]all'), NAMED('[Pp]hone'), NAMED('[Rr]ing'), NAMED('[Ff]ace[Tt]ime')], say: (m) => remind(`call ${m[1]}`) },
  { could: ['fastmail', 'intercom'], re: [NAMED('[Tt]ext'), NAMED('[Mm]essage'), NAMED('[Ee]-?mail'), NAMED('[Ww]hats[Aa]pp')], say: (m, s) => remind(lower(s)) },
  { could: ['fastmail', 'intercom'], re: [new RegExp(`^[Ss]end (?:an? )?(text|message|e-?mail|whats ?app) to ${WHO}(?: about .+)?$`)], say: (m) => remind(`send ${m[2]} ${/^e/i.test(m[1]) ? 'an' : 'a'} ${m[1].toLowerCase()}`) },
  { could: ['home'], re: [new RegExp(`^(?:play|put on)(?: me)?(?: some| a| the| my)? ${MUSIC}(?: by [\\w' ]+)?$`, 'i'), new RegExp(`^(?:stop|pause|resume|skip|next)(?: the| this| my)? ${MUSIC}$`, 'i')],
    say: (m, s) => ['The glasses have no speaker.', ...remind(lower(s))] },
  { could: ['home'], re: [new RegExp(`^(?:turn|switch) (?:on|off) (?:the |my |all the )?${HOME}${AT}$`, 'i'), new RegExp(`^(?:turn|switch) (?:the |my )?${HOME} (?:on|off)${AT}$`, 'i'), new RegExp(`^(?:dim|brighten) (?:the |my )?${HOME}${AT}$`, 'i'),
    /^(?:lock|unlock) (?:the |my )?(?:front |back |garage )?door$/i, /^(?:open|close) (?:the |my )?(?:garage(?: door)?|blinds|curtains)$/i], say: (m, s) => remind(lower(s)) },
  { could: ['home'], re: [/^(?:turn|set|put) (?:up |down )?(?:the |my )?(?:volume|sound|brightness)(?: (?:up|down|to \d+(?: ?(?:percent|%))?))?$/i, /^(?:volume (?:up|down)|mute(?: yourself| the sound)?|unmute)$/i],
    say: () => ['I can write answers larger: say "bigger letters".'] },
  { could: [], re: [/^(?:navigate|guide me|take me|walk me|get me) (?:to (?!(?:the )?(?:next|previous|last|first|start|beginning|end|step|page|screen)\b)(?![\w' ]*\b(?:sleep|better|best|part|top|bottom|point)\b)([\w' ]{2,40})|(home))$/i, /^(?:navigate|(?:give|show)(?: me)? (?:the )?directions|directions) (?:to|for getting to) ([\w' ]{2,40})$/i],
    say: (m) => remind(m[2] ? 'go home' : `leave for ${m[1]}`) },
  { could: [], re: [/^(?:call|order|get|book)(?: me)? (?:a |an )?(taxi|cab|uber|lyft)(?: to [\w' ]+)?$/i], say: (m) => remind(`order ${/^u/i.test(m[1]) ? 'an' : 'a'} ${m[1]}`) },
  { could: [], re: [/^(?:order|buy)(?: me)? (?:a |an |some |more )?(?!(?:of|these|the|those)\b)(?![\w' -]*\b(?:low|high|time|one|ones|it|that|this|them|sense|into)\b)((?![\w' ]*\b(?:list|words?|numbers?|by|alphabetically|following)\b)[\w'-]+(?: [\w'-]+){0,2})(?: online)?$/i], say: (m) => onList(m[1]) },
  { could: [], re: [/^(?:book|reserve)(?: me)? (?:a |an )((?:table|flight|hotel|room|ticket|seat|appointment|haircut|car|train|meeting room)(?: [\w' ]+)?)$/i], say: (m, s) => remind(lower(s.replace(/ me /i, ' '))) },
  { could: [], re: [/^pay (?:the|my) (?:[\w'-]+ )?(?:rent|bill|bills|invoice|fine|fee|tax|taxes)$/i], say: (m, s) => remind(lower(s)) },
  { could: [], re: [/^(?:(?:record|film|shoot|take) (?:a |the )?video|start (?:filming|recording a video))(?: of (?:this|that))?$/i], say: () => ['For a still picture, say "take a picture".'] },
  { could: [], re: [/^(?:record (?:this|the) (?:meeting|talk|call|conversation|lecture)|start (?:a )?(?:voice )?recording|record (?:this|audio))$/i], say: () => ['I can show what is said, without recording it: say "start captions".'] },
];

const P = '([\\u4e00-\\u9fffA-Za-z]{1,6}?)';
const ZH_HOME = '(?:(?:客厅|厨房|卧室|房间|浴室|办公室|我)的?)?(灯|空调|暖气|电视机?|风扇|窗帘)';
const zhRemind = (what) => `我可以提醒你${what.replace(/我/gu, '你')}：请说“六点提醒我${what}”。`;
const ZH = [
  { could: [], re: [new RegExp(`^给${P}打(?:个|一个)?电话$`, 'u'), new RegExp(`^打(?:个|一个)?电话给${P}$`, 'u')], say: (m) => zhRemind(`给${m[1]}打电话`) },
  { could: ['fastmail', 'intercom'], re: [new RegExp(`^给${P}(发(?:个|条|封|一个|一条|一封)?(?:短信|消息|信息|邮件|微信))$`, 'u')], say: (m) => zhRemind(`给${m[1]}${m[2]}`) },
  { could: ['fastmail', 'intercom'], re: [new RegExp(`^(发(?:个|条|封|一个|一条|一封)?(?:短信|消息|信息|邮件|微信))给${P}$`, 'u')], say: (m) => zhRemind(`给${m[2]}${m[1]}`) },
  { could: ['home'], re: [/^(?:播放|放|来|听)(?:一?[首点些])?(?:音乐|歌曲?|播客|收音机|广播)$/u, /^(?:暂停|停止|关掉)(?:音乐|歌曲?|播客|收音机)$/u, /^下一首(?:歌)?$/u], say: (m, s) => `眼镜没有扬声器。${zhRemind(s)}` },
  { could: ['home'], re: [new RegExp(`^(?:打开|关掉|关上|开|关)${ZH_HOME}$`, 'u'), new RegExp(`^把${ZH_HOME}(?:打开|关掉|关上|关了|开开)$`, 'u'), /^(?:锁上?|解锁)(?:前|后|车库)?门$/u], say: (m, s) => zhRemind(s) },
  { could: ['home'], re: [/^(?:把)?(?:音量|声音|亮度)(?:调|开)?(?:大|小|高|低)(?:一?点儿?)?$/u, /^静音$/u], say: () => '我可以把回答的字放大：请说“字大一点”。' },
  { could: [], re: [/^(?:导航|带我)(?:到|去|回)(?!下|上)(.{1,12})$/u], say: (m, s) => zhRemind(`出发${s.includes('回') ? '回' : '去'}${m[1]}`) },
  { could: [], re: [/^(?:叫|打|订)(?:一?[辆个部])?(出租车|的士|滴滴|网约车)$/u], say: (m) => zhRemind(`叫${m[1]}`) },
  { could: [], re: [/^(?:订|点|叫|买)(?:一?[个份张杯盒瓶袋]|一?[些点])?(外卖|披萨|比萨|咖啡|牛奶|鸡蛋|面包|水果|菜)$/u], say: (m) => `我可以把它记到购物清单上：请说“把${m[1]}加到购物清单”。` },
  { could: [], re: [/^(?:订|预订|预定)(?:一?[张个间桌])?(.{0,8}(?:票|桌|座位|房间|酒店|机票))$/u], say: (m) => zhRemind(`订${m[1]}`) },
  { could: [], re: [/^(?:录(?:一?[个段])?(?:视频|像)|拍(?:一?[个段])?视频)$/u], say: () => '要拍照片，请说“拍一张照片”。' },
  { could: [], re: [/^(?:录音|开始录音|把(?:会议|这个|对话)录下来)$/u], say: () => '我可以把说的话显示出来，但不录音：请说“开始字幕”。' },
];

/** What is asked for and not there: { at, say }, or null. Words only: nothing is looked at. */
export function lacking(text) {
  const raw = String(text ?? '').trim();
  if (!raw || raw.length > 80) return null;
  // a question by its mark is the model's, unless it asks to be done: "Play some jazz?" is unsure, "can you call mum?" is not
  if (/[?？]\s*$/.test(raw) && !/^(?:hey[ ,]+|ok(?:ay)?[ ,]+)?(?:can|could|will|would) you\b|^(?:请|帮|麻烦|能不能|可以帮)/i.test(raw)) return null;
  const zh = /\p{Script=Han}/u.test(raw);
  let said;
  if (zh) said = bareZh(raw).s.replace(/^(?:请|帮我|帮忙|麻烦)+/u, '');
  else said = raw.replace(/[’‘]/g, "'").replace(/[.!?\s]+$/, '').replace(LEAD, '').replace(WHEN, '').replace(/[\s,]+$/, '');
  if (!zh && /\b(?:meaning|explained|tips|etiquette|versus|vs)\b/i.test(said)) return null;
  if (zh && /什么|怎么|为什么|如何|哪|谁/u.test(said)) return null;
  // "Call mum" is how a sentence begins; a name keeps its capital, and the verb may have either
  const seen = zh ? said : said.replace(/^./, (c) => c.toUpperCase());
  for (const kind of zh ? ZH : EN) {
    for (const re of kind.re) {
      const m = re.exec(seen) ?? (zh ? null : re.exec(said));
      if (m) return { could: kind.could, zh, say: [kind.say(m, said)].flat().join(' ') };
    }
  }
  return null;
}

const KNOWN = new Set(SERVICES.map((s) => s.id));
/** Is something connected that might do it? One added by its own address or as a program can do anything. */
function mayBeDone(ctx, could) {
  if (!ctx.folder) return false;
  try { return connectorsFor(ctx.folder).list().some((c) => !['calendar', 'example'].includes(c.kind) && (could.includes(c.id) || !KNOWN.has(c.id))); }
  catch { return true; }                                                  // the list cannot be read: say nothing about what it holds
}

export default {
  name: 'cant', talks: true,                                               // talks: talk.mjs never asks it for a part of a sentence
  async match(text, ctx) {
    if (ctx.maker?.answering?.() || ctx.about?.kind === 'app') return null;
    // Chinese in either kind of characters, without what is said around it (chinese.mjs)
    const got = lacking(/\p{Script=Han}/u.test(text) ? (await heard(text)).s : text);
    return got && !mayBeDone(ctx, got.could) ? got : null;
  },
  async run(got, ctx) {
    const first = got.zh ? '这个我还没法做。' : "I can't do that yet. ";
    return { reply: got.zh ? await ctx.script(first + got.say) : first + got.say, still: true };
  },
};
