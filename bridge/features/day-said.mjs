// "Show my day on the first screen", "hide my day": what a sentence about the day on the first screen wants
// (features/day.mjs carries it out). Whole sentences only. "Show my day" alone stays a question about the calendar, and
// what could mean the meetings themselves ("remove my meetings") is not for here unless the first screen is named.
import { isChinese } from '../lib.mjs';
import { bare, bareZh } from './said.mjs';
import { plainZh, POLITE } from './connect.mjs';
import { simplifiedNow } from './chinese.mjs';

const THING = '(?:day|calendar|schedule|agenda|meetings|appointments)', NEXT = "(?:(?:next|coming|upcoming) (?:meetings?|appointments?|events?)|what(?:'s| is| comes) (?:up )?next)";
const MINE = `(?:(?:my|the|today's) )?(?:(?:whole|entire|own) )?${THING}(?: (?:for )?today)?`, WHAT = `(?:${MINE}|(?:(?:my|the) )?${NEXT})`;
const SCREEN = "(?:the |my )?(?:glasses'? )?(?:first|home|start|starting|main|opening|clock) ?(?:screen|page|display)(?: of (?:my|the) glasses)?", ON = `(?:on|to|onto|at|in) ${SCREEN}`;
const STILL = '(?: (?:any ?more|any longer))', AGAIN = '(?: (?:again|too|as well|for(?: now)?|from now on|all the time|at once|right now|always))*';
const exactly = (...ways) => new RegExp(`^(?:${ways.join('|')})$`, 'i');
const SHOW = exactly(
  `(?:always |also )?(?:show|put|display|have|keep|add|pin|see)(?: me)? ${WHAT} ${ON}${AGAIN}`, `(?:turn|switch) on ${WHAT} ${ON}`, `(?:turn|switch) ${WHAT} on ${ON}`,
  `(?:let me |to )?(?:see|have) ${WHAT} ${ON}${AGAIN}`, `i(?:'d like| would like| want) (?:to (?:see|have) )?${WHAT} ${ON}${AGAIN}`, `(?:let|make|have) ${SCREEN} (?:always )?show(?: me)? ${WHAT}`, `${ON}[, ]+(?:always )?(?:show|put|display)(?: me)? ${WHAT}`);
const HIDE = exactly(
  `hide (?:${MINE}|${WHAT} (?:on|from) ${SCREEN})${AGAIN}`, `stop (?:showing|displaying)(?: me)? (?:${MINE}|${WHAT} ${ON})${AGAIN}`, `(?:turn|switch) off (?:my|the) day(?: ${ON})?`, `(?:turn|switch) (?:my|the) day off(?: ${ON})?`,
  `(?:turn|switch) off ${WHAT} ${ON}`, `(?:remove|clear|delete|take|get|keep|drop) ${WHAT} (?:off|from|away from|off of) ${SCREEN}${AGAIN}`, `take ${WHAT} off ${SCREEN}${AGAIN}`,
  // "not any more" is an end to it, and no refusal
  `(?:don't|do not) (?:show|display|put|keep)(?: me)? (?:${MINE}|${WHAT} ${ON})${STILL}`, `no longer (?:show|display)(?: me)? (?:${MINE}|${WHAT} ${ON})`,
  `(?:i )?(?:don't|do not) want (?:to see )?${WHAT} ${ON}${STILL}`);
const LEAVE = exactly(
  `(?:(?:you|there) )?(?:don't|do not|never|no need to|needn't|don't need to|do not need to|is no need to)(?: ever)? (?:show|put|display|have|add|keep|pin)(?: me)? (?:(?:my|the) (?:whole )?day|${WHAT} ${ON})${AGAIN}`,
  `(?:i )?(?:don't|do not) (?:want|need) (?:to see )?${WHAT} ${ON}`);
const KEEP = exactly(`(?:don't|do not|never) (?:hide (?:${MINE}|${WHAT})|(?:take|remove) ${WHAT} (?:off|from) ${SCREEN}|stop showing ${WHAT}|(?:turn|switch) off (?:my|the) day)(?: ${ON})?${AGAIN}`);
const HOW = /^(?:(?:tell me |show me )?how (?:do|can|could|would|should) (?:i|you|we)|(?:tell me |show me )?how to|what (?:do|should|can) i say to) /i;

const ZH_WHAT = '(?:我们?)?(?:的)?(?:今天|今日|当天|整天|一整天|一天)?(?:的)?(?:一天|日程表?|日历|行程|行事历|安排|会议|下一?个(?:会议|安排|日程|行程)|接下来的(?:会议|安排|日程|行程))', ZH_ONE = '(?:我的?|今天的?)?(?:一天|日程表?|日历|行程|行事历)';
const ZH_SCREEN = '(?:眼镜的?)?(?:首页|主页|首屏|主屏幕?|主画面|第一个?(?:画面|屏幕|页面|屏)|开始(?:画面|页面))(?:上面|里面|上|里)?', ZH_SHOWS = '(?:显示|展示|放上?|看到|加上|添加)';
const zh = (...ways) => new RegExp(`^(?:${ways.join('|')})$`, 'u');
const ZH_SHOW = zh(
  `在?${ZH_SCREEN}(?:也|要|一直|总是|直接)*${ZH_SHOWS}(?:出)?${ZH_WHAT}`, `(?:把|将)?${ZH_WHAT}(?:也|一直|直接)*(?:显示|展示|放|摆|加|添加)(?:在|到|进|上)?${ZH_SCREEN}`,
  `(?:让|叫)${ZH_SCREEN}(?:一直|直接)?${ZH_SHOWS}${ZH_WHAT}`, `(?:显示|展示|放)${ZH_WHAT}(?:在|到)${ZH_SCREEN}`, `(?:打开|开启|启用)${ZH_SCREEN}的?${ZH_WHAT}(?:显示)?`);
const ZH_HIDE = zh(
  `我?(?:不想|不要|不希望|不想要|不需要)(?:再)?(?:在)?${ZH_SCREEN}(?:再)?(?:看到|看见|显示|有)${ZH_WHAT}了`, `我?(?:不想|不要|不希望|不想要)再(?:在)?${ZH_SCREEN}(?:看到|看见|显示|有)${ZH_WHAT}`,
  `(?:隐藏|藏起|收起)(?:来)?(?:${ZH_SCREEN}的?)?${ZH_WHAT}`, `(?:把|将)?(?:${ZH_SCREEN}的?)?${ZH_WHAT}(?:隐藏|藏起|收起)(?:起)?(?:来)?`,
  `(?:不要再|别再|不再|不用再|停止)(?:在?${ZH_SCREEN})?(?:显示|展示)(?:${ZH_WHAT})(?:了)?`, `(?:不要|别|不用|不必)(?:在?${ZH_SCREEN})?(?:显示|展示)${ZH_WHAT}了`,
  `在?${ZH_SCREEN}(?:不要再|别再|不再|不用再)(?:显示|展示|放)${ZH_WHAT}(?:了)?`, `在?${ZH_SCREEN}(?:不要|别|不用|不必)(?:显示|展示|放)${ZH_WHAT}了`,
  `(?:把|将)?${ZH_WHAT}从${ZH_SCREEN}(?:拿掉|拿走|拿下|去掉|移除|移走|移开|删掉|删除|撤掉|撤下)(?:来)?`, `从${ZH_SCREEN}(?:拿掉|拿走|去掉|移除|移走|删掉|删除|撤掉)${ZH_WHAT}`, `(?:关闭|关掉|关上|取消)${ZH_SCREEN}的?${ZH_WHAT}(?:显示)?`);
const ZH_LEAVE = zh(
  `(?:不要|别|不用|不必|不需要|先别|先不要)(?:在?${ZH_SCREEN}(?:显示|展示|放)${ZH_WHAT}|(?:把|将)${ZH_WHAT}(?:显示|展示|放)(?:在|到)${ZH_SCREEN}|(?:显示|展示)${ZH_ONE}|(?:想|要)?(?:在)?${ZH_SCREEN}(?:看到|看见|显示)${ZH_WHAT})`, `我?不(?:想|要|希望)在?${ZH_SCREEN}(?:看到|看见|显示)${ZH_WHAT}`, `在?${ZH_SCREEN}(?:不要|别|不用|不必|不需要)(?:显示|展示|放)${ZH_WHAT}`);
const ZH_KEEP = zh(`(?:不要|别|不用|不必|先别)(?:隐藏|藏起|收起|把${ZH_WHAT}(?:隐藏|藏起|收起|从${ZH_SCREEN}(?:拿掉|去掉|移除)))(?:来)?(?:${ZH_WHAT})?`);

/** { do: 'put' } (asks first), 'away' (at once), 'leave' (not on the first screen), 'keep' (do not take it off) or 'how', or null for anything else. */
export function daySaid(text) {
  const said = String(text ?? '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
  if (!said || said.length > 120) return null;
  if (isChinese(said)) {
    // 首页怎么显示日程: how it is done, wherever the word stands
    const s = plainZh(bareZh(simplifiedNow(said)).s).replace(/[，,、\s]+/gu, '').replace(/^(?:请|麻烦你?|帮我|给我|你|我想要?|我要|以后|现在)+/u, ''), plain = s.replace(/(?:我|要|应该|该|可以)*(?:怎么样?|如何|怎样)(?:才能|才可以|能|可以|去|说$)?/u, '');
    if (plain !== s) return ZH_SHOW.test(plain) || ZH_HIDE.test(plain) ? { do: 'how' } : null;
    return ZH_HIDE.test(s) ? { do: 'away' } : ZH_KEEP.test(s) ? { do: 'keep' } : ZH_LEAVE.test(s) ? { do: 'leave' } : ZH_SHOW.test(s) ? { do: 'put' } : null;
  }
  const asks = said.replace(/[?.!\s]+$/, '').replace(HOW, ''), how = asks !== said.replace(/[?.!\s]+$/, '');
  if (how) return SHOW.test(asks) || HIDE.test(asks) ? { do: 'how' } : null;
  const s = bare(said).replace(/^(?:(?:no(?! longer| need)|yes|so|well|and|now|just)[, ]+)+/i, '').replace(/^(?:can|could|may) i (?:please )?(?=see|have)/i, '').replace(/,? (?:please|thanks|thank you)$/i, '');
  // bare() takes "I want" away and POLITE "show me", which can be the order itself: so it is looked at with them too
  const ways = [said.replace(/[?.!\s]+$/, ''), s, s.replace(POLITE, '')], is = (re) => ways.some((x) => re.test(x));
  return is(HIDE) ? { do: 'away' } : is(KEEP) ? { do: 'keep' } : is(LEAVE) ? { do: 'leave' } : is(SHOW) ? { do: 'put' } : null;
}
