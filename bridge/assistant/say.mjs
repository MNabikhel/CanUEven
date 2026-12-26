// What the assistant itself says, for someone who is not a developer. Traditional characters: ctx.script.
import { OFF } from '../features/off.mjs';
export const SAY = {
  en: {
    none: (x) => `Not found: ${x}. Nothing was changed there.`, over: 'It would not do that. Nothing was changed there.', late: (n) => `${n} did not answer.`,
    failed: (n) => `${n}: that did not work.`, notSaved: (n) => `${n}: not saved, so nothing was changed there. The computer could not write the file (the disk may be full). Then say that part again, and only that part.`, notBack: 'Not all of it was taken back: the computer could not save. Say "undo that" again in a moment, or open the app to check.', unclear: 'I could not work that out. Say one thing at a time.\nNothing was changed.',
    left: (x) => `Not done: ${x}.`, howLong: (x) => (x ? `How long for the ${x}?` : 'How long for the timer?'), when: 'When? Say, for example: remind me at three to call home.', takenBack: 'You took something back, so nothing was done. Say it again the way you want it.', saidDont: 'You said don\'t. Nothing was done.', silent: 'The AI did not answer, so nothing was done. Say it again.',
    already: 'Already done:', from: (n) => `From ${n}`, cloud: (p) => `${p} would have to read this to answer. Allow it on the computer, under Connectors.`,
    sealed: 'What is connected is shown only over an encrypted connection. On the computer, open Home and scan the code for "From anywhere".', off: OFF.en,
    notOpened: (n) => `${n} was not opened: the display holds one thing at a time. Ask for it again.`, foundNone: (n) => `${n} found nothing.`, noReads: (n) => `Everything that could answer that is switched off for ${n}.`, unsure: (n) => `I could not work out what to ask ${n}. Say it another way.`,
    undone: 'Taken back.', tooLate: 'That can not be taken back any more. Open the app to check.', partBack: 'The timer or list is taken back. The app can not be taken back any more.', nothing: 'Nothing to take back.',
    tap: 'This waits for your tap.', cannotYet: (what, n) => `It does not know "${what}" yet. Nothing was changed.\nTo teach it, say: change ${n} so that it hears "${what}".`, which: (l) => `Which one: ${l}? Say its name too. Nothing was changed there.`, newer: (n) => `${n} has changed since. Say it again.`, tooSlow: (n, part) => `${n} took too long. Say this part again: ${part}`, slow: () => 'That took too long. Nothing was changed. Say it again.', phone: 'Open CanUEven on your phone for this.', everywhere: (x) => `Nothing about ${x} was found.`, nogap: 'Say it with the length, like "ten minutes".', found: 'found',
  },
  zh: {
    none: (x) => `没有找到：${x}。那里什么都没有改。`, over: '没有做成。那里什么都没有改。', late: (n) => `${n}没有回应。`,
    failed: (n) => `${n}：没有成功。`, notSaved: (n) => `${n}：没有保存，那里什么都没有改。电脑写不进这个文件（磁盘可能已满）。处理好后，只要再说这一部分就行。`, notBack: '没有全部撤回：电脑无法保存。请稍后再说一次“撤回”，或打开应用看看。', unclear: '没听明白。请一次说一件事。\n什么都没有改。',
    left: (x) => `没有做：${x}。`, howLong: (x) => (x ? `${x}要计时多久？` : '要计时多久？'), when: '什么时候？例如：三点提醒我打电话回家。', takenBack: '你中途改了口，所以什么都没有做。请直接说你要的。', saidDont: '你说了不要。什么都没有做。', silent: 'AI 没有回答，什么都没有做。请再说一次。',
    already: '已经做过了：', from: (n) => `来自${n}`, cloud: (p) => `要回答这个，${p} 需要读取这些内容。请在电脑上的“连接”里允许。`,
    sealed: '你连接的内容只在加密连接下显示。请在电脑上打开“主页”，扫描“在任何地方”的二维码。', off: OFF.zh,
    notOpened: (n) => `没有打开${n}：屏幕上一次只能显示一样。请再说一次。`, foundNone: (n) => `${n} 没有找到内容。`, noReads: (n) => `${n} 里能回答这个问题的功能都已关闭。`, unsure: (n) => `我不确定要向 ${n} 查什么。请换个说法。`,
    undone: '已撤回。', tooLate: '已经不能撤回了。请打开应用看看。', partBack: '计时器或清单已撤回。应用里的改动不能再撤回了。', nothing: '没有可以撤回的。',
    tap: '等你轻点确认。', cannotYet: (what, n) => `它还不懂“${what}”。什么都没有改。\n要教它，请说：修改${n}，让它听懂“${what}”。`, which: (l) => `是哪一个：${l}？请把名字也说出来。那里什么都没有改。`, newer: (n) => `${n}之后又有改动，请再说一次。`, tooSlow: (n, part) => `“${n}”花的时间太长。请再说一次这部分：${part}`, slow: () => '花的时间太长了，没有做任何更改。请再说一次。', phone: '请在手机上打开 CanUEven 来做这个。', everywhere: (x) => `没有找到关于${x}的内容。`, nogap: '请说出时间长短，例如“十分钟”。', found: '找到',
  },
};
export const words = (ctx) => (ctx.zh ? SAY.zh : SAY.en);
