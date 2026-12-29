// Every other screen app.html puts on the glasses (first.mjs has the first screen, listening, thinking, answer cards
// and short messages): not ready, errors, stopped, lost connection, new conversation, the answer's special states.
// app.html cannot be imported, so show(), problemText() and fit() are repeated here and its texts copied; the words of
// glasses/ are imported. Texts "from the computer" are copied from server.mjs, lib.mjs, providers.mjs and workiq.mjs.
import { newCard, cardScreen, wordsFor, oneLine, menuLabel } from '../../../glasses/card.js';
import { keys } from '../../../glasses/menu.js';
import { makeFirst, finished } from '../../../glasses/touch.js';
import { voiceWords, listenScreen, thinkShapes, listenShapes, fewLines, homePicture, shortPicture } from '../../../glasses/voice.js';
import { wordsIn } from '../../../glasses/language.js';
import { cut } from '../../../glasses/text.js';
import { ZH, FORMS } from '../../../glasses/phone.js';

const utf8 = new TextEncoder();
const fit = (s) => {
  if (utf8.encode(s).length <= 999) return s;
  let out = '', n = 0;
  for (const ch of s) { const b = utf8.encode(ch).length; if (n + b > 996) break; out += ch; n += b; }
  return `${out}...`;
};

const NO_AI_ZH = '还没有选择 AI。请打开“主页”，选择由谁来回答。';
const FETCH_AGAIN = 'close CanUEven, delete the folder node_modules inside the bridge folder, and start CanUEven again while connected to the internet (this takes a few minutes).';

// Why the computer is not ready (health.llm.error or health.stt.error): notReady() puts "Not ready: " before it.
const NOT_READY = {
  'no-computer': "Can't reach the computer.",
  'server-off': "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen, or open LM Studio and switch the server on in its Developer tab.",
  'server-starting': 'LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.',
  'no-model': 'LM Studio has no chat model yet. Home offers to download one; any chat model from LM Studio works too.',
  'model-coming': 'The computer is still downloading the AI. Timers, lists and counters work now.',
  'low-memory': 'This computer has too little memory to run a model itself. You can use ChatGPT or Claude with your own key: choose it in Settings.',
  'model-gone': 'LM Studio no longer has the model chosen in Settings (qwen2.5-vl-7b-instruct@q4_k_m). Choose another one in Settings.',
  'load-failed': 'LM Studio could not load the model. Choose a smaller one in CanUEven on the computer, or close some other programs. Then ask again.',
  'token-wrong': 'LM Studio did not accept the saved API token. Create a new one in LM Studio (Developer tab, Server Settings, Manage Tokens) and paste it in Settings, or switch Require Authentication off there.',
  'token-needed': 'LM Studio asks for an API token, because Require Authentication is switched on in it. Switch that off in LM Studio (Developer tab, Server Settings), or create a token there (Manage Tokens) and paste it in Settings.',
  'token-odd': 'That token has a character in it that no token has, often a quote mark from a chat or a document. Copy it again.',
  'remote-server': "Can't reach the model server at http://192.168.178.25:1234/v1. Check that it is running on that computer.",
  'cloud-offline': "Can't reach Anthropic. Check this PC's internet connection.",
  'cloud-key': 'OpenAI did not accept the API key. Check it in the settings.',
  'cloud-credit': 'The Anthropic account is out of credit. Add credit at Anthropic, or choose LM Studio in Settings. After adding credit, ask your question again.',
  'speech-getting': 'Getting the speech model ready (a one-time download of about 77 MB, 42% done). Typed questions already work.',
  'speech-blocked': 'The speech model (about 77 MB) is downloaded once from huggingface.co, and that did not work: the download was refused (a company network may block it). Connect to the internet, and CanUEven tries again in a few minutes or when you ask a spoken question. On a company computer, ask IT whether huggingface.co is allowed. Typed questions on Try it still work.',
  'speech-part-missing': `The speech-to-text part of CanUEven is missing; its download may have been blocked when CanUEven was set up. Typed questions on Try it still work. To fetch it again: ${FETCH_AGAIN} On a company computer, ask IT if it is blocked again.`,
  'speech-intel-node': `Spoken questions can't be turned into text yet: this Mac has Apple silicon, but the Node.js that runs CanUEven is one for Intel chips. Typed questions on Try it still work. To put it right: install the LTS version of Node.js from https://nodejs.org, then ${FETCH_AGAIN} If this message comes back: in Finder, select Terminal (Applications, Utilities), press Command-I, untick "Open using Rosetta" and start CanUEven again.`,
  'speech-server': "Can't reach the speech-to-text server at http://192.168.178.25:8000/v1/audio/transcriptions.",
};
const WORK_IQ_PLAIN = 'Work IQ is on, and this connection is not encrypted. In CanUEven on the computer, open Home and scan the code again.';
const LOADING = 'The model is loading. You can ask already; the first answer takes longer.';
const NOTHING_RECORDED = { en: 'Nothing was recorded.', zh: '没有录音。' };

// What a question can end in (turn() of app.html puts "Tap to try again." under it when it was spoken).
const ERRORS = {
  'code-old': "This code is old. Scan the one on CanUEven's Home screen.",
  'too-slow': 'The computer took too long to answer. It may still be loading the model.',
  'lost': "Can't reach the computer. It may have been done: look before you say it again.",
  'http-500': 'Something went wrong on the computer (500). Try again.',
  'model-slow': 'The model took too long to answer.',
  'server-starting': 'LM Studio is starting its server on the computer. This can take a minute. Ask again in a moment.',
  'settings-changed': { en: 'The settings were just changed. Ask again.', zh: '设置刚刚改了，请再问一次。' },
  'too-long-question': 'That is too much for the model to read at once. Ask something shorter, or give the model a longer context length in LM Studio.',
  'recording-long': 'That recording is longer than 30 seconds. Ask a shorter question.',
  'declined': 'Claude declined to answer that.',
  'broke-off': 'The model server stopped in the middle of its reply: Trying to keep the first 9214 tokens when context the overflows. However, the model is loaded with context length of only 4096 tokens, which is not enough. Try to load the model with a larger context length, or provide a shorter input.',
  'server-400': 'The model server answered 400: Error rendering prompt with jinja template: "Conversation roles must alternate user/assistant/user/assistant/...". This is usually an issue with the model\'s prompt template. If you are using a popular model, you can try to search the model under lmstudio-community.',
  'busy': 'Anthropic is busy right now. Try again in a minute.',
  'speech-exit': 'The speech-to-text command failed (exit code 1).',
  'speech-blocked': NOT_READY['speech-blocked'],
  'speech-part-missing': NOT_READY['speech-part-missing'],
  'speech-intel-node': NOT_READY['speech-intel-node'],
  'others-speech': { en: `What others say is heard only by the speech recognition built into CanUEven, not by your speech program. The built-in one is not ready. ${NOT_READY['speech-getting']}`, zh: `别人说的话只用 CanUEven 内置的语音识别，不会交给你的语音程序。内置的还没有准备好。${NOT_READY['speech-getting']}` },
  'workiq-licence': "Work IQ's licence terms have not been accepted on this computer. Read Microsoft's terms for Work IQ at https://github.com/microsoft/work-iq and decide whether you accept them (on a company computer: ask IT). If you do, open Settings on the computer and press \"I accept Microsoft's terms\" under Work IQ.",
  'workiq-server': 'LM Studio could not use the server "workiq" from its mcp.json. Check that Work IQ is listed there under that name, is switched on, and is signed in. LM Studio said: Failed to connect to MCP server: the process exited before the handshake was complete (code 1).',
  'workiq-allow': 'LM Studio did not let CanUEven use Work IQ. In LM Studio\'s Server Settings, switch on "Require Authentication" and "Allow calling servers from mcp.json", and use an API token that is allowed to use them.',
  'workiq-wrote-out': 'The model tried to use Work IQ but wrote the request out as text instead of making it. Choose another model in Settings: this one does not handle tools well.',
};

// Replies that are no card: said by the computer in the question's language (server.mjs, answers to ask-*).
const REPLIES = {
  'no-answer-yet-said': { en: 'There is no answer yet.', zh: '还没有回答。', talk: true },
  'say-again-reply': { en: 'Sorry. Please say it again.', zh: '好的，请再说一遍。', talk: true },
  'not-an-answer': { en: 'Only an answer from the AI can be changed like that. Nothing was changed.', zh: '只有 AI 的回答才能这样改。没有做任何更改。', talk: true },
  'new-said': { en: 'New conversation.', zh: '新的对话。', talk: true },
  'building-app': { en: 'Building it now. In a few minutes it will be under Apps in CanUEven on the computer.', zh: '好的，正在制作。几分钟后，在电脑上的 CanUEven 里打开“应用”就能用。' },
  'refused-encryption': { en: 'Work IQ is on, so this computer only answers over an encrypted connection. In CanUEven on the computer, open Home and scan the code again.', retry: true },
  'conversation-gone': { en: 'That conversation has been forgotten. Ask the question again.', retry: true },
};

const Q = { en: 'Why is the sky blue?', zh: '天空为什么是蓝色的？' };
const LONG_Q = { en: 'Can you explain to me why the sky looks blue during the day but turns orange and red when the sun goes down in the evening?', zh: '你能给我解释一下为什么白天的天空看起来是蓝色的，可是到了傍晚太阳下山的时候又变成橙色和红色的吗？' };
const A = { en: 'Sunlight is scattered by the air, and blue light is scattered most.', zh: '阳光被空气散射，蓝光散射得最多。' };
const LONG = { en: 'Sunlight is made of every colour. As it passes through the air it hits tiny molecules that scatter short wavelengths far more than long ones, so blue light bounces all over the sky while red and yellow mostly pass straight through to you. At sunset the light has a longer path, the blue is scattered away before it arrives, and what is left looks orange and red. '.repeat(2), zh: '阳光由各种颜色组成。穿过空气时，它碰到很小的分子，短波长的光比长波长的光散射得多得多，所以蓝光在整个天空中弹来弹去，而红光和黄光大多直接照到你这里。日落时光走的路更长，蓝光在到达之前就散掉了，剩下的看起来是橙色和红色。'.repeat(3) };

export default async function ({ add }) {
  for (const lang of ['en', 'zh']) {
    const inOwn = wordsIn(lang, ZH, FORMS), w = wordsFor(lang), voice = voiceWords(lang);
    const twoLines = (t) => t.replace(/\. |。/, (dot) => `${dot.trim()}\n`);
    const problemText = (m) => `${inOwn(m).replace(/ Try again\.$|(?:请|請)再(?:试|試)一次。$/, '')}\n${/It may have been done/.test(m) ? w.talk : w.retry}`;
    // show(): a message. last: there is an answer to go back to, which the bottom line says
    const show = (id, content, { top = '', bottom = '', last = false, note = '' } = {}) => add(id, lang, { card: { top, main: fit(content), tip: '', bottom: bottom || (last ? voice.answer : '') } }, note);
    const notReady = (why) => inOwn(`Not ready: ${why}`);

    // ---- start and not ready
    show('starting-app', `CanUEven\n${voice.starting}`, { note: 'the first page, before anything is known' });
    for (const [id, why] of Object.entries(NOT_READY)) show(`notready-${id}`, notReady(why));
    show('notready-nothing-chosen', lang === 'zh' ? NO_AI_ZH : inOwn('Not ready: No AI is chosen yet. Open Home and choose where the answers come from.'));
    show('notready-workiq-plain', inOwn(WORK_IQ_PLAIN));
    show('notready-loading', inOwn(LOADING), { note: 'also the first screen while the model loads' });
    show('notready-with-answer', notReady(NOT_READY['server-off']), { last: true, note: 'double tap back from an answer while not ready' });
    for (const id of ['no-computer', 'server-off', 'token-needed']) show(`nothing-recorded-${id}`, `${notReady(NOT_READY[id])}\n${NOTHING_RECORDED[lang]}`, { last: id === 'no-computer', note: 'a tap while nothing can answer' });

    // ---- errors after a question
    for (const [id, m] of Object.entries(ERRORS)) show(`error-${id}`, problemText(typeof m === 'string' ? m : m[lang]), { note: 'spoken question' });
    show('error-typed-lost', inOwn(ERRORS.lost), { note: 'typed question: no retry line' });
    show('error-with-answer', problemText(ERRORS['too-slow']), { last: true });
    show('error-change-failed', inOwn(ERRORS['model-slow']), { bottom: w.problem, note: '"Shorter" and the like failed' });
    show('error-change-declined', inOwn('Claude declined to do that. The answer stays as it was.'), { bottom: w.problem });
    show('error-change-settings', inOwn(lang === 'zh' ? '设置刚刚改了，请再问一次。' : 'The settings were just changed. Ask again.'), { bottom: w.problem });

    // ---- stopped, the microphone, the glasses
    show('stopped', w.stoppedAll, { top: oneLine(LONG_Q[lang]) });
    show('stopped-with-answer', w.stoppedAll, { top: oneLine(Q[lang]), last: true });
    show('recording-stopped', voice.stopped);
    show('recording-stopped-with-answer', voice.stopped, { last: true });
    show('mic-did-not-start', twoLines(inOwn("The microphone didn't start. Check the microphone permission in the Even app, then tap to try again.")));
    show('not-worn', twoLines(inOwn('The glasses are not being worn. Tap once more to talk anyway.')));
    add('not-worn-over-tool', lang, { text: twoLines(inOwn('The glasses are not being worn. Tap once more to talk anyway.')), full: true });
    add('menu-not-this', lang, { text: w.notThis, full: true }, 'menu used over an app or tool');
    if (lang === 'en') show('simulator-closed', 'Closed with a double tap.\nOn real glasses the app would close here.\nTap to open it again.', { note: 'simulator only; app.html never translates it' });

    // ---- conversation
    show('new-conversation', w.fresh, { note: 'from the menu' });
    show('conversation-forgotten-menu', w.gone);
    show('conversation-forgotten-menu-with-answer', w.gone, { last: true });
    for (const [id, r] of Object.entries(REPLIES)) {
      const said = r[lang] ?? r.en;
      show(`reply-${id}`, r.talk ? `${said}\n${w.talk}` : r.retry ? `${said}\n${w.retry}` : said, { last: !r.talk && !r.retry });
    }

    // ---- "That's not what I said", holding, a sentence from Help
    const listening = (id, { main, tip = '', hint = '', bottom, note }) => add(id, lang, { voice: { shapes: listenShapes(voice.listening), main: main ?? hint, tip, bottom } }, note);
    listening('say-it-again', { hint: w.again.split('\n')[0], bottom: keys(lang, 'send', 'cancel'), note: "That's not what I said" });
    listening('listening-hold', { bottom: keys(lang, 'letGo', 'cancel') });
    listening('listening-pause-sends', { bottom: keys(lang, 'pause', 'cancel') });
    const say = lang === 'zh' ? '给我做一个……的应用' : 'Make me an app that ...';
    const like = lang === 'zh' ? '例如：记录俯卧撑次数' : 'like: counts my push-ups';
    listening('finish-sentence', { main: cut(say), tip: like, bottom: keys(lang, 'send', 'cancel'), note: 'a sentence from Help' });
    listening('finish-sentence-heard', { main: fewLines(finished(say, lang === 'zh' ? '记录我每天喝了多少杯水' : 'counts how many glasses of water I drink every day'), { end: true }), bottom: keys(lang, 'send', 'cancel') });
    const first = makeFirst({ load: async () => '' });
    await first.start();
    listening('first-question-listening', { hint: first.listening(0, lang).split('\n').slice(1).join('\n'), bottom: keys(lang, 'send', 'cancel'), note: 'very first question' });

    // ---- the same in words, where the glasses take no pictures
    const words = (id, main, bottom, extra = {}) => show(id, main, { bottom, ...extra });
    words('words-home-first', first.ready(voice.ready[0], lang), '', { note: 'first screen in words, first ever' });
    const timer = lang === 'zh' ? '计时器 意面 4:12' : 'Timer: pasta 4:12';
    const again = makeFirst({ load: async () => JSON.stringify({ asked: true, tips: {} }) });
    await again.start();
    words('words-home', `${timer}\n\n${again.ready(voice.ready[2], lang)}`, keys(lang, 'apps', 'answer'), { note: 'first screen in words with a timer' });
    words('words-listening', `${voice.hear}\n${voice.tapSend}\n\n${listenScreen(lang, LONG_Q[lang]).main}`, voice.cancel);
    words('words-say-again', `${voice.hear}\n${w.again}`, voice.cancel);
    words('words-thinking', w.thinking, voice.stop, { top: oneLine(LONG_Q[lang]) });
    add('words-too-short', lang, { card: { top: '', main: `${voice.short}${lang === 'en' ? '.' : '。'}\n${w.retry}`, tip: '', bottom: '' } });
    add('words-no-answer', lang, { card: { top: '', main: `${voice.noAnswer}${lang === 'en' ? '.' : '。'}\n${w.talk}`, tip: '', bottom: '' } });
    add('nothing-heard-twice', lang, { picture: shortPicture({ lang, which: 'nothing', hint: (first.silent(lang), first.silent(lang)), words: '' }) }, 'second silence in a row');
    add('home-timer-no-answer', lang, { picture: homePicture({ lang, time: '10:59', notes: [{ text: timer, opens: true }], words: '' }) }, 'first screen with a running timer and no last answer');

    // ---- the answer's special states
    const card = (id, over, opts = {}, note = '') => add(id, lang, { card: cardScreen(newCard(Q[lang], { lang, writing: false, turn: 't', ...over }), opts) }, note);
    card('card-stopped', { parts: [A[lang]], note: w.stopped });
    card('card-cut-off', { parts: [LONG[lang]], at: 9, turn: '', note: w.cut });
    card('card-forgotten', { parts: [A[lang]], turn: '' }, {}, 'can no longer be changed');
    card('card-over-tool', { parts: [A[lang]] }, { back: true });
    card('card-over-tool-pages', { parts: [LONG[lang]] }, { back: true });
    card('card-no-more', { parts: [A[lang]], note: lang === 'zh' ? '没有更多了。' : 'That is all.', ended: true });
    card('card-change-nothing', { parts: [A[lang]], note: lang === 'zh' ? '模型没能说得更简单。' : 'The model could not put it more simply.' });
    card('card-change-nothing-crowded', { parts: [LONG[lang]], at: 9, mark: lang === 'zh' ? '（未使用 Work IQ）' : '(not from Work IQ)', note: lang === 'zh' ? '模型没能用中文说。' : 'The model could not say it in Mandarin.' }, {}, 'pages + Work IQ line + remark');
    card('card-chosen-while-writing', { fresh: A[lang], writing: true, note: menuLabel(lang, 'shorter') });
    card('card-more-coming', { parts: [LONG[lang]], at: 9, writing: true, note: w.thinking });
    card('card-writing-source-open', { fresh: A[lang], writing: true, mark: w.source }, { wait: voice.still.replace('{s}', 12) });
    const thought = lang === 'zh' ? '用户问天空为什么是蓝色的。我应该用简单的话解释瑞利散射：波长越短的光散射越强，所以蓝光从各个方向进入眼睛。还要不要提到日落？用户没有问，可以只说一句。' : '...the user asks why the sky is blue. I should explain Rayleigh scattering in simple words: the shorter the wavelength the stronger the scattering, so blue light reaches the eye from every direction. Should I mention sunsets? They did not ask, so one sentence at most.';
    add('thinking-shown', lang, { voice: { shapes: thinkShapes(voice.thinking, 3), main: fewLines(thought, { end: true }), bottom: voice.stop } }, '"show thinking" on');
    card('words-thinking-shown', { writing: true, thinking: thought }, {}, '"show thinking" on, no pictures');
  }
}
