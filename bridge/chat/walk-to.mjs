// A wish no rule takes, that names a thing on one of the screens: that screen is opened and the control
// marked, and the person sets it there. Nothing is changed here. A wish for something the program has not
// got is said to be one. Questions are left to the help and the model. What is where: map.mjs.
import { MAP } from './map.mjs';
import { simplified } from './understand.mjs';

const WISH = /^(?:(?:please|pls|can you|could you|i want(?: to)?|i'?d like(?: to)?|i don'?t|i do not|where(?: do i|'?s| is| are)|why (?:is|does) (?:it|this)\b.*(?:slow|long)|why so slow|the other|another|different|go|get|use|make|stop|show|open|find|take me|put|bring|add|teach|switch|change|hook|dont|don't|do not|write|let|set|turn|paste|remove|keep|delete|pick|choose|connect|rename|search|start|close|fix|check|install|download|save|undo|send|i wanna|it'?s (?:too|so)|too|who (?:gets to |can )?sees?)\b|帮我|我想|我要|我不想|请|让|把|不要|不想|别|用|改|换|显示|打开|添加|删|连|找|关|下载|安装|保存|撤销|检查|开始|搜索|另一个|别的|为什么.*慢|怎么.*慢|太)|总是|老是|\bit keeps\b|dark mode|night mode|深色|夜间模式|^(?:我主要|我只)/u;

const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const HAN = /[\u3400-\u9fff]/u;
// a few other words may stand between the words of a phrase: "make the writing bigger" is "writing bigger"
const pattern = (phrase) => {
  if (HAN.test(phrase)) return new RegExp(phrase.split(' ').map(escaped).join('.{0,6}'), 'iu');
  return new RegExp(`(?<![a-z])${phrase.split(' ').map(escaped).join("(?:[\\s-]+[a-z']+){0,3}?[\\s-]+")}(?![a-z])`, 'iu');
};
// the longest words that fit say the most; among equals the one listed first
const WORDS = MAP.flatMap((entry) => [...entry.en, ...entry.zh].map((phrase) => ({
  place: entry.place, re: pattern(phrase.toLowerCase()), weight: phrase.replace(/ /g, '').length * (HAN.test(phrase) ? 3 : 1),
})));

/** More than one thing asked for: no single screen is opened for it by itself. */
const SEVERAL = /\b(?:and|then|also|plus|as well as)\b|[;；&]|[,，、]\s*(?:please\s+)?(?:open|show|add|order|send|buy|call|text|email|turn|put|delete|change|switch|book|pay|play|lock|feed|water|set|check|find|print)\b|[,，、](?:帮我|给|叫|订|发|打开|关|看|换)|[.。!?！？].*\p{L}|和|然后|并且|并|再|还有|顺便|同时/u;

/** { place } for a wish about something on a screen, { place: '' } for one the program cannot do, or null. */
export function walkTo(text) {
  const said = simplified(String(text ?? '').normalize('NFKC').toLowerCase()).replace(/’/g, "'").trim();
  if (!said || said.length > 200 || SEVERAL.test(said) || !WISH.test(said)) return null;
  let hit = null;
  for (const w of WORDS) if ((!hit || w.weight > hit.weight) && w.re.test(said)) hit = w;
  return hit ? { place: hit.place } : null;
}
