// The first screen, "Listening", "Thinking", the short messages and the answers, the way app.html builds them.
import { homePicture, firstPicture, shortPicture, listenScreen, startScreen, thinkScreen, pairPicture, voiceWords } from '../../../glasses/voice.js';
import { newCard, cardScreen, shortText } from '../../../glasses/card.js';

const T = { en: { q: 'Why is the sky blue?', a: 'Sunlight is scattered by the air, and blue light is scattered most.' }, zh: { q: '天空为什么是蓝色的？', a: '阳光被空气散射，蓝光散射得最多。' } };
const LONG = { en: 'Sunlight is made of every colour. As it passes through the air it hits tiny molecules that scatter short wavelengths far more than long ones, so blue light bounces all over the sky while red and yellow mostly pass straight through to you. At sunset the light has a longer path, the blue is scattered away before it arrives, and what is left looks orange and red. The same effect explains why far mountains look bluish. '.repeat(2), zh: '阳光由各种颜色组成。穿过空气时，它碰到很小的分子，短波长的光比长波长的光散射得多得多，所以蓝光在整个天空中弹来弹去，而红光和黄光大多直接照到你这里。日落时光走的路更长，蓝光在到达之前就散掉了，剩下的看起来是橙色和红色。'.repeat(3) };

export default async function ({ add }) {
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const [id, which, does, hint] of [['no-connection', 'noConnection', 'again', ''], ['connected', 'connected', 'ask', voiceWords(lang).unanswered], ['ai-ready', 'aiReady', 'ask', '']]) {
    add(id, lang, { picture: shortPicture({ lang, which, hint, by: [does, 'close'], words: '' }) }); add(`${id}-card`, lang, { picture: shortPicture({ lang, which, hint, by: [does, 'answer', 'close'], words: '' }) }, 'with a last answer');
    add(`${id}-words`, lang, { card: { top: '', main: shortText(lang, which), tip: '', bottom: voiceWords(lang).answer } }, 'where no pictures');
  }
  for (const lang of ['en', 'zh']) {
    const notes = [{ text: lang === 'zh' ? '计时器 意面 4:12' : 'Timer: pasta 4:12', opens: true }, { text: lang === 'zh' ? '购物清单：还剩 3 项' : 'Shopping list: 3 left', opens: false }];
    const home = homePicture({ lang, time: '10:59', notes: [], words: '' });
    add('home', lang, { picture: home }, 'first screen');
    add('home-notes', lang, { picture: homePicture({ lang, time: lang === 'zh' ? '下午10:59' : '10:59 PM', notes, answer: true, words: '' }) }, 'first screen with two lines');
    add('home-cloud-long', lang, { picture: homePicture({ lang, kind: 2, time: lang === 'zh' ? '下午12:59' : '12:59 PM', notes: [{ text: 'Time Plan: write the quarterly report and send it to the whole team before lunch, 25 min left', opens: true }], words: '' }) });
    add('first-ever', lang, { picture: firstPicture({ lang, words: '' }) });
    add('nothing-heard', lang, { picture: shortPicture({ lang, which: 'nothing', words: '' }) });
    add('no-answer-yet', lang, { picture: shortPicture({ lang, which: 'noAnswer', words: '' }) });
    add('too-short', lang, { picture: shortPicture({ lang, which: 'short', hint: lang === 'zh' ? '按住镜腿，说完再放开。' : 'Hold the temple, speak, and let go when you have finished.', words: '' }) });
    add('nothing-words', lang, { text: shortText(lang, 'nothing'), full: false }, 'where no pictures');
    add('listening', lang, { voice: listenScreen(lang, T[lang].q, 'send', 'cancel') });
    add('listening-long', lang, { voice: listenScreen(lang, LONG[lang], 'pause', 'cancel') });
    add('starting', lang, { voice: startScreen(lang, '', 'send', 'cancel') });
    add('thinking', lang, { voice: thinkScreen(lang, T[lang].q, 1, 'thinking', 'stop', 'cancel') });
    add('translating', lang, { voice: thinkScreen(lang, T[lang].q, 2, 'translating', 'stop') });
    add('pair', lang, { picture: pairPicture({ lang, names: lang === 'zh' ? '中文 ↔ 西班牙语' : 'English ↔ Spanish', large: lang === 'zh' ? '轻点，说一句话' : 'Tap and let one of you speak', lines: lang === 'zh' ? ['对方看手机，你看眼镜。', '说完一句就停。'] : ['Theirs comes here, yours on the phone.', 'One person at a time.'], words: '' }) });
    const card = (over) => newCard(T[lang].q, { lang, writing: false, ...over });
    add('answer-short', lang, { card: cardScreen(card({ parts: [T[lang].a], turn: 't' })) });
    add('answer-long', lang, { card: cardScreen(card({ parts: [LONG[lang]], turn: 't' })) });
    add('answer-last-page', lang, { card: cardScreen(card({ parts: [LONG[lang]], turn: 't', at: 9 })) });
    add('answer-writing', lang, { card: cardScreen(card({ fresh: T[lang].a, writing: true })) });
    add('answer-workiq', lang, { card: cardScreen(card({ parts: [T[lang].a], mark: lang === 'zh' ? '（未使用 Work IQ）' : '(not from Work IQ)', turn: 't' })) });
    add('answer-tip', lang, { card: cardScreen(card({ parts: [T[lang].a], tip: lang === 'zh' ? '可以说：短一点' : 'You can also say: shorter', turn: 't' })) });
    add('answer-long-question', lang, { card: cardScreen(newCard(LONG[lang].slice(0, 200), { lang, writing: false, parts: [T[lang].a], turn: 't' })) });
    add('before-first-word', lang, { card: cardScreen(card({ writing: true }), { wait: lang === 'zh' ? '还在想，12 秒' : 'Still thinking, 12 s' }) });
  }
}
