// A wish no rule takes, that names a thing on one of the screens: that screen is opened and the control
// marked, and the person sets it there. Nothing is changed here. A wish for something the program has not
// got is said to be one. Questions are left to the help and the model.
import { simplified } from './understand.mjs';

const WISH = /^(?:(?:please|pls|can you|could you|i want(?: to)?|i'?d like(?: to)?|where do i|go|get|use|make|stop|show|put|bring|add|teach|switch|change|hook|dont|don't|do not|write|let|set|turn|paste|remove|keep|delete|pick|choose|open|delete|connect|rename|i wanna|who (?:gets to )?sees?)\b|帮我|我想|我要|请|让|把|不要|用|改|换|显示|打开|添加|删|连)|\bit keeps\b|dark mode|night mode|深色|夜间模式|^(?:我主要|我只)/u;
/** [words, place, what is said]. The first that fits wins. */
const TO = [
  [/dark mode|night mode|深色|夜间模式/u, ''],
  [/\bpapers?\b|\blease\b|文件|文档/u, 'things.papers'], [/\btalks?\b|对话记录|聊天记录/u, 'things.talks'], [/flash ?cards?|\bcards\b|卡片/u, 'things.cards'],
  [/(?:who .*see|chat ?gpt|claude).*calendar|calendar.*(?:connection|can .* do)|rename my calendar/u, 'connect.list'],
  [/\bnotion\b|another service|service by|connect a program|连一下/u, 'connect.add'], [/\brestart\b|\breboot\b|重启|重新启动/u, ''],
  [/(?:paste|put|enter|填|粘贴).*(?:key|密钥)/u, 'answers.key'],
  [/assistant.*(?:touch|use|read|see)|(?:touch|read).*(?:my )?notes|let the assistant|助手.*(?:碰|用|读|看)/u, 'assistant.may'],
  [/mishear|hears? (?:me )?better|听错|听不清|听得更准/u, 'hearing.better'],
  [/before i'?m done|stop it sending|cuts? me off|pause|没说完|停顿/u, 'hearing.pause'],
  [/teach.*word|learn.*word|my words|记住.*词|我的词/u, 'hearing.words'],
  [/say to the glasses|sentences? (?:i|to)|对眼镜说/u, 'home.sayings'],
  [/traditional|simplified|繁体|简体/u, 'hearing.chinese'],
  [/i (?:mostly |only )?speak|说中文|讲中文|说英语/u, 'hearing.language'],
  [/think(?:ing)? (?:harder|first|before)|深入思考|多想/u, 'answers.think'],
  [/work e?mails?|outlook|teams|work iq|工作邮件/u, 'work.iq'],
  [/calendar|to-?do (?:list|app)|日历|待办/u, 'connect.add'],
  [/(?:not|away from) (?:at )?home|out and about|不在家|在外面/u, 'away.address'],
  [/own window|独立窗口|单独.*窗口|自己开一个窗口/u, 'window.own'],
  [/(?:switch|change|different|another).*model|换.*模型/u, 'answers.model'],
  [/chat ?gpt|\bclaude\b|(?:free|local) one|on my (?:own )?computer|本地/u, 'answers.from'],
  [/(?:saved|my) notes|\bnotes?\b|keeping notes|my .{0,20}\bnumber\b|我的记录|记下的|笔记|记事/u, 'things.notes'],
  [/push ?up|put away|bring back|games? for|\bapps?\b|收起|应用|游戏/u, 'apps.list'],
];

/** { place } for a wish about something on a screen, { place: '' } for one the program cannot do, or null. */
export function walkTo(text) {
  const said = simplified(String(text ?? '').normalize('NFKC').toLowerCase()).trim();
  if (!said || said.length > 200 || !WISH.test(said)) return null;
  const hit = TO.find(([re]) => re.test(said));
  return hit ? { place: hit[1] } : null;
}
