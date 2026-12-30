// Set-up help without a model: a sentence that asks for help with setting something up is answered by the
// written help (help.md), chosen by what it is about. The words here only pick which passage; every answer
// is written there. A sentence that is no plea for help, or is about none of these, is left alone.
import { simplified } from './understand.mjs';

// It asks, or says something is wrong. A command ("add ... to my list") has neither.
const ASKS = /[?？]|^(?:how|whats?|wheres?|which|why|when|who|can|could|i |my |do|does|is|are|will|would|should|wat|help|pls|please)\b|\b(?:help|how to|how do|not|no|cant|can't|cannot|wont|won't|doesn'?t|does nothing|nothing|stopped|blocks?|blocked|quarantined?|where|will|can i|is it|error|fail|problem|probelm|trouble|invalid|unreachable|stopped answering|wrong|slow|stuck|need|want|recommend|recomendation|install|instal|set ?up|connect|conect|too|keeps?|pls|plz)\b|[吗呢么啊呀]|怎|什么|哪|为何|能不能|可以|行不行|不了|不能|不上|不出|失败|错|无效|连不|没有|没法|太|卡|慢|帮|教|求|推荐|能|打不|拦|要不要|是不是|会不会|改了啥|有新版|提示/u;
// Words that are about setting up wherever they stand: a fragment with one of them is a plea too
const PLAIN = /start file|启动文件|lm ?studio|lmstudio|api ?k(?:ey|ye)|\bqr\b|wi-?fi|vpn|hotspot|firewall|密钥|秘钥|二维码|扫码|模型|权限|功能|\bllm\b|proxy|网络|网线|热点|防火墙|更新|版本|公司/u;
// Not about CanUEven, though a word fits
// Something to be done or kept, not something to be explained
const ORDER = /^(?:please )?(?:add|put|set|remind|remember|note|write|make|build|create|start|open|show|delete|translate|call)\b|^(?:帮我)?(?:记|提醒|添加|加到|做一个|翻译)/u;
const OTHER = /\b(?:cars?|tesla|iphone update|ios|windows update|router password|netflix|recipe)\b|汽车|菜谱/u;

/** [topic words, [[words, passage], ...], the passage when none of those fits]. The first topic that fits wins. */
const TOPICS = [
  [/(?:claude|chat ?gpt|cloud|云端).*(?:\bapps?\b|应用)|(?:\bapps?\b|应用).*(?:claude|chat ?gpt|cloud|云端)/u, [], 'apps-cloud'],
  [/api ?k(?:ey|ye)|\bkeys?\b|密钥|秘钥|\bkey\b|key(?=[^a-z]|$)|sk开头/u, [
    [/safe|安全|in here|填在这|发给你/u, 'key-safe'], [/invalid|wrong|refused|error|not work|无效|错|不对|不能用(?!吗)/u, 'key-refused'],
    [/remove|delete|go back|switch back|删|去掉|换回/u, 'remove-key'], [/plus|subscription|log ?in|订阅|会员|国内/u, 'use-cloud'], [/填|paste|put|enter|放在哪|sk开头/u, 'api-key'],
    [/cost|money|price|pay|收费|多少钱|免费/u, 'cost'],
  ], 'api-key'],
  [/\bqr\b|\bcode\b|scan|扫|二维码|square thing/u, [
    [/bar ?code|条形码/u, ''], [/photo|someone|leak|别人|拍了/u, 'code-leaked'], [/every time|again each|每次/u, 'scan-again'], [/old|expired|invalid|失效|过期/u, 'old-code'],
    [/微信|wechat|camera app|browser|浏览器|相机打开/u, 'phone-camera'], [/small|read|camera|小|看不清|扫不出|摄像头/u, 'code-hard-to-scan'],
    [/nothing happen|scanned|没反应|扫了/u, 'firewall'], [/no (?:qr|code)|missing|没有(?:二维)?码/u, 'no-code'],
  ], 'connect-phone'],
  [/wi-?fi|wifi|network|vpn|hotspot|mesh|router|firewall|guest|hotel|away from home|ethernet|cable|offline|internet|网络|网线|热点|防火墙|路由|没有网|没网|断网|酒店|外面|在外/u, [
    [/更新|update/u, 'update-failed'], [/vpn/u, 'vpn'], [/firewall|防火墙|allow|允许/u, 'firewall'], [/guest|hotel|office|public|酒店|公共|访客|公司/u, 'guest-wifi'],
    [/hotspot|热点/u, 'guest-wifi'], [/cable|ethernet|网线/u, 'cable'], [/away|outside|anywhere|外面|在外|出门/u, 'from-anywhere'],
    [/without internet|offline|没有网|没网|不联网|离线/u, 'no-internet'], [/yesterday|today|昨天|新wifi|changed|换了/u, 'address-changed'],
  ], 'wrong-wifi'],
  [/lm ?studio|lmstudio|local server|本地服务器|\bserver\b|服务器/u, [
    [/free|charge|cost|收费|免费|花钱/u, 'cost'], [/cant find|can't find|cannot find|找不到/u, 'lm-unopened'], [/open all the time|leave|keep.*open|一直开|开着/u, 'computer-sleeps'],
    [/server|服务器/u, 'lm-start-fails'], [/slow|stuck|download.*(?:stop|fail)|慢|卡/u, 'model-download'], [/where|download|哪|下载/u, 'what-is-lm-studio'],
    [/what is|是什么|why|为什么/u, 'what-is-lm-studio'],
  ], 'lm-setup'],
  [/\bmodel|\bmodle|\bllm\b|\b(?:gemma|qwen|llama|mistral|deepseek)\b|模型|模形|\bq[48]\b|(?:what|which).*(?:run)|\b\d+ ?gb ram|\d+g ?内存|推荐啥/u, [
    [/slow|慢/u, 'slow'], [/download.*(?:stuck|fail|stop)|下载.*(?:卡|停|失败)/u, 'model-download'], [/how big|size|ram|memory|gb|内存|多大|q[48]/u, 'model-size'],
  ], 'which-model'],
  [/updat|new version|version|old version|更新|版本|安装包|升级/u, [
    [/fail|does nothing|nothing|stuck|打不开|失败|断网|没反应/u, 'update-failed'],
  ], 'update'],
  [/proxy|employer|policy|security software|permission|代理|权限|领导|拦|work (?:laptop|computer|pc)|at work|office|compan|corporate|\bit (?:department|team|guy)|\bit\b(?= blocks)|admin|antivirus|quarantin|outlook|work e?mails?|calendar and|公司|单位|管理员|安全软件|杀毒|IT部|it部|审批|处分|工作邮件|日程/u, [
    [/outlook|e-?mail|calendar|邮件|日程|日历/u, 'work-iq'], [/admin|管理员/u, 'company'], [/allowed|处分|违反|规定|\bok\b|can i use/u, 'work-allowed'],
  ], 'company'],
  [/phone|fone|iphone|android|glass?es|even app|pair|connect|conect|bridge|手机|眼镜|安卓|苹果手机|连接/u, [
    [/two|both|老婆|两|同时/u, 'two-phones'], [/yesterday|today|昨天/u, 'address-changed'], [/install.*(?:on|app)|别的软件|android|安卓/u, 'connect-phone'],
    [/nothing|glasses (?:show|paired)|paired|眼镜上没/u, 'glasses'], [/不上|cannot|can't|cant|not|fail|连不/u, 'wrong-wifi'],
  ], 'connect-phone'],
  [/\b(?:assistant|you)\b.*\b(?:do|help|fix|change|see|hear|remember|translate)\b|\bwh?at can\b|^help(?: me)?(?: pls| please)?[!?.]*$|what can i ask|chat (?:box|line|thing)|who are you|are you (?:an? )?(?:ai|bot|real)|what (?:is|does) this (?:app|thing|program)|features?\b|你是谁|有什么功能|有啥功能|能干|能做|怎么用你|这个(?:软件|程序)是|你(?:能|会|可以)|帮我干|聊天框|能.*翻译|助手能/u, [
    [/screen|屏幕/u, 'cannot-see'], [/glasses|眼镜|translat|翻译/u, 'what-can-glasses'], [/remember|记住/u, 'notes'],
  ], 'what-can-you-do'],
  [/start file|启动文件|set(?:ting)? ?(?:it |this )?up|get(?:ting)? started|install|instal\b|configure|where do i start|安装|设置|开始用|不会用|怎么用|教我/u, [], 'first-step'],
];

/* A common word alone is no plea about CanUEven ("what colour glasses should a welder wear", "a neural
 * network"): the sentence must also say something about this set-up. */
// The bare noun is never enough: "why do my glasses fog up", "connect a hose to a tap", "scan a fax"
const PHONE = /phone|fone|iphone|手机|安卓|android/u, GLASSES = /glass?es|眼镜/u;
const OF_APP = /canueven|even (?:app|hub)|computer|\bpc\b|电脑|\bqr\b|二维码|扫|\b(?:the|this|my) code\b|code (?:is|too|wo)|scanned|square thing|bridge|where (?:do|can|should) i scan/u;
const WITH_PHONE = /glasses|眼镜|pair|conn?e?ct|conect|scan|扫|连|set(?:ting)? ?(?:up)?\b|use (?:this|it)|stopped working|install|\bapp\b|装|two|both|同时|两|可以吗|blank|get (?:it|this) on/u;
const WITH_GLASSES = /set(?:ting)? ?(?:my |the )?(?:glasses )?up|\badd\b|help with|\bwork|shows? up|connect|pair|conn?ect|conect|disconnect|nothing|blank|not (?:show|connect|work)|连|配对|不显示|没(?:显示|反应)/u;
const NEEDS = {
  'connect-phone': (said) => OF_APP.test(said) || (PHONE.test(said) && WITH_PHONE.test(said)) || (GLASSES.test(said) && WITH_GLASSES.test(said)),
};
/** Another thing is named as what is meant: then it is not this program's set-up. */
const OBJECT = /\b(?:wine|printer|speakers?|compile|fish|hose|fax|tvs?|television|ceiling|windows(?! (?:pc|computer|laptop|firewall|defender))|resume|bikes?|lock|keyboard|caps|financial|console|vacuum|headphones?|earbuds?|router|tap|shel(?:f|ves)|song|piano|welder|welding|fog|neural network|role model|postal|zip code|area code|morse|discount code|for loop|java(?:script)?)\b|\bpython\b(?!.*\b(?:this|canueven)\b)|邮编|焊|传真|打印机|电视|耳机|扫地/u;
/** Words that leave it in doubt: the model answers, with a button to the help. */
const DOUBT = /\b(?:charg\w*|battery|sleep|repair\w*|clean|slip\w*|postal|what company (?:makes|owns)|which company (?:makes|owns))\b|充电|睡|修眼镜/u;

/** What the sentence is about, whether or not it is sure: the passage's id, or ''. */
export function setupNear(text) {
  const said = read(text);
  if (!said || OBJECT.test(said)) return '';
  for (const [topic, parts, otherwise] of TOPICS) if (topic.test(said)) return parts.find(([re]) => re.test(said))?.[1] || otherwise;
  return '';
}

/** The id of the passage for a sentence that surely asks for help with setting up, or ''. */
export function setupHelp(text) {
  const said = read(text);
  if (!said || !(ASKS.test(said) || PLAIN.test(said)) || ORDER.test(said) || OTHER.test(said) || OBJECT.test(said) || DOUBT.test(said)) return '';
  for (const [topic, parts, otherwise] of TOPICS) {
    if (!topic.test(said)) continue;
    const part = parts.find(([re]) => re.test(said));
    const needs = NEEDS[otherwise];
    // "... on the glasses" is something to show there, unless it says that something is wrong
    if (needs && (!needs(said) || (otherwise === 'connect-phone' && /on (?:the|my) glasses\W*$/u.test(said) && !WITH_GLASSES.test(said)))) return '';
    return part ? part[1] : otherwise;
  }
  return '';
}

const read = (text) => { const s = simplified(String(text ?? '').normalize('NFKC').toLowerCase()).trim(); return s.length > 300 ? '' : s; };

/** A button's few words for a passage of the set-up help. */
export const TITLES = {
  'first-step': ['how to start', '从哪里开始'], 'connect-phone': ['connect the phone', '连接手机'], glasses: ['the glasses', '眼镜'], 'wrong-wifi': ['the network', '网络'], 'guest-wifi': ['guest Wi-Fi', '访客 Wi-Fi'],
  'what-is-lm-studio': ['LM Studio', 'LM Studio'], 'lm-setup': ['set up LM Studio', '设置 LM Studio'], 'which-model': ['choose a model', '选模型'], 'api-key': ['get a key', '获取密钥'], 'key-refused': ['a key that is refused', '密钥无效'],
  update: ['updates', '更新'], 'update-failed': ['an update that fails', '更新失败'], company: ['a company computer', '公司电脑'], 'what-can-you-do': ['what I can do', '我能做什么'], firewall: ['the firewall', '防火墙'],
  'without-lm-studio': ['without LM Studio', '不用 LM Studio'], 'lm-start-fails': ['a server that does not start', '服务器启动不了'], 'model-download': ['the download of the model', '下载模型'], 'use-cloud': ['Claude or ChatGPT', 'Claude 或 ChatGPT'], cost: ['what it costs', '费用'],
  'no-glasses': ['without glasses', '没有眼镜'], 'what-leaves': ['what leaves this computer', '什么会离开这台电脑'], 'page-gone': ['getting this page back', '找回这个网页'], 'computer-sleeps': ['a computer that sleeps', '电脑休眠'], cannot: ['what I cannot do', '我做不到的事'],
  'key-safe': ['a safe key', '密钥是否安全'], 'speak-chinese': ['speaking Chinese', '说中文'], 'chinese-screen': ['this page in Chinese', '网页用中文'], 'app-live-data': ['apps with live data', '用实时数据的应用'], uninstall: ['removing CanUEven', '删除 CanUEven'], slow: ['slow answers', '回答太慢'], zip: ['a double click that does nothing', '双击没反应'], thinking: ['thinking', '思考'],
};
