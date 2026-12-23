// "Is milk on my list?", "how long is left on the pasta?": answered from the list and the timers that are there, and
// never by the model, which cannot see them. A list that is held but not on the display is shown, as its lines are not here.
const EN = (p) => new RegExp(`^(?:(?:and|so|hey|ok(?:ay)?|wait)[, ]+)?(?:${p})[\\s.?!]*$`, 'i');
const ZH = (p) => new RegExp(`^(?:那个|那個|对了|對了|请问|請問)?(?:${p})[\\s。？?！!]*$`, 'u');
const LIST = '(?:(?:my|the|that) (?:(?:shopping|grocery|packing|to[- ]?do) )?list|there)';
const ZLIST = '(?:我的)?(?:购物|購物|采购|採購|买菜|買菜|行李|待办|待辦)?(?:清单|清單|单子|單子)';
const ONE = [
  EN(`(?:is|are) (?:there )?(?:any |some )?(?<x>(?!there\\b)(?!anything$|something$|everything$)(?!anything |something ).{1,30}?) (?:already )?on ${LIST}`),
  EN(`(?:did|have) i (?:already )?(?:put|add(?:ed)?|got|get|have|write|written) (?<x>.{1,30}?) (?:(?:on|to) ${LIST}|already)`),
  // "did you add bread to the list": only with the list named, "what did you write" is about the answer before it
  EN(`(?:did|have) you (?:already )?(?:put|add(?:ed)?) (?<x>(?!(?:anything|something|it|that|this|them|me)\\b).{1,30}?) (?:on|to) ${LIST}`),
  EN(`do i (?:already )?have (?<x>.{1,30}?) on ${LIST}`),
  EN('did i (?:already )?add (?<x>(?!it$|that$|them$)[\\w -]{1,30})'),
  ZH(`(?:${ZLIST})(?:上|里|裡)(?:有没有|有沒有|有)(?<x>(?!什么|什麼|哪些|啥).{1,12}?)(?:吗|嗎|没有|沒有)?`),
  ZH(`我(?:加|记|記|放)(?:了)?(?<x>(?!什么|什麼).{1,12}?)(?:了)?(?:没有|沒有|吗|嗎)`),
];
const ALL = [
  EN(`(?:is|are) (?:there )?(?:anything|something|any things?|any items?) on ${LIST}`),
  EN(`how many (?:things|items) (?:are |do i have |have i got )?(?:there )?(?:(?:left )?on ${LIST})`),
  EN('what(?: is|\\\'s)? (?:still )?left on (?:my|the) (?:[\\w-]+ )?list'),
  ZH(`我(?:在)?(?:${ZLIST})(?:上|里|裡)(?:写|寫|加|记|記|放)(?:了)?(?:些)?(?:什么|什麼)`),
  ZH(`(?:${ZLIST})(?:上|里|裡)(?:还|還)?(?:有)?(?:几|幾)(?:件事|样东西|樣東西|项|項|个|個)`),
  EN(`what (?:did|have) i (?:just )?(?:put|add(?:ed)?|write|written)(?: (?:on|to) ${LIST}| there)?`),
  EN('did i (?:already )?add (?:it|that|them)'),
  EN('(?:have|did) you read me (?:my|the) (?:(?:handover|shopping|grocery|packing|to[- ]?do) )?list'),
  ZH('我(?:刚才|剛才|刚刚|剛剛)?(?:加|记|記|放)(?:了)?(?:些)?(?:什么|什麼)'),
];
const LEFT = [
  EN('is (?:the|my) timer still (?:running|going|on)'),
  ZH('(?<x>.{1,8}?)(?:的)?(?:计时器|計時器)?(?:还有|還有|还剩|還剩)多(?:长时间|長時間|少时间|少時間)'),
  EN('how (?:long|much time)(?: is|\\\'s)? (?:there )?left(?: (?:on|for) (?:the |my )?(?<x>[\\w -]{1,30}?)(?: timer)?)?'),
  EN('do i have (?:a|any) timers?(?: (?:on|running|going|set))?'),
  ZH('(?<x>.{1,8}?)(?:的)?(?:计时器|計時器)?还有多久|(?<y>.{1,8}?)(?:的)?(?:计时器|計時器)?還有多久'),
  ZH('(?:现在|現在)?(?:有没有|有沒有)(?:计时器|計時器)|(?:有)(?:计时器|計時器)(?:吗|嗎)'),
];
// "do I have a reminder for tomorrow" is asked of the reminders as "what reminders do I have"
const REMINDERS = [EN('did (?:you|i) (?:set|make|add) (?:a|any) reminders? (?:for|about|to) .{1,40}'), EN('do i have (?:a|any) reminders?(?: (?:set )?(?:for )?(?:today|tonight|tomorrow|this week))?'), ZH('(?:我)?(?:今天|今晚|明天)?(?:有没有|有沒有|有)(?:什么|什麼)?提醒(?:吗|嗎|没有|沒有)?')];
export const askedOfReminders = (text) => { const said = String(text ?? '').trim(); return hit(REMINDERS, said) ? (/\p{Script=Han}/u.test(said) ? '有什么提醒' : 'what reminders do I have') : null; };
const PLAIN = (s) => String(s).toLowerCase().replace(/^(?:the|a|an|any|some) /, '').trim();
const clock = (s) => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor((s % 3600) / 60)).padStart(s >= 3600 ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`;
const hit = (rules, text) => { for (const r of rules) { const m = r.exec(text); if (m) return m.groups ?? {}; } return null; };

function match(text, ctx) {
  if (!ctx.tools || ctx.maker?.answering?.()) return null;
  const said = String(text ?? '').trim(), zh = /\p{Script=Han}/u.test(said), about = ctx.about, has = ctx.has ?? [];
  const list = about?.kind === 'list' ? about : null, held = Boolean(list) || has.includes('list');
  const one = hit(ONE, said), all = one ? null : hit(ALL, said);
  if (one || all) {
    // without the word list, "did I add salt to the dough" is about cooking: answered from the list only when it is there
    const listed = /\blist\b|清单|清單|单子|單子/i.test(said);
    if (one && /^(?:it|that|this|them|these|those)$/i.test(PLAIN(one.x))) return null;   // "is it on the list": what "it" is, the words do not say
    if (!held) return listed ? { reply: zh ? '现在还没有清单。' : 'There is no list yet.' } : null;
    if (!listed && one && !(list?.items ?? []).some((i) => String(i.text).toLowerCase().includes(PLAIN(one.x)))) return null;
    const show = { kind: 'list', do: 'show' };
    if (!list) return { reply: zh ? '（在眼镜上打开）' : '(Opens on the glasses.)', tool: show };
    const lines = (list.items ?? []).map((i) => String(i.text)), there = lines.join(zh ? '、' : ', '), title = list.title || (zh ? '清单' : 'the list');
    if (!lines.length) return { reply: zh ? '清单是空的。' : `There is nothing on ${title} yet.`, tool: show };
    if (all) return { reply: zh ? `${title}上有：${there}。` : `On ${title}: ${there}.`, tool: show };
    const want = PLAIN(one.x), found = lines.find((l) => { const x = PLAIN(l); return x === want || x === `${want}s` || `${x}s` === want || ` ${x} `.includes(` ${want} `) || (zh && x.includes(want)); });
    return { reply: found ? (zh ? `有，清单上有${found}。` : `Yes: ${found} is on ${title}.`) : zh ? `没有。清单上有：${there}。` : `No, ${one.x} is not on ${title}. On it: ${there}.`, tool: show };
  }
  const left = hit(LEFT, said);
  if (!left) return null;
  const timers = about?.kind === 'timer' && about.timers ? about.timers : ctx.timers ?? [];
  const name = PLAIN(left.x ?? left.y ?? '').replace(/^(?:还|還|我的|那个|那個|现在|現在)$/u, '');
  // "这个会议还剩多长时间" with no timer is an app's to hear: only a sentence that names a timer, or nothing, is answered
  const other = zh && name && !/(?:计时器|計時器)/u.test(text);
  if (!timers.length) return has.includes('timer') || other ? null : { reply: zh ? '现在没有计时器。' : 'No timer is running.' };
  const named = name && !/^(?:(?:my )?(?:timer|it|that)|.*(?:计时器|計時器))$/u.test(name) ? timers.filter((t) => t.label && PLAIN(t.label) === name) : timers;
  if (!named.length) return null;                                        // a name that no timer has: as before
  const each = named.map((t) => `${t.label ? `${t.label}${zh ? '：' : ': '}` : ''}${zh ? '还剩' : ''}${clock(Math.max(0, Math.round(t.left ?? t.seconds)))}${zh ? '' : ' left'}${t.paused ? (zh ? '（已暂停）' : ' (paused)') : ''}`);
  return { reply: each.join(zh ? '；' : '; ') + (zh ? '。' : '.'), tool: { kind: 'timer', do: 'show' } };
}

export default {
  name: 'talk', talks: true,
  match,
  async run(asked, ctx) {
    const reply = ctx.zh && ctx.script ? await ctx.script(asked.reply) : asked.reply;
    return asked.tool ? { reply, tool: { ...asked.tool, lang: ctx.lang } } : { reply };
  },
};
