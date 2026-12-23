// Every control of the computer's page: the place the chat opens and marks for it (panel/chat-places.js; its
// selector is in panel/chat-page.js), the everyday words it is asked for with, and one line of what it does.
// controls: '#id', 'name=' for a group of radios, 'go=' for a button that opens a screen, 'summary:' for a closed
// line, 'text:' for a button without an id (test/chat-map.test.mjs reads panel.html for one that is missing).
const at = (place, controls, en, zh, does) => ({ place, controls: controls.split(' ').filter(Boolean), en: en.split(';'), zh: zh.split(';'), does });

export const MAP = [
  at('go.home', 'go=home', 'home screen;home page;front page;main page;start page', '主页;首页;主屏幕', 'Opens Home'),
  at('go.try', 'go=try', 'try it;try without glasses;test it here', '试一试;试用;不用眼镜试', 'Opens Try it'),
  at('go.apps', 'go=apps', 'apps screen;apps page;apps tab', '应用页面;应用页', 'Opens Apps'),
  at('go.things', 'go=things #go-things', 'my things;my stuff;what i gave it', '我的内容;我的东西', 'Opens My things'),
  at('go.connectors', 'go=connectors', 'connectors;connections page;connections screen', '连接页面;连接页', 'Opens Connectors'),
  at('go.settings', 'go=settings', 'settings;preferences;options', '设置;选项', 'Opens Settings'),
  at('menu.open', '#menu-open', 'open menu;menu button;where is the menu', '菜单按钮;打开菜单', 'Opens the menu in a narrow window'),
  at('privacy', '#privacy-short', 'privacy;where questions go;do not want it to hear me;don\'t want it to hear me;do not want it to listen;don\'t want it to listen;stop listening;is it listening;who sees what i say;is it private', '隐私;问题发到哪;不想让它听;别听我;它在听吗;谁能看到我说的', 'Says where questions and sound go'),
  at('page.language', '#menu-zh #menu-en', 'page in english;page in chinese;page language;switch to english', '页面语言;页面用中文;页面用英文', 'Shows this page in English or Chinese'),
  at('home.choose', '', 'which ai to use;set up the ai', '选择用哪个ai', 'The first choice of where answers come from'),
  at('home.lm-get', '#lm-get', 'download lm studio;get lm studio;install lm studio', '下载 LM Studio;安装 LM Studio', 'Downloads LM Studio'),
  at('home.key', '#home-key', 'paste key home;key on home screen;first key', '主页 密钥', 'Field for a Claude or ChatGPT key on Home'),
  at('home.key-ok', '#home-key-ok', 'tick key warning home', '主页 密钥 勾选', 'The tick under the key on Home'),
  at('home.key-use', '#home-key-use', 'key button on home', '主页 用密钥 按钮', 'Starts using the key pasted on Home'),
  at('home.use-cloud', '#use-cloud', 'more choices in settings;more ai choices', '更多选择', 'More choices of AI in Settings'),
  at('home.start-lm', '#start-lm', 'start server button;server is off', '服务器没开', 'Starts LM Studio\'s server'),
  at('home.get-model', '#get-model', 'download model;get a model;no model', '下载模型;没有模型', 'Downloads a model'),
  at('home.get-smaller', '#get-smaller', 'smaller model;lighter model;model too big', '小一点的模型;模型太大', 'Downloads a smaller model'),
  at('home.open-settings', 'go=settings:fix-settings', 'fix in settings', '到设置里修复', 'Opens Settings to put something right'),
  at('home.cannot', 'go=try:cannot', 'try while phone cannot connect', '手机连不上先试', 'Try it while the phone has no way in'),
  at('home.cannot-settings', '#cannot-settings', 'settings for phone address', '手机地址设置', 'Settings, when the phone has no way in'),
  at('home.model', '', 'model problem', '模型问题', 'The button that puts the model right'),
  at('home.connect', '#way', 'qr code;scan the code;connect my phone;pair my phone;link my glasses', '二维码;扫码;连接手机;连眼镜', 'The code the phone scans'),
  at('home.way', '', 'how the phone reaches;use vpn;use tailscale;which network for phone', '手机怎么连过来;用 VPN', 'How the phone reaches this computer'),
  at('home.connect-help', 'summary:#no-connect', 'phone does not connect;phone won\'t connect;cannot scan;no scan qr button', '手机连不上;扫不了码;没有扫码按钮', 'Help when the phone does not connect'),
  at('home.trouble', '', 'is it working;what is wrong;not working', '能不能用;哪里坏了', 'What is wrong now'),
  at('home.build', '#home-want #home-build-go', 'app i want on home;build from home', '主页 做应用', 'Wish for an app, on Home'),
  at('home.running', 'summary:#running', 'what is running;everything works', '运行状态;一切正常', 'What is running'),
  at('home.show-code', '#works-code text:show-code', 'show the code;show the phone code', '显示二维码', 'Shows the code for the phone'),
  at('home.sayings', '', 'what can i say;sentences to say;say to the glasses', '对眼镜说;能说什么', 'Sentences to say'),
  at('try.ask', '#q #ask', 'type a question;ask a question here;ask in writing', '打字提问;在这里提问', 'Ask a question without glasses'),
  at('try.touch', '#t-tap #t-up #t-down #t-close', 'touchpad;swipe;double tap buttons', '触控板;滑动;双击', 'The touchpad\'s buttons'),
  at('try.more', 'summary:#more-to-say', 'more to say;more sentences;more examples', '更多能说的;更多例子', 'More sentences to try'),
  at('try.home', 'go=home:try-home', 'back to home from try', '回主页', 'Opens Home from Try it'),
  at('glasses.virtual', '#sim summary:Try-it-by-voice', 'simulator;virtual glasses;try it by voice', '模拟器;虚拟眼镜;用声音试', 'Opens Even\'s simulator'),
  at('apps.list', '', 'apps;games;put away;bring back apps;push up', '应用;游戏;收起', 'Your apps'),
  at('apps.build', '#app-want #app-build-glasses', 'build an app;make an app;new app;create a game', '做一个应用;新应用;做个游戏', 'Says what app to build'),
  at('apps.building', '', 'app being built;how far is my app', '应用做到哪了', 'The app being made'),
  at('apps.open', '', 'the open app', '打开着的应用', 'The app that runs'),
  at('apps.better', '', 'better apps', '更好的应用', 'Where apps are built'),
  at('apps.player-close', '#player-close', 'close the game;close this app;exit the game', '关闭游戏;退出应用', 'Closes the app on this computer'),
  at('apps.change', '#app-change #app-change-go', 'change the game;change something in the app', '改一下游戏;改应用', 'Says what to change in an app'),
  at('apps.undo', '#player-undo', 'undo the last change;app was better before', '撤销上次修改', 'Takes back the last change to an app'),
  at('apps.fix', '#player-fix', 'fix the game;game is broken;app is broken', '修复游戏;应用坏了', 'Asks the AI to fix an app'),
  at('apps.ideas', '', 'app ideas;what could i build', '应用点子;能做什么应用', 'Ideas for apps'),
  at('apps.build-start', '#build-start', 'start server to build', '启动服务器来做应用', 'Starts the server for building'),
  at('apps.build-get', '#build-get', 'get lm studio to build', '为做应用下载 LM Studio', 'Gets LM Studio for building'),
  at('apps.build-cloud', '#build-use-cloud', 'use claude to build;use chatgpt to build', '用 Claude 做应用', 'Builds apps with a cloud service'),
  at('apps.build-choose', '#build-choose', 'which ai builds;builder model;who builds the apps', '谁来做应用;做应用的模型', 'Chooses the AI that builds apps'),
  at('apps.builder', 'name=build #build-save', 'apps built locally or cloud;where apps are built', '应用在哪里做', 'The choice of who builds'),
  at('apps.builder-key', '#build-key', 'key for building apps', '做应用的密钥', 'Key for the builder'),
  at('apps.builder-ok', '#build-ok', 'tick for building apps', '做应用的勾选', 'The tick for a cloud builder'),
  at('apps.builder-model', '#build-model #build-model-name summary:More', 'model that builds;builder\'s model name', '做应用用哪个模型', 'The builder\'s model'),
  at('apps.builder-other', '#build-other', 'other builder price', '其他做应用的价格', 'The other service for building'),
  at('apps.for-computer', '#app-build', 'app for this computer;game for my computer instead', '给电脑做应用;电脑游戏', 'Builds for this computer instead'),
  at('apps.show-all', '#came-all', 'show all the apps;more apps', '全部应用;更多应用', 'Shows all apps that came with it'),
  at('apps.bring-back', 'text:own-back', 'bring back the ones i put away;get my removed app back', '找回收起的应用', 'Brings back apps put away'),
  at('apps.computer-games', 'summary:#page-apps', 'games for this computer;apps for this computer', '电脑上的游戏', 'Games and apps for this computer'),
  at('apps.back', '#app-back', 'back to the apps;leave this app', '返回应用列表', 'Back to all apps'),
  at('things.notes', '#kept-list', 'notes;note;saved notes;my notes;keeping notes;my number;what you remember about me', '笔记;记事;我的记录;记下的', 'Things it was asked to remember'),
  at('things.notes-on', '#kept-on', 'turn notes on or off;stop keeping notes;stop remembering', '开关记事;别记了', 'The tick that switches Notes on'),
  at('things.notes-add', '#kept-new #kept-add', 'write a note;add a note;remember this;remember my', '写一条笔记;添加记事', 'Writes something to keep'),
  at('things.notes-find', '#kept-find', 'search my notes;find a note', '搜索笔记;找笔记', 'Searches the notes'),
  at('things.notes-safe', '#kept-encrypted', 'notes encrypted;notes safe connection', '记事 加密', 'Notes only over an encrypted connection'),
  at('things.cards', '#cards-title #cards-text', 'flash cards;flashcards;cards;words to practise', '卡片;单词卡', 'Flash cards'),
  at('things.talks', '#talks', 'talks;saved talks;past conversations;chat history', '对话记录;聊天记录', 'Saved talks'),
  at('things.papers', '#papers-name', 'papers;paper;my documents;lease', '文件;文档', 'Papers you gave it'),
  at('hearing.words', '#words', 'teach a word;teach word;learn word;learn a word;my words;it spells my name wrong;gets names wrong', '记住词;我的词;名字写错', 'Names and words it gets wrong'),
  at('connect.list', '#connect-list', 'what is connected;my connections;rename calendar;who sees calendar;see calendar;calendar connection;chatgpt calendar;claude calendar;disconnect', '已连接;断开连接;重命名日历', 'What is connected'),
  at('connect.add', '#connect-services', 'to do list;todo list;to-do app;notion;another service;add a service;connect a service;connect a program', '待办;连一下;添加服务', 'Connects a to-do list or another service'),
  at('connect.calendar', '#calendar-address', 'calendar;connect my calendar;add calendar;google calendar;outlook calendar;my meetings;my schedule', '日历;日程', 'The field for the calendar\'s address'),
  at('connect.seen', 'summary:#connect-seen', 'who sees it;who can see my connections', '谁能看到', 'Who sees what connected services answer'),
  at('connect.other', 'summary:#connect-other', 'service by address;mcp server address;another service by its address', '按地址连接', 'Connects a service by its address'),
  at('connect.program', 'summary:#connect-program', 'program on this computer;run a command to connect', '电脑上的程序', 'Connects a program on this computer'),
  at('answers.from', 'name=provider', 'the other ai;another ai;different ai;chatgpt;claude;free one;local one;on my own computer;where answers come from', '另一个ai;换个ai;别的ai;本地;回答来自哪里', 'Which AI answers'),
  at('answers.cloud', '', 'cloud service;paid service', '云服务;付费服务', 'The cloud service\'s part'),
  at('answers.key', '#api-key', 'paste key;api key;my own key;use my key;enter my key;put in the key', '密钥;填密钥;粘贴密钥', 'Field for the key'),
  at('answers.key-check', '#key-check', 'check the key;does my key work', '检查密钥;密钥能用吗', 'Checks the key'),
  at('answers.key-remove', '#key-remove', 'remove this key;delete my key', '删除密钥', 'Removes the key'),
  at('answers.cloud-model', '#cloud-model #model-name', 'cloud model;claude model;chatgpt model', '云端模型', 'Which cloud model answers'),
  at('answers.cloud-ok', '#cloud-ok', 'tick cloud warning;agree to cloud', '同意云端;云端勾选', 'The tick that lets questions go to the cloud'),
  at('answers.model', '#model-pick', 'change model;switch model;different model;another model;which model', '换模型;哪个模型', 'Which local model answers'),
  at('answers.lm-start', '#lm-start', 'start lm studio;start the server', '启动服务器;启动 LM Studio', 'Starts LM Studio\'s server'),
  at('answers.lm-do', '#lm-do', 'load the model;reload the model', '加载模型;重新加载模型', 'Loads or gets the model'),
  at('answers.token', '#lm-token', 'lm studio token;api token', '令牌', 'Field for LM Studio\'s token'),
  at('answers.build-goes', '#settings-build-go', 'model that builds apps in settings', '做应用的模型设置', 'Goes to the builder\'s choice'),
  at('answers.think', 'name=thinks summary:#line-thinking', 'think harder;think first;think before answering;why is it slow;why so slow;too slow;answer faster;takes too long', '深入思考;多想;太慢;为什么这么慢;回答快一点', 'Thinking first: better, but slower'),
  at('hearing.language', '#language', 'i speak;spoken language;i mostly speak;only mandarin;only english', '说中文;讲中文;说英语;说话的语言', 'Which language you speak'),
  at('hearing.chinese', '#chinese', 'traditional chinese;simplified chinese;chinese characters', '繁体;简体', 'Simplified or traditional Chinese'),
  at('hearing.better', '#better-hearing', 'mishear;mishears;hear better;hears me wrong;bad at hearing;gets my words wrong', '听错;听不清;听得更准', 'Better speech recognition'),
  at('hearing.pause', '#after-pause', 'send by itself;stop it sending;before i am done;before i\'m done;cuts me off;cut me off;cutting me off;interrupts me;pause', '没说完;停顿;自动发送;打断', 'Sends a question after a pause'),
  at('update.check', '#update-check', 'look for an update;new version;update canueven;updates', '检查更新;新版本;更新', 'Looks for an update'),
  at('update.get', '#update-get', 'install the update', '安装更新', 'Installs the update'),
  at('update.forget', '#update-forget', 'do not install the update;skip the update', '不要安装更新;跳过更新', 'Forgets the update'),
  at('work.iq', 'summary:#line-workiq #workiq', 'work iq;work email;outlook;teams;work mail', '工作邮件', 'Work IQ: answers from your work'),
  at('work.ok', '#workiq-ok', 'company allows work iq', '公司允许', 'The tick that your company allows Work IQ'),
  at('work.via', 'name=workiqVia', 'how work iq is reached', 'Work IQ 怎么连接', 'How Work IQ is reached'),
  at('work.server', '#workiq-server', 'work iq server name;mcp.json name', 'Work IQ 名称', 'Work IQ\'s name in LM Studio'),
  at('away.address', 'summary:#line-remote #remote', 'away from home;not at home;out and about;away from wifi;from anywhere;outside my house', '不在家;在外面;出门用', 'An address for use away from home'),
  at('window.own', 'summary:#line-window name=ownWindow', 'own window;separate window;not in the browser', '独立窗口;单独窗口;开一个窗口', 'A window of its own'),
  at('window.shortcut', 'summary:#line-shortcut', 'desktop icon;shortcut;start it more easily', '桌面图标;快捷方式', 'An icon to start it'),
  at('assistant.may', 'summary:#line-may', 'what the assistant may use;assistant touch;assistant use;assistant read;assistant see;touch my notes;read my notes', '助手能用什么;助手碰;助手读;助手看', 'What the assistant may use'),
  at('settings.save', '#save', 'save my settings;save button;save the changes', '保存设置;保存按钮', 'Saves Settings'),
  at('settings.undo', '#undo', 'undo settings;throw away my changes;cancel the changes', '撤销设置;放弃修改', 'Takes back unsaved changes'),
  at('update', '', 'update box', '更新栏', 'The updates part'),
  // wishes for what the program has not got: said to be so
  at('', '', 'dark mode;night mode;restart;reboot;writing bigger;text bigger;bigger text;bigger writing;font size;letters bigger;writing smaller;text smaller', '深色;夜间模式;重启;重新启动;字大一点;字体大;字太小', 'Not there'),
];

// ---- the nearest controls, for a sentence no rule takes ------------------------------------

const DULL = new Set(('a an the i me my we you your it its this that is are was am be to of in on for with and or but not no do does don t s can could would will please want like get make '
  + 'how what when where why who which there here so too very some any just go thing things something way have has had at from as if then out up off all more much one two').split(' '));
const DULL_HAN = /[的是什么怎我你它这那个了吗在有要能想给把里]/u;
/** The telling parts of a text: English words without a plural s, Chinese pairs of characters. */
const parts = (text) => {
  const said = String(text ?? '').normalize('NFKC').toLowerCase().replace(/[’']/g, '');
  const words = (said.match(/[a-z0-9]+/g) ?? []).filter((w) => !DULL.has(w)).map((w) => (w.length > 3 ? w.replace(/(?:ing|ed|es|s)$/, '') : w));
  const han = (said.match(/[\u3400-\u9fff]+/g) ?? []).flatMap((run) => Array.from({ length: run.length - 1 }, (_, i) => run.slice(i, i + 2))).filter((pair) => !DULL_HAN.test(pair));
  return new Set([...words, ...han]);
};
const KNOWN = MAP.filter((e) => e.place).map((e) => ({ entry: e, phrases: [...e.en, ...e.zh].map(parts).filter((p) => p.size), all: parts([...e.en, ...e.zh, e.does].join(' ; ')) }));
const rare = new Map();                                        // a word few controls have says more
for (const k of KNOWN) for (const p of k.all) rare.set(p, (rare.get(p) ?? 0) + 1);
const worth = (p) => Math.log(1 + KNOWN.length / (rare.get(p) ?? KNOWN.length));

/** Up to `n` controls whose everyday words are nearest the sentence; [] when nothing shares a telling word. */
export function nearest(text, n = 3) {
  const said = parts(text);
  const scored = KNOWN.map((k) => {
    const shared = [...said].filter((p) => k.all.has(p));
    const whole = Math.max(0, ...k.phrases.map((ph) => [...ph].filter((p) => said.has(p)).reduce((sum, p) => sum + worth(p), 0) / Math.sqrt(ph.size)));
    return { entry: k.entry, score: whole * 2 + shared.reduce((sum, p) => sum + worth(p), 0) };
  }).filter((x) => x.score >= 4).sort((a, b) => b.score - a.score);
  return scored.filter((x, i) => scored.findIndex((y) => y.entry.place === x.entry.place) === i).slice(0, n).map((x) => x.entry);
}

export const entryAt = (place) => MAP.find((e) => e.place && e.place === place);
