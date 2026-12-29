// Every control of the computer's page: the place the chat opens and marks for it (panel/chat-places.js; its
// selector is in panel/chat-page.js), the everyday words it is asked for with, and one line of what it does.
// controls: '#id', 'name=' for a group of radios, 'go=' for a button that opens a screen, 'summary:' for a closed
// line, 'text:' for a button without an id (test/chat-map.test.mjs reads panel.html for one that is missing).
import { mender } from './alike.mjs';

const at = (place, controls, en, zh, does) => ({ place, controls: controls.split(' ').filter(Boolean), en: en.split(';'), zh: zh.split(';'), does });

export const MAP = [
  at('go.home', 'go=home', 'home screen;home page;front page;main page;start page;take me home;first screen;the start screen;where i began;main menu screen', '主页;首页;主屏幕;回到开头;最开始那页;首页面;回首页;大门页面', 'Opens Home'),
  at('go.try', 'go=try', 'try it;try without glasses;test it here;practice page;demo screen;play around first;test page;sandbox', '试一试;试用;不用眼镜试;练习页;演示页面;先玩玩看;体验页;试玩页面', 'Opens Try it'),
  at('go.apps', 'go=apps', 'apps screen;apps page;apps tab;games tab;the apps place;show the games;app section;where games live', '应用页面;应用页;游戏那页;小程序页;应用栏目;去看游戏;应用那边', 'Opens Apps'),
  at('go.things', 'go=things #go-things', 'my things;my stuff;what i gave it;my own stuff;things i saved;my collection;stored by me;my box', '我的内容;我的东西;我存的东西;我的收藏;我的那些;我给过的;我的资料', 'Opens My things'),
  at('go.connectors', 'go=connectors', 'connectors;connections page;connections screen;hook ups;linked services page;integrations;plug ins page;accounts to link', '连接页面;连接页;对接页面;绑定页面;关联服务;接其他软件;账号绑定页', 'Opens Connectors'),
  at('go.settings', 'go=settings', 'settings;preferences;options;the setup page;the gear;config;adjust stuff;control panel', '设置;选项;设定页;齿轮那里;配置页面;调整的地方;控制面板', 'Opens Settings'),
  at('menu.open', '#menu-open', 'open menu;menu button;where is the menu;three lines button;hamburger;the list button;side menu;show the tabs', '菜单按钮;打开菜单;三条杠;三道杠;侧边栏;左边那排;汉堡按钮', 'Opens the menu in a narrow window'),
  at('privacy', '#privacy-short', 'privacy;where questions go;do not want it to hear me;don\'t want it to hear me;do not want it to listen;don\'t want it to listen;stop listening;is it listening;who sees what i say;is it private;who is listening;are you recording me;where does it go;spying on me;my data safe', '隐私;问题发到哪;不想让它听;别听我;它在听吗;谁能看到我说的;有人偷听吗;在录音吗;会不会泄露;监视我吗;数据安全吗', 'Says where questions and sound go'),
  at('page.language', '#menu-zh #menu-en', 'page in english;page in chinese;page language;switch to english;cant read english;make it chinese;change the writing language;switch to chinese;words in chinese', '页面语言;页面用中文;页面用英文;看不懂英文;换成中文;界面语言;网页换中文;变成英文版', 'Shows this page in English or Chinese'),
  at('home.choose', '#home-ai #build-ai', 'which ai to use;set up the ai;pick a brain;first time setup;which robot answers;choose free or paid;getting started', '选择用哪个ai;第一次怎么弄;选个脑子;免费还是付费;刚开始设置;用哪个机器人', 'The first choice of where answers come from'),
  at('home.lm-get', '#lm-get', 'download lm studio;get lm studio;install lm studio;where to get lmstudio;the lm installer;grab lm studio;lm studio website;need the lm program', '下载 LM Studio;安装 LM Studio;下载那个软件;装本地软件;LM 安装包;去哪下 LM;要装 LM', 'Downloads LM Studio'),
  at('home.key', '#home-key', 'paste key home;key on home screen;first key;put my key here;enter the secret code;key box front;long password box;sk code box', '主页 密钥;填那串密码;首页填钥匙;那串长密码;钥匙框;粘那串码', 'Field for a Claude or ChatGPT key on Home'),
  at('home.key-use', '#home-key-use', 'key button on home;use this key now;go with my key;activate the key;submit my key', '主页 用密钥 按钮;就用这个密钥;启用密钥;钥匙生效;提交密钥', 'Starts using the key pasted on Home'),
  at('home.use-cloud', '#use-cloud', 'more choices in settings;more ai choices;other companies ai;other options link;see more providers;not these two', '更多选择;还有别的选项;其他公司的;更多服务商;另外的选项', 'More choices of AI in Settings'),
  at('home.start-lm', '#start-lm', 'start server button;server is off;turn on the server;switch server on;lm not running;wake up lm studio', '服务器没开;打开服务器;开启服务;LM 没开;唤醒 LM', 'Starts LM Studio\'s server'),
  at('home.get-model', '#get-model', 'download model;get a model;no model;no brain yet;fetch a model;need a model;download the ai brain', '下载模型;没有模型;还没有模型;下个模型;缺模型;下载AI大脑', 'Downloads a model'),
  at('home.get-smaller', '#get-smaller', 'smaller model;lighter model;model too big;not enough memory;computer too weak;tiny model;less gigabytes', '小一点的模型;模型太大;内存不够;电脑带不动;迷你模型;模型少占点', 'Downloads a smaller model'),
  at('home.open-settings', '#fix-open', 'fix in settings;repair in settings;go fix it there;sort it in settings;the fix button', '到设置里修复;去设置里修;点这里修好;设置里解决;修理按钮', 'Opens Settings to put something right'),
  at('home.cannot', 'go=try:cannot', 'try while phone cannot connect;test before phone works;try without phone;phone blocked try anyway', '手机连不上先试;没手机先试;手机不行先玩;先在电脑试', 'Try it while the phone has no way in'),
  at('home.cannot-settings', '#cannot-settings', 'settings for phone address;change phone address;no address for phone;fix phone address', '手机地址设置;改手机地址;没有手机地址;地址不对去改', 'Settings, when the phone has no way in'),
  at('home.model', '#load-again', 'model problem;the ai is broken;brain not loaded;model wont work;fix the model', '模型问题;模型出错;模型坏了;大脑没加载;模型用不了', 'The button that puts the model right'),
  at('home.connect', '#way', 'qr code;scan the code;connect my phone;pair my phone;link my glasses;the square barcode;scan with phone;hook up my phone;get it on glasses;show barcode', '二维码;扫码;连接手机;连眼镜;那个方块码;用手机扫;绑定手机;配对眼镜;扫一扫', 'The code the phone scans'),
  at('home.way', '', 'how the phone reaches;use vpn;use tailscale;which network for phone;phone and computer link;same wifi or not;connection method;phone route', '手机怎么连过来;用 VPN;手机走哪条路;是不是同一个网;连接方式;手机怎么找电脑', 'How the phone reaches this computer'),
  at('home.connect-help', 'summary:#no-connect', 'phone does not connect;phone won\'t connect;cannot scan;no scan qr button;scan failed;phone cant find it;pairing fails;nothing after scanning', '手机连不上;扫不了码;没有扫码按钮;扫了没反应;配对失败;手机找不到电脑;连不上怎么办', 'Help when the phone does not connect'),
  at('home.trouble', '', 'is it working;what is wrong;not working;why no answers;something broke;it stopped working;whats the problem', '能不能用;哪里坏了;怎么没反应;出毛病了;为什么不回答;哪里出问题', 'What is wrong now'),
  at('home.build', '#home-want #home-build-go', 'app i want on home;build from home;make me one here;i wish it could;build box home;quick app idea', '主页 做应用;帮我做一个;首页许愿;想要个小工具;首页造应用', 'Wish for an app, on Home'),
  at('home.running', 'summary:#running', 'what is running;everything works;status details;is all ok;system health;check the status', '运行状态;一切正常;现在状态;都好着吗;运行情况;系统健康', 'What is running'),
  at('home.show-code', '#scan-code #works-code #home-code text:show-code', 'show the code;show the phone code;bring up the qr;show barcode again;code disappeared;show pairing code', '显示二维码;二维码不见了;再给我看码;调出二维码;显示配对码', 'Shows the code for the phone'),
  at('home.sayings', '', 'what can i say;sentences to say;say to the glasses;example commands;what do i tell it;voice commands;things to say', '对眼镜说;能说什么;怎么跟它说话;口令;语音指令;可以说啥', 'Sentences to say'),
  at('try.ask', '#t-copy #q #ask', 'type a question;ask a question here;ask in writing;type to it;chat box;write my question;ask by keyboard', '打字提问;在这里提问;打字问它;输入框;键盘提问;写个问题', 'Ask a question without glasses'),
  at('try.touch', '#t-tap #t-up #t-down #t-close', 'touchpad;swipe;double tap buttons;fake touchpad;tap button;scroll up down;the side buttons', '触控板;滑动;双击;点一下按钮;上滑下滑;模拟触摸;翻页按钮', 'The touchpad\'s buttons'),
  at('try.more', 'summary:#more-to-say', 'more to say;more sentences;more examples;other things to ask;show more examples;timers and lists;quiz examples', '更多能说的;更多例子;还能问什么;再多几个例子;计时清单例子;展开更多说法', 'More sentences to try'),
  at('try.home', 'go=home:try-home', 'back to home from try;leave try page;done testing go back;home button here', '回主页;试完回去;退出试用;试用页回首页', 'Opens Home from Try it'),
  at('glasses.virtual', '#sim summary:Try-it-by-voice', 'simulator;virtual glasses;try it by voice;pretend glasses;fake glasses on screen;talk with microphone;even simulator', '模拟器;虚拟眼镜;用声音试;假眼镜;电脑上的眼镜;用麦克风试;仿真眼镜', 'Opens Even\'s simulator'),
  at('apps.list', '', 'apps;games;put away;bring back apps;push up;my games;what games are there;hide a game;move game up', '应用;游戏;收起;有什么游戏;藏起游戏;游戏列表;把游戏挪上去', 'Your apps'),
  at('apps.build', '#app-want #app-build-glasses', 'build an app;make an app;new app;create a game;make me a game;invent an app;i have an idea;create my own;build it button', '做一个应用;新应用;做个游戏;帮我做游戏;我有个主意;自己做一个;发明个应用;开始制作', 'Says what app to build'),
  at('apps.building', '', 'app being built;how far is my app;is it done yet;still building;progress of my game;waiting for the app', '应用做到哪了;做好了没;还在做吗;制作进度;游戏还没好', 'The app being made'),
  at('apps.open', '', 'the open app;the game on screen;currently playing;running right now;the one open', '打开着的应用;正在玩的;现在开着的;屏幕上的游戏;当前应用', 'The app that runs'),
  at('apps.better', '', 'better apps;smarter builder;nicer games;apps are bad;make apps smarter', '更好的应用;游戏太简单;做得不好;想做得更好;应用质量差', 'Where apps are built'),
  at('apps.player-close', '#player-close', 'close the game;close this app;exit the game;stop playing;quit game;shut this game;im done playing', '关闭游戏;退出应用;不玩了;关掉游戏;退出游戏;玩完了', 'Closes the app on this computer'),
  at('apps.change', '#app-change #app-change-go', 'change the game;change something in the app;make it faster;tweak the game;edit my app;make it harder;different colors', '改一下游戏;改应用;改快一点;改难度;修改应用;换个玩法;调一下游戏', 'Says what to change in an app'),
  at('apps.undo', '#player-undo', 'undo the last change;app was better before;go back a version;i liked it before;revert;old version back', '撤销上次修改;改回去;还是原来好;恢复上一版;退回旧版', 'Takes back the last change to an app'),
  at('apps.fix', '#player-fix', 'fix the game;game is broken;app is broken;game stopped working;it crashed;bug in game;the game froze', '修复游戏;应用坏了;游戏卡住了;游戏出错;有毛病修一下;玩不了了', 'Asks the AI to fix an app'),
  at('apps.ideas', '', 'app ideas;what could i build;give me suggestions;no idea what;example apps;inspire me', '应用点子;能做什么应用;给点灵感;不知道做啥;举个例子做;推荐做什么', 'Ideas for apps'),
  at('apps.build-start', '#build-start', 'start server to build;builder server off;turn on before building;start lm for apps', '启动服务器来做应用;做应用前开服务器;开服务好做游戏;做应用服务没开', 'Starts the server for building'),
  at('apps.build-get', '#build-get', 'get lm studio to build;need lm to make games;install lm for apps;building needs lm', '为做应用下载 LM Studio;做游戏要装 LM;为游戏装软件;做应用缺软件', 'Gets LM Studio for building'),
  at('apps.build-cloud', '#build-use-cloud', 'use claude to build;use chatgpt to build;let claude make it;let chatgpt make games;online builder button', '用 Claude 做应用;让 Claude 做;让 ChatGPT 做游戏;用云端做应用', 'Builds apps with a cloud service'),
  at('apps.build-choose', '#build-choose', 'which ai builds;builder model;who builds the apps;change the builder;different game maker;swap who makes it;pick the maker', '谁来做应用;做应用的模型;换个做应用的;更换制作者;换人做游戏;挑制作模型', 'Chooses the AI that builds apps'),
  at('apps.builder', 'name=build #build-save', 'apps built locally or cloud;where apps are built;build at home or online;same ai builds;done button builder', '应用在哪里做;本地做还是云做;同一个AI做;确定制作者', 'The choice of who builds'),
  at('apps.builder-key', '#build-key', 'key for building apps;builder password box;paid builder key;key in apps page', '做应用的密钥;应用页填密钥;做游戏的密码;制作者密钥框', 'Key for the builder'),
  at('apps.builder-model', '#build-model #build-model-name summary:More', 'model that builds;builder\'s model name;builder version;smarter building model;what it costs to build', '做应用用哪个模型;制作模型版本;做应用选型号;做一个多少钱', 'The builder\'s model'),
  at('apps.builder-other', '#build-other-row', 'other builder price;cheaper builder;compare other service;switch to the other maker', '其他做应用的价格;更便宜的制作;另一家做应用;比较另一家价钱', 'The other service for building'),
  at('apps.for-computer', '#app-build', 'app for this computer;game for my computer instead;play on pc;not for glasses;desktop game instead;make one for laptop', '给电脑做应用;电脑游戏;在电脑上玩;不是给眼镜的;做个电脑版;给笔记本做', 'Builds for this computer instead'),
  at('apps.show-all', '#came-all', 'show all the apps;more apps;see every game;the rest of them;full game list', '全部应用;更多应用;看全部游戏;剩下的呢;完整列表', 'Shows all apps that came with it'),
  at('apps.bring-back', 'text:own-back', 'bring back the ones i put away;get my removed app back;restore hidden games;i deleted a game;unhide apps;where did it go', '找回收起的应用;游戏删错了;恢复游戏;把藏的拿回来;游戏不见了', 'Brings back apps put away'),
  at('apps.computer-games', 'summary:#page-apps', 'games for this computer;apps for this computer;pc games;play with keyboard;laptop games list', '电脑上的游戏;电脑小游戏;键盘玩的;电脑应用列表', 'Games and apps for this computer'),
  at('apps.back', '#app-back', 'back to the apps;leave this app;go back to list;exit this page;return to games', '返回应用列表;回到列表;回游戏那页;退回应用页', 'Back to all apps'),
  at('things.notes', '#kept-list', 'notes;note;saved notes;my notes;keeping notes;my number;what you remember about me;what did i tell you;the stuff i saved;things you remembered;where is my list;what you wrote down;my reminders list', '笔记;记事;我的记录;记下的;我让你记的;你记下了什么;存下来的事;看看记的东西', 'Things it was asked to remember'),
  at('things.notes-on', '#kept-on', 'turn notes on or off;stop keeping notes;stop remembering;quit writing things down;don\'t keep my stuff;memory on off;stop saving what i say;allow remembering', '开关记事;别记了;别记我的话;不要记东西;记忆开关;打开记忆功能', 'The tick that switches Notes on'),
  at('things.notes-add', '#kept-new #kept-add', 'write a note;add a note;remember this;remember my;jot this down;don\'t let me forget;make a memo;keep this in mind;save this info', '写一条笔记;添加记事;帮我记一下;记下来;别让我忘了;记个备忘', 'Writes something to keep'),
  at('things.notes-find', '#kept-find', 'search my notes;find a note;where did i put;look through my memos;dig up that thing;find what i saved;look up my memo', '搜索笔记;找笔记;我放哪了;翻一下记的;查备忘;找我记过的', 'Searches the notes'),
  at('things.notes-safe', '#kept-encrypted', 'notes encrypted;notes safe connection;lock my memos;keep notes private online;secure my notes;notes can be snooped;protect what i saved', '记事 加密;记的东西加锁;记事会被偷看吗;保护我的记录;记事要安全', 'Notes only over an encrypted connection'),
  at('things.send', '#things-send-text', 'send to glasses;send a text to my glasses;send text to the glasses;show a text on my glasses;put a text on my glasses;read a text on my glasses', '发到眼镜;发文字到眼镜;把文字发到眼镜;在眼镜上看一段文字;把一段话放到眼镜上', 'Sends a text to the glasses'),
  at('things.cards', '#cards-title #cards-text', 'flash cards;flashcards;cards;words to practise;quiz me;study cards;revise vocab;memorise words;test my words;study for exam', '卡片;单词卡;背单词;考考我;复习生词;记单词;抽认卡', 'Flash cards'),
  at('things.talks', '#talks', 'talks;saved talks;past conversations;chat history;what we chatted about;old chats;what did i ask before;earlier conversations;read back answers;yesterday\'s answers', '对话记录;聊天记录;以前聊的;之前问过的;翻聊天;上次说了什么;历史对话', 'Saved talks'),
  at('things.papers', '#papers-name', 'papers;paper;my documents;lease;my files;give it a document;the letter i got;rental agreement;upload a pdf;read my contract', '文件;文档;我的资料;上传文件;租房合同;那封信;帮我看合同', 'Papers you gave it'),
  at('hearing.words', '#words', 'teach a word;teach word;learn word;learn a word;my words;it spells my name wrong;gets names wrong;can\'t spell grandson\'s name;funny spelling;our company jargon;odd words;spells people wrong', '记住词;我的词;名字写错;人名老错;公司术语;生僻词;教它认字;名字打错字', 'Names and words it gets wrong'),
  at('connect.list', '#connect-list', 'what is connected;my connections;rename calendar;who sees calendar;see calendar;calendar connection;chatgpt calendar;claude calendar;disconnect;what\'s hooked up;what\'s linked;unlink it;stop sharing my calendar;things plugged in;log it out', '已连接;断开连接;重命名日历;连了哪些;解除绑定;取消连接;都连着什么;不给它看日历了', 'What is connected'),
  at('connect.add', '#connect-services', 'to do list;todo list;to-do app;notion;another service;add a service;connect a service;connect a program;my tasks app;hook up another app;link my account;my chores list;plug in something', '待办;连一下;添加服务;待办清单;任务清单;绑定账号;接个别的软件;购物清单', 'Connects a to-do list or another service'),
  at('connect.calendar', '#calendar-address', 'calendar;connect my calendar;add calendar;google calendar;outlook calendar;my meetings;my schedule;my appointments;doctor\'s visit dates;what\'s on today;my diary dates;class timetable;next meeting', '日历;日程;我的行程;看病时间;课程表;今天有啥安排;下一个会', 'The field for the calendar\'s address'),
  at('connect.seen', 'summary:#connect-seen', 'who sees it;who can see my connections;who gets my info;who peeks at answers;does the company see;where my events go;is my calendar shared', '谁能看到;我的内容给谁看;别人看得到吗;日程会传出去吗;信息给了谁', 'Who sees what connected services answer'),
  at('connect.other', 'summary:#connect-other', 'service by address;mcp server address;another service by its address;web address of service;paste a server link;custom server url;my own mcp link', '按地址连接;填网址连接;服务器链接;自定义服务地址;贴链接连服务', 'Connects a service by its address'),
  at('connect.program', 'summary:#connect-program', 'program on this computer;run a command to connect;local tool command;script on my pc;start command for tool;hook up my own program', '电脑上的程序;本地工具命令;电脑里的脚本;运行命令连接;自己写的程序', 'Connects a program on this computer'),
  at('answers.from', 'name=provider #fix-instead', 'the other ai;another ai;different ai;chatgpt;claude;free one;local one;on my own computer;where answers come from;who\'s answering me;pick the brain;which robot replies;don\'t want to pay;use the smart one;switch ai company', '另一个ai;换个ai;别的ai;本地;回答来自哪里;谁在回答我;用哪个大脑;不想花钱;换个聪明的;换家公司的ai', 'Which AI answers'),
  at('answers.cloud', '', 'cloud service;paid service;the online one;the one that costs money;monthly bill;big company ai;internet answering', '云服务;付费服务;网上的那个;要花钱的;按量收费;大公司的ai', 'The cloud service\'s part'),
  at('answers.key', '#api-key', 'paste key;api key;my own key;use my key;enter my key;put in the key;long secret code;where the sk goes;enter the access code;the code from openai;paste the password thing', '密钥;填密钥;粘贴密钥;那串密码;长长的代码;sk开头的;输入授权码', 'Field for the key'),
  at('answers.key-check', '#key-check', 'check the key;does my key work;test my code;is the password right;did the key take;verify the key', '检查密钥;密钥能用吗;密码对不对;验证密钥;试一下密钥;密钥有效吗', 'Checks the key'),
  at('answers.key-remove', '#key-remove', 'remove this key;delete my key;erase the secret code;forget my password;take out the code;wipe the key', '删除密钥;清掉密钥;去掉那串密码;抹掉授权码;不存密钥了', 'Removes the key'),
  at('answers.cloud-model', '#cloud-model #model-name', 'cloud model;claude model;chatgpt model;which claude version;which gpt version;cheaper online version;pick opus or haiku;newer gpt', '云端模型;gpt版本;claude版本;便宜的版本;选opus;最新版gpt', 'Which cloud model answers'),
  at('answers.model', '#model-pick', 'change model;switch model;different model;another model;which model;pick another brain;swap the brain;try qwen;try gemma;the one on my pc;brain on this machine', '换模型;哪个模型;换个大脑;换本地的;试试qwen;换个小脑瓜', 'Which local model answers'),
  at('answers.lm-start', '#lm-start', 'start lm studio;start the server;turn the engine on;wake up lm studio;switch on the server;lm studio not running', '启动服务器;启动 LM Studio;开启引擎;叫醒 LM Studio;LM Studio 没运行;开服务', 'Starts LM Studio\'s server'),
  at('answers.lm-do', '#lm-do', 'load the model;reload the model;brain not loaded;get it ready;load it into memory;fetch the brain', '加载模型;重新加载模型;大脑没加载;让它准备好;载入内存;重新装载', 'Loads or gets the model'),
  at('answers.lm-window', '#lm-window', 'lm studio window;show lm studio;hide lm studio;lm studio pops up;stop lm studio opening;lm studio in the background', 'LM Studio 的窗口;显示 LM Studio;隐藏 LM Studio;LM Studio 总是弹出来;后台运行 LM Studio', 'Whether LM Studio opens with its window'),
  at('answers.token', '#lm-token', 'lm studio token;api token;lm studio password;server asks for password;lm studio wants a code;authentication code', '令牌;LM Studio 密码;服务器要密码;访问令牌;认证码', 'Field for LM Studio\'s token'),
  at('answers.build-goes', '#settings-build-go', 'model that builds apps in settings;who makes my games;change who writes apps;game maker ai;the app maker setting', '做应用的模型设置;谁帮我写游戏;换写应用的ai;做游戏的大脑;写程序的设置', 'Goes to the builder\'s choice'),
  at('answers.think', 'name=thinks summary:#line-thinking', 'think harder;think first;think before answering;why is it slow;why so slow;too slow;answer faster;takes too long;replies are slow;taking forever;give smarter answers;ponder more;hurry up answering;dumb answers', '深入思考;多想;太慢;为什么这么慢;回答快一点;回得好慢;等半天;答得太笨;多动动脑;快点答', 'Thinking first: better, but slower'),
  at('hearing.language', '#language', 'i speak;spoken language;i mostly speak;only mandarin;only english;talk in chinese;talk in english;speak both languages;my accent language;what tongue i use', '说中文;讲中文;说英语;说话的语言;我讲普通话;两种语言都说;中英混着说;我的口语', 'Which language you speak'),
  at('hearing.chinese', '#chinese', 'traditional chinese;simplified chinese;chinese characters;old style characters;hong kong writing;taiwan writing;mainland characters;wrong kind of chinese', '繁体;简体;老字;香港字;台湾字;大陆字;中文字体不对', 'Simplified or traditional Chinese'),
  at('hearing.better', '#better-hearing #better-set-up #better-again', 'mishear;mishears;hear better;hears me wrong;bad at hearing;gets my words wrong;deaf to me;doesn\'t understand my voice;wrong words come out;my accent confuses it;garbles what i say;speech is bad', '听错;听不清;听得更准;识别不准;口音它不懂;打出来全错;语音识别差;老是认错话', 'Better speech recognition, set up with one press'),
  at('hearing.pause', '#after-pause', 'send by itself;stop it sending;before i am done;before i\'m done;cuts me off;cut me off;cutting me off;interrupts me;pause;let me finish talking;i talk slowly;jumps in too early;wait longer;auto send;goes off too soon', '没说完;停顿;自动发送;打断;让我说完;我说话慢;抢话;等久一点;太快就发了', 'Sends a question after a pause'),
  at('update.check', '#update-check', 'look for an update;new version;update canueven;updates;latest one;am i up to date;anything newer;refresh the app version;old version', '检查更新;新版本;更新;有没有新的;是不是最新;版本太旧;看看升级', 'Looks for an update'),
  at('update.get', '#update-get', 'install the update;upgrade now;yes update it;put the new one on;get the latest', '安装更新;现在升级;马上更新;装新版;换成最新的', 'Installs the update'),
  at('update.forget', '#update-forget', 'do not install the update;skip the update;not now update;stay on old one;don\'t upgrade;cancel the upgrade;keep this version', '不要安装更新;跳过更新;先不升级;保留旧版;别升级;取消更新', 'Forgets the update'),
  at('work.iq', 'summary:#line-workiq #workiq', 'work iq;work email;outlook;teams;work mail;my office stuff;company emails;work calendar answers;my boss\'s mail;ask about work files;colleague messages', '工作邮件;公司邮件;单位的事;老板的邮件;同事消息;问工作的事', 'Work IQ: answers from your work'),
  at('work.ok', '#workiq-ok', 'company allows work iq;boss said yes;it department approved;work permits it;allowed at the office', '公司允许;老板同意了;it部门批准;单位让用;公司准许', 'The tick that your company allows Work IQ'),
  at('work.via', 'name=workiqVia', 'how work iq is reached;program or lm studio;pick work connection way;how it gets office mail;work link method', 'Work IQ 怎么连接;工作连接方式;走哪条路拿邮件;用程序还是 LM Studio;接工作账号的办法', 'How Work IQ is reached'),
  at('work.server', '#workiq-server', 'work iq server name;mcp.json name;name in mcp json;what did i call workiq;workiq nickname;the workiq entry', 'Work IQ 名称;mcp里叫什么;workiq的名字;配置里的名称;服务器别名', 'Work IQ\'s name in LM Studio'),
  at('away.address', 'summary:#line-remote #remote', 'away from home;not at home;out and about;away from wifi;from anywhere;outside my house;use it on the bus;works outside;when i go out;on mobile data;use at the office;take it with me', '不在家;在外面;出门用;外出时用;流量能用吗;路上用;出了家门;在公司用', 'An address for use away from home'),
  at('window.own', 'summary:#line-window name=ownWindow', 'own window;separate window;not in the browser;pop it out;its own box;like a real app;no browser tabs;standalone window', '独立窗口;单独窗口;开一个窗口;弹出来用;像软件一样;不要网页标签;单独一个框', 'A window of its own'),
  at('window.shortcut', 'summary:#line-shortcut', 'desktop icon;shortcut;start it more easily;button on my desktop;easy way to open;picture to click;put it on taskbar;open it next time', '桌面图标;快捷方式;桌面上放一个;点一下就开;下次怎么打开;固定到任务栏', 'An icon to start it'),
  at('assistant.may', 'summary:#line-may', 'what the assistant may use;assistant touch;assistant use;assistant read;assistant see;touch my notes;read my notes;limit what ai touches;give it permission;keep its hands off;let it open my stuff;ai access rights', '助手能用什么;助手碰;助手读;助手看;限制它权限;允许它看什么;不许它乱动;它能碰什么', 'What the assistant may use'),
  at('settings.save', '#save', 'save my settings;save button;save the changes;keep what i changed;apply changes;confirm my choices;make it stick', '保存设置;保存按钮;应用更改;确认修改;改完存一下;让设置生效', 'Saves Settings'),
  at('settings.undo', '#undo', 'undo settings;throw away my changes;cancel the changes;put it back how it was;never mind the changes;i messed up settings;go back to before', '撤销设置;放弃修改;改回原来;当我没改;设置弄乱了;恢复刚才的', 'Takes back unsaved changes'),
  at('update', '', 'update box;where updates live;version number;upgrade section;what version am i', '更新栏;版本号;升级在哪;更新区域;现在什么版本', 'The updates part'),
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

const mend = mender(KNOWN.flatMap((k) => [...k.entry.en, k.entry.does]));
/** Up to `n` controls whose everyday words are nearest the sentence; [] when nothing shares a telling word. */
export function nearest(text, n = 3, least = 4) {
  // badly typed words too: this only offers. A question that names no control as it stands is left to be one,
  // or "why is the sky blue" would be read as "say" and be offered buttons
  const typed = near(text, n, least);
  const got = !typed.length && /^\s*(?:why|what|how|where|who|when)\b/i.test(text) ? typed : near(mend(text), n, least);
  return got.filter((e) => mayOffer(e.place, text));
}
// what takes something away is offered only when the sentence asks to take away, and names that thing
const TAKES_AWAY = /\b(?:remove|delete|erase|wipe|forget|take (?:out|away)|get rid)\b|删|移除|清除|抹掉|去掉|忘掉/i;
export const mayOffer = (place, text) => (place === 'answers.key-remove' ? TAKES_AWAY.test(text) && /\bkey\b|\bpassword\b|密钥|密匙|密码/i.test(text)
  : place !== 'apps.build-cloud' || BUILDS.test(text));
// "use Claude instead" is about who answers; that button only changes who builds apps
const BUILDS = /\b(?:build\w*|makes?|made|making|apps?|games?|creat\w*)\b|做|应用|應用|游戏|遊戲|制作|製作/i;
function near(text, n, least) {
  const said = parts(text);
  const scored = KNOWN.map((k) => {
    const shared = [...said].filter((p) => k.all.has(p));
    const whole = Math.max(0, ...k.phrases.map((ph) => [...ph].filter((p) => said.has(p)).reduce((sum, p) => sum + worth(p), 0) / Math.sqrt(ph.size)));
    return { entry: k.entry, score: whole * 2 + shared.reduce((sum, p) => sum + worth(p), 0) };
  }).filter((x) => x.score >= least).sort((a, b) => b.score - a.score);
  return scored.filter((x, i) => scored.findIndex((y) => y.entry.place === x.entry.place) === i).slice(0, n).map((x) => x.entry);
}

export const entryAt = (place) => MAP.find((e) => e.place && e.place === place);
