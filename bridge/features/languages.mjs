// The languages the interpreter knows: their names, how well they are heard, and the few fixed
// sentences the other person reads on the phone. Nothing here comes from a model. The sentences
// were written without a native speaker to check them.
//
//   ear    how many words in a hundred the built-in speech model gets wrong in this language, on
//          read-out sentences (Whisper paper, table 13, "Whisper base", arXiv 2212.04356). In
//          Chinese, Japanese and Thai it is characters, not words.
//          Spanish, French, German, Italian, Mandarin and Polish: measured with the compressed
//          model this app uses, on 15 recordings of people each (FLEURS); worse than the paper's.
//   type   "or type here", for the other person (TYPE, below)
//   script the letters it is written in, to see whether a model answered in the right ones
//   dark   the glasses have no letters for it (seen in Even's simulator): it goes on the phone only
//   intro, listening, online   for the other person: what this is, "listening", "it goes to an online service"
const L = (code, en, zh, own, ear, script, listening, intro, online, more = {}) => ({ code, en, zh, own, ear, script, listening, intro, online, ...more });
const latin = /\p{Script=Latin}/u, cyrillic = /\p{Script=Cyrillic}/u, arabic = /\p{Script=Arabic}/u;
export const LANGUAGES = [
  L('en', 'English', '英语', 'English', 9, latin, 'Listening', 'This app translates what we say. It listens only while it says “Listening”.', 'What we say is sent to an online service.'),
  L('zh', 'Mandarin', '中文', '中文', 39, /\p{Script=Han}/u, '正在听', '这个应用会翻译我们说的话。只有显示“正在听”时才会听。', '我们说的话会发送到网络服务。', { also: ['chinese', 'mandarin chinese', 'putonghua'], zhAlso: ['普通话', '汉语', '国语', '华语'] }),
  L('es', 'Spanish', '西班牙语', 'Español', 14, latin, 'Escuchando', 'Esta aplicación traduce lo que decimos. Solo escucha cuando pone «Escuchando».', 'Lo que decimos se envía a un servicio en línea.', { also: ['castilian'] }),
  L('fr', 'French', '法语', 'Français', 31, latin, 'J’écoute', 'Cette application traduit ce que nous disons. Elle n’écoute que lorsque « J’écoute » est affiché.', 'Nos paroles sont envoyées à un service en ligne.'),
  L('de', 'German', '德语', 'Deutsch', 26, latin, 'Ich höre zu', 'Diese App übersetzt, was wir sagen. Sie hört nur zu, wenn hier „Ich höre zu“ steht.', 'Was wir sagen, wird an einen Online-Dienst gesendet.'),
  L('it', 'Italian', '意大利语', 'Italiano', 26, latin, 'In ascolto', 'Questa app traduce quello che diciamo. Ascolta solo quando compare «In ascolto».', 'Quello che diciamo viene inviato a un servizio online.'),
  L('pt', 'Portuguese', '葡萄牙语', 'Português', 13, latin, 'Ouvindo', 'Este aplicativo traduz o que dizemos. Ele só ouve quando aparece “Ouvindo”.', 'O que dizemos é enviado a um serviço on-line.', { also: ['brazilian', 'brazilian portuguese'] }),
  L('nl', 'Dutch', '荷兰语', 'Nederlands', 33, latin, 'Ik luister', 'Deze app vertaalt wat we zeggen. Hij luistert alleen als er ‘Ik luister’ staat.', 'Wat we zeggen wordt naar een onlinedienst gestuurd.', { also: ['flemish'] }),
  L('sv', 'Swedish', '瑞典语', 'Svenska', 37, latin, 'Lyssnar', 'Den här appen översätter det vi säger. Den lyssnar bara när det står ”Lyssnar”.', 'Det vi säger skickas till en onlinetjänst.'),
  L('da', 'Danish', '丹麦语', 'Dansk', 58, latin, 'Lytter', 'Denne app oversætter det, vi siger. Den lytter kun, når der står »Lytter«.', 'Det, vi siger, sendes til en onlinetjeneste.'),
  L('no', 'Norwegian', '挪威语', 'Norsk', 44, latin, 'Lytter', 'Denne appen oversetter det vi sier. Den lytter bare når det står «Lytter».', 'Det vi sier, sendes til en nettjeneste.'),
  L('fi', 'Finnish', '芬兰语', 'Suomi', 43, latin, 'Kuuntelee', 'Tämä sovellus kääntää puheemme. Se kuuntelee vain, kun näytöllä lukee ”Kuuntelee”.', 'Puheemme lähetetään verkkopalveluun.'),
  L('pl', 'Polish', '波兰语', 'Polski', 51, latin, 'Słucham', 'Ta aplikacja tłumaczy to, co mówimy. Słucha tylko wtedy, gdy widać napis „Słucham”.', 'To, co mówimy, jest wysyłane do usługi internetowej.'),
  L('cs', 'Czech', '捷克语', 'Čeština', 66, latin, 'Poslouchám', 'Tato aplikace překládá, co říkáme. Poslouchá jen tehdy, když je tu napsáno „Poslouchám“.', 'To, co říkáme, se odesílá do online služby.'),
  L('ro', 'Romanian', '罗马尼亚语', 'Română', 56, latin, 'Ascult', 'Această aplicație traduce ce spunem. Ascultă doar când scrie „Ascult”.', 'Ceea ce spunem este trimis unui serviciu online.'),
  L('hu', 'Hungarian', '匈牙利语', 'Magyar', 65, latin, 'Figyelek', 'Ez az alkalmazás lefordítja, amit mondunk. Csak akkor figyel, amikor ez látszik: „Figyelek”.', 'Amit mondunk, azt egy online szolgáltatás kapja meg.'),
  L('el', 'Greek', '希腊语', 'Ελληνικά', 54, /\p{Script=Greek}/u, 'Ακούω', 'Αυτή η εφαρμογή μεταφράζει όσα λέμε. Ακούει μόνο όταν γράφει «Ακούω».', 'Όσα λέμε στέλνονται σε μια διαδικτυακή υπηρεσία.'),
  L('tr', 'Turkish', '土耳其语', 'Türkçe', 28, latin, 'Dinliyorum', 'Bu uygulama konuştuklarımızı çevirir. Yalnızca “Dinliyorum” yazdığında dinler.', 'Konuştuklarımız çevrimiçi bir hizmete gönderilir.'),
  L('ru', 'Russian', '俄语', 'Русский', 21, cyrillic, 'Слушаю', 'Это приложение переводит то, что мы говорим. Оно слушает, только когда здесь написано «Слушаю».', 'То, что мы говорим, отправляется в онлайн-сервис.'),
  L('uk', 'Ukrainian', '乌克兰语', 'Українська', 38, cyrillic, 'Слухаю', 'Цей застосунок перекладає те, що ми говоримо. Він слухає, лише коли тут написано «Слухаю».', 'Те, що ми говоримо, надсилається до онлайн-сервісу.'),
  L('ar', 'Arabic', '阿拉伯语', 'العربية', 49, arabic, 'أستمع', 'هذا التطبيق يترجم ما نقوله. وهو يستمع فقط عندما تظهر كلمة «أستمع».', 'يُرسَل ما نقوله إلى خدمة على الإنترنت.', { dark: true }),
  L('he', 'Hebrew', '希伯来语', 'עברית', 62, /\p{Script=Hebrew}/u, 'מקשיב', 'האפליקציה הזו מתרגמת את מה שאנחנו אומרים. היא מקשיבה רק כשכתוב כאן „מקשיב”.', 'מה שאנחנו אומרים נשלח לשירות מקוון.', { dark: true }),
  L('fa', 'Persian', '波斯语', 'فارسی', 86, arabic, 'در حال گوش دادن', 'این برنامه حرف‌های ما را ترجمه می‌کند. فقط وقتی گوش می‌دهد که نوشته باشد «در حال گوش دادن».', 'حرف‌های ما به یک سرویس آنلاین فرستاده می‌شود.', { dark: true, also: ['farsi'] }),
  L('hi', 'Hindi', '印地语', 'हिन्दी', 100, /\p{Script=Devanagari}/u, 'सुन रहा है', 'यह ऐप हमारी बातों का अनुवाद करता है। यह तभी सुनता है जब यहाँ “सुन रहा है” लिखा हो।', 'हमारी बातें एक ऑनलाइन सेवा को भेजी जाती हैं।', { dark: true }),
  L('th', 'Thai', '泰语', 'ไทย', 38, /\p{Script=Thai}/u, 'กำลังฟัง', 'แอปนี้แปลสิ่งที่เราพูด และจะฟังเฉพาะตอนที่ขึ้นคำว่า “กำลังฟัง”', 'สิ่งที่เราพูดจะถูกส่งไปยังบริการออนไลน์', { dark: true }),
  L('vi', 'Vietnamese', '越南语', 'Tiếng Việt', 41, latin, 'Đang nghe', 'Ứng dụng này dịch những gì chúng ta nói. Nó chỉ nghe khi hiện chữ “Đang nghe”.', 'Những gì chúng ta nói được gửi đến một dịch vụ trực tuyến.'),
  L('id', 'Indonesian', '印尼语', 'Bahasa Indonesia', 33, latin, 'Mendengarkan', 'Aplikasi ini menerjemahkan yang kita katakan. Aplikasi hanya mendengarkan saat tertulis “Mendengarkan”.', 'Yang kita katakan dikirim ke layanan daring.', { zhAlso: ['印度尼西亚语'] }),
  L('ja', 'Japanese', '日语', '日本語', 23, /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, '聞いています', 'このアプリは私たちの会話を翻訳します。「聞いています」と表示されている間だけ聞き取ります。', '会話の内容はオンラインサービスに送られます。', { zhAlso: ['日本语', '日本话'] }),
  L('ko', 'Korean', '韩语', '한국어', 28, /\p{Script=Hangul}/u, '듣는 중', '이 앱은 우리의 대화를 번역합니다. ‘듣는 중’이라고 표시될 때만 듣습니다.', '대화 내용은 온라인 서비스로 전송됩니다.', { zhAlso: ['韩国语', '韩国话', '朝鲜语'] }),
];
const byCode = new Map(LANGUAGES.map((l) => [l.code, l]));
export const languageOf = (code) => byCode.get(code) ?? null;

/** Languages people ask for that the speech model or the glasses cannot do at all: said plainly. */
const OTHERS = ['cantonese', 'catalan', 'croatian', 'serbian', 'bulgarian', 'slovak', 'slovenian', 'lithuanian', 'latvian', 'estonian', 'icelandic', 'irish', 'welsh',
  'albanian', 'armenian', 'georgian', 'urdu', 'bengali', 'punjabi', 'gujarati', 'marathi', 'tamil', 'telugu', 'kannada', 'malayalam', 'nepali', 'burmese', 'khmer', 'lao',
  'malay', 'tagalog', 'filipino', 'swahili', 'amharic', 'somali', 'yoruba', 'hausa', 'zulu', 'afrikaans', 'mongolian', 'tibetan', 'latin', 'esperanto', 'hokkien', 'taiwanese', 'shanghainese'];
const ZH_OTHERS = ['粤语', '广东话', '闽南语', '台语', '上海话', '马来语', '菲律宾语', '蒙古语', '藏语', '乌尔都语', '孟加拉语', '泰米尔语', '缅甸语', '拉丁语', '塞尔维亚语', '克罗地亚语', '保加利亚语'];

const EN = new Map(LANGUAGES.flatMap((l) => [l.en.toLowerCase(), ...(l.also ?? [])].map((n) => [n, l.code])));
export const EN_NAMES = [...EN.keys(), ...OTHERS].sort((a, b) => b.length - a.length).join('|');
// "西班牙语", "西班牙文" and "西班牙话", in Simplified and Traditional characters
const SIMPLE = { 語: '语', 話: '话', 蘭: '兰', 臘: '腊', 羅: '罗', 馬: '马', 亞: '亚', 爾: '尔', 麥: '麦', 韓: '韩', 國: '国', 烏: '乌', 來: '来', 漢: '汉', 華: '华', 鮮: '鲜', 廣: '广', 東: '东', 粵: '粤', 義: '意', 臺: '台', 閩: '闽', 緬: '缅', 維: '维' };
export const TYPE = {
  en: 'Or type here',
  zh: '也可以在这里打字',
  es: 'O escriba aquí',
  fr: 'Ou écrivez ici',
  de: 'Oder hier tippen',
  it: 'O scriva qui',
  pt: 'Ou escreva aqui',
  nl: 'Of typ hier',
  sv: 'Eller skriv här',
  da: 'Eller skriv her',
  no: 'Eller skriv her',
  fi: 'Tai kirjoita tähän',
  pl: 'Lub napisz tutaj',
  cs: 'Nebo pište sem',
  ro: 'Sau scrieți aici',
  hu: 'Vagy írja ide',
  el: 'Ή γράψτε εδώ',
  tr: 'Ya da buraya yazın',
  ru: 'Или напишите здесь',
  uk: 'Або напишіть тут',
  ar: 'أو اكتب هنا',
  he: 'או הקלידו כאן',
  fa: 'یا اینجا بنویسید',
  hi: 'या यहाँ लिखें',
  th: 'หรือพิมพ์ที่นี่',
  vi: 'Hoặc gõ vào đây',
  id: 'Atau ketik di sini',
  ja: 'ここに入力もできます',
  ko: '또는 여기에 입력하세요',
};
export const simplify = (s) => String(s).replace(/./gu, (c) => SIMPLE[c] ?? c);
const ZH = new Map(LANGUAGES.flatMap((l) => [l.zh, ...(l.zhAlso ?? [])].flatMap((n) => [n, n.replace(/[语话]$/u, '文')]).map((n) => [n, l.code])));
export const ZH_NAMES = [...ZH.keys(), ...ZH_OTHERS].sort((a, b) => b.length - a.length).join('|');

/** The code of a language by its name in English or Chinese; '' for one that is known but not done. */
export function codeOf(name) {
  const n = simplify(String(name).trim().toLowerCase());
  return EN.get(n) ?? ZH.get(n) ?? '';
}

// Who comes from where, for "a guy from Brazil" and "一个法国人": the language most people there speak. Where that
// cannot be told (Switzerland, Belgium, Canada) the place is not here, and the interpreter asks which language.
const PLACES = {
  en: 'american britain british australia australian england 美国 英国 澳大利亚 澳洲 新西兰',
  zh: 'china 中国',
  es: 'spain spaniard mexico mexican argentina argentinian colombia colombian peru peruvian chile chilean cuba cuban venezuela venezuelan 西班牙 墨西哥 阿根廷 哥伦比亚 秘鲁 智利 古巴',
  fr: 'france frenchman frenchwoman 法国', de: 'germany austria austrian 德国 奥地利', it: 'italy 意大利', pt: 'portugal brazil 葡萄牙 巴西', nl: 'netherlands holland dutchman 荷兰',
  sv: 'sweden swede 瑞典', da: 'denmark dane 丹麦', no: 'norway 挪威', fi: 'finland 芬兰', pl: 'poland 波兰', cs: 'czechia 捷克', ro: 'romania 罗马尼亚', hu: 'hungary 匈牙利', el: 'greece 希腊',
  tr: 'turk 土耳其', ru: 'russia 俄罗斯 俄国', uk: 'ukraine 乌克兰', ar: 'egypt egyptian syria syrian iraq iraqi saudi moroccan jordanian lebanese 埃及 沙特 叙利亚 伊拉克 阿拉伯', he: 'israel israeli 以色列', fa: 'iran iranian 伊朗',
  th: 'thailand 泰国', vi: 'vietnam 越南', id: 'indonesia 印尼 印度尼西亚', ja: 'japan 日本', ko: 'korea 韩国',
};
const PLACE = new Map(Object.entries(PLACES).flatMap(([code, names]) => names.split(' ').map((n) => [n, code])));
const placed = (han) => [...PLACE.keys()].filter((n) => /[\u3400-\u9fff]/u.test(n) === han).sort((a, b) => b.length - a.length).join('|');
const NAMED = new RegExp(`\\b(?:${EN_NAMES}|${placed(false)})(?=s?\\b)|${ZH_NAMES}|${placed(true)}`, 'giu');
/** Every language and country that is named in a sentence: [{ name, code, from, to }], code '' for a language that is known but not done. */
export const languagesIn = (text) => [...simplify(text).matchAll(NAMED)].map((m) => ({ name: m[0], code: PLACE.get(m[0].toLowerCase()) ?? codeOf(m[0]), from: m.index, to: m.index + m[0].length }));
