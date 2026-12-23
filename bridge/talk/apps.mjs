// The apps on the glasses, the way people talk about them: "I need my, uh, habits thing", "wrong one.
// Friend Sky.", "I'm done with this", 我想看一下那个专注树. What is meant is said again as "Open the app
// Friend Sky", which features/glassapps.mjs knows. A name heard only nearly is offered with a tap ("Which
// app: ..."), and nothing here ever deletes.
import { simplified } from '../features/said.mjs';
import { flat, namesIn, namesLike, nearly, oneName, partly } from '../glassapps/heard-names.mjs';

// said.mjs has the commonest Traditional characters; these are the others in the sentences and names here
const HANT = '應會議樹習慣記說畫發時頭讀術諾轉張劃長軟戲換對請謝錯這啟運顯嗎別結讓東選聽麻煩話', HANS = '应会议树习惯记说画发时头读术诺转张划长软戏换对请谢错这启运显吗别结让东选听麻烦话';
const simple = (text) => [...simplified(text)].map((c) => { const at = HANT.indexOf(c); return at < 0 ? c : HANS[at]; }).join('');
const any = (...parts) => `(?:${parts.join('|')})`;
// ---- opening, in English: what stands before a name and after it -----------------------------------
const DET = "(?:(?:the|that|my|this|our|those|these|app|application|game|one|thing|called|named) )*";
const STRONG = any('open', 'launch', 'load', 'start', 'run', '(?:pull|bring|fire|pop) up', 'switch (?:over )?to', 'go (?:back |over )?to', 'jump to', '(?:take|get|bring) me (?:back |over )?(?:in)?to', 'back to');
const WEAK = any('need', 'want(?:ed)?', 'wanna', 'like', 'get', 'find', 'see', 'check(?: out)?', 'show', 'play', 'use', 'try', 'give', 'gimme', '(?:i\'m|am) after', 'have', 'got', 'where(?:\'s| is| are| did)', 'is there', 'look(?:ing)? (?:at|for)', 'put on', 'pull', 'bring', 'pick', 'turn on', 'meant?', 'said', 'say', 'asked(?: for)?', 'asking for', 'go at', 'how about', 'do', 'put', '(?:ready|up) for', '(?:go|start|carry on|continue) with');
const MORE = '(?: (?:up|out|please|me|us|kindly|again|maybe|quickly|to|see|use|have|play|open|for|at|with|then|just|now|back))*';
const LEADS = "(?:^|(?:^| )(?:to|and|you|we|let's|let us|we'll|i'll|please|just|then|now|so|okay|ok|hey|can|could|kindly|i|no|gonna|maybe|want|alright|right|yes|yeah|well|oh|quickly|quick) )";
const B_STRONG = new RegExp(`${LEADS}${STRONG}${MORE} ${DET}$`), B_WEAK = new RegExp(`(?:^| )${WEAK}${MORE} ${DET}$`);
const B_ALONE = /^(?:(?:the|that|my|this|our|no|nope|nah|naw|not|oh|ah|uh|um|hey|okay|ok|please|yes|yeah|it's|its|it|is|was|called|named|i|said|say|says|meant|mean|asked|ask|for|wanted|want|had|have|looking|searching|one|app|game|sorry|rather|actually|but|and|so|maybe|again|other|should|be|need|give|me|get|instead|just|then|quick|try|i'd|like|i'm|after|right|correct|where's|open|to|see|different|what|wrong) )*$/;
const SAME = "(?:thing|thingy|thingamajig|one|app|application|game|tool|program)";
const AFTER = new RegExp(`^ ?(?:$|(?:${SAME}|please|for|now|again|up|on|then|quick|quickly|fast|mate|ok|okay|innit|lah|leh|lor|you|so|because|cause|cos|to|and|instead|not|would|will|could|can|go|gone|i|we|is what|if|here|real|right|thanks|thank|going|ready|running|open|started|will you|would you)\\b)`), APP_AFTER = new RegExp(`^ ?(?:${SAME.replace('|one', '')})\\b`);
// a clause that asks something; "where is that Friend Sky one" and "do you have Focus Tree" want it opened
const QUESTION = /^(?:(?:so|and|but|ok|okay|well|hey|also|then|tell me|i wonder|no) )*(?:what|what's|how(?! about)|how's|why|who|who's|when|when's|which|is(?! there)|isn't|are|am|do(?! you have| the | that | my )|does|did|was|were|should(?! be)|has|explain|about|tell me about)\b/;
const CALLED = /\b(?:how|what)(?:'s| is| was| do you| do they| did you)?(?: (?:it|that|you|they))?(?:'s| is| was)?(?: it)? (?:call(?:ed)?|named|the name)\b(?: it| that)?|\bwhich one (?:was|is) (?:it|that)\b/g;
// Names of everyday words (Score, My Week, Look Up) mean the app only where nothing else can be meant
const PLAIN = /^(?:(?:my|our|the|last|next|time|times|week|day|today|look|up|meeting|meetings|list|notes?|calendar|plan)[ -]?)+$/;
const plainName = (name) => { const n = flat(name); return /[a-z]/.test(n) ? !/[ -]/.test(n) || PLAIN.test(n) : [...n].length < 3 || /^(?:我的|一周|一天|今天|上|下|一|次|个|周|会议|日历|抬头看)+$/u.test(simple(n)); };
// ---- and in Chinese ---------------------------------------------------------------------------------
const Z_DET = '(?:一下|那个|这个|我的|我们的|叫做?|个|应用|app|小程序|程序|看看|给我|的|嘛|下| )*';
const ZB_STRONG = new RegExp(`(?:打开|启动|运行|开启|点开|调出来?|切换?到|回到|进入?|(?<![离公])开)${Z_DET}$`, 'u'), ZB_WEAK = new RegExp(`(?:看|用|玩|找|来|要|试试?|换成?|说的?是?|选|open|check|try|play|use)${Z_DET}$`, 'u');
const ZB_ALONE = /^(?:[不是哦我要想说的那这个就应该叫啊嗯诶哎呀看开对错了喔噢 ]|打开|其实|应用|app|一下)*$/u;
const ZA_STRONG = /^(?:这个|那个|的|应用|app|小程序|程序|游戏|给我|帮我|你|请|麻烦|再| )*(?:打开|启动|调出来|开(?:一下|开|起来|$))/u;
const ZA_END = /^(?:这个|那个|的|应用|app|小程序|程序|游戏|吧|啊|呀|嘛|呢|啦|是吧|对吧|才对|(?:给我)?看看|(?:给我)?看一?下|用一?下|玩一?下|玩玩|一下|来|了|谢谢|在哪里?儿?|去哪儿?|来着|走起?|开始|please| )*$/u;
const Z_QUESTION = /什么|怎么|为什么|为啥|多少|几[个点次]|谁|如何|是不是|会不会|吗|啥/u, Z_HOW = /怎么|如何|为什么|为啥|会不会|什么意思/u;
// ---- the wrong one ----------------------------------------------------------------------------------
const WRONG = /\bwrong (?:one|app|thing|game)\b|\bother one\b|\b(?:not|isn't|wasn't) (?:the |what |that |this |it$|it )|\bnot (?:that|this|it)$|\bi (?:said|say|meant|asked|wanted|had asked|was (?:asking|looking))\b|\bshow me the others?\b|\bdifferent\b|\binstead\b|^(?:no|nope|nah|naw)(?:$| (?:the|my|that|it's|i) )|\bthat's wrong\b|\b(?:misheard|mistake|(?:wh)?oops|should be)\b|^(?:no |sorry )*not(?: \S+){1,3}$|不是(?!吗)|错|不对|换成|另(?:外)?一个|换一?个|别的|我(?:说|要)的是/u;
const WRONG_ONE = /\bwrong (?:one|app|thing|game)\b|\b(?:the|an) ?other (?:one|app)\b|\bthe others$|\b(?:another|different) (?:one|app)\b|\b(?:not|isn't|wasn't|didn't mean) (?:the |what )?(?:right |correct )?(?:that|this|the|it|one|app|what)(?: (?:one|app))?(?: i .*)?$|不是(?:这|那)一?个|[开搞弄选]错|这个不对|^.{0,5}(?:另(?:外)?一|换一?)个(?:应用|app)?$/u;
const DENIED = new RegExp(`\\b(?:not|instead of|don't want|rather than|than|never) ${DET}$|(?:不是|不要|别|而不是|不用|甭|別)(?:再|给我|給我|帮我|幫我)?(?:(?:打开|打開|开启|開啟|启动|啟動|运行|運行|显示|顯示|开|開|玩|看)(?:一下)?)?${Z_DET}$`, 'u'), ISNT = /^(?:(?:no|hey|but|oh) )*(?:that|this|it)(?:'s| is|) ?(?:not|isn't) (?:the |my )?$|^这个?不是$/u;
const FIXED = /(?:^| )(?:no|sorry|i mean|i meant|or rather|make that|wait)(?: no)? (?:(?:the|my|it's|that's) )*$|(?:不对|不是|不)[， ]*$/u;

const say = (zh, a) => (zh ? `打开应用${a.zh?.name ?? a.name}` : `Open the app ${a.name}`);
/** One app: opened. A few: which one? Many: it could be anything. */
const open = (zh, apps, clear = true) => (!apps.length || apps.length > 6 ? null : clear && apps.length === 1 ? { say: say(zh, apps[0]) } : { say: zh ? `哪个应用：${apps.map((a) => a.zh?.name ?? a.name).join(' / ')}` : `Which app: ${apps.map((a) => a.name).join(' / ')}` });
const once = (apps) => [...new Map(apps.map((a) => [a.id, a])).values()];

// somewhere in the sentence something is to be opened: "I need my, habits thing", "Friend Sky, open that"
const F_STRONG = new RegExp(`${LEADS}(?:${STRONG}|play|show me|find)\\b`);
const frame = (c) => B_STRONG.test(`${c} `) || B_WEAK.test(`${c} `) || F_STRONG.test(c) || /打开|开一下|^开/u.test(c) || /^(?:我|想|就)*(?:要|看|用|玩|找)/u.test(c);
// "my wife told me about that Friend Sky, can you open it"
const REFERS = new RegExp(`${STRONG}(?: (?:it|that|this|one|up|for|me|us|please|now))+$|(?:打开|开一?下|启动)(?:看?看|一下|它|来|给我|吧| )*$`, 'u');
// "why did you open Score?" says that it is the wrong one
const WHY = /^why (?:this|that)(?: one)?$|^(?:but |no |hey )?(?:why|what) (?:did|do|are|have|is) (?:you|it|this|that)(?: (?:open|start|show|pick|give|bring|do))|怎么(?:是|又是|打?开(?:了|的|成))/u;
const asks = (c) => !WHY.test(c) && (QUESTION.test(c) || Z_HOW.test(c));
function opening(clauses, zh, now, wrong) {
  const { apps } = now, here = now.about?.kind === 'app' ? now.about.id : '', found = [], framed = wrong || clauses.some(frame);
  for (const [i, c] of clauses.entries()) {
    const others = clauses.filter((_, j) => j !== i), more = others.filter((o) => !/^\S{1,6}$/.test(o) && !B_ALONE.test(`${o} `) && !/^(?:thank|cheers)/.test(o));
    const exact = namesIn(c, apps);
    for (const m of exact.length || now.typed || !framed ? exact : namesLike(c, apps)) {
      const before = c.slice(0, m.from), after = c.slice(m.to), plain = plainName(m.name) || (m.loose && !/[ -]/.test(m.name) && !/\p{Script=Han}/u.test(m.name));
      if (clauses.slice(0, i).some(asks) || (!WHY.test(c) && (Z_HOW.test(c) || QUESTION.test(before)))) continue;
      if (DENIED.test(before)) { if (ISNT.test(before) && here && m.app.id !== here && AFTER.test(after)) found.push({ ...m, strong: 1 }); continue; }
      const end = (AFTER.test(after) && !(plain && /^ (?:you|i|we|to|is|not|(?:will|would|could|can)(?! you\b)) /.test(after))) || ZA_END.test(after), app = APP_AFTER.test(after) || (/\b(?:the|that) $/.test(before) && /^ one\b/.test(after)) || /^(?:the|that) app(?:lication)?$/.test(clauses[i + 1] ?? '') || /^ ?(?:这个|那个)?(?:应用|app|小程序)/u.test(after) || /(?:\bapp(?: called| named)?|应用) ?$/u.test(before);
      const strong = B_STRONG.test(before) || ZB_STRONG.test(before) || ZA_STRONG.test(after) || (end && /^(?:打开|开)/u.test(before)) || /^ (?:app |thing |game )?(?:open|going)(?: up| please| now)*$/.test(after) || (FIXED.test(before) && frame(before));
      const alone = end && (B_ALONE.test(before) || ZB_ALONE.test(before)), weak = end && (B_WEAK.test(before) || ZB_WEAK.test(before)) && !Z_QUESTION.test(after);
      if (strong && (!plain || end || ZA_STRONG.test(after))) found.push({ ...m, strong: 2 });
      else if (weak && (!plain || app || wrong)) found.push({ ...m, strong: 1 });
      else if (alone && (wrong || others.some(frame) || ((!more.length || ((!i || i === clauses.length - 1) && !clauses.some(asks))) && (!plain || app)))) found.push({ ...m, strong: 1 });
      else if (!plain && (/ or (?:the |that |my )?$/.test(before) || /(?:还是|或者?)$/u.test(before)) && found.length) found.push({ ...m, strong: 2 });
      else if ((!plain || app) && end && others.some((o) => REFERS.test(o))) found.push({ ...m, strong: 1 });
      else if (wrong && !plain && !Z_QUESTION.test(c)) found.push({ ...m, strong: 0 });
    }
  }
  const other = found.filter((f) => f.app.id !== here), left = wrong && other.length ? other : found;
  if (left.length) {
    const named = once(left.map((f) => f.app)), fixed = wrong || clauses.some((c) => /^(?:no|sorry|wait|i mean)\b|^不/u.test(c) || / (?:no|i mean|sorry) /.test(c));
    if (named.length > 1 && !fixed && clauses.some((c) => / or |还是|或/u.test(c))) return open(zh, named);
    const most = Math.max(...left.map((f) => f.strong));
    return open(zh, [(fixed ? left.at(-1) : left.find((f) => f.strong === most)).app]);
  }
  return null;
}
const P_KIND = new RegExp(`^(.+?) (${SAME})\\b(?! (?:of|with|about|where)\\b)`), P_OF = new RegExp(`\\b(?:the|that) ${SAME} (?:of|with|about|for|where (?:you|we|i))(?: the)? ((?:[a-z']+ ?){1,2})$`);
const P_OPEN = new RegExp(`${LEADS}(?:open|launch|(?:fire|pull|bring) up)(?: up)? ${DET}((?:[a-z0-9']+ ?){1,5})$`), ZP_OPEN = new RegExp(`(?:打开|启动|开)${Z_DET}([^ ]{3,6})$`, 'u');
/** Not the name but something of it: "the drawing one", "that sky thing", 那个习惯的应用. */
function part(clauses, zh, now, wrong) {
  const apps = wrong && now.about?.kind === 'app' ? now.apps.filter((a) => a.id !== now.about.id) : now.apps, framed = wrong || clauses.some(frame);
  for (const c of clauses) {
    if (asks(c)) return null;
    if (/\b(?:close|shut|quit|exit|delete|uninstall|remove|get rid|done with|build|make|create)\b|关(?:掉|闭|了|上)|退出|删|卸载|不要|^(?:先|请|你)*(?:别(?!的)|別(?!的)|不用|甭)/u.test(c)) continue;
    if (/\p{Script=Han}/u.test(c)) {
      const m = framed || ZB_WEAK.test(c.split(/那个/u)[0]) ? c.match(/(?:那个|这个)(.{2,6}?)(?:的?(?:那个)?(?:应用|app|小程序|程序|游戏)|的|那个|$)|(?:开|看|用|玩|要|找|是)(?:一下)?((?!那个|这个).{2,6}?)(?:的?那个|的?(?:应用|app|小程序))/u) : null, said = (m?.[1] ?? m?.[2] ?? '').trim();
      const got = said.length > 1 && !/^(?:我的|一个|一次|应用)$/u.test(said) ? apps.filter((a) => (a.zh?.name ?? a.name).includes(said)) : [];
      if (got.length) return open(zh, got);
      const strong = c.match(ZP_OPEN);
      if (strong && !now.typed && !Z_QUESTION.test(c)) { const near = nearly(strong[1], apps); if (near.length) return open(zh, near, false); }
      continue;
    }
    const bare = clauses.length < 3 && c.match(/^(?:the|my|that) ((?:[a-z']+ ){1,2})(?:app|application|game)(?: please)?$/), less = (t) => { const at = [B_STRONG, B_WEAK].map((r) => [...Array(t.length).keys()].filter((k) => t[k] === ' ' && r.test(t.slice(0, k + 1))).at(-1) ?? -1); return at[0] < 0 && at[1] < 0 ? (framed && B_ALONE.test(`${t.split(' ')[0]} `) ? t.replace(/^(?:(?:the|that|my|no|not|i|said|meant|want|wanted|it's|this|uh|um) )+/, '') : '') : t.slice(Math.max(...at) + 1); };
    const kind = c.match(P_KIND), of = c.match(P_OF);
    const said = (bare ? bare[1] : of ? framed && of[1] : kind ? less(kind[1]) || (framed && !/ /.test(kind[1]) ? kind[1] : '') : '')?.trim?.() ?? '';
    if (said && said.split(' ').length < 4 && !/ (?:of|from|with|in|to|and|is|was)\b|^(?:an?|some|any|every|which|what|got|no|new|make|build|create)\b/.test(said)) {
      const got = partly(said, apps, true);
      if (got.apps.length) return open(zh, got.apps, got.whole);
    }
    const strong = !kind && c.match(P_OPEN);
    if (!strong) continue;
    const heard = strong[1].replace(/ (?:for me|for us|now|again|up|right now|real quick|quickly)$/, '');
    if (/^(?:papers?|files|notes|cards|timers?|captions|settings)$/.test(heard)) continue;   // "open my papers": CanUEven's own, not the app Paper Kites
    const got = partly(heard, apps), near = got.apps.length && (got.whole || (got.apps.length < 4 && heard.split(' ').length < 3)) ? got.apps : now.typed ? [] : nearly(heard, apps);
    if (near.length) return open(zh, near, false);
  }
  return null;
}

// ---- which apps there are ----------------------------------------------------------------------------
// Only these words and an app in it: "what apps are good for learning Spanish" says more, and is a question
const APPS = /\b(?:apps?|applications?)\b/, PLACE = /\b(?:on|in|inside)(?: here| there| this| these| it| my| the)\b|\binside\b|\bin here\b/;
const L_WORDS = /^(?:(?:what|what's|whats|which|all|kinds?|kinda|sorts?|of|the|apps?|applications?|games?|programs?|little|small|else|other|more|any|ones?|have|has|had|i|i've|we|you|you've|got|do|are|is|there|there's|available|installed|inside|in|on|here|this|these|it|thing|glasses|device|can|could|may|might|know|open|use|play|run|launch|start|choose|pick|from|to|see|show|list|name|read|tell|give|me|us|my|your|please|like|a|an|and|say|ah|right|now|currently|so|that|full|complete|whole|menu|overview|out|go|back|take|let|wanna|want|look|at|mean|different|exactly|everything|every|where|where's|again|get|just|then|hey|okay|ok|would|love|i'd|lah|leh|for|every|exist|exists|actually|even|that's|wondering|programs?|how|many|number|about|wise|existing|usable|offer|forgot|remind|way|them|does|come|comes|with|don't)(?: |$))+$/;
const L_ASKS = /\b(?:^do|^does|how many|what|what's|whats|which|any|list|show|see|tell|name|read|all|everything|menu|overview|where|where's|go|take|give|know|my)\b/, L_HAVE = /\b(?:have|has|got|there|there's|available|installed|inside|in|on|here|come|can|could|list|show|see|menu|overview|all|name|tell|where|where's|go|take|give|my|exist)\b/;
const L_NOT = /\b(?:the|this|that|an?|your) app\b(?! (?:list|menu|overview))|\b(?:you|people|they) (?:use|like|open|play)\b|\bwhich app is\b|\bfor (?!me\b|us\b|these\b|this\b|my glasses\b)/;
const Z_APPS = /应用(?:程序|程式)?|小程[序式]|软件|\bapps?\b|程序/u, Z_PLACE = /眼镜|这里头|这里面|里面|里头|里边|你这|这上面|这上头/u;
const Z_LIST = /^(?:应用|小?程[序式]|软件|apps?|功能|游戏|眼镜|里头|里面|里边|上面|上头|到底|什么|啥子?|哪些|哪几|几|有|都|会|些|可以|能够?|用|使用|玩|耍|打开|开|的|给|我们?|你们?|您|看|一下|列表?|出|告诉|所有|全部|东西|玩意儿?|好玩|说|讲|介绍|知道|想|还|其他|别的|装|现在|目前|这|那|个|就是|上|里|请问|问|呀|啊|呢|嘛|吧|了|吗|没有|多|个|一|来|种|哦|和|请|帮|去|回到|回|显示|menu|list|what|把|能不能|来着|当前|除了| )+$/u;
function listing(clauses, s) {
  if (/\p{Script=Han}/u.test(s)) {
    const there = Z_PLACE.test(s);
    return clauses.some((c) => Z_LIST.test(c) && !/这个(?:应用|app)|(?:应用|软件|app)是(?:什么|啥)|怎么/u.test(c) && (Z_APPS.test(c) ? /什么|啥|哪|有|看|列|所有|全部|回|显示|几个|介绍|告诉/u.test(c) && !/^(?:打开|开)?(?:那个|这个|一个|个)(?:应用|app|软件|小)/u.test(c)
      : /^(?:我|还|都|能|可以)*打开(?:些)?(?:什么|啥|哪些)/u.test(c) || there && /有.{0,3}(?:什么|啥|哪)|(?:什么|啥|哪些).{0,3}(?:可以|能)?(?:玩|用|耍|打开)|(?:玩|用|耍|打开)(?:些)?(?:什么|啥)/u.test(c) && /玩|耍|用|打开|东西|功能/u.test(c)));
  }
  const named = APPS.test(s) && !L_NOT.test(s), later = clauses.some((c, i) => i && /^(?:for|to|that|about|because) /.test(c));
  return !later && (/^(?:(?:all|the|my|other|more) )*(?:apps|app (?:list|menu|overview))(?: please)?$/.test(clauses.join(' ')) || clauses.some((c) => L_WORDS.test(c) && L_ASKS.test(c) && (L_HAVE.test(c) || /^what are /.test(c)) && !L_NOT.test(c)
    && (APPS.test(c) || (named && (clauses.some((o) => APPS.test(o) && (PLACE.test(o) || o.split(' ').length < 6)))) || /^what are (?:the|my|your) apps\b|\beverything (?:that's |that is |you have |you've got )?(?:on|in) (?:here|this|there)$|\bwhat\b.* installed$|\b(?:got|have) any (?:other )?games$/.test(c) || (PLACE.test(c) && /\bgames?\b|\bprograms?\b|\b(?:else )?(?:can|could) (?:i|we) (?:open|play|run|start|launch)\b/.test(c)) || /\bwhat (?:else )?can i open$/.test(c))));
}

// ---- away with the open app ---------------------------------------------------------------------------
const IT = "(?:this|that|it|these|the|my|app|apps|application|thing|one|game|program|window|screen|now|up|down|off|out|away|of|here|again|please|then|ok|okay|all|for me|for now|lah?|law|leh|ah|already|anymore|any more|any longer|today|would you|will you|could you|with|from|display|glasses|face|sight|view|eyes)";
const SHUT = "(?:close|shut|quit|exit|leave|end|stop|finish|kill|dismiss|hide|clear|drop|dump|ditch|scrap|lose|get rid of|get out|get me out|turn|switch|put|take|remove|bin|go out)";
const E_LEAD = "(?:(?:i|we|you|can|could|may|should|please|just|now|so|okay|ok|let's|let us|want to|wanna|to|need to|would like to|i'd like to|i'm|and|go ahead|then|alright|right|yes|yeah|well|how do i|how can i|would you|kindly|no|i think|i believe|that's me|that is me|it's time to) )*";
const CLOSE = new RegExp(`^${E_LEAD}(?:(?:${SHUT} )*${SHUT}(?: ${IT})*(?: (?:la|law|lah|lor))?|get ${IT} (?:off|out|away)(?: ${IT})*|stop showing(?: me)?(?: ${IT})+|(?:i'm |i am |we're |we are |i've |all |i )*(?:done|finished|through|finish|had enough)(?: ${IT})*|(?:bye|goodbye|good bye)(?: bye)?(?: ${IT})*|(?:i |we )?(?:don't|do not|no longer) (?:need|want|use) ${IT}(?: ${IT})*|(?:that's |that is )?enough(?: ${IT})*|(?:that's|that is) (?:all|it)(?: ${IT})*|no more(?: ${IT})+|enough of ${IT}(?: ${IT})*|(?:go )?(?:back )?(?:to )?(?:the )?home(?: screen)?|go back(?: to the (?:start|beginning|menu|main (?:screen|menu)))?|go away|never ?mind|seen enough|(?:that(?:'s|'ll be| will be| is)|this is) all(?: ${IT})*|(?:can you |could you )?make ${IT}(?: ${IT})* (?:go away|disappear|vanish)|make ${IT} (?:go away|disappear|vanish))$`);
const Z_THIS = '(?:这个|那个|这|它|应用|app|小程序|程序|游戏|东西|玩意儿?|把|给我|帮我|麻烦|请|了|吧|掉|我|都|先|就|已经|一下|现在|可以|想|要|也|啦|嘛|好|你|再|的|当前|显示| )*';
const Z_CLOSE = new RegExp(`^${Z_THIS}(?:关(?:闭|掉|了|上)?|(?:close|quit|exit)|别(?:显示|放|开)?|退出(?:去|来)?|退了?|收(?:起来?|了|掉)?|结束|停(?:掉|下|了)?|拿走|撤(?:了|掉)|拜拜|再见|不(?:想|要|用)?(?:再|继续)?(?:看|玩|用|要|需要)|[用看玩弄](?:完|好|够)|够了|完了|返回|回去|滚|到(?:这|此)(?:里|儿|为止)?|(?<=^|吧)(?:可以|行)了$)${Z_THIS}(?:关(?:掉|了|闭)?|了|它|起来|不(?:看|玩|用)了?)*${Z_THIS}$`, 'u');
function closing(clauses, now) {
  const name = namesIn(clauses.join(' , '), now.apps).filter((m) => m.app.id === now.about.id).length, own = (c) => { let out = c; for (const m of namesIn(c, now.apps).filter((x) => x.app.id === now.about.id).reverse()) out = `${out.slice(0, m.from)}app${out.slice(m.to)}`; return out; };
  const about = now.apps.filter((a) => a.id === now.about.id), short = (about[0]?.zh?.name ?? '').replace(/^我的/u, '');
  // "close the habits", 关掉这个习惯的应用: a part of its name
  const some = (c) => c.replace(/\b(the|my|this|that) ([a-z']+)(?= (?:app|thing|one|game|now|please)\b|$)/, (all, the, w) => (partly(w, about).whole ? `${the} app` : all)).replace(short.length > 1 ? short : /$^/, '应用');
  return clauses.some((c) => { const t = some(name ? own(c) : c); return t.length < 70 && (CLOSE.test(t) || Z_CLOSE.test(t) || /^退出.{0,4}$|^这.{0,3}关(?:掉|了|闭)$/u.test(t)); });
}

export function means(said, there) {
  const now = { about: there.about, last: there.last, typed: there.typed, get apps() { return this.all ??= there.apps.map((a) => ({ ...a, name: simple(a.name), ...(a.zh?.name ? { zh: { ...a.zh, name: simple(a.zh.name) } } : {}) })); } };
  const s = simple(flat(said.raw)).replace(/(^|[\s,.])(?:u+h+m*|u+m+|e+r+m*|hm+)(?=[\s,.]|$),?/g, '$1').replace(CALLED, ' '), zh = said.zh;
  const clauses = oneName(s, now.apps).split(/\s*(?:[,.!?;:，。！？；：、…"“”]|\s[-–—]+\s)+\s*/u).map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!clauses.length) return null;
  const about = now.about?.kind === 'app' ? now.about : null, before = about || /\bopen|打开|\bapp\b|应用/iu.test(now.last?.text ?? ''), wrong = Boolean(before) && clauses.some((c) => WRONG.test(c) || WHY.test(c) || /\b(?:close|quit|exit|leave) (?:this|that|it)\b.* (?:and|then) /.test(c));
  // "get rid of this app" would be taken for a wish to change it, by the one who builds apps
  if (about && clauses.some((c) => /^(?:.* )?(?:get rid of|dump|ditch|scrap|lose|bin|drop|kill|remove|make)\b/.test(c) || /^把/u.test(c)) && !/\b(?:delete|uninstall)\b/.test(s) && !namesIn(s, now.apps).some((m) => m.app.id !== about.id) && closing(clauses, now)) return { say: zh ? `关闭应用${about.name}` : `Close the app ${about.name}`, sure: true };
  const named = opening(clauses, zh, now, wrong);
  if (named) return named;
  const notThis = clauses.some((c) => WRONG_ONE.test(c)) || /^错了$/u.test(clauses.join(''));
  const all = { say: zh ? '我有哪些应用' : 'Show my apps', sure: true };      // sure: 把所有应用列出来 would be a change of an app
  if (listing(clauses, s)) return all;
  if (about && !/\b(?:delete|uninstall)\b|删|卸载/u.test(s) && !notThis && closing(clauses, now)) return { say: zh ? `关闭应用${about.name}` : `Close the app ${about.name}` };
  return part(clauses, zh, now, wrong) ?? (about && notThis && clauses.length < 5 && !clauses.some((c) => QUESTION.test(c)) ? { say: all.say } : null);
}
