// Which language a typed sentence is answered in: the sentence's own, and the page's when it does not say.
import { isChinese } from '../lib.mjs';
import { simplified } from './understand.mjs';

// words an English sentence has and a name of an app or a model does not
const ENGLISH = /\b(?:the|a|an|my|is|are|am|do|does|can|could|what|how|why|where|who|when|which|i|you|it|this|to|in|of|on|off|please|open|delete|remove|show|turn|start|put|make|use|change|add|set|check|stop)\b/i;

/** page: 'en', 'zh' or 'zh-Hant'. */
export function languageOf(text, page = 'en') {
  if (isChinese(text)) {
    if (page !== 'en') return page;
    // character by character: simplified() also reads one word for another, which says nothing about the script
    return [...String(text)].every((c) => simplified(c) === c) ? 'zh' : 'zh-Hant';
  }
  if (page === 'en' || /[^\p{Script=Latin}\p{N}\p{P}\p{S}\s]/u.test(text)) return page;
  return String(text).match(/[A-Za-z']+/g)?.length >= 3 && ENGLISH.test(text) ? 'en' : page;
}
