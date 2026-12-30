// What happens to a sentence (design 4.3), and what the chat holds of it: the lines and the take-backs, in memory
// only. Nothing here is written to a file, and the log gets "chat: <action id>" and nothing else.
import { randomUUID } from 'node:crypto';
import { setupHelp, setupNear, TITLES } from './setup.mjs';
import { here } from './here.mjs';
import { walkTo } from './walk-to.mjs';
import { ours, aboutUs } from './ours.mjs';
import { NAMES } from './names.mjs';
import { traditional } from '../glasses/traditional.js';
import { nearest, entryAt, mayOffer } from './map.mjs';
import { paperWish } from './papers.mjs';
import { languageOf } from './language.mjs';
import { ACTIONS, WRONG, checked, kindOf, offSaid } from './actions.mjs';
import { makeAssistant } from './assistant.mjs';
import { makeBacks } from './back.mjs';
import { look, forCloud } from './state.mjs';
import { caught } from '../panel/caught.js';
import { nothingDone, asks } from '../assistant/nothing.mjs';
import { meantLine, above, lineAbove } from '../assistant/meant.mjs';
import { wordsIn } from '../glasses/language.js';
import { ZH as CHINESE, FORMS as CHINESE_FORMS } from '../panel/words.js';
import { ZH as PHONE_ZH, FORMS as PHONE_FORMS } from '../glasses/phone.js';
import { inTaiwan, convert } from '../features/taiwan.mjs';
import { saysNo, saysKeep } from '../features/closes-card.mjs';
import { sizeRequest } from '../features/size.mjs';

const MOST_LINES = 40, MOST_TEXT = 4000;
const say = (en, zh) => ({ en, zh });
// The sentences are written in simplified characters; a traditional page gets them turned, with Taiwan's words
// (features/taiwan.mjs).
const script = (lang, v) => (lang === 'zh-Hant' && typeof v === 'string' ? convert(v) : v);
/** The sentences of design section 3, which the engine holds. */
export const FIXED = {
  listThere: say('Nothing was changed: there is no list on this page. To make one here, type “Make a list: milk, eggs”.', '什么都没有改：这个页面上还没有清单。要在这里建一个，请输入“新建清单：牛奶、鸡蛋”。'),
  keySaid: say('A key was pasted', '粘贴了一个密钥'),
  key: say('That was a key. It was not sent or saved. Choose who it is from, then paste it there.', '这是一个密钥，没有发送，也没有保存。请先选好是哪家的，再粘贴到那里。'),
  dontKnow: say("I don't know that, and I won't guess.", '这个我不知道，也不乱猜。'),
  noAnswer: say('That got no answer.', '没有得到回答。'),
  listens: say('The glasses listen only after you tap them, and nothing is kept of the sound. To stop altogether, close CanUEven.', '眼镜只在你轻点之后才听，声音不会保存。要完全停止，请关掉 CanUEven。'),
  whatOff: say('I have not turned anything off. Say what: a switch, an app, or close the window to stop CanUEven.', '我没有关掉任何东西。请说要关什么：某个开关、某个应用；要停止 CanUEven，请关掉它的窗口。'),
  there: say('Here it is. Set it on this screen.', '在这里。请在这个页面上设置。'),
  cannot: say("I can't do that here.", '这件事我在这里做不到。'),
  noAi: say('No AI is chosen, so I can only help with this app.', '还没有选 AI，所以我只能帮你用这个应用。'),
  needsAi: say('That needs an AI, and none is chosen yet.', '这需要 AI，但还没有选好。'),
  hello: say('Hello. Try: set a timer for ten minutes.', '你好。可以试试：十分钟计时。'),
  welcome: say("You're welcome.", '不客气。'),
  notDone: say('All right. Nothing was done.', '好的，什么都没有做。'),
  oneOfThese: say('Is it one of these?', '是下面哪一个？'),
  didYouMean: say('Is this what you meant?', '你问的是这个吗？'),
  setUp: say('I can help with setting up now. Other questions need an AI first.', '现在可以帮你设置。其他问题要先有 AI。'),
  stopped: say('Stopped.', '已停止。'),
  changed: say('It changed since then, so I left it.', '之后又改过，所以没有动。'),
  failed: say('That did not work. Nothing was changed.', '没有成功，什么都没有改。'),
  taken: say('Taken back.', '已撤回。'),
  tooLate: say('That can no longer be taken back.', '这个已经不能撤回了。'),
  meant: say('Do you mean this?', '是要这样做吗？'),
  asks: say('One question before it is built.', '制作前有一个问题。'),
  answerThere: say('The app builder asked you something. Answer it on the Apps screen.', '做应用时问了你一个问题，请在“应用”页面回答。'),
  notYet: say('That is not built yet.', '这个还没有做好。'),
  notBuilt: say('The app was not made. The Apps screen says why.', '应用没有做成。原因在“应用”页面上。'),
  dropped: say('Forgotten before it was answered.', '回答之前已经忘掉了。'),
  stillOn: say('Not taken back. To stop a timer, say: stop the timer.', '没有撤回。要停止计时器，请说“停止计时器”。'),
  stillListed: say('Not taken back. Say what to take off the list.', '没有撤回。请说要从清单里去掉什么。'),
  noBack: say('Nothing was changed just now.', '刚才没有改动任何东西。'),
  onScreen: say('It is on the drawn glasses on this page.', '在本页画出的眼镜上。'),
  notMine: say((v) => `I cannot reach your glasses from here. Say it there: “${v.x}”.`, (v) => `这里连不到你的眼镜。请对眼镜说：“${v.x}”。`),
  keepNote: say('Keep this note?', '要保存这条记事吗？'),
  notesOff: say('Notes are off. Turn them on and keep this? Notes stay on this computer.', '记事功能没有打开。要打开并保存这条吗？记事只存在这台电脑上。'),
  keep: say('Keep', '保存'), turnAndKeep: say('Turn on and keep', '打开并保存'),
  noteKept: say('Kept. It is in My things.', '已保存，在“我的内容”里。'),
  notBack: say('That cannot be taken back from here. Nothing was changed just now.', '这个在这里撤回不了。刚才没有改动任何东西。'),
  noYes: say('Nothing is waiting for a yes.', '现在没有等你确认的事。'),
  pressKeep: say('Press the button below to keep it.', '请按下面的按钮来保存。'),
  pressIt: say('Press its button to go ahead.', '请按那个按钮继续。'),
  tapIt: say('Press Tap under the glasses to go ahead.', '请按眼镜画面下面的“轻点”继续。'),
  notInApp: say(({ x }) => `${x} was not changed. This is only an answer:`, ({ x }) => `“${x}”没有改动。以下只是回答：`),
  changeIt: say(({ x }) => `Change ${x}`, ({ x }) => `修改“${x}”`), changeSay: say(({ x, y }) => `change ${x}: ${y}`, ({ x, y }) => `修改${x}：${y}`),
  letters: say('The size of the letters on the glasses cannot be changed here. An app can be changed: open it, then say what should be bigger.', '这里不能改眼镜上字的大小。应用可以改：先打开它，再说哪里要大一点。'),
  notBetter: say('That needs "Hears better" first. Switch it on in Settings.', '要先打开“听得更准”。请在设置里打开。'),
};
const FALLBACK = { ...WRONG, 'not-yet': FIXED.notYet, 'not-better': FIXED.notBetter };
// the glasses or "settings" alone is any question at all: only the names of this program and its parts
const ABOUT_CANUEVEN = /can ?u ?even|lm ?studio|work ?iq|\bin (?:the )?settings\b|在(?:设置|設置|設定)/i;
/** Is it a question rather than a wish? With an app open, a wish changes the app. */
const QUESTION = /[?？]\s*$|^(?:what|why|how|who|when|where|which|is|are|am|do|does|did|can|could|will|would|should)\b|(?:吗|嗎|么|麼)\s*$|^(?:为什么|為什麼|怎么|怎麼|什么|什麼|谁|誰)/i;

/** Which version this is, and the language of the page: about this program, also where nothing in the sentence names it. */
const OF_THE_PAGE = /^(?:what|which) version (?:is|do|am|are|have)\b|^(?:这是)?(?:哪个|什么|哪個|什麼)版本(?!的)|版本号|版本號|(?:切换|切換|更改|改变|改變)(?:页面|頁面|界面)?(?:的)?(?:语言|語言)|^(?:请|請)?(?:换|換|切换|切換|改)(?:成|到|为|為)(?:英文|英语|英語|中文)[。！!]*$/i;
/** A greeting, thanks or a refusal needs no AI: 'hello', 'welcome', 'notDone', or '' for anything else. */
function smallTalk(text) {
  const said = text.trim().replace(/[\s.!。！~]+$/u, '').replace(/’/g, "'");
  if (/^(?:hi|hey|hello|hello there|good (?:morning|afternoon|evening)|你好|您好|嗨|哈[喽囉罗]|早上好|晚上好)$/i.test(said)) return 'hello';
  if (/^(?:ok(?:ay)?,? )?(?:thanks|thank you|thx|cheers)(?: (?:a lot|so much|very much))?$|^(?:好的?，?)?(?:谢谢|謝謝|多谢|多謝)[你您啦了]?$/i.test(said)) return 'welcome';
  if (/^(?:no|nope|nah|never ?mind|not now|no,? (?:thanks|thank you)|不|不要|不用|不用了|不必|别|別|算了|不用，?谢谢)$/i.test(said)) return 'notDone';
  if (/^(?:please )?(?:do not|don't|dont) (?:set|start|build|make|open|add|create|do|remind|show|delete|cancel|stop|play)\b[^,;?]{0,50}$/i.test(said) || /^no (?:timers?|apps?|lists?|reminders?|alarms?)(?: please| now| today)?$/i.test(said)) return 'notDone';
  return /^(?:请|請)?(?:不要|不用|别|別|不必)(?:再)?(?:计时|計時|定|设|設|做|建|打开|打開|加|开始|開始|提醒|创建|創建|取消|删|刪)[^，,？?吗嗎]{0,20}$/u.test(said) ? 'notDone' : '';
}
/** A bare answer or thanks says nothing about what to change. */
/** With an app open, only a sentence that says what to do is a change to it: talk is talk. */
const CHANGE = /\b(?:make|add|change|remove|delete|use|show|put|turn|let|count|start|stop|fix|rename|give|hide|move|set|double|keep|replace|swap|don'?t|do not|no more|instead|should|bigger|smaller|larger|faster|slower|colou?rs?|more|less)\b|改|加|换|換|去掉|删|刪|让|讓|把|做成|显示|顯示|不要|太|大一点|大一點|小一点|小一點|快一点|慢一点/i;
/** Praise or thanks alone asks for no change, though "love the colors" names one. */
const PRAISE = /^(?:(?:that|this|it)(?:'s| is| looks) +)?(?:(?:so|very|really) +)?(?:great|nice|cool|awesome|perfect|good|lovely|amazing|beautiful|wow|well done|thanks|thank you|i (?:really )?(?:love|like)|love)\b(?!.*\b(?:but|however|now|please|can you|could you)\b)|^(?:太棒|太好|真棒|真好|好看|很好|不错|喜欢|完美|谢谢)(?!.*(?:但|不过|帮|请|再))/i;
const NOT_HEAR = /^(?:please )?(?:i (?:don'?t|do not) want (?:it|you) to (?:hear|listen)(?: to)?(?: me)?|stop (?:listening|hearing)(?: to me)?)[\s.!]*$|^(?:我)?不想让它听(?:我)?(?:说话)?[\s。！]*$|^(?:别|不要)(?:再)?听(?:我)?(?:说话)?[了\s。！]*$/i;
const BARE_OFF = /^(?:please )?(?:(?:turn|switch) (?:it|that|everything) off|(?:turn|switch) off (?:it|that|everything)|close the whole thing|throw that (?:thing )?(?:out|away)|get rid of (?:it|that))(?: please)?[\s.!]*$|^(?:把它)?(?:关掉|关了|扔掉)(?:它|吧)?[\s。！]*$/i;
/** "Change it back", in words: what the "Take back" button does, for the newest change. */
// what "undo" takes back on this page's screen, and for how long (as features/takeback.mjs has it for the glasses)
const CHANGED = { timer: ['start', 'stop', 'pause', 'resume', 'restart', 'add', 'set', 'name', 'other', 'move', 'chosen'], list: ['start', 'add', 'change'] };
const BACK_FOR_MS = 3 * 60000;
const BACK = /^(?:(?:never ?mind|no|oh|oops|please|pls|can you|could you)[,. ]+)*(?:(?:change|put|set|switch|turn) (?:it|that|them|things) back|(?:take|change) (?:it|that) back|undo(?: that| it| this| the last (?:one|change|thing))?|revert(?: that| it)?|scrap (?:that|what i (?:just )?(?:did|changed|fiddled with))|go back to how it was)(?: (?:to )?(?:how|the way|as|like) (?:it|things) (?:was|were)(?: before)?| (?:like|as) before)?(?: please)?[\s.!?]*$|^(?:请|帮我)?(?:把它)?(?:改回去|撤回|撤销|撤銷|改回来|改回來|变回去|恢复原样|恢复原来的样子|改回原来的样子)(?:一下)?(?:吧)?[\s.!。！]*$|^(?:把?(?:刚才|剛才|刚刚|剛剛)(?:的|那个|那個)*)?(?:改回去|撤回|撤销|撤銷|收回|复原|復原|改回来|改回來)(?:(?:刚才|剛才|刚刚|剛剛)(?:的|那个|那個)*)?[\s.!。！]*$/i;

/** Who sees a question, what is kept, which AI: asked of this program, answered by its written help. */
const SAID_HERE = [
  [/\bwho (?:can|could|will|gets? to|is able to)? ?(?:see|sees|read|reads|hear|hears)\b.*\b(?:i|my)\b|\b(?:is|are) (?:this|it|what i (?:ask|say|type)|my (?:questions?|voice|words|data)) (?:private|safe|sent|shared|recorded|saved|stored)\b|\b(?:does|do) (?:this|it|you) (?:record|save|store|keep|send|share)\b.*\b(?:i|my|me)\b|where (?:does|do) (?:what i (?:ask|say)|my (?:questions?|voice|data)) go|谁(?:能|可以|会)?(?:看到|看见|听到)|我(?:问|说)的.*(?:保存|记录|发到|传到)|隐私.*(?:你|它|这)|(?:你|它|这).*隐私/i, 'what-leaves'],
  [/\b(?:what|which) (?:ai |language )?model (?:are you|is (?:this|it|that)|do you|should i|am i)\b|\bare you (?:chatgpt|claude|gpt|gemini)\b|你是(?:什么|哪个)(?:模型|AI)|(?:应该|该)(?:用|选)哪个模型/i, 'which-model'],
];
const VERSION_ASKED = /^(?:what|which) version (?:is (?:this|it)|am i (?:on|using)|of (?:this app|canueven)(?: is this)?)\W*$|^(?:这是)?(?:什么|哪个)版本[?？。]?$/i;
const OTHERS_APP = /\b(?:iphone|ipad|android|windows|word|excel|outlook|gmail|chrome|instagram|whatsapp|facebook|netflix|samsung|alexa|siri|google)\b/i;
/** What an AI in the chat may not say: that it did, will do or remembers something. It can change nothing from there. */
const UNSURE = /\bnot sure\b|\bbuttons?\b|不确定|按钮/i;
/** Words asked for, or handed over (after a colon): what the AI writes then is never cut and never replaced. */
const WRITTEN = /\b(?:rewrite|rephrase|reword|proofread|politer|translat\w*|draft|write|compose|reply to|(?:turn|make) (?:this|that|it) (?:into|sound)|future tense|past tense)\b|[:：]\s*\S|改写|润色|翻译|写|回复|换个说法|改成/i;
/** Asked for the written help although no word of this program is in it. */
const HOW_HELP = /^how (?:do|can) i (?:update|start|restart|connect|install|set)(?: it| this| up)*(?: again)?\W*$|^(?:怎么|如何)(?:做.{0,3}应用|更新|启动|连接|安装)/i;
/** An order by its form. Only the answer to one may lose a sentence: a question, a translation or a draft never. */
const ORDER_FORM = /^(?:(?:ok(?:ay)?|hey|so|now|and|please|pls|(?:can|could|will|would) you)\b[ ,]*)*(?:set|start|stop|cancel|add|remove|show|remind|delete|turn|switch|save|remember|note|clear|forget|put|keep|change|pause|resume|tick|cross)\b|^(?:请|帮我|麻烦)*(?:设|开始|停|取消|加|添加|删|去掉|移除|显示|提醒|记住|记下|打开|关掉|关闭|把|保存|忘)/i;
const ON_GLASSES = /\s*\b(?:up )?on (?:my|the) (?:glasses|g2)\b|\s*(?:在|到)(?:我的?)?眼镜(?:上|里)/i;
const THEIRS = /\b(?:timers?|alarms?|remind(?:er)?s?|list|stopwatch)\b|计时|定时|提醒|清单|闹钟/i;
/** The order as it is said to the glasses themselves, or '' when the sentence is no order about their timers or lists. */
function onGlasses(text) {
  if (!ON_GLASSES.test(text) || !THEIRS.test(text)) return '';
  const said = text.replace(ON_GLASSES, '').replace(/^\s*(?:(?:please|can|could|would|will) (?:you )?)+/i, '').replace(/[.!?。！？\s]+$/u, '').trim();
  // by its form an order; "do reminders on the glasses make a sound?" is a question
  return ORDER_FORM.test(said) && !/吗|什么|怎么/.test(said) ? said : '';
}
/** "the lease paper", "my tax file": one of the person's own papers is meant. */
const OF_MINE = /\b(?:the|my) (?:[\w'-]+ ){1,3}(?:paper|document|file)\b|文件|文档/i;
/** A request for something else than this program: no line under its answer. */
const OTHERS = /^(?:please |pls )?(?:(?:can|could|would) you )?(?:please )?(?:write|explain|summari[sz]e|translate|tell me|give me|find me|recommend|suggest|draft|compose|list|help me (?:write|with|understand|plan|cook|learn)|what(?:'s| is| are| does| was| were)\b|who|why (?:is|are|do|does|did) (?!it\b|this\b|my glasses)|how (?:do|does|can|should|would) (?:i|you|we)\b.*\b(?:iphone|ipad|android|windows|mac|word|excel|outlook|gmail|chrome|instagram|whatsapp|facebook|netflix|samsung|usb|tv|car|kitchen|garden))|^(?:what|which) \\w+(?: model)? (?:is|are|holds)\\b|^(?:did|does|should) (?:you|i) |^(?:remove|connect) (?:a|the) (?!phone|calendar|service)|^(?:请)?(?:解释|写|翻译|总结|推荐|告诉我|什么是|为什么(?!它)|如何|怎样)/i;
/** How near a control's words must be for that line, when no wish about a screen is read in the sentence. */
const UNDER = 16;
/** The person's own words about a computer: a reply that repeats them is left as it is. */
const AWAY_SAID = /(?:on|at) the computer|open canueven|在电脑/i;
/** "add to notes …": the words are shown on a card, and kept by its button. */
const NOTE = /^(?:please )?(?:(?:add|write|put|jot|save) (?:this )?(?:down )?(?:to|in|into) (?:my |the )?notes?|add a note|make a note|new note|note(?: that)?(?=\s*:))\s*[:,，：]?\s+([\s\S]{2,})$|^(?:记到笔记|记一条笔记|添加笔记|加到笔记)[:,，：\s]*([\s\S]{2,})$/i;
/** Questions about what the glasses hold, asked in the words the glasses' rules know. */
// an order about a list's line with no AI: it is never answered with how to delete CanUEven
const OFF_A_LIST_RE = /^(?:please )?(?:remove|delete|cross off) (?:the |some )?(?!(?:phone|password|code|connection|photos?|account|app|key|timers?|reminders?|alarm|notes?|shortcut|paper|list|canueven|everything|it|that)\b)[a-z'-]+[.!]?$|^(?:please )?(?:remove|delete|clear|cross off|take)\b(?=.*\blist\b)(?!.*\b(?:phone|password|code|photos?|account|canueven|app|apps|key|timers?|reminders?|alarm|notes?|shortcut|paper|connection)\b)|^(?!.*(?:手机|密码|连接|照片|账号))(?:把.{1,10}?(?:删了|删掉|划掉)|(?:删掉|划掉|清空)(?!.*(?:应用|程序|密钥|记事|文件)).{1,10})[。.!！]?$/i;
const LOOKUPS = [
  [/^what(?:'?s| is| do i have)? on (?:the|my) (?:(shopping|grocery|packing|to-?do) )?list\s*\??$/i, (m) => `show my ${m[1] ? `${m[1]} ` : ''}list`],
  [/^(?:what'?s|what are)? ?my timers\s*\??$|^what timers (?:are|do i have)\b.{0,20}$/i, () => 'show my timers'],
  [/^do i have any (reminders|timers)\s*\??$/i, (m) => `show my ${m[1].toLowerCase()}`],
  [/^what do i (?:have|need) to do (?:today)?\s*\??$/i, () => 'show my to-do list'],
  [/^(?:(购物|待办)清单上?(?:有什么|有哪些)|(?:购物|待办)清单)[?？。\s]*$/, (m) => `显示${m[1] ?? '购物'}清单`],
  [/^(?:现在)?(?:有哪些|有什么)计时器(?:在(?:走|跑|运行))?[?？。\s]*$/, () => '显示计时器'],
  [/^(?:我)?今天(?:要|需要)做什么[?？。\s]*$/, () => '显示待办清单'],
];

/** A bare yes: nothing is ever done by it. */
const YES = /^(?:yes|yeah|yep|ok|okay|sure|do it|go ahead|好|好的|好啊|是|是的|确认|確認)(?: please)?[\s.!。！]*$/i;
/** A line that asks "Keep this?": "keep it" there is a yes, and a yes says where the button is. */
const toKeep = (line) => Boolean(line?.next?.some((t) => t.kind === 'kept' && t.do === 'keep') || line?.choose?.some((c) => c.do?.action === 'note.keep'));
/** The value a button would set, in words: "Do you mean this?" has to say it. */
const VALUE = { yes: say('on', '开'), no: say('off', '关'), 'en,zh': say('English and Chinese', '中文和英文'), en: say('English', '英文'), zh: say('Chinese', '中文'), simplified: say('simplified', '简体'), traditional: say('traditional', '繁体') };

/** A wish about the size of the letters, with no app open: nothing here changes it, and no model says it did. */
const LETTERS = /^(?:(?:can|could) you )?(?:make (?:the )?(?:letters|text|font|writing) (?:a bit )?(?:bigger|larger|smaller)|(?:bigger|larger|smaller) (?:letters|text|font))(?: please)?[\s.?!]*$|^(?:请|請)?(?:把)?字(?:体|體)?(?:调|調|放|弄|改|变|變)?(?:得)?(?:大|小)(?:一)?(?:点|點|些)[\s。！？?]*$/i;

/** The screens where no app is in front of the person: there a sentence is about an app only when it names it. */
const NO_APP_HERE = ['home', 'things', 'connectors', 'settings'];

const NO_WISH = /^(?:yes|yeah|no|nope|ok|okay|sure|thanks|thank you|stop|cancel|never ?mind|help|是的?|不|不要|好的?|谢谢|謝謝|算了|帮助|幫助)[\s.!?。！？]*$/i;

/** The parts of the choice of an AI on Home, and where the same is done once one was chosen. */
const CHOICE = { 'home.choose': 'answers.from', 'home.lm-get': 'answers.from', 'home.use-cloud': 'answers.from', 'home.key': 'answers.key', 'home.key-use': 'answers.key' };

const [inSimplified, inTraditional] = ['zh', 'zh-Hant'].map((lang) => wordsIn(lang, { ...PHONE_ZH, ...CHINESE }, { ...PHONE_FORMS, ...CHINESE_FORMS }));
const asScreens = (lang, text) => (lang === 'en' ? text : (lang === 'zh-Hant' ? inTraditional : inSimplified)(text));        // the reasons in the words the screens have for them

export function makeEngine({ hands, understand, help, now = Date.now }) {          // help: { book, find, words }
  const assistant = makeAssistant(hands), backs = makeBacks({ now });
  let lines = [], work = [], seen = { ai: 'none', company: '', step: 'choose' };
  let last = 0, until = 0, timer = null, busy = false, forgets = 0, cleared = 0, switched = 0, saying = null;   // cleared: forgotten because somebody asked, not by the clock
  const madeAt = new Map();                 // line id -> when it was kept
  const taken = new Map();                  // line id -> { back: id in backs, change }
  const jobs = new Map();                   // the builds this chat started: id -> { page, note, asked }

  const own = (lang, make, values) => (lang === 'zh-Hant' ? inTaiwan(make, values) : typeof make === 'function' ? make(values) : make);
  const pick = (lang, t, values) => own(lang, lang === 'en' ? t.en : t.zh ?? t.en, values);
  /** An error as a sentence for the person. One that a screen would show is shown as it is. */
  function sentence(e, lang) {
    // no AI chosen, or the chosen one not reachable: its own words say what to do, never "That did not work"
    if (e?.none) return lang === 'en' ? e.none.en : e.none[lang] ?? own(lang, e.none.zh);
    const made = e?.status || e?.said || e?.code === 'unreachable' || e?.code === 'slow';
    if (!made || !e.message) return pick(lang, FIXED.failed);
    return here(lang === 'en' ? e.message : `${pick(lang, FIXED.failed)}\n${asScreens(lang, e.message)}`).text;
  }

  // ---- lines ----------------------------------------------------------------------------
  // Home has the choice of an AI only until one was chosen (chosen): after that the choice is in Settings, and what else pointed there shows Home
  let chosen = false;
  const see = async (language) => { const state = await look(hands, { language, now: now() }); chosen = state.modelReady || Boolean(state.notNow); return state; };
  const choice = (place) => (chosen && CHOICE[place]) || place;
  const newLine = (fields) => {
    const line = { id: `l${++last}`, ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) };
    return chosen && line.show?.place === 'home.choose' ? { ...line, show: { ...line.show, place: 'home.trouble' } } : line;
  };
  const onScreenToo = (line) => line?.tool?.kind === 'did' && Boolean(line.tool.also?.length);
  function keep(line) {
    // a timer's or a list's line, or a card that started some on the page: the page that carries it out names it again for "undo" (never the same twice, also after a restart)
    if (line.tool?.kind === 'timer' || line.tool?.kind === 'list' || onScreenToo(line)) line.mark = randomUUID().slice(0, 8);
    // "new conversation" or "forget everything" while this sentence was being worked on: answered, not kept
    if (saying !== null && line.said && cleared !== saying) return line;
    lines.push(line);
    madeAt.set(line.id, now());
    while (lines.length > MOST_LINES) { const gone = lines.shift().id; taken.delete(gone); madeAt.delete(gone); }
    const ms = Math.max(0, hands.forgetAfterMs());
    until = now() + ms;
    clearTimeout(timer);
    timer = setTimeout(() => forget('idle'), Math.min(ms, 2 ** 31 - 1));
    timer.unref?.();
    return line;
  }
  const add = (fields) => keep(newLine(fields));

  function forget(why) {
    forgets += 1;
    if (why !== 'idle') cleared += 1;
    if (why === 'settings') switched += 1;
    lines = []; until = 0; taken.clear(); madeAt.clear(); backs.clear(why); clearTimeout(timer);
    if (why === 'new' || why === 'everything') jobs.clear();
  }

  // ---- the written help -------------------------------------------------------------------
  // an AI was chosen and is not there now (its server is off, a refused key, a model that is still downloaded): its own reason, not "none is chosen"
  const reason = (state, language) => (!state.notNow || language === 'en' ? here(state.notNow).text : `${state.company ? `${pick(language, FIXED.noAnswer)}\n` : ''}${asScreens(language, state.notNow)}`);
  const words = (id, state, language) => {
    const why = reason(state, language), instead = why && (id === 'no-ai' ? 'home.trouble' : (id === 'lm-model' && !state.mayFetch) || (id === 'lm-server' && (state.starting || state.refused || state.answers === 'far')) ? 'home.model' : '');
    return instead ? { en: why, zh: why, place: instead, ...(id === 'no-ai' || state.refused ? { ways: ways(state, language, ['answers.from']) } : {}) } : help.words(help.book, id, state, language);
  };
  /** The button there is already for an AI that is not there now: '' where there is nothing to press. */
  const wayOut = (state) => (state.lm === 'off' && !state.starting && state.answers === 'here' ? (state.refused ? 'answers.from' : 'home.start-lm') : state.mayFetch ? 'home.get-model' : ['token', 'model gone', 'no credit'].includes(state.code) ? 'answers.from' : '');
  /** Buttons that open these places, each place and each name once. */
  const buttonsTo = (places, language) => [...new Set(places.filter(Boolean).map(choice))].map((place) => placeButton(entryAt(place), language)).filter((b, i, all) => all.findIndex((x) => x.label === b.label) === i).slice(0, 3);
  /** Under the reason: what helps with it first (a refused key has its own help), then these places. */
  const ways = (state, language, places = []) => [...(state.company && state.code === 'token' ? [helpButton('key-refused', language)] : []), ...buttonsTo([wayOut(state), ...places], language)].slice(0, 3);
  const found = (text, state, n) => help.find(help.book, text, state, n) ?? [];
  /** A button under an answer that shows one passage of the help. */
  function helpButton(id, language) {
    const ask = help.book.passages?.get(id), title = TITLES[id]?.[language === 'en' ? 0 : 1] ?? (language === 'en' ? ask?.ask[0] : ask?.askZh[0]) ?? id;
    return { label: script(language, language === 'en' ? `Help with setting up: ${title}` : `查看帮助：${title}`), do: { action: 'help.show', values: { id } } };
  }
  async function noteCard(said, words_, state, language) {
    if (state.off?.includes('own:notes')) return keep(newLine({ said, text: pick(language, offSaid('Notes', '记事')), open: { place: 'assistant.may' } }));
    const on = (await hands.feature('GET', 'kept'))?.on === true;
    return keep(newLine({ said, text: `${pick(language, on ? FIXED.keepNote : FIXED.notesOff)}\n“${words_}”`,
      choose: [{ label: pick(language, on ? FIXED.keep : FIXED.turnAndKeep), do: { action: 'note.keep', values: { text: words_ } } }] }));
  }
  const placeButton = (e, language) => ({ label: ((name) => (language === 'zh-Hant' ? traditional(name) : name))(NAMES[e.place]?.[language === 'en' ? 0 : 1] ?? e.does), do: { action: 'map.show', values: { id: e.place } } });
  // a question with no AI to answer it: first the button that chooses one
  const chooseAi = (rest, language) => [{ ...placeButton(entryAt('home.choose'), language), label: pick(language, say('Choose an AI', '选择 AI')) }, ...(rest ?? []).slice(0, 2)];
  const needAi = (text, language) => newLine({ said: text, text: pick(language, FIXED.needsAi), choose: chooseAi([], language), offer: true, needsAi: true });
  /** A passage that may not be what was meant: asked, with two more to press. */
  function unsure(line, id, text, state, language) {
    const more = found(text, state, 3).map((f) => f.id).concat('first-step', 'what-can-you-do').filter((x) => x !== id && words(x, state, language));
    return { ...line, text: `${line.text}\n${pick(language, FIXED.didYouMean)}`, choose: [...new Set(more)].slice(0, 2).map((x) => helpButton(x, language)), offer: true };
  }
  function helpLine(said, id, state, language) {
    const w = words(id, state, language) ?? FALLBACK[id];
    if (!w) return null;
    const offer = w.do ? checked(w.do.action, w.do.values) : null;
    const may = offer && kindOf(offer.id, state) === 'chat';
    return {
      said, text: pick(language, w), ...(w.long ? { long: true } : {}), ...(w.place ? { show: { place: w.place } } : {}),
      ...(w.ways?.length ? { choose: w.ways } : {}),
      ...(may ? { choose: [{ label: labelled(offer.id, offer.values, language), do: { action: offer.id, values: offer.values } }] } : {}),
    };
  }

  const labelled = (id, values, lang) => {
    const set = Object.values(values).map((v) => (VALUE[v] ? pick(lang, VALUE[v]) : String(v))).join(', ');
    return set ? `${pick(lang, ACTIONS[id].label)}: ${set}` : pick(lang, ACTIONS[id].label);
  };

  // ---- one action -------------------------------------------------------------------------
  async function perform({ id, values }, { said, state, language, at, picked = false, what }) {
    const action = ACTIONS[id];
    let kind = kindOf(id, state), run = action.run;
    // with a cloud service that builds, a wish waits for a press. One that needs no AI does not: nothing leaves this computer.
    // Never one that a model picked: it runs nothing
    if (kind === 'press' && action.free && said && !picked) {
      const got = await quiet(() => action.free({ ...hands, language, state, at }, values, what), null);
      if (got) { kind = 'chat'; run = async () => got; }
    }
    hands.log(`chat: ${id}`);
    const shown = (place) => (place ? { place, ...(Object.keys(values).length ? { values } : {}) } : undefined);
    if (kind === 'press') {
      const place = action.pressPlace ?? action.place;
      const told = await quiet(() => action.tell?.(state, hands, values), null);
      if (told?.none) return add({ said, text: pick(language, told) });
      return add({ said, text: pick(language, told ?? action, values), press: { place: told?.place ?? place, notice: action.notice ?? '' }, show: shown(told?.place ?? place) });
    }
    if (kind === 'show') return add({ said, text: pick(language, action, values), show: shown(action.place) });
    const can = action.can?.(state) ?? true;
    if (can !== true) return keep(newLine(helpLine(said, can, state, language) ?? { said, text: pick(language, FIXED.failed) }));
    // what takes something away is asked first: the button (chat/do, which says nothing) is the yes
    if (said && action.ask && action.takes(state)) return add({ said, text: pick(language, action.ask), choose: [{ label: pick(language, action.label), do: { action: id, values } }] });
    let out;
    const was = { cleared, switched };
    try { out = await run({ ...hands, language, state, at }, values); } catch (e) { return add({ said, text: sentence(e, language) }); }
    // "stop using Claude" begins a new conversation itself: its answer is the first line of that one. Forgotten for another reason: not kept
    if (saying === was.cleared && cleared - was.cleared === switched - was.switched) saying = cleared;
    const own = out.help ? words(out.help, state, language) : null;
    const place = own?.place ?? out.place ?? action.place;
    const line = newLine({
      said, text: out.needsAi === undefined ? pick(language, own ?? out) : here(pick(language, out)).text, tool: out.tool, work: out.work, choose: out.needsAi ? chooseAi([], language) : out.choose, needsAi: out.needsAi || undefined,
      show: out.tool || !place ? undefined : { place, ...(out.values ? { values: out.values } : {}) }, ran: true,
    });
    if (out.change || out.tool || action.ask) line.did = true;
    if (out.job) jobs.set(out.job.id, { page: Boolean(out.job.page), note: out.change?.note, language });
    if (out.change) { line.back = true; taken.set(line.id, { back: backs.hold(out.change), change: out.change }); }
    return keep(line);
  }

  // ---- a sentence -------------------------------------------------------------------------
  async function modelPick(text, state, signal, mark) {
    // the AI was changed since the sentence was sent: it is not sorted by the new one (hands.ask says so)
    if (mark && hands.mark().where !== mark.where) return { none: true };
    const passages = found(text, state, 3).map((f) => ({ id: f.id, ...words(f.id, state, 'en') }));
    const actions = Object.entries(ACTIONS).filter(([id]) => kindOf(id, state) !== 'press').map(([id, a]) => ({ id, kind: a.kind, about: a.about, values: a.values }));
    try {
      const prompt = understand.pickPrompt({ text, state: forCloud(state), actions, passages });
      return understand.pickFrom(await hands.write(prompt, { signal }), text);
    } catch (e) {
      if (signal?.aborted) throw e;
      return { none: true };                                              // the answer below says what is wrong with the model
    }
  }

  /** A yes to the last line does nothing itself. The buttons move to this line, so that the words are true where they stand and nothing has its button twice. */
  function pressThere(text, language, at) {
    const last = lines.at(-1), next = last?.next, choose = last?.offer ? undefined : last?.choose, asked = choose && (last.asked ?? last.text);
    if (!choose && !last?.press && !next?.length) return add({ said: text, text: pick(language, at.around?.asks === true ? FIXED.tapIt : FIXED.noYes) });
    delete last.next; if (choose) delete last.choose;
    const words = pick(language, next?.some((t) => t.kind === 'kept' && t.do === 'keep') ? FIXED.pressKeep : FIXED.pressIt);
    return add({ said: text, text: choose ? `${words}${language === 'en' ? ' ' : ''}${asked}` : words, asked, choose, next, press: last.press, show: last.press ? last.show : undefined });
  }

  async function sentenceOf(text, { language, zone, hour12, at }, { signal, onWords, came }) {
    if (saysKeep(text) && toKeep(lines.at(-1))) return pressThere(text, language, at);
    const state = await see(language);
    const context = { said: text, state, language, at };
    // a timer or a list "on my glasses": they keep their own, and nothing is sent to them from here
    const there = !at.app && onGlasses(text);
    if (there) return add({ said: text, text: pick(language, FIXED.notMine, { x: there }) });
    // with an AI ready, "no paper by that name" is said only of a sentence about this program
    const paper = () => { const p = paperWish(text, state); return p && (p.values.paper || state.ai === 'none' || aboutUs(text) || OF_MINE.test(text)) ? p : null; };
    const rule = understand.rulesFor(text, state, at) ?? paper();
    if (rule?.action) {
      const c = checked(rule.action, rule.values);
      if (c) return perform(c, context);
    }
    if (rule?.help) {
      const line = helpLine(text, rule.help, state, language);
      if (line) return keep(newLine(line));
    }

    const noted = !at.app && NOTE.exec(text.trim());
    if (noted) return noteCard(text, (noted[1] ?? noted[2]).trim(), state, language);

    // said here, these would get a bare "OK." from the glasses' rules and nothing would happen
    if (!at.app && NOT_HEAR.test(text)) return add({ said: text, text: pick(language, FIXED.listens) });
    if (!at.app && BARE_OFF.test(text)) return add({ said: text, text: pick(language, FIXED.whatOff) });

    // the letters on the glasses are not changed from here, so nothing may say that they were
    if (at.away && sizeRequest(text)) return add({ said: text, text: pick(language, FIXED.letters) });

    // the glasses' own rules: timers, notes, the calendar, apps
    const answer = async (question) => {
      try { return (await hands.ask(question, { signal, onWords, language, came: came.mark, joined: true, whole: text })).text; } catch (e) { return sentence(e, language); }
    };
    const looked = LOOKUPS.map(([re, to]) => [re.exec(text.trim()), to]).find(([m]) => m);
    const part = await assistant.order(looked ? looked[1](looked[0]) : text, { ...at, zone, hour12, signal, language, answer, cloudBuilder: state.builder === 'cloud' });
    if (part?.go) { const c = checked(part.go.id, part.go.values); if (c) return perform(c, context); }
    if (part?.turnOn) return noteCard(text, part.turnOn, state, language);
    if (part?.off) return keep(newLine({ said: text, text: pick(language, offSaid(part.off.en, part.off.zh)), open: { place: 'assistant.may' } }));
    // an answer to the builder's own question is typed where the question stands, and makes no new app
    if (part?.spends === 'answer') return keep(newLine({ said: text, text: pick(language, FIXED.answerThere), show: { place: 'apps.building' } }));
    if (part?.spends) {
      // a change stays a change: the press must not build a second app
      const wish = text.slice(0, 600);
      return perform(part.app ? { id: 'apps.change', values: { app: part.app, change: wish } } : { id: 'apps.build', values: { wish } }, { ...context, what: part.what });
    }
    const unnamed = part?.unnamed;                                        // the app that is open elsewhere: this sentence would change it there
    if (part && !unnamed) {
      // nobody is there to build it: said so, with the button that chooses an AI when none is chosen. The wish waits under Apps
      if (part.tool?.kind === 'builder' && part.tool.do === 'unbuilt') {
        jobs.delete(part.tool.id);                                           // it had asked what the app should do: it is told here, once
        return keep(newLine({ said: text, text: script(language, here(part.text).text), ...(part.tool.none ? { choose: chooseAi([], language), needsAi: true } : {}) }));
      }
      // "make me a push-up counter": the glasses ask with a tap whether an app is meant. Here one that needs no AI is made at
      // once, as with a cloud service, and for another the question has its button
      if (part.tool?.kind === 'builder' && part.tool.do === 'offer' && !part.tool.to && !part.parts?.length) {
        const { of, wish } = part.tool, c = of ? checked('apps.change', { app: of, change: wish }) : checked('apps.build', { wish });
        const now_ = c && !of && await quiet(() => ACTIONS[c.id].free({ ...hands, language, state, at }, c.values), null);
        if (now_) return add({ said: text, text: pick(language, now_), show: { place: now_.place } });
        if (c) return add({ said: text, text: script(language, part.text), choose: [{ label: pick(language, ACTIONS[c.id].label), do: { action: c.id, values: c.values } }] });
      }
      const tool = part.tool, building = tool?.kind === 'builder' && tool.do === 'watch';
      if (building) jobs.set(tool.id, { page: false, language });
      // what the rules wrote for the phone or the glasses is read here, at the computer: the screen it names opens
      // only the program's own sentences are reworded: never the person's words, never an AI's answer
      const own_ = AWAY_SAID.test(text), answered = part.answered ? script(language, part.answered) : '';
      const reword = (x) => { const all = script(language, x); if (own_) return { text: all }; if (!answered || !all.endsWith(answered)) return here(all);
        const first = here(all.slice(0, -answered.length)); return { ...first, text: first.text + answered }; };
      const said = [part.text, ...(part.parts ?? []).map((p) => p.text)].map(reword);
      const place = said.find((x) => x.place)?.place;
      // "(Opens on the glasses.)" alone would say that the glasses have it
      const kind = part.tool?.kind, bare = /^[(（][^)）]*(?:glasses|眼[镜鏡])[^)）]*[)）]$/.test(said[0].text);
      if (['timer', 'list'].includes(kind) && (part.tool.do === 'show' || bare)) said[0] = { text: pick(language, FIXED.onScreen) };
      // words that were not sent: the button that sends them after all
      const held = part.tool?.kind === 'kept' && part.tool.ask && part.tool.company ? part.tool : null;
      const line = newLine({
        ...(kind === 'meant' && part.tool.which ? { choose: part.tool.offers.map((o) => ({ label: o.label, say: o.say })) } : {}),
        ...(held ? { choose: [{ label: script(language, language === 'en' ? `Ask ${held.company}` : `问 ${held.company}`), anyway: held.ask, company: held.company }] } : {}),
        said: text, text: said[0].text, parts: part.parts?.map((p, i) => ({ ...p, from: script(language, p.from), text: said[i + 1].text })), next: part.next, open: part.open,
        // worked out by the glasses' own rules, and no more than words: the display on the page shows them too
        ...(!tool && !place && !part.parts?.length && !held ? { answer: true } : {}),
        ...(building ? { work: { id: tool.id }, show: { place: 'apps.building' } } : { tool, ...(place && !tool ? { show: { place } } : {}) }),
      });
      if (part.parts?.length || tool) line.did = true;
      if (part.back) {
        const change = { is: true, read: async () => true, undo: async () => { if (!await assistant.undo(part.undoId)) throw new Error('not undone'); } };
        // what the screen started, the screen takes back
        if (tool?.kind === 'did' && tool.also?.length) change.screen = { kind: 'did', do: 'undone', id: tool.id };
        line.back = true; taken.set(line.id, { back: backs.hold(change), change });
      }
      // forgotten while its question was answered: answered, not kept
      return forgets === came.era ? keep(line) : line;
    }

    if (!at.app && LETTERS.test(text)) return add({ said: text, text: pick(language, FIXED.letters) });
    // "undo" or "yes" with nothing waiting for it: said here, and no model claims to have done something
    if (BACK.test(text)) return add({ said: text, text: pick(language, lines.some((l) => l.did) ? FIXED.notBack : FIXED.noBack) });
    if (YES.test(text)) return pressThere(text, language, at);
    // a game, or anything else that needs a screen: the glasses' rules leave it, and it is built for this computer
    const wished = hands.wish?.(text);
    if (wished) {
      const c = checked('apps.build', { wish: wished.slice(0, 600) });
      if (c) return perform(c, context);
    }

    if (at.app && CHANGE.test(text) && !QUESTION.test(text) && !NO_WISH.test(text) && !PRAISE.test(text)) {
      const c = checked('apps.change', { app: at.app, change: text.slice(0, 600) });
      if (c) return perform(c, context);
    }

    // a wish about something on a screen: it is opened there, and nothing is changed for the person
    const to = walkTo(text), strict = aboutUs(text);
    // or one surely about this program that the chat can answer by opening the screen: then no AI is asked
    if (to && (strict || (to.place && ours(text) && !OTHERS.test(text.trim()) && !OTHERS_APP.test(text) && !/^怎么/.test(text.trim())))) {
      // an order nobody took is said first to be one: opening a screen is not doing it
      const note = script(language, nothingDone(text)), words = pick(language, to.place ? FIXED.there : FIXED.cannot);
      return keep(newLine({ said: text, text: note ? `${note}\n\n${words}` : words, ...(to.place ? { show: { place: choice(to.place) } } : {}) }));
    }

    // set-up help is written down: it needs no model, and no model words it
    // with an AI ready, only a sentence about this program: one that just shares a word is the AI's
    // the app on this page's glasses asks to be talked to ("Tap: talk"): what is no question and nothing of CanUEven's is for it
    const app = (at?.screen === 'try' || at?.trying === true) && at.around?.talk ? String(at.around.talk) : '';
    if (app && !asks(text) && !ours(text)) return keep(newLine({ said: text, text: pick(language, say(`Given to ${app}.`, `已交给“${app}”。`)), tool: { kind: 'app', do: 'words', words: text } }));

    const mine = ours(text), topic = setupHelp(text);
    // on the page with the display, before any AI is chosen, people type what they would ask the glasses: a guess at which
    // control they mean, or another screen, is no answer to that
    // (what the written help surely answers, "is it free?", is about this program too)
    const free = at.trying === true && state.ai === 'none' && !state.company && !mine && !strict && !/^how (?:do|can) (?:i|we) (?:start|begin)\b|怎么开始/i.test(text.trim())
      && !OF_THE_PAGE.test(text.trim()) && !found(text, state, 3).some((f) => f.sure);
    const small = free ? smallTalk(text) : '';
    if (small) return keep(newLine({ said: text, text: pick(language, FIXED[small]) }));
    // why the AI that was chosen is not there. Of a sentence about this program, the nearest controls too
    const why = state.ai === 'none' ? reason(state, language) : '';
    const because = () => { const near = ways(state, language, mine ? nearest(text).filter(Boolean).map((e) => e.place) : []); const not = script(language, nothingDone(text)); return keep(newLine({ said: text, text: not ? `${not}\n\n${why}` : why, ...(near.length ? { choose: near, offer: true, also: true } : {}) })); };
    // an account with no credit: only a question shows that it has some again, so a question is still sent
    const retry = state.noCredit && !mine && !OFF_A_LIST_RE.test(text.trim()) && !topic && !found(text, state, 3).some((f) => f.sure && f.id !== 'no-ai');   // no credit is not "no AI yet"
    if (topic && (mine || (state.ai === 'none' && !retry))) {
      const id = found(text, state, 3).find((f) => f.sure)?.id ?? topic;
      const line = free ? null : helpLine(text, id, state, language);
      if (line) {
        const said = mine ? line : unsure(line, id, text, state, language), no = !mine && said !== line && state.ai === 'none' && !state.noCredit && asks(text);
        // the reason first, then the steps that were asked for; once, where the reason says them itself
        if (no && line.text === why) return keep(newLine(line));
        if (no && why) return keep(newLine({ ...said, text: `${why}\n${said.text}`, choose: [...ways(state, language), ...(said.choose ?? [])].slice(0, 3), offer: true }));
        return keep(newLine(no ? { ...said, text: `${pick(language, FIXED.noAi)}\n${said.text}`, choose: chooseAi(said.choose, language), offer: true } : said));
      }
    }

    if (state.ai === 'none' && !retry) {
      if (OFF_A_LIST_RE.test(text.trim())) return keep(newLine({ said: text, text: pick(language, FIXED.listThere) }));
      const sure = found(text, state, 3).find((f) => f.sure);
      if (free && !why) return keep(needAi(text, language));
      if (sure) { const line = helpLine(text, sure.id, state, language); if (line) return keep(newLine(mine || why ? line : unsure(line, sure.id, text, state, language))); }
      if (why) return because();
      // the controls whose everyday words are nearest, each a button that opens it
      const close = [...new Set([entryAt(to?.place), ...nearest(text)].filter(Boolean))].slice(0, 3);
      if (close.length) {
        const help1 = setupNear(text);
        const choose = [...buttonsTo(close.map((e) => e.place), language), ...(help1 && words(help1, state, language) ? [helpButton(help1, language)] : [])];
        const not = script(language, nothingDone(text)), asked = `${pick(language, FIXED.noAi)}\n${pick(language, FIXED.oneOfThese)}`;
        return keep(newLine({ said: text, text: not ? `${not}\n\n${asked}` : asked, choose, offer: true }));
      }
      // never a bare "set one up first": the nearest help there is, and two more to press
      const ids = [...new Set([setupNear(text), ...found(text, state, 3).map((f) => f.id), 'first-step', 'connect-phone', 'what-can-you-do'].filter(Boolean))].filter((x) => words(x, state, language));
      const near = ids.map((x) => helpLine(text, x, state, language)).find(Boolean);
      if (!near) return keep(newLine({ said: text, text: pick(language, FIXED.setUp) }));
      const others = ids.slice(1, 3).map((x) => helpButton(x, language));
      // a question about something else: first that there is no AI to answer it, and the button that chooses one
      const first = asks(text) && !ours(text);
      return keep(newLine({ ...near, said: text, text: `${first ? `${pick(language, FIXED.noAi)}\n` : ''}${near.text}\n${pick(language, FIXED.didYouMean)}`, choose: first ? chooseAi(others, language) : others, offer: true }));
    }

    // a small AI on this computer is asked to pick nothing: it picked wrongly. A cloud service may name an action
    // with the apps switch on, a sentence that names an app is sent to nobody, not even to be sorted (assistant/sight.mjs)
    const chosen = state.ai === 'here' || retry || hands.namesApp?.(text) ? { none: true } : await modelPick(text, state, signal, came.mark);
    // "New conversation" while it was being sorted: nothing more is done with it, and it is not kept
    if (forgets !== came.era) return newLine({ said: text, text: pick(language, FIXED.dropped) });
    if (chosen.action) {
      const c = checked(chosen.action, chosen.values);
      const kind = c && kindOf(c.id, state);
      // a model never runs anything and never opens a press; with a cloud builder a wish shows where to press
      if (kind === 'show' || (kind === 'press' && ACTIONS[c.id].kind === 'chat')) return perform(c, { ...context, picked: true });
      if (kind === 'chat') return add({ said: text, text: pick(language, FIXED.meant), choose: [{ label: labelled(c.id, c.values, language), do: { action: c.id, values: c.values } }] });
    }
    // what is sure is read from the written help
    const sure = mine ? found(text, state, 3).find((f) => f.sure)?.id : '';
    if (sure) {
      const line = helpLine(text, sure, state, language);
      if (line) return keep(newLine(line));
    }
    if (state.version && VERSION_ASKED.test(text.trim())) return add({ said: text, text: pick(language, say(`This is CanUEven ${state.version}.`, `这是 CanUEven ${state.version}。`)) });
    // privacy and which AI: the written help says it, an AI would guess
    const asked = SAID_HERE.find(([re]) => re.test(text))?.[1];
    if (asked && !OTHERS_APP.test(text)) {
      const line = helpLine(text, asked, state, language);
      if (line) return keep(newLine(line));
    }
    // half sure it is about setting up: the model answers, and the help is one press away
    const near = setupNear(text) || topic || (mine ? '' : found(text, state, 3).find((f) => f.sure)?.id);
    // words to write, or a question that ends in "how?": nothing of an order
    const written = WRITTEN.test(text) || /\bhow\s*\?\s*$|\bhow (?:do|can) (?:i|you)\b/i.test(text), helps = HOW_HELP.test(text.trim()) || (mine && !OTHERS.test(text.trim()));
    // and the controls of this program the sentence may mean: a small line under the answer, which stays whole
    const closest = (least) => (written || OTHERS.test(text.trim()) ? [] : [...new Set([entryAt(to?.place), ...nearest(text, 3, to?.place ? 4 : least)].filter((e) => e && mayOffer(e.place, text)))].slice(0, 3));
    // the ones the chat without an AI would show, for a sentence about this program; else only very near ones
    const close_ = closest(ours(text) && !OTHERS_APP.test(text) && !/^怎么/.test(text.trim()) ? 4 : UNDER);
    const under_ = [...buttonsTo(close_.map((e) => e.place), language), ...(!written && near && helps && words(near, state, language) ? [helpButton(near, language)] : [])].slice(0, 3);
    const also = under_.length ? { choose: under_, offer: true, also: true } : {};
    if (ABOUT_CANUEVEN.test(text)) return add({ said: text, text: pick(language, FIXED.dontKnow), ...also });

    // an ordinary question. What Work IQ found is shown here and given to nothing else: no later step reads a line.
    // the answer arrives whole (assistant/meant.mjs); while it may still get the line above, it is not streamed
    let got;
    try { got = await hands.ask(text, { signal, onWords: unnamed || nothingDone(text) ? undefined : onWords, language, came: came.mark }); }
    catch (e) {
      // no credit, the first time or still, or an answer that broke off: why, and one press to try again
      if (!retry && !e.noCredit && !/out of credit|stopped in the middle of its reply/.test(e.message)) throw e;
      return add({ said: text, text: asScreens(language, e.message), choose: [{ label: pick(language, say('Ask again', '再问一次')), say: text }] });
    }
    // "Send what your app holds?": nothing has gone anywhere, and only the buttons under the line send it
    if (got.unsent) return add({ said: text, text: got.text, ...(got.send ? { send: got.send } : {}) });
    const answered = got.raw ?? got.text, kind = got.usedWorkIq ? '' : above(text, answered);
    const order = Boolean(got.order) || kind === 'all', meant = got.meant ?? [];
    const taps = unnamed && !meant.length ? [{ label: pick(language, FIXED.changeIt, { x: unnamed }), say: pick(language, FIXED.changeSay, { x: unnamed, y: text }) }] : meant.map((o) => ({ label: o.say, say: o.say }));
    let line;
    if (order) line = newLine({ said: text, text: script(language, meantLine(text, meant)), ...(taps.length ? { choose: taps } : {}) });
    else {
      const lined = /^(?:Nothing was done\.|什么都没有做。|什麼都沒有做。)/.test(got.text);     // the bridge may have put it there
      const words_ = unnamed ? `${pick(language, FIXED.notInApp, { x: unnamed })}\n\n${lined ? got.text.replace(/^[^\n]*\n+/, '') : got.text}` : kind && !lined ? `${script(language, lineAbove(text))}\n\n${got.text}` : got.text;
      // an AI that is not sure, or speaks of buttons, gets the ones the chat without an AI would show
      const doubts = UNSURE.test(answered) && aboutUs(text) && !OTHERS_APP.test(text) && !/^怎么/.test(text.trim());
      const some = doubts && !under_.length ? buttonsTo(closest(4).map((e) => e.place), language) : under_;
      // how something is done on the glasses: the nearest one is enough
      const buttons = /^how do i\b.*\bglasses\b/i.test(text.trim()) ? some.slice(0, 1) : some;
      line = newLine({ said: text, text: words_, ...(taps.length ? { choose: taps } : buttons.length ? { choose: buttons, offer: true, also: true } : {}) });
    }
    return forgets === came.era ? keep(line) : line;                      // forgotten meanwhile: answered, not kept
  }

  async function sayIt({ text, language = 'en', zone = '', hour12, at = {}, anyway = false }, { signal, onWords } = {}) {
    const said = String(text ?? '').trim().slice(0, MOST_TEXT);
    language = languageOf(said, language);                  // answered in the language of the sentence
    if (!said) throw Object.assign(new Error(language === 'en' ? 'Type something first.' : '请先输入内容。'), { status: 400 });
    if (busy) throw Object.assign(new Error(language === 'en' ? 'One sentence at a time.' : '一次只能处理一句话。'), { status: 409 });
    busy = true;
    saying = cleared;
    // what was so when the sentence was sent: it goes nowhere else, and is not kept once forgotten
    const came = { era: forgets, mark: hands.mark?.() };
    try {
      // first of all: a key goes nowhere, not even to the rules
      const key = caught(said);
      if (key) {
        const values = key === 'anthropic' || key === 'openai' ? { company: key } : null;
        return add({ said: pick(language, FIXED.keySaid), text: pick(language, FIXED.key), press: { place: 'answers.key', notice: 'N1' }, show: { place: 'answers.key', ...(values ? { values } : {}) } });
      }
      // held back as something to keep, and the person pressed "Ask": it goes to the AI, past every rule of the chat
      if (anyway === true) {
        let got;
        try { got = await hands.ask(said, { signal, onWords, language, came: came.mark }); } catch (e) { return add({ said, text: sentence(e, language) }); }
        if (got.unsent) return add({ said, text: got.text, ...(got.send ? { send: got.send } : {}) });
        const line = newLine({ said, text: got.text });
        return forgets === came.era ? keep(line) : line;
      }
      const around = at?.around && typeof at.around === 'object' && JSON.stringify(at.around).length < 20000 ? at.around : null;
      const where = { screen: String(at?.screen ?? ''), ...(at?.trying === true ? { trying: true } : NO_APP_HERE.includes(at?.screen) ? { away: true } : {}), ...(around ? { around } : {}), ...(/^[\w-]{1,64}$/.test(at?.app ?? '') ? { app: at.app } : {}) };
      // what waited for a press and was answered on the page waits no more
      if (Array.isArray(at?.settled)) for (const l of lines) if (l.next) { l.next = l.next.filter((t) => !at.settled.includes(t.id)); if (!l.next.length) delete l.next; }
      // the display on the page asks "Delete this app?": a typed no is for that, and closes it before a tap can say yes
      if (around?.asks === true && saysNo(said)) return add({ said, text: pick(language, FIXED.notDone), tool: { kind: 'page', do: 'no' } });
      if (BACK.test(said)) {
        // only the last thing: typed "undo" must not reach an older change and, say, set an address again
        const newest = [...lines].reverse().find((l) => l.back || l.did);
        // a card that also started a timer or list lines is taken back only by the page that did that: elsewhere "Taken back" would not be true
        if (newest?.back && taken.has(newest.id) && onScreenToo(newest) && !(newest.mark && around?.did === newest.mark)) {
          const has = (kind) => newest.tool.also.some((x) => x.kind === kind);
          return add({ said, text: pick(language, has('timer') ? FIXED.stillOn : has('list') ? FIXED.stillListed : FIXED.notBack) });
        }
        if (newest?.back && taken.has(newest.id)) return await takeBack({ id: newest.id, language });
        // what the screen started is not taken back from here, and a bare "OK" would sound as if it were
        const kind = newest?.tool?.kind;
        // a timer or a list of the sentence just before is on this page: taken back there, once, as soon after as on the glasses
        if ((kind === 'timer' || kind === 'list') && newest === lines.at(-1) && !newest.also && CHANGED[kind].includes(newest.tool.do)
          && now() - (madeAt.get(newest.id) ?? 0) <= BACK_FOR_MS && newest.mark && around?.did === newest.mark) {
          const line = newLine({ said, text: pick(language, FIXED.taken), tool: { kind, do: 'undo', lang: language } });
          return keep(line);
        }
        if (kind === 'timer' || kind === 'list') return add({ said, text: pick(language, kind === 'timer' ? FIXED.stillOn : FIXED.stillListed) });
      }
      try {
        const line = await sentenceOf(said, { language, zone: String(zone ?? '').slice(0, 64), hour12: hour12 === true, at: where }, { signal, onWords, came });
        return line;
      }
      catch (e) {
        if (signal?.aborted) return add({ said, text: pick(language, FIXED.stopped) });
        if (e?.none && where.trying) return keep(needAi(said, language));
        throw Object.assign(new Error(sentence(e, language)), { status: e?.status ?? 500 });
      }
    } finally { busy = false; saying = null; }
  }

  // ---- what is being made, and the news ------------------------------------------------------
  const quiet = async (ask, instead) => { try { return (await ask()) ?? instead; } catch { return instead; } };
  let refreshing = Promise.resolve();
  async function refreshNow(language) {
    const state = await see(language);
    seen = { ai: state.ai, company: state.company, step: state.step, calendar: Boolean(state.calendar) };
    const [own, pages, view, update] = await Promise.all([
      quiet(() => hands.feature('GET', 'own-apps'), {}), quiet(() => hands.pages.list(), []), quiet(() => hands.lm.view(), {}), quiet(() => hands.updateView(), {}),
    ]);
    const making = own.jobs ?? [], apps = own.apps ?? [], building = (p) => p.state === 'building' || p.state === 'changing';
    const name = (v) => String(v ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40);
    const d = view.download;
    work = [
      ...making.filter((j) => j.state === 'building').map((j) => ({ id: j.id, kind: 'app', name: name(j.name), part: null })),
      ...pages.filter(building).map((p) => ({ id: p.id, kind: 'app', name: name(p.name), part: null })),
      ...(d?.state === 'downloading' ? [{ id: 'model', kind: 'model', name: name(d.name), part: d.total ? Math.min(1, d.got / d.total) : null }] : []),
      ...(state.hearing === 'downloading' ? [{ id: 'hearing', kind: 'hearing', name: '', part: null }] : []),
      ...(update.busy ? [{ id: 'update', kind: 'update', name: '', part: null }] : []),
    ];
    for (const [id, job] of [...jobs]) {
      const lang = job.language ?? language;
      const own1 = job.page ? pages.find((p) => p.id === id) : making.find((j) => j.id === id);
      if (job.page ? own1 && building(own1) : own1?.state === 'building') continue;
      if (own1?.state === 'asking') {
        if (!job.asked) { job.asked = true; add({ said: '', text: `${pick(lang, FIXED.asks)}\n${script(lang, own1.question)}`, open: { place: 'apps.building' } }); }
        continue;
      }
      jobs.delete(id);
      if (own1?.state === 'failed' || own1?.error) { add({ said: '', text: pick(lang, FIXED.notBuilt), open: { place: 'apps.building' } }); continue; }
      const app = job.page ? own1 : apps.find((a) => a.id === id);
      if (!app) continue;                                                  // stopped
      await job.note?.();                                                  // Take back notices a change made after this one
      const called = name(app.name);
      add({ said: '', text: pick(lang, say((v) => `${v.name} is ready.`, (v) => `“${v.name}”做好了。`), { name: called }), open: { place: 'apps.list' } });
    }
  }

  return {
    busy: () => busy,
    /** Looks again at this computer and at what is being made: before GET chat. */
    refresh(language = 'en') {
      const mine = refreshing.then(() => refreshNow(language));
      refreshing = mine.catch(() => {});
      return mine;
    },
    view() {
      if (until && now() >= until) forget('idle');
      return { lines: [...lines], work: [...work], state: { ...seen }, until, keepsMs: Math.max(0, hands.forgetAfterMs()) };
    },
    say: sayIt,
    /** A button of the chat, or a control in Settings. Only what the chat may run. */
    async act({ action, values, language = 'en' }) {
      const state = await see(language);
      if (action === 'note.keep') {                                        // the press on the card: the person's own
        if ((await hands.feature('GET', 'kept'))?.on !== true) await hands.feature('POST', 'kept-switch', { on: true });
        await hands.feature('POST', 'kept-save', { text: String(values?.text ?? ''), talk: true });
        const line = newLine({ said: '', text: pick(language, FIXED.noteKept), show: { place: 'things.notes' } });
        line.did = true;
        return keep(line);
      }
      if (action === 'map.show' && entryAt(values?.id)) return keep(newLine({ said: '', text: pick(language, FIXED.there), show: { place: choice(values.id) } }));
      if (action === 'help.show') {                                        // one passage of the written help: nothing is done
        const line = help.book.passages?.has(values?.id) && helpLine('', values.id, state, language);
        if (line) return keep(newLine(line));
      }
      const c = checked(action, values);
      if (!c || kindOf(c.id, state) !== 'chat') throw Object.assign(new Error(pick(language, FIXED.failed)), { status: 403, code: 'refused' });
      return perform(c, { said: '', state, language, at: {} });
    },
    /** After a screen's own button did it: the line, if it is so now. Changes nothing. */
    async done({ action, language = 'en' }) {
      const state = await see(language);
      const a = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : null;
      if (!a || kindOf(action, state) !== 'press' || !a.holds?.(state)) throw Object.assign(new Error(pick(language, FIXED.failed)), { status: 409, code: 'not-so' });
      hands.log(`chat: ${action}`);
      return add({ said: '', text: pick(language, a.done(state)) });
    },
    back: takeBack,
    forget,
  };

  async function takeBack({ id, language = 'en' }) {
    const one = taken.get(id);
    taken.delete(id);
    const line = lines.find((l) => l.id === id);
    if (line) delete line.back;
    if (!one) return add({ said: '', text: pick(language, FIXED.tooLate) });
    hands.log('chat: back');
    let got;
    try { got = await backs.take(one.back); } catch (e) { return add({ said: '', text: sentence(e, language) }); }
    if (got !== 'done') return add({ said: '', text: pick(language, got === 'changed' ? FIXED.changed : FIXED.tooLate) });
    const how = one.change.now?.(), screen = one.change.screen;
    return add({ said: '', text: how ? `${pick(language, FIXED.taken)} ${pick(language, how)}` : pick(language, FIXED.taken), tool: screen && { ...screen, lang: language } });
  }
}
