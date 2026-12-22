// What is never remembered: passwords, codes, card and account numbers. It looks for the kind of
// thing, not only for a value, so it rather leaves a harmless line out than keeps a secret one.
import { isChinese } from '../lib.mjs';

const DIGIT_WORD = '(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple)';
const EN = [
  /\b(?:pass ?words?|pass ?codes?|pass ?phrases?|pin(?: ?(?:code|number))?s?(?=\b)(?! (?:it|this|that|the)\b)|cvv2?|cvc2?|one[- ]time (?:code|number)|verification code|security code|recovery (?:code|key|phrase)|seed phrase|private key|api[ -]?key|secret key|access token)\b/i,
  // a code with a number: "the gate code is 4471"
  new RegExp(`(?<!\\b(?:flight|dress|zip|post|postal|area|booking|country|error|promo|discount|voucher|colou?r) )\\b(?:code|combination|combo|otp)\\b(?=.*?(?:\\d[\\d -]{1,}\\d|(?:\\b${DIGIT_WORD}\\b[ ,-]*){3,}))`, 'i'),
  new RegExp(`(?:\\d[\\d -]{1,}\\d|(?:\\b${DIGIT_WORD}\\b[ ,-]*){3,}).*?\\b(?:is )?(?:the |my |our )?(?:\\w+ )?(?:code|combination|combo)\\b`, 'i'),
  /\b(?:card|account|acct|iban|sort code|routing|swift|bic|social security|ssn|passport|national insurance|driving licen[cs]e|tax (?:id|number))\b(?=.*?(?:\d[ -]?){6,})/i,
  /\b\d(?:[ -]?\d){12,}\b/,                                                    // as long as a card number
  /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,}(?: ?[A-Z0-9]{1,3})?\b/,               // an IBAN
  /\b(?:sk|pk|ghp|gho|xox[abp]|AKIA|AIza|eyJ)[-_A-Za-z0-9.]{16,}/,
  /(?<![\w/.-])(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[a-z])(?=[A-Za-z0-9_-]*[A-Z])[A-Za-z0-9_-]{20,}(?![\w/.-])/,
];
const ZH = [
  /密[码碼]|口令|[验驗][证證][码碼]|安全[码碼]|[动動][态態][码碼]|助[记記][词詞]|私[钥鑰]|密[钥鑰]/u,
  /(?:[卡账賬帐帳][号號]|[银銀]行卡|信用卡|身[份分][证證]|[护護]照).*?[\d〇零一二三四五六七八九][\d〇零一二三四五六七八九 -]{2,}/u,
  /(?:[门門][禁锁鎖]|开锁|開鎖|保[险險]箱|取件|提[货貨])[^。！？]*?[\d〇零一二三四五六七八九]{3,}/u,
];

/** Does this hold something that must not be written down? */
export function isSecret(text) {
  const s = String(text ?? '').normalize('NFKC');
  return EN.some((r) => r.test(s)) || (isChinese(s) && ZH.some((r) => r.test(s)));
}
