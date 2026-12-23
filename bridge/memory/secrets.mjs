// What is never remembered: passwords, codes, card and account numbers. It looks for the kind of
// thing, not only for a value, so it rather leaves a harmless line out than keeps a secret one.

const DIGIT_WORD = '(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|double|triple)';
// "change my password tomorrow" says nothing; "my password is ..." and "password Tulip" do
const NO_VALUE = '(?!s?(?:\\s+(?:tomorrow|today|tonight|later|soon|again|next week|this week))*\\s*(?:[.!?]|$))';
// a number that is a distance, a price or a year's count is not what opens something
const NOT_AMOUNT = '(?![ -]?\\d)(?!\\s*(?:met(?:re|er)s?\\b|m\\b|km\\b|feet\\b|ft\\b|miles?\\b|euros?\\b|pounds?\\b|dollars?\\b|%))';
const NOT_A_CODE = '(?! (?:of conduct|review|oven|boiler|book|of)\\b)';
const EN = [
  /\bpuk\b|\bverification number\b/i,
  /\b\d{3,} is (?:my|the|our) (?:\w+ )?(?:pin|code|password|passcode)\b/i,
  /\b\d{4,8} to (?:verify|confirm|log ?in|sign ?in)\b/i,
  new RegExp(`\\bpins?\\b(?=.*?(?:\\b${DIGIT_WORD}\\b[ ,-]*){3,})`, 'i'),
  /\b(?:use|enter|dial|press|type|punch|key in) \d{3,}\b.*\b(?:get in(?:to)?|open|unlock|door|gate|building)\b/i,
  /\b(?:door|gate|building|locker|lock|garage)\b[^.!?]*\b(?:use|enter|press|type) \d{3,}\b|\bopens? with \d{3,}\b/i,
  /\b(?:bike lock|lock|locker|padlock|door|gate) \d{4,}\b/i,
  /\b(?:wi-?fi|wlan)\b[^.!?]*\bkey (?:is|:)/i,
  /\b(?:national id|id number|identity (?:card|number)|bank (?:details|info))\b(?=.*?(?:\d(?:[ -]?)){5,})/i,
  new RegExp(`\\b(?:pass ?words?|passw0rds?|pass ?codes?|pass ?phrases?)${NO_VALUE}`, 'i'),
  /\bpin(?: ?(?:code|number))\b|\b(?:my|the|his|her|their|our|new) pins? (?:is|are)\b|\bpins?\b(?=.*?\d(?:[ -]?\d){2,})/i,
  /\b(?:maiden name|memorable (?:word|name|place|date)|secret (?:answer|word|question)|backup codes?|seed words?)\b/i,
  /^(?=.*\b(?:log ?(?:in|on)|sign[ -]?in)\b)(?=.*?(?<!\w)(?=[A-Za-z!@#$%^&*]*\d)(?=\d*[A-Za-z])[\w!@#$%^&*]{6,})/i,
  // the number first, or the thing it opens far from it
  /\b\d{3,} (?:opens|unlocks)\b/i,
  /\b(?:get (?:in|into)|to open|to unlock)\b.*\b(?:type|punch|key|press|enter|dial)(?: in)? \d{3,}/i,
  /\bnumber (?:for|of|to) [^.!?]*?\b(?:card|bank|safe|door|gate|garage|alarm|locker|lock|get in)\b[^.!?]*?\bis \d{3,}/i,
  /\bcard\b(?=.*?\b(?:ends?(?: in)?|digits)\b)(?=.*?\d{3,})/i,
  /\b(?:pwd|passwd|recovery words?|security (?:answer|question)|unlock (?:pattern|code))\b/i,
  /\b(?:wi-?fi|wlan)(?: network)? (?:key\b|(?:is|:) *(?=\S*\d)\S{6,})/i,
  // ... or with the number said in words
  new RegExp(`\\b(?:alarm|safe|key ?safe|lock ?box|locker|padlock|lock|keypad|garage|gate|door|entry)\\b(?=.*?(?:\\b${DIGIT_WORD}\\b[ ,-]*){3,})`, 'i'),
  /\bkeypad\b[^.!?]*\d{3,}|\b(?:for|to) the (?:door|gate|alarm|lock|safe|garage)\b[^.!?]*\b(?:it is|it's|use) \d{3,}/i,
  /\b(?:internet|network|router|wi-?fi|wlan) key\b/i,
  // what opens something, with its number: "the alarm is 4471", "the key safe is 12-34-56"
  new RegExp(`\\b(?:alarm|safe|key ?safe|lock ?box|locker|padlock|lock|garage|gate|door|entry)(?: number)? *(?:is|:) *\\d(?:[ -]?\\d){2,}\\b${NOT_AMOUNT}`, 'i'),
  /\b(?:punch|key|tap|type|press|enter|dial)(?: in)? \d{3,}\b.*\b(?:get in|open|unlock)/i,
  /\b(?:three|four|3|4) (?:digits|numbers) on the back\b|\bon the back of (?:my|the) card\b/i,
  /\btoken\b(?=.*?(?<![\w-])(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{8,})/i,
  /\b(?:nhs|medicare|insurance|social|licen[cs]e(?: number)?)\b(?=.*?(?:\d[ -]?){6,})/i,
  /\b\d{3}-\d{2}-\d{4}\b/,                                                    // a social security number
  /\b(?:cvv2?|cvc2?|one[- ]time (?:code|number)|verification code|security code|recovery (?:code|key|phrase)|seed phrase|private key|api[ -]?key|secret key(?! to\b)|access token)\b/i,
  // a code with a number: "the gate code is 4471"
  new RegExp(`(?<!\\b(?:flight|dress|zip|post|postal|area|booking|country|error|promo|discount|voucher|colou?r) )\\b(?:code|combination|combo|otp)\\b${NOT_A_CODE}(?=.*?(?:\\d[\\d -]{1,}\\d|(?:\\b${DIGIT_WORD}\\b[ ,-]*){3,}))`, 'i'),
  new RegExp(`(?:\\d[\\d -]{1,}\\d|(?:\\b${DIGIT_WORD}\\b[ ,-]*){3,}).*?\\b(?:is )?(?:the |my |our )?(?:\\w+ )?(?:code|combination|combo)\\b${NOT_A_CODE}`, 'i'),
  /\b(?:card|account|acct|iban|sort code|routing|swift|bic|social security|ssn|passport|national insurance|driving licen[cs]e|tax (?:id|number))\b(?=.*?(?:\d(?:(?:[ .\/-]|, )?)){6,})/i,
  /\b\d(?:(?:[ .\/-]|, )?\d){12,}\b/,                                                    // as long as a card number
  new RegExp(`(?:\\b${DIGIT_WORD}\\b[ ,-]*){10,}`, 'i'),                          // a long number said in words
  /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,}(?: ?[A-Z0-9]{1,3})?\b/,               // an IBAN
  /\b(?:sk|pk|ghp|gho|xox[abp]|AKIA|AIza|eyJ)[-_A-Za-z0-9.]{16,}/,
  /(?<![\w/.-])(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[a-z])(?=[A-Za-z0-9_-]*[A-Z])[A-Za-z0-9_-]{20,}(?![\w/.-])/,
];
// digits, and not ones that are a year, a date, a distance or a price
const D = '[\\d〇零一二三四五六七八九]';
const NUMBER = `${D}(?:[ .-]?${D}){2,}(?!(?:[ .-]?${D})*\\s*(?:年|月|日|米|公里|步|元|块|塊|钱|錢|分钟|分鐘|点|點))`;
const ZH = [
  /(?:短信|簡訊)[^。！？]{0,6}?\d{4,8}(?!\d)/u,
  new RegExp(`(?:用|按|输入|輸入) *${NUMBER}[^。！？]{0,6}?(?:开|開|进|進|解锁|解鎖)`, 'u'),
  /密[码碼]|口令|[验驗][证證][码碼]|安全[码碼]|[动動][态態][码碼]|助[记記][词詞]|私[钥鑰]|密[钥鑰]|暗[码碼]/u,
  /[解开開][锁鎖](?:图案|圖案|手势|手勢)|卡片?背面/u,
  new RegExp(`(?:[卡账賬帐帳][号號]|账户|賬戶|帳戶|社保|[银銀]行卡|信用卡|身[份分][证證]|[护護]照)[^。！？]*?${NUMBER}`, 'u'),
  new RegExp(`(?:[门門][禁锁鎖]|开锁|開鎖|解锁|解鎖|开门|開門|进门|進門|大[门門]|单元[门門]|單元[门門]|[楼樓][门門]|[车車][库庫]|[报報]警器|开机|開機|支付|取款|提款|取件|提[货貨]|保[险險][箱柜櫃]|[锁鎖])[^。！？]*?${NUMBER}`, 'u'),
  /(?:无线网|無線網|wi-?fi|网络|網絡)[^。！？]{0,4}?(?:是|：|:) *(?=[A-Za-z_-]*\d)[\w!@#-]{6,}/iu,
  /(?:登录|登錄|登入)[^。！？]{0,4}?(?=[A-Za-z_-]*\d)[A-Za-z0-9_!@#-]{6,}/u,
];

/** Does this hold something that must not be written down? */
export function isSecret(text) {
  const s = String(text ?? '').normalize('NFKC').replace(/['’]s /g, ' is ');
  return EN.some((r) => r.test(s)) || ZH.some((r) => r.test(s));
}
