// The decided chat, clickable. Everything it says here is made up; design.md has the contract for the real one.
if (want.has('zh')) lang = 'zh';
if (want.has('dark')) document.documentElement.classList.add('dark');
MENU.splice(1, 1);                                                    // "Try it" goes: this line answers

Object.assign(ZH, {
// the field
'Ask, or say what you want':'提问，或者说出你想要的','What do you need?':'需要什么？','Ask about setting up':'询问怎么设置','What app do you want?':'想要什么应用？','What should change?':'想更改什么？',
// the line
'Take back':'撤回','Taken back.':'已撤回。','Earlier':'之前','Close':'关闭','Open':'打开','Thinking...':'正在思考……','Stopped.':'已停止。',
'This conversation':'这段对话','CanUEven does not save this.':'CanUEven 不保存这段对话。','Forget it now':'立即忘掉',
// sentences a person says
'What can my glasses do?':'我的眼镜能做什么？','Only listen for Mandarin':'只听普通话','Make me a push-up counter':'帮我做一个俯卧撑计数器','What is LM Studio?':'LM Studio 是什么？','Does anything leave this computer?':'有内容会离开这台电脑吗？','This is a company computer':'这是公司的电脑','How long is my question kept?':'我的问题会保存多久？','Nothing happens after I scan':'扫描后没有反应','Let Claude answer my questions':'让 Claude 回答我的问题','Why do my glasses not answer?':'为什么眼镜不回答？','Why is there no model?':'为什么没有模型？','How do I connect my phone?':'怎么连接手机？','Look for an update':'检查更新','Put CanUEven on my desktop':'把 CanUEven 放到桌面','Send my question when I stop talking':'我说完就自动发送',"Don't look in my notes":'不要看我的记事','Why is the sky blue?':'天空为什么是蓝色的？','A key was pasted':'粘贴了一个密钥','What does the assistant use?':'助手能使用什么？',
// what comes of them
'Questions are heard in Mandarin only.':'现在只听普通话。','Questions are heard in English only.':'现在只听英语。','Questions are heard in English and Mandarin.':'英语和普通话都听。',
'Your question is sent after two seconds of quiet.':'安静两秒后，问题会自动发送。','Your question is sent when you tap.':'轻点后才发送问题。',
'CanUEven is on the desktop.':'CanUEven 已在桌面上。','This is the newest version.':'这是最新版本。',
'Scan this code with the Even app. This screen goes on by itself.':'用 Even 应用扫描这个二维码，页面会自动继续。',
'No phone has reached this computer yet. Most often the firewall stops it.':'还没有手机连到这台电脑，多半是防火墙拦住了。',
'It is being built. That takes a few minutes, and you can go on.':'正在制作，需要几分钟，你可以继续做别的。','Push-Up Counter is ready.':'“俯卧撑计数”做好了。','Stopped. Nothing was kept.':'已停止，没有保留任何内容。','Push-Up Counter':'俯卧撑计数',
'{n} is being changed. The original stays.':'正在修改{n}，原来的保留不变。','{n} was changed.':'{n}已修改。','{n} is open.':'{n}已打开。',
'Claude is a cloud service. Read this, then tick it yourself.':'Claude 是云服务。请先阅读，再亲自勾选。','Claude answers your questions now.':'现在由 Claude 回答你的问题。','LM Studio on this computer answers.':'由这台电脑上的 LM Studio 回答。','Your key is saved. It ends in 4f2c.':'密钥已保存，末尾是 4f2c。','Stay with this computer':'继续用这台电脑','Paste the key first.':'请先粘贴密钥。',
'That was a key. It was not sent or saved. Paste it in the marked field.':'这是一个密钥，没有发送，也没有保存。请粘贴到标出的输入框。',
"LM Studio's server is off. One press starts it.":'LM Studio 的服务器没有开，点一下就能启动。','The server is on. Your glasses answer again.':'服务器已打开，眼镜又能回答了。',
'The model does not fit on the disk. A smaller one does.':'硬盘放不下这个模型，小一点的可以。','It is being downloaded. This screen goes on by itself.':'正在下载，页面会自动继续。',
'Your notes are left alone now.':'现在不会看你的记事。','Your notes may be looked in again.':'又可以看你的记事了。','{n} is left alone now.':'现在不会使用{n}。','{n} may be used again.':'又可以使用{n}了。','This is what I may look in. Switch off what I should leave alone.':'这些是我可以查看的。不想让我看的，请关掉。',
'Answer questions, keep time and lists, translate, show steps, and open 19 apps. All of it is under “What you can say”.':'回答问题、计时、列清单、翻译、一步步带你做，还能打开 19 个应用。全部在“可以说什么”里。',
'A free program that runs the AI on this computer. CanUEven passes your questions to it.':'一个免费程序，让 AI 在这台电脑上运行。CanUEven 把你的问题交给它。',
'Ask IT before you install anything. What the company blocks stays blocked, and you see here what still works.':'安装之前请先问 IT 部门。公司阻止的就保持阻止，这里会告诉你还有什么可以用。',
"With LM Studio, your questions are answered on this computer.\nThe answers go to your phone and glasses through the Even app. Ordinary Wi-Fi is not encrypted.\nClaude, ChatGPT or a connected service gets something only after you choose it, and each one first says what.\nCanUEven forgets a question ten minutes after your last one and writes it to no log. LM Studio may keep it in its own.":'使用 LM Studio 时，问题在这台电脑上回答。\n回答会经过 Even 应用传到手机和眼镜。普通 Wi-Fi 不加密。\n只有你选择了 Claude、ChatGPT 或连接了其他服务，才会发送内容，而且都会先说明发送什么。\n最后一次提问十分钟后，CanUEven 会忘掉问题，也不写入日志。LM Studio 可能会记在自己的日志里。',
'Ten minutes after your last one, in memory only.':'最后一次提问后十分钟，只在内存里。',
"I don't know that, and I won't guess.":'这个我不知道，也不乱猜。','I can help with setting up now. Other questions need an AI first.':'现在可以帮你设置。其他问题要先有 AI。',
'Air scatters blue light more than red, so blue reaches you from every side.':'空气对蓝光的散射比红光强，所以蓝光从四面八方照过来。',
// the screens, where they change
'This computer is strong enough for a free, private AI. It runs in a program called LM Studio.':'这台电脑足够运行免费、私密的 AI。它在一个叫 LM Studio 的程序里运行。','Waiting for LM Studio':'正在等待 LM Studio','Install it and open it once. This screen goes on by itself.':'安装后打开一次，页面会自动继续。',
'What you can say':'可以说什么','Timers, lists, steps':'计时、清单、步骤','On the glasses':'眼镜上','Back':'返回','Timer\n10:00':'计时\n10:00','One tap counts one push-up.':'轻点一次，记一个。',
'What the assistant may use':'助手可以使用什么','All of it is on. Switch off what it should leave alone.':'全部已开启。不想让它用的，请关掉。','All on':'全部开启','{n} off':'关闭 {n} 项','Timers':'计时','Checklists':'清单','Google Calendar':'Google 日历','19 apps':'19 个应用',
'Virtual glasses':'虚拟眼镜','Download, 243 MB':'下载，243 MB','Leave it off':'保持关闭','It is being downloaded. Until then the standard one hears you.':'正在下载，完成之前使用标准的语音模型。','The standard one hears you.':'使用标准的语音模型。',
'The model does not fit':'放不下这个模型','This computer has about 8 GB free, and Gemma 4 E4B needs 6.3 GB. That leaves too little for the computer itself.':'这台电脑大约还剩 8 GB，Gemma 4 E4B 需要 6.3 GB，留给电脑自己的空间太少。','Download Gemma 4 E2B (4.4 GB)':'下载 Gemma 4 E2B（4.4 GB）','Quicker, but makes more mistakes. Or free some space first: CanUEven deletes nothing.':'更快，但错误更多。也可以先腾出空间：CanUEven 不会删除任何东西。','Downloading Gemma 4 E2B':'正在下载 Gemma 4 E2B','1.2 of 4.4 GB, about 4 minutes left':'1.2 / 4.4 GB，大约还要 4 分钟',
});

// ---- what it knows, for the drawing ----
const YOURS = { order: 'Only listen for Mandarin', app: 'Make me a push-up counter', tick: 'Let Claude answer my questions', key: 'A key was pasted', error: 'Why do my glasses not answer?', disk: 'Why is there no model?', code: 'How do I connect my phone?', scan: 'Nothing happens after I scan', may: "Don't look in my notes", uses: 'What does the assistant use?', can: 'What can my glasses do?', lm: 'What is LM Studio?', leave: 'Does anything leave this computer?', company: 'This is a company computer', kept: 'How long is my question kept?', tokyo: 'What time is it in Tokyo?', update: 'Look for an update', plan: 'Open Time Plan', sky: 'Why is the sky blue?' };
const ANSWER = { can: 'Answer questions, keep time and lists, translate, show steps, and open 19 apps. All of it is under “What you can say”.', lm: 'A free program that runs the AI on this computer. CanUEven passes your questions to it.', leave: "With LM Studio, your questions are answered on this computer.\nThe answers go to your phone and glasses through the Even app. Ordinary Wi-Fi is not encrypted.\nClaude, ChatGPT or a connected service gets something only after you choose it, and each one first says what.\nCanUEven forgets a question ten minutes after your last one and writes it to no log. LM Studio may keep it in its own.", company: 'Ask IT before you install anything. What the company blocks stays blocked, and you see here what still works.', kept: 'Ten minutes after your last one, in memory only.', tokyo: 'It is 11:38 PM in Tokyo.', update: 'This is the newest version.', sky: 'Air scatters blue light more than red, so blue reaches you from every side.', what: "I don't know that, and I won't guess.", noai: 'I can help with setting up now. Other questions need an AI first.' };
const DISPLAY = { 'Timer for ten minutes': 'Timer\n10:00', 'Shopping list with milk, eggs and bread': 'Shopping list\nMilk\nEggs\nBread', 'Walk me through changing a tyre': '1 / 6\nPark on firm, level ground and put the handbrake on.' };
const BEFORE = [['Look for an update', 'This is the newest version.'], ['Put CanUEven on my desktop', 'CanUEven is on the desktop.', 1], ['What time is it in Tokyo?', 'It is 11:38 PM in Tokyo.'], ['Send my question when I stop talking', 'Your question is sent after two seconds of quiet.', 1], ['Only listen for Mandarin', 'Questions are heard in Mandarin only.', 1]];
const RULES = [[/note|笔记|记事/i, 'may'], [/assistant|助手/i, 'uses'], [/mandarin|普通话|中文/i, 'order'], [/scan|扫描|连不上/i, 'scan'], [/phone|connect|手机/i, 'code'], [/\bapp\b.*(that|to|for)|make me|build|帮我做/i, 'app'], [/claude|chatgpt|gpt|openai/i, 'tick'], [/disk|room|no model|硬盘|没有模型/i, 'disk'], [/not answer|doesn.t (work|answer)|broken|不回答|坏/i, 'error'], [/tokyo|东京/i, 'tokyo'], [/sky|天空/i, 'sky'], [/time plan|计划/i, 'plan'], [/update|version|更新|版本/i, 'update'], [/lm studio/i, 'lm'], [/company|work computer|公司/i, 'company'], [/kept|keep|save|forget|保存|多久/i, 'kept'], [/leave|private|privacy|离开|隐私/i, 'leave'], [/what can|glasses do|help|能做什么|帮助/i, 'can']];
const hears = (s) => Object.keys(YOURS).find((k) => raw(YOURS[k]) === s) ?? RULES.find(([r]) => r.test(s))?.[1] ?? 'what';
const isKey = (s) => /\bsk-[\w-]{6,}|[A-Za-z0-9_-]{36,}/.test(s);
const HEARD = ['Questions are heard in English and Mandarin.', 'Questions are heard in English only.', 'Questions are heard in Mandarin only.'];

// ---- where each order leads: the screen, the place on it, the line ----
const PLACE = {
  first: ['home-choose'], empty: ['home-daily'],
  code: ['home-first', '.setup', 'Scan this code with the Even app. This screen goes on by itself.'],
  scan: ['home-first', '.setup details', 'No phone has reached this computer yet. Most often the firewall stops it.'],
  order: ['settings', '#listen', HEARD[2], 1],
  app: ['apps', '#made', 'It is being built. That takes a few minutes, and you can go on.'], ready: ['apps', '#made', 'Push-Up Counter is ready.'],
  tick: ['settings', '#from-more', 'Claude is a cloud service. Read this, then tick it yourself.'],
  key: ['settings', '#from-more', 'That was a key. It was not sent or saved. Paste it in the marked field.'],
  may: ['settings', '#use-notes', 'Your notes are left alone now.', 1], uses: ['settings', '#may', 'This is what I may look in. Switch off what I should leave alone.'],
  error: ['error', '#fix', "LM Studio's server is off. One press starts it."],
  disk: ['no-room', '#fix', 'The model does not fit on the disk. A smaller one does.'],
  can: ['home-daily', '#sayings', ANSWER.can],
  wait: ['home-daily', '', 'Thinking...'], long: ['home-daily', '', ANSWER.leave],
};
// ai: is there one yet. now: the newest line { k, q, a, fill, undo, busy }. old: those before it. whole: the conversation is open.
const D = { now: null, old: [], whole: false, ai: true, listen: 0, self: false, better: false, app: '', use: {}, get: '', stay: false, back: '' };
let set = '', later = 0, changing = 0;
const screenOf = (s) => PLACE[s]?.[0] ?? s;

// ---- the screens, where they differ from the new look ----
const base = { ...PAGES };
const starts = () => { const l = !D.ai ? ['lm', 'leave', 'company'] : screenOf(state) === 'home-first' ? ['scan', 'leave', 'company'] : ['can', 'order', 'app']; return `<div class="starts"><ul class="said">${l.map((k) => `<li><button type="button" data-act="said" data-val="${k}">${quote(YOURS[k])}</button></li>`).join('')}</ul></div>`; };
const made = () => D.app === 'building' ? `<div id="made" class="job"><span class="spin"></span><div><h3>${t('Building: {n}', { n: raw('Push-Up Counter') })}</h3></div>${btn('Stop', 'app-stop')}</div>`
  : `<div id="made" class="pair arrive" style="align-items:center"><div class="lens" style="border-radius:8px"><p style="padding:16px 20px">${t('Push-ups\n12')}</p></div><div><h2>${t('Push-Up Counter')}</h2><p class="soft" style="margin-top:4px">${t('One tap counts one push-up.')} ${t('On the glasses, say “open {n}”.', { n: raw('Push-Up Counter') })}</p></div></div>`;
const better = () => `<p class="small soft">${t('Built on this computer.')} ${link('Want better apps?', 'go', 'apps-better')}</p>`;
const USES = [['timers', 'Timers'], ['lists', 'Checklists'], ['notes', 'Notes'], ['papers', 'Papers'], ['calendar', 'Google Calendar'], ['todoist', 'Todoist'], ['apps', '19 apps']];
const uses = () => { const off = USES.filter(([id]) => D.use[id] === false).length; return `<details name="line" id="may"><summary><span>${t('What the assistant may use')}</span><span><span>${off ? t('{n} off', { n: off }) : t('All on')}</span>${sign('down', 'turn')}</span></summary><div class="in">${off ? '' : `<p class="small soft" style="margin-bottom:12px">${t('All of it is on. Switch off what it should leave alone.')}</p>`}${USES.map(([id, n]) => `<label class="option" id="use-${id}"><input type="checkbox" name="use" value="${id}"${D.use[id] === false ? '' : ' checked'}><span>${t(n)}</span></label>`).join('')}</div></details>`; };
const consent = (key) => `<div style="margin-top:20px">${key ? `<label class="small soft" for="your-key" style="display:block;margin-bottom:6px">${t('Your key from {c}', { c: 'Anthropic' })}</label><div class="field plain"><input id="your-key" type="password" autocomplete="new-password" spellcheck="false" aria-describedby="key-note"></div><p class="small soft" id="key-note" style="margin:8px 0 16px">${t('A key is a long password for programs, from your account there. A ChatGPT or Claude subscription is not a key.')}</p>` : `<p class="small soft" style="margin-bottom:12px">${t('Your key is saved. It ends in 4f2c.')}</p>`}${cloudCare('Anthropic')}<div class="buttons" style="margin-top:16px">${btn('Use Claude', 'use-claude', { off: true, id: 'use' })}${btn('Stay with this computer', 'stay')}</div></div>`;
Object.assign(PAGES, {
  'home-choose': () => { let h = base['home-choose'](); const first = D.get === 'lm' ? `<div class="job"><span class="spin"></span><div><h3>${t('Waiting for LM Studio')}</h3><p class="small soft">${t('Install it and open it once. This screen goes on by itself.')}</p></div></div>` : ''; h = h.replace(t('Free and private. The AI runs in a free program called LM Studio, and nothing you ask leaves this computer.'), t('This computer is strong enough for a free, private AI. It runs in a program called LM Studio.')).replace('data-act="none"', 'data-act="get-lm"'); return first ? h.replace(/<div><p>[\s\S]*?<\/div>/, first) : h; },
  'home-daily': () => head('Ready', 'Tap the touchpad to talk, tap again to send.') + `<ul class="three home-shots" style="margin-top:40px">${[APPS[0], APPS[1], APPS[3]].map((a) => card(a) + '</li>').join('')}</ul><section style="margin-top:40px"><div id="sayings">${line('What you can say', 'Timers, lists, steps', MORE.map(([a, l], i) => `<h3 style="margin-top:${i ? 16 : 0}px">${t(a)}</h3>${said(l)}`).join(''))}</div>${works().replace('class="ends"', 'class="ends" style="margin-top:12px"')}</section>`,
  'no-room': () => head('The model does not fit', 'This computer has about 8 GB free, and Gemma 4 E4B needs 6.3 GB. That leaves too little for the computer itself.') + `<section>${D.get === 'model' ? `<div class="job"><span class="spin"></span><div><h3>${t('Downloading Gemma 4 E2B')}</h3><p class="small soft">${t('1.2 of 4.4 GB, about 4 minutes left')}</p></div></div>` : `<div id="fix">${btn('Download Gemma 4 E2B (4.4 GB)', 'get-model', { next: true })}<p class="small soft" style="margin-top:16px">${t('Quicker, but makes more mistakes. Or free some space first: CanUEven deletes nothing.')}</p></div>`}</section><section>${rest()}</section>`,
  apps: () => appsPage(D.app ? made() : better()).replace('margin-top:36px', 'margin-top:32px'),
  'app-open': () => base['app-open']().replace(/<li>(?:(?!<\/li>).)*data-act="own"(?:(?!<\/li>).)*<\/li>/, ''),
  display: () => `<p style="margin:-32px 0 0"><button type="button" class="back" data-act="go" data-val="${D.back || 'home'}">${sign('back')}${t('Back')}</button></p><h1 tabindex="-1">${t('On the glasses')}</h1><div class="stage"><div>${lens()}${touches()}</div></div>`,
  settings: () => base.settings(),
});
PAGES.try = PAGES['home-daily'];
const pageError = () => base.error().replace(/<section>(<button[\s\S]*?)<\/section>/, '<section><div id="fix">$1</div></section>').replace('data-act="start"', 'data-act="fix"');
for (const [h, [scr]] of Object.entries(PLACE)) PAGES[h] = () => { arrive(h); return h === 'error' ? pageError() : PAGES[scr](); };

/** A state of the drawing opened by its address: what stands in the line. */
function arrive(h) {
  if (set === h) return; const [, , a, undo] = PLACE[h]; set = h; clearTimeout(later);
  const by = D.words; D.words = null;
  if (by === undefined || by === null) { D.old = []; S.cloud = ''; D.stay = false; D.get = ''; D.use = {}; D.listen = 0; D.better = false; D.app = ''; }
  if (by === null || by === undefined) D.ai = true; if (['first', 'disk'].includes(h)) D.ai = false; D.whole = h === 'long'; D.stay = false;
  if (h === 'order') D.listen = 2; if (h === 'may') D.use.notes = false;
  if (h === 'app') D.app = 'building'; if (h === 'ready') D.app = 'ready';
  if (h === 'long' && !by) D.old = BEFORE.map(([q, x, u]) => ({ k: 'old', q: raw(q), a: x, undo: u }));
  if (/^home-/.test(PLACE[h][0]) && (!by || D.ai || h === 'first')) S.home = PLACE[h][0];
  const k = { ready: 'app', wait: 'sky', long: 'leave' }[h] ?? h;
  D.now = a ? { k, q: by ?? raw(YOURS[k]), a, undo, busy: h === 'wait' } : null;
  if (h === 'app') later = setTimeout(built, 6000);
}
/** News that nobody asked for just now never moves the screen: elsewhere the line offers to open it. */
function built() { if (D.app !== 'building') return; D.app = 'ready'; put(); D.now = { k: 'app', q: raw(YOURS.app), a: 'Push-Up Counter is ready.', open: menuOf(screenOf(state)) !== 'apps' }; draw(); say(raw(D.now.a)); }

const railOf = rail; rail = () => { const was = state; state = screenOf(was) === 'no-room' ? 'home-daily' : screenOf(was) === 'display' ? 'home-daily' : screenOf(was); railOf(); state = was; };
const HINT = { apps: 'What app do you want?', settings: 'What should change?', 'app-open': 'What should be different?' };
const hintNow = () => !D.ai ? 'Ask about setting up' : HINT[screenOf(state)] ?? HINT[menuOf(screenOf(state))] ?? 'What do you need?';
const text = (n) => t(n.a, n.fill);
const came = () => { const n = D.now; return !n ? (D.old.length ? `<div class="came rest"><div class="top small"><span></span><nav>${`<button type="button" data-act="whole">${t('Earlier')}</button>`}</nav></div></div>` : '') : `<div class="came arrive"><div class="top small soft"><span>${esc(n.q)}</span><nav aria-label="${t('This conversation')}">${D.old.length ? `<button type="button" data-act="whole">${t('Earlier')}</button>` : ''}<button type="button" data-act="shut-it">${t('Close')}</button></nav></div><p class="big${n.busy ? ' busy' : ''}">${n.busy ? '<span class="spin"></span>' : ''}${text(n)}</p>${n.open ? btn('Open', 'go', { val: 'apps' }) : n.undo && !n.gone ? btn('Take back', 'back', { val: 'now' }) : ''}</div>`; };
const whole = () => `<h1 tabindex="-1">${t('This conversation')}</h1><ul class="talk">${[...D.old, ...(D.now ? [D.now] : [])].map((o, i) => `<li><span>${esc(o.q)}</span><span><span class="words">${text(o).split('\n').map((x) => `<span>${x}</span>`).join('')}</span>${o.undo && !o.gone ? link('Take back', 'back', String(i)) : ''}</span></li>`).join('')}</ul>`;
const footOf = () => `<p class="small soft ends"><span>${t('CanUEven does not save this.')} ${link('Forget it now', 'forget')}</span><button type="button" class="shut" data-act="whole">${t('Close')}</button></p>`;
function dock() {
  if (state === 'sheet' || !$('.app')) return;
  let d = $('.line'); if (!d) { d = document.createElement('div'); d.className = 'line'; $('.app').append(d); }
  const typedSoFar = $('#talk')?.value ?? '', busy = D.now?.busy;
  const inner = () => { $('.app').classList.toggle('whole', D.whole);
    d.innerHTML = (D.whole ? whole() : came()) + `<div class="foot">${D.whole ? footOf() : ''}` + field('talk', { label: 'Ask, or say what you want', hint: hintNow(), go: busy ? 'Stop' : 'Send', act: busy ? 'halt' : 'said', hide: true, value: typedSoFar }) + '</div>'; };
  inner();
  const p = !D.whole && $('.came .big'); if (p && p.offsetHeight > 4 * parseFloat(getComputedStyle(p).lineHeight) + 1) { D.whole = true; inner(); }     // longer than four lines: read it in the conversation
  if (D.whole) requestAnimationFrame(() => scrollTo(0, document.body.scrollHeight));
  document.documentElement.style.setProperty('--line', `${d.offsetHeight + 8}px`);
}
/** Puts the settings as they are now, opens the right part and marks the place. */
function mark() {
  const scr = screenOf(state);
  if (scr === 'settings') {
    const [, hearing] = $$('main section'); $('.pick', hearing).id = 'listen'; const s = $('select', hearing); s.dataset.set = 'listen'; s.selectedIndex = D.listen;
    $('[name=self]').checked = D.self; $('[name=better]').checked = D.better; $('#licence').insertAdjacentHTML('beforeend', `<p class="buttons" style="padding:8px 0">${btn('Download, 243 MB', 'better')}${btn('Leave it off', 'better-off')}</p>`);
    $('#save').remove(); const lines = $$('main section').at(-1); lines.insertAdjacentHTML('afterbegin', uses()); lines.insertAdjacentHTML('beforeend', line('Virtual glasses', 'Try it by voice', btn('Open the simulator', 'none')));
    if ((['tick', 'key'].includes(state) && !D.stay) || S.cloud) { $$('[name=from]')[2].checked = true; $('#from-more').innerHTML = S.cloud ? `<p class="small soft" style="margin-top:12px">${t('Your key is saved. It ends in 4f2c.')}</p>` : consent(state === 'key'); }
    if (['may', 'uses'].includes(state) || D.mayOpen) $('#may').open = true;
  }
  if (state === 'scan') $('.setup details').open = true;
  if (state === 'can') $('#sayings details').open = true;
  if (/^home-/.test(scr) && !D.now && !D.whole) $('main').insertAdjacentHTML('beforeend', starts());
  const el = D.now && !D.whole && !D.now.gone && PLACE[state]?.[1] && $(PLACE[state][1]); if (!el) return;
  el.classList.add('here');
  requestAnimationFrame(() => { const r = el.getBoundingClientRect(), low = $('.line').getBoundingClientRect().top - 24; if (r.bottom > low) scrollBy(0, Math.min(r.bottom - low, r.top - 40)); else if (r.top < 0) scrollBy(0, r.top - 40); });
}
const put = () => { if (D.now?.q && !D.now.busy) D.old.push(D.now); D.now = null; };
const plain = draw; draw = (f) => {
  if (!PLACE[state] && set) { set = ''; if (!D.keep) put(); D.whole = false; }
  plain(f); dock(); mark(); const el = f && $(f); if (el && f !== 'h1') el.focus({ preventScroll: true });
};
const answer = (n, keep) => { put(); D.now = n; if (!keep) dock(); say(raw(n.a, n.fill)); };
function hear(q, k) {
  document.body.classList.remove('typing'); if ($('#talk')) $('#talk').value = ''; D.whole = false;
  if (screenOf(state) === 'app-open' && k === 'what') { const n = nameOf(S.app); answer({ k: 'change', q, a: '{n} is being changed. The original stays.', fill: { n } }); clearTimeout(changing); changing = setTimeout(() => { D.now = { k: 'change', q, a: '{n} was changed.', fill: { n }, undo: 1 }; dock(); say(raw('{n} was changed.', { n })); }, 2500); return $('#talk').focus(); }
  if (k === 'plan') { put(); S.app = APPS[0]; D.now = { k, q, a: '{n} is open.', fill: { n: nameOf(APPS[0]) } }; D.keep = true; go('app-open', '#talk'); setTimeout(() => { D.keep = false; }, 100); return; }
  if (PLACE[k] && (D.ai || !['app', 'can', 'error', 'code', 'scan'].includes(k))) { put(); D.words = q; set = ''; if (state === k) draw('#talk'); else go(k, '#talk'); return; }
  const end = () => { D.now = { k, q, a: ANSWER[!D.ai && (!ANSWER[k] || ['what', 'sky', 'can'].includes(k)) ? 'noai' : k] ?? ANSWER.what }; draw('#talk'); $('.starts')?.remove(); say(raw(D.now.a)); };
  put(); $$('.here').forEach((x) => x.classList.remove('here')); $('.starts')?.remove();
  if (D.ai && ['sky', 'what'].includes(k)) { D.now = { k, q, a: 'Thinking...', busy: true }; dock(); $('#talk').focus(); clearTimeout(changing); changing = setTimeout(end, 1500); } else end();
}
const byHand = (q, a, k, fill) => { answer({ k, q: raw(q), a, undo: 1, fill }); };
const undoOf = (n) => { n.gone = true; n.fill = {}; n.a = 'Taken back.';
  if (n.k === 'order') { D.listen = n.was ?? 0; n.a = HEARD[D.listen]; } if (n.k === 'tick') { S.cloud = ''; D.stay = true; n.a = 'LM Studio on this computer answers.'; }
  if (n.k === 'may') { D.use.notes = true; n.a = 'Your notes may be looked in again.'; } if (n.k === 'use') { D.use[n.id] = !D.use[n.id]; } if (n.k === 'self') { D.self = !D.self; n.a = D.self ? 'Your question is sent after two seconds of quiet.' : 'Your question is sent when you tap.'; } if (n.k === 'better') { D.better = false; n.a = 'The standard one hears you.'; } };
const plainGo = ACT.go, plainAsk = ACT.ask; bar = () => {};
Object.assign(ACT, {
  go: (v) => { put(); D.whole = false; D.mayOpen = false; $('.app')?.classList.remove('whole'); plainGo(v); },                       // gone on by hand: the line goes to Earlier
  said: (v) => { const q = v ? raw(YOURS[v]) : need('#talk'); if (q) hear(q, v || hears(q)); },
  ask: (v) => { if (state.startsWith('phone')) return plainAsk(v); if (DISPLAY[v]) { put(); D.back = 'home'; S.lens = DISPLAY[v]; D.keep = true; D.now = { k: 'tool', q: raw(v), a: '{n} is open.', fill: { n: raw('On the glasses') } }; D.now = null; go('display', 'h1'); setTimeout(() => { D.keep = false; }, 100); return; } hear(raw(v), hears(raw(v))); },
  halt: () => { clearTimeout(changing); D.now = { ...D.now, busy: false, a: 'Stopped.' }; dock(); $('#talk').focus(); },
  whole: () => { D.whole = !D.whole; if (!D.whole) { put(); } draw(D.whole ? 'h1' : '#talk'); },
  'shut-it': () => { put(); draw('#talk'); }, forget: () => { D.old = []; D.now = null; D.whole = false; draw('#talk'); },
  back: (v) => { const n = v === 'now' ? D.now : D.old[v] ?? D.now; undoOf(n); draw('#talk'); say(raw(n.a)); },
  stay: () => { S.cloud = ''; D.stay = true; D.now = { k: 'stay', q: raw(YOURS.tick), a: 'LM Studio on this computer answers.', gone: true }; draw('#talk'); },
  'use-claude': (v, b) => { const key = $('#your-key'); if (key && !key.value.trim()) { const n = $('#key-note'); n.textContent = raw('Paste the key first.'); n.style.color = 'var(--stop)'; key.closest('.field').classList.add('wrong'); return key.focus(); } if (b.getAttribute('aria-disabled') === 'true') return $('[name=agree]').focus(); S.cloud = 'Anthropic'; D.now = { k: 'tick', q: raw(YOURS.tick), a: 'Claude answers your questions now.', undo: 1 }; draw('.came .btn'); say(raw(D.now.a)); },
  better: () => { D.better = true; $('#licence').hidden = true; byHand('Hears better', 'It is being downloaded. Until then the standard one hears you.', 'better'); }, 'better-off': () => { $('[name=better]').checked = false; $('#licence').hidden = true; $('[name=better]').focus(); },
  'app-stop': () => { D.app = ''; D.now = { k: 'app', q: raw(YOURS.app), a: 'Stopped. Nothing was kept.' }; draw('#talk'); },
  'get-lm': () => { D.get = 'lm'; draw('h1'); clearTimeout(later); later = setTimeout(() => { D.get = ''; D.ai = true; go('home-first'); }, 5000); },
  'get-model': () => { D.get = 'model'; put(); D.now = { k: 'got', q: raw(YOURS.disk), a: 'It is being downloaded. This screen goes on by itself.' }; draw('h1'); clearTimeout(later); later = setTimeout(() => { D.get = ''; D.ai = true; go('home-first'); }, 6000); },
  fix: (v, b) => { b.innerHTML = `<span class="spin"></span>${t('Starting...')}`; b.classList.remove('next'); setTimeout(() => { const q = D.now?.q ?? raw(YOURS.error); D.now = null; D.keep = true; D.now = { k: 'fixed', q, a: 'The server is on. Your glasses answer again.' }; plainGo('home-daily'); setTimeout(() => { D.keep = false; }, 100); }, 1400); },
});
document.addEventListener('input', (e) => {
  if (e.target.name === 'agree' || e.target.id === 'your-key') { const b = $('#use'), key = $('#your-key'), ok = $('[name=agree]').checked && (!key || !!key.value.trim()); b?.classList.toggle('next', ok); b?.setAttribute('aria-disabled', !ok); }
  if (e.target.id !== 'talk') return;
  if (isKey(e.target.value)) { e.target.value = ''; typed(e.target); hear(raw(YOURS.key), 'key'); setTimeout(() => $('#your-key')?.focus({ preventScroll: true }), 150); return; }     // caught before it can be sent
  document.body.classList.toggle('typing', !!e.target.value.trim());
});
document.addEventListener('change', (e) => {
  const f = e.target; if (f.dataset.set === 'listen') { const was = D.listen; D.listen = f.selectedIndex; byHand('Questions are spoken in', HEARD[D.listen], 'order'); D.now.was = was; }
  if (f.name === 'self') { D.self = f.checked; byHand('Send by itself', f.checked ? 'Your question is sent after two seconds of quiet.' : 'Your question is sent when you tap.', 'self'); }
  if (f.name === 'use') { D.use[f.value] = f.checked; D.mayOpen = true; const n = raw(USES.find(([id]) => id === f.value)[1]); byHand('What the assistant may use', f.checked ? '{n} may be used again.' : '{n} is left alone now.', 'use', { n }); D.now.id = f.value; }
  if (f.name === 'from') { if (f.value === '2' && !S.cloud) { put(); D.words = raw(YOURS.tick); set = ''; if (state === 'key') draw(); else go('key', '#your-key'); D.stay = false; setTimeout(() => { if (D.now) { D.now.a = PLACE.tick[2]; dock(); } }, 60); } else if (f.value === '0' && S.cloud) { S.cloud = ''; byHand('Where the answers come from', 'LM Studio on this computer answers.', 'stay'); D.now.undo = 0; draw(); } }
});
addEventListener('resize', () => { const d = $('.line'); if (d) document.documentElement.style.setProperty('--line', `${d.offsetHeight + 8}px`); });
// #phone is the page on the phone in the new look; here it means the phone's code
const toCode = () => { if (location.hash === '#phone') location.replace('#code'); }; addEventListener('hashchange', toCode);
delete $('.rail')?.dataset.key; toCode(); route();
