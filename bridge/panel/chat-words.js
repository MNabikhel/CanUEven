// The words the chat's screen says by itself, in English and Chinese. Everything it answers comes from the
// computer. Traditional Chinese is made from the Chinese here with the page's own table (chat.js).
// The Chinese has not been read by a native speaker.
export const WORDS = {
  en: {
    field: 'Ask, or say what you want',
    need: 'What do you need?', setup: 'Ask about setting up', app: 'What app do you want?', different: 'What should be different?', change: 'What should change?',
    send: 'Send', stop: 'Stop', back: 'Take back', open: 'Open', earlier: 'Earlier', close: 'Close',
    thinking: 'Thinking...', stopped: 'Stopped.',
    conversation: 'This conversation', notSaved: 'CanUEven does not save this.', forget: 'Forget it now',
    lm: 'What is LM Studio?', leave: 'Does anything leave this computer?', company: 'This is a company computer',
    scan: 'Nothing happens after I scan',
    can: 'What can my glasses do?', mandarin: 'Only listen for Mandarin', pushups: 'Make me a push-up counter',
    keySaid: 'A key was pasted', key: 'That was a key. It was not sent or saved. Choose who it is from, then paste it there.',
    failed: 'That did not work. Nothing was changed.',
    unsure: 'That may not have been done. Check in the service before you try it again.',
    lost: 'CanUEven did not answer, so it is not known whether that was done. Look, before you try it again.',
    doIt: 'Do this', notThere: 'That is not on the screen just now.', inApp: 'In CanUEven:', done: 'Done.', notDone: 'Not done: {x}. ', wasNot: 'Not done: ',
    ringsAt: 'Rings at {x}.', listStays: 'Stays while this page is open.', listGone: 'That list is not in this page. A list is gone when its page is reloaded or closed.',
    timerGone: 'No timer is running in this page. It stops when its page is reloaded or closed.',
  },
  zh: {
    field: '提问，或者说出你想要的',
    need: '需要什么？', setup: '问问怎么设置', app: '想要什么应用？', different: '要改什么？', change: '想更改什么？',
    send: '发送', stop: '停止', back: '撤回', open: '打开', earlier: '更早的对话', close: '关闭',
    thinking: '正在思考……', stopped: '已停止。',
    conversation: '这段对话', notSaved: 'CanUEven 不保存这段对话。', forget: '立即忘掉',
    lm: 'LM Studio 是什么？', leave: '有内容会离开这台电脑吗？', company: '这是公司的电脑',
    scan: '扫描后没有反应',
    can: '我的眼镜能做什么？', mandarin: '只听普通话', pushups: '帮我做一个俯卧撑计数器',
    keySaid: '粘贴了一个密钥', key: '这是一个密钥，没有发送，也没有保存。请先选好是哪家的，再粘贴到那里。',
    failed: '没有成功，什么都没有改。',
    unsure: '可能没有做成。请先到那个服务里看一看，再重试。',
    lost: 'CanUEven 没有回应，所以不知道刚才是否做成了。请先看一看，再决定要不要重做。',
    doIt: '执行', notThere: '这个现在不在屏幕上。', inApp: '在 CanUEven 里：', done: '完成了。', notDone: '没有做：{x}。', wasNot: '没有做：',
    ringsAt: '{x} 响铃。', listStays: '页面打开时才会保留。', listGone: '这个页面里没有这个清单。页面刷新或关闭后，清单就没了。',
    timerGone: '这个页面里没有在计时。页面刷新或关闭后，计时就停了。',
  },
};
