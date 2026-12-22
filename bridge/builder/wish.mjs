// From what a person says to what is to be built: is it a wish for an app, is the app one for the
// glasses or a page on this computer, is the wish clear enough to start, and is a sentence a change
// to the app they are looking at ("make the text shorter")? Rules only, no model: it is quick, it
// costs nothing, and an ordinary question stays one.
import { appRequest, MAX_REQUEST } from '../apps.mjs';

const tidy = (text) => String(text ?? '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const bare = (text) => tidy(text).replace(/[.!。！\s]+$/u, '');

// Other ways to ask for one than "make me an app that ..." (apps.mjs, appRequest). An app has to be
// named, and what it does has to follow: "I need an app" alone could be the start of anything.
const WANT = /^(?:(?:hey|ok|okay|please)[\s,]+)*(?:i(?:'d| would)? (?:want|need|like)(?: to have)?|give me|i wish (?:i had|there was|for)) (?:an?|another|my own)\s+((?:[\w'-]+\s+){0,5}?(?:app|application|tool|widget|game)\s+(?:that|which|where|to|for|on my glasses|with|called)\b.+)$/i;
const FOR_GLASSES = /^(?:(?:hey|ok|okay|please|can you|could you)[\s,]+)*(?:create|make|build)\s+(?:me\s+)?((?:something|a thing|a (?:little |small )?(?:screen|program))\s+(?:(?:for|on) (?:my|the) glasses\s+)?(?:that|which|to|where)\b.+)$/i;
const BARE = /^(?:(?:hey|ok|okay|please|can you|could you)[\s,]+)*(?:create|make|build)\s+(?:me\s+)?(?:an?|another|my own|a new)\s+(?:(?:new|small|little|simple|personal|glasses)\s+)*(app|application|tool)(?:\s+(?:for|on)\s+(?:me|(?:my|the) glasses|work|home|the house))?(?:\s+please)?$/i;
const ZH_WANT = /^(?:我)?(?:想要|需要|要)(?:有)?(?:一个|一個|个|個)([^？?。]{0,40}?(?:应用程序|應用程式|应用|應用|小程序|小程式|工具)[^？?。]{0,80}|(?:能|可以|会|會)[^？?。]{2,80}(?:应用程序|應用程式|应用|應用|小程序|小程式|工具))$/u;
// 做一个应用，显示我接下来的两个会议: what it does comes after the word for it, with or without a comma
const ZH_MAKE = /^(?:请|請|麻烦|麻煩|帮我|幫我|给我|給我|你能|能不能|可以)*(?:做|创建|創建|建立|生成|写|寫|制作|製作|开发|開發)(?:一下)?(?:一个|一個|一款|个|個)([^？?]{0,40}?(?:应用程序|應用程式|应用|應用|小程序|小程式|工具)[，,、：:]?[^？?]{2,300})$/u;
const ZH_BARE = /^(?:请|請|帮我|幫我|给我|給我)*(?:做|创建|創建|制作|製作)(?:一个|一個|个|個)?(?:眼镜|眼鏡)?(?:上的)?(?:小)?(?:应用程序|應用程式|应用|應用|小程序|小程式|工具)(?:吧)?$/u;

// ---- where it runs ----
const ON_COMPUTER = /\b(?:on|for|in) (?:my|the|this) (?:computer|laptop|pc|mac|desktop|browser|big screen|screen of (?:my|the) computer)\b|\b(?:web ?page|web ?site|web app|desktop app|in (?:a|the) browser)\b|(?:电脑|電腦|浏览器|瀏覽器|网页|網頁)/iu;
const ON_GLASSES = /\b(?:on|for|in) (?:my|the|these) (?:smart )?glasses\b|\bglasses app\b|眼镜|眼鏡/iu;
// The glasses show lines of text and know four touches. What lives from pictures, drawing, a keyboard or
// something that moves many times a second is a page on the computer.
const NEEDS_A_SCREEN = /\b(?:ping ?pong|pong|tetris|snake|pac-?man|breakout|asteroids|space (?:shooter|invaders)|flappy|platform(?:er| game)|racing|race car|shooter|shooting|pinball|air hockey|minesweeper|solitaire|chess|checkers|sudoku|2048|bricks?|arcade|jump(?:ing)? game|draw(?:ing)?|paint(?:ing)?|sketch|whiteboard|canvas|photo|picture|image|piano|drum|synth|music maker|animation|animated|3d|map|charts?|graphs?|spreadsheet|calculator with buttons|mouse|keyboard|typing)\b|乒乓|贪吃蛇|貪吃蛇|俄罗斯方块|俄羅斯方塊|赛车|賽車|射击|射擊|打砖块|打磚塊|扫雷|掃雷|象棋|数独|數獨|画画|畫畫|绘图|繪圖|画板|畫板|钢琴|鋼琴|动画|動畫|太空/iu;
const GAME = /\bgames?\b|游戏|遊戲/iu;
const WORD_GAME = /\b(?:word|text|trivia|quiz|riddles?|guess(?:ing)?|twenty questions|20 questions|hangman|adventure|story|would you rather|truth or dare|charades|number|memory|dice|coin|spelling|rhym\w*|vocabulary|rock,? paper,? scissors|tic[ -]?tac[ -]?toe|noughts)\b|猜|谜|謎|文字|成语|成語|故事|冒险|冒險|问答|問答|骰子|记忆|記憶|石头剪刀布|石頭剪刀布|单词|單詞/iu;

/** 'glasses' or 'computer'. What the person says themselves comes first. */
export function whereFor(wish) {
  const s = tidy(wish);
  if (ON_GLASSES.test(s)) return 'glasses';
  if (ON_COMPUTER.test(s)) return 'computer';
  if (GAME.test(s)) return WORD_GAME.test(s) && !NEEDS_A_SCREEN.test(s) ? 'glasses' : 'computer';
  return NEEDS_A_SCREEN.test(s) ? 'computer' : 'glasses';
}

/** What a sentence asks to have built: { wish, where: 'glasses' | 'computer', unclear }, or null for an
 *  ordinary question. unclear: an app is wanted, but not what it should do. */
export function wishFor(text) {
  const s = bare(text);
  if (!s || s.length > MAX_REQUEST) return null;
  if (BARE.test(s) || ZH_BARE.test(s)) return { wish: s, where: 'glasses', unclear: true };
  const wish = appRequest(s) ?? (/[?？]$/.test(s) ? null
    : (s.match(WANT) ?? s.match(FOR_GLASSES) ?? s.match(ZH_MAKE) ?? s.match(ZH_WANT))?.[1]?.trim()) ?? null;
  return wish ? { wish, where: whereFor(wish), unclear: false } : null;
}

// ---- changes to an app ----
const POLITE = /^(?:(?:hey|ok|okay|please|now|and|so|can you|could you|would you|i want you to|i'd like you to)[\s,]+)+/i;
const APP = String.raw`(?:the|this|that|my) (?:app|application|tool)`;
const UNDO = new RegExp(String.raw`^(?:undo(?: (?:it|that|this|the (?:last )?change|the last one))?|(?:go|change it|put it|take it|switch) back(?: to (?:the (?:version|way it was) before|the (?:last|earlier|previous|old) (?:one|version)|how it was|what it was))?|(?:i )?liked? it better before|(?:the )?(?:previous|earlier|last) version(?: please)?)$`, 'i');
const ZH_UNDO = /^(?:撤销|撤銷|撤回|取消(?:刚才的|剛才的)?(?:修改|更改)|(?:恢复|恢復|回到|改回|退回)(?:到)?(?:上一个|上一個|上个|上個|之前的?|原来的?|原來的?)(?:版本|样子|樣子)?|还是之前的好|還是之前的好)$/u;
// Said while an app of the person's own is the thing being looked at
const CHANGE = new RegExp(String.raw`^(?:(?:make|let|have) (?:it|this|that|the|them|${APP}|each|every|all)\b|(?:change|fix|improve|update|rename) (?:it|this|that|the|how|${APP})\b|(?:it|this|${APP}|the (?:text|title|top|bottom|list|screen|countdown|count|time|names?|numbers?|lines?|words)) (?:should|needs to|must|has to|doesn't|does not|isn't|is not|is too|are too|shouldn't)\b|(?:add|also (?:show|add)|remove|leave out|take (?:out|away)|get rid of|don't show|do not show|stop showing|show (?:only|just|also|the .+ (?:first|last|at the (?:top|bottom)|instead))|use (?:bigger|smaller|shorter|fewer|more|big|plain)|call it|sort|put the|swap|move the)\b)`, 'i');
const ZH_CHANGE = /^(?:把|让它|讓它|让这个|讓這個|改成|改一下|修改|修一下|加上|加一个|加一個|增加|去掉|删掉|刪掉|不要显示|不要顯示|只显示|只顯示|还要显示|還要顯示|也显示|也顯示|字(?:太|少|多|短|长|長)|文字(?:太|少|多|短|长|長)|它(?:应该|應該|要|太)|应该|應該)/u;
const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Is this sentence about an app that is there? names: [{ id, name }] of all glasses apps; current: the
 *  id of the one on the display, or just finished, or ''. { id, undo } or { id, change }, or null. */
export function changeFor(text, { names = [], current = '' } = {}) {
  const whole = bare(text);
  if (!whole || whole.length > MAX_REQUEST || /[?？]$/.test(whole)) return null;
  const s = whole.replace(POLITE, '');
  // Named: "change Next Up so that it shows three", "in Next Up, make the text shorter", "undo the change to Next Up"
  for (const { id, name } of [...names].sort((a, b) => b.name.length - a.name.length)) {
    const n = escaped(bare(name)), app = String.raw`(?:the )?${n}(?: app)?`;
    if (!n) continue;
    if (new RegExp(`^(?:undo (?:the )?(?:last )?changes? (?:to|in|of) ${app}|(?:撤销|撤銷|恢复|恢復)(?:对|對)?${n}(?:的)?(?:修改|更改|上一个版本|上一個版本)?)$`, 'iu').test(s)) return { id, undo: true };
    const said = s.match(new RegExp(`^(?:change|fix|improve|update) ${app}(?:$|[\\s,:]+(.+)$)`, 'iu'))
      ?? s.match(new RegExp(`^(?:in|for) ${app}[\\s,:]+(.+)$`, 'iu'))
      ?? s.match(new RegExp(`^(?:把|修改|改一下|在)${n}(?:里|裡|这个应用|這個應用)?[\\s，,：:]*(.+)$`, 'iu'));
    if (said) {
      const change = (said[1] ?? '').replace(/^(?:so (?:that )?|to |and )/i, '').trim();
      return change ? { id, change } : { id, change: '', unclear: true };
    }
    if (new RegExp(`^(?:make|let|have) ${app} `, 'iu').test(s)) return { id, change: s };
  }
  if (!current) return null;
  if (UNDO.test(s) || ZH_UNDO.test(s)) return { id: current, undo: true };
  return CHANGE.test(s) || ZH_CHANGE.test(s) ? { id: current, change: s } : null;
}
