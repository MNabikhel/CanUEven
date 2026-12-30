// The one screen before the AI changes to a company's: what that means, and, from LM Studio, whether to
// delete something here first. Nothing is changed until a button is pressed; Esc stays with the AI there is.
// It answers true only when "Use ..." was pressed and everything that was ticked is gone.
import { make } from './rows.js';
import { traditional } from '../glasses/traditional.js';
import { COPILOT_ZH, TRAINS } from '../glasses/copilot-words.js';

const PRODUCT = { openai: ['ChatGPT', 'OpenAI'], anthropic: ['Claude', 'Anthropic'], copilot: ['GitHub Copilot', 'GitHub'] };

const WORDS = {
  en: {
    title: (p) => `With ${p}, assume nothing is private`,
    goes: (p, c) => `LM Studio keeps your questions on this computer. ${p} does not: what you ask or say to it goes to ${c} over the internet, and ${c}'s terms decide what it keeps.`,
    builds: (p, c) => `LM Studio builds your apps on this computer. ${p} does not: what you say an app should do, and its code, go to ${c} over the internet, and ${c}'s terms decide what it keeps.`,
    other: (p, c) => `What you ask or say now goes to ${c} over the internet, and ${c}'s terms decide what it keeps.`,
    workIq: (c) => `Work IQ will be switched off. Questions about your work then go to ${c} too.`,
    // only the model that builds apps goes from one company to another: the questions stay where they are
    moves: (p, c) => `What you say an app should do, and its code, now go to ${c} over the internet, and ${c}'s terms decide what it keeps. Your questions go where they went before.`,
    never: 'Papers and pictures are never sent. What an app saved can go along when that app asks the AI, or when you tap Send.', unsent: 'Papers and pictures are never sent.',
    // GitHub Copilot: two companies get the words, and what an app saved goes along only with that app's own question
    copilot: {
      goes: 'LM Studio keeps your questions on this computer. GitHub Copilot does not: what you ask or say to it goes to GitHub over the internet, and from there to the company that made the model. Their terms decide what they keep, and GitHub does not say clearly for how long.',
      builds: 'LM Studio builds your apps on this computer. GitHub Copilot does not: what you say an app should do, and its code, go to GitHub over the internet, and from there to the company that made the model. Their terms decide what they keep, and GitHub does not say clearly for how long.',
      other: 'What you ask or say now goes to GitHub over the internet, and from there to the company that made the model. Their terms decide what they keep, and GitHub does not say clearly for how long.',
      moves: 'What you say an app should do, and its code, now go to GitHub over the internet, and from there to the company that made the model. Their terms decide what they keep, and GitHub does not say clearly for how long. Your questions go where they went before.',
      costs: "It uses your Copilot allowance, or your company's, and extra use may cost money. At work, ask IT first.", trains: TRAINS,
      never: 'Papers and pictures are never sent. What an app saved can go along when that app asks the AI.',
    },
    first: 'Delete personal info first?', already: 'Delete personal info?', all: 'All of it', gone: 'Deleted from this computer. This cannot be undone.',
    stay: (p) => `Stay with ${p}`, same: 'Change nothing', use: (p) => `Use ${p}`, both: (p) => `Delete what I ticked and use ${p}`, nothing: (words) => `${words}, delete nothing`,
    del: 'Delete what I ticked', keep: 'Keep it as it is', back: 'Back to LM Studio',
    also: {
      talk: () => 'This conversation', texts: (n) => `${n} ${n === 1 ? 'text' : 'texts'} waiting on Home`, along: (n) => `${n} ${n === 1 ? 'text' : 'texts'} you took along`, carried: () => 'the copy of the timers and lists', appReminders: (n) => `${n} ${n === 1 ? 'reminder' : 'reminders'} set by an app`,
      building: (n) => `${n} ${n === 1 ? 'app' : 'apps'} being built`, picture: () => 'the picture in use',
    },
    withGlasses: (names) => (names.length > 1 ? `${names.join(', ')}, and any timers, lists and steps on the glasses` : `${names[0]}, and any timers and lists on the glasses`),
    wait: 'One moment...', failed: (names) => `Not switched. Still on this computer: ${names}.`, left: (names) => `Still on this computer: ${names}.`,
    unread: 'cannot be read', and: ', ',
    talk: 'This conversation, and any timers and lists on the glasses', notes: 'Notes and remembered lines', reminders: 'Reminders for other days',
    talks: 'Your talks', apps: 'What your apps saved', words: 'My words', papers: 'Your papers', cards: 'Your cards',
    count: { talk: ['question', 'questions'], notes: ['note', 'notes'], reminders: ['reminder', 'reminders'], talks: ['talk', 'talks'], apps: ['app', 'apps'], words: ['word', 'words'], papers: ['paper', 'papers'], cards: ['set', 'sets'] },
  },
  zh: {
    title: (p) => `使用 ${p}，请当作没有任何隐私`,
    goes: (p, c) => `LM Studio 把你的问题留在这台电脑上。${p} 不是这样：你问的、说的内容会经互联网发送给 ${c}，保留什么由 ${c} 的条款决定。`,
    builds: (p, c) => `LM Studio 在这台电脑上制作应用。${p} 不是这样：你对应用的要求和应用的代码会经互联网发送给 ${c}，保留什么由 ${c} 的条款决定。`,
    other: (p, c) => `今后你问的、说的内容会经互联网发送给 ${c}，保留什么由 ${c} 的条款决定。`,
    workIq: (c) => `Work IQ 会被关闭。之后关于工作的问题也会发送给 ${c}。`,
    moves: (p, c) => `今后你对应用的要求和应用的代码会经互联网发送给 ${c}，保留什么由 ${c} 的条款决定。你的提问去哪里不变。`,
    never: '文件和图片绝不会发送。应用向 AI 提问时，或你点“发送”时，应用里保存的内容可能一起发送。', unsent: '文件和图片绝不会发送。',
    copilot: {
      goes: 'LM Studio 把你的问题留在这台电脑上。GitHub Copilot 不是这样：你问的、说的内容会经互联网发送给 GitHub，再转给制作模型的公司。保留什么由它们的条款决定，GitHub 没有说清楚会保留多久。',
      builds: 'LM Studio 在这台电脑上制作应用。GitHub Copilot 不是这样：你对应用的要求和应用的代码会经互联网发送给 GitHub，再转给制作模型的公司。保留什么由它们的条款决定，GitHub 没有说清楚会保留多久。',
      other: '今后你问的、说的内容会经互联网发送给 GitHub，再转给制作模型的公司。保留什么由它们的条款决定，GitHub 没有说清楚会保留多久。',
      moves: '今后你对应用的要求和应用的代码会经互联网发送给 GitHub，再转给制作模型的公司。保留什么由它们的条款决定，GitHub 没有说清楚会保留多久。你的提问去哪里不变。',
      costs: '它会用掉你或你公司的 Copilot 额度，超出后可能要付费。在公司使用前，请先问 IT 部门。', trains: COPILOT_ZH[TRAINS],
      never: '文件和图片绝不会发送。应用向 AI 提问时，应用里保存的内容可能一起发送。',
    },
    first: '要先删除个人信息吗？', already: '要删除个人信息吗？', all: '全部', gone: '从这台电脑上删除，无法恢复。',
    stay: (p) => `继续用 ${p}`, same: '什么都不改', use: (p) => `使用 ${p}`, both: (p) => `删除勾选的并使用 ${p}`, nothing: (words) => `${words}，什么都不删`,
    del: '删除勾选的', keep: '保持原样', back: '改回 LM Studio',
    also: { talk: () => '本次对话', texts: (n) => `${n} 段在主页等着的文字`, along: (n) => `${n} 段随身带着的内容`, carried: () => '计时和清单的副本', appReminders: (n) => `${n} 个应用设的提醒`, building: (n) => `${n} 个正在制作的应用`, picture: () => '正在使用的图片' },
    withGlasses: (names) => (names.length > 1 ? `${names.join('、')}，以及眼镜上的计时、清单和步骤` : `${names[0]}，以及眼镜上的计时和清单`),
    wait: '请稍候……', failed: (names) => `没有切换。这些还在电脑上：${names}。`, left: (names) => `这些还在电脑上：${names}。`,
    unread: '无法读取', and: '、',
    talk: '本次对话，以及眼镜上的计时和清单', notes: '笔记和记住的话', reminders: '其他日子的提醒',
    talks: '你的讲稿', apps: '应用里保存的内容', words: '我的词语', papers: '你的文件', cards: '你的卡片',
    count: { talk: '个问题', notes: '条', reminders: '个提醒', talks: '篇', apps: '个应用', words: '个词语', papers: '份', cards: '组' },
  },
};

/** What is held on this computer, by the pages that already count and delete it. get(name) answers the JSON.
 *  Each row: { id, n, wipe() }. A row is there only when there is something; one that cannot be read says so. */
export function holdings({ get, post }) {
  const gone = async (name, body) => { const got = await post(name, body); if (got?.left) throw new Error('left'); };
  const each = (name, ids) => async () => { for (const id of ids) await post(name, { id }); };
  return Promise.all([
    // forget everything: the timers and lists live on the glasses, which this computer cannot count, so this row is always there
    // forget everything: the timers and lists live on the phone, which this computer cannot count, so this line is always there
    get('holding').then((h) => ({ id: 'talk', n: h.questions, more: ['texts', 'along', 'carried', 'appReminders', 'building', 'picture'].filter((k) => h[k]).map((k) => [k, Number(h[k])]), wipe: () => post('holding/forget', {}) })),
    ...[
      ['notes', 'pc/kept', (d) => d.items.map((i) => i.id), (ids) => () => gone('pc/kept-delete-all', { ids })],
      ['reminders', 'pc/reminders', (d) => d.ids, (ids) => () => gone('pc/reminders-clear', { ids })],
      ['talks', 'pc/stage-talks', (d) => d.talks.map((t) => t.id), (ids) => each('pc/stage-delete', ids)],
      ['apps', 'pc/glassapps', (d) => d.apps.filter((a) => a.kept > 0).map((a) => a.id), (ids) => each('pc/glassapp-forget', ids)],
      ['words', 'pc/words', (d) => d.words.map((w) => w.word), (words) => async () => { await post('pc/words', { removeAll: true, words }); }],
      ['papers', 'pc/papers', (d) => d.papers.map((p) => p.id), (ids) => () => gone('pc/papers-clear', { ids })],
      ['cards', 'pc/cards', (d) => d.sets.map((s) => s.id), (ids) => () => post('pc/cards-delete', { ids })],
    ].map(([id, route, ids, wipe]) => get(route).then((d) => { const list = ids(d); return list.length ? { id, n: list.length, wipe: wipe(list) } : null; }, () => ({ id, n: 0, unread: true }))),
  ]).then((rows) => rows.filter(Boolean));
}

/** to: 'openai' | 'anthropic' | 'copilot'. local: the AI is LM Studio now (else: from one company to another, the warning only).
 *  from: the one in use now, 'lmstudio' or a company as in to; the button that changes nothing names it.
 *  builds: only the model that builds apps changes. workIq: Work IQ is on, and goes off with this choice (settings.mjs). info: it is already so (chosen in the settings file).
 *  check(): tried before anything is deleted, such as the key. Answers true, false (stay), or in info mode 'back' | 'keep'. */
const showing = new WeakSet();               // the page on which the screen is being made or is open
/** null: it is there already, and the one who asked first gets the answer. */
export function leaving(asked) {
  const page = globalThis.document;
  if (showing.has(page)) return Promise.resolve(null);
  showing.add(page);
  return screen(asked).finally(() => showing.delete(page));
}
function screen({ to, local = true, from = local ? 'lmstudio' : '', builds = false, workIq = false, info = false, language = 'en', get, post, check, forgotten }) {
  const zh = language !== 'en', W = WORDS[zh ? 'zh' : 'en'], text = (s) => (language === 'zh-Hant' ? traditional(s) : s);
  const [product, company] = PRODUCT[to], now = from === 'lmstudio' ? 'LM Studio' : PRODUCT[from]?.[0], staying = now ? W.stay(now) : W.same;
  return new Promise((done) => {
    const box = make('dialog', { className: 'leaving' }), title = make('h3', { id: 'leaving-title', textContent: text(W.title(product)) });
    box.setAttribute('aria-labelledby', 'leaving-title'); box.translate = false;
    const button = (words, className = 'btn') => make('button', { type: 'button', className, textContent: text(words) });
    const stay = button(info ? W.keep : staying, 'btn next'), use = info ? button(W.back) : button(W.use(product)), both = button('');
    stay.autofocus = true; both.hidden = true;
    const part = make('div', {}), note = make('p', { className: 'small' });
    note.setAttribute('role', 'status'); note.hidden = true;
    let rows = [], ticks = [], all, busy = false, ended = false;
    const picked = () => rows.filter((r, i) => ticks[i]?.checked);
    const drawButtons = () => {
      const some = picked();
      both.hidden = !some.length;
      both.textContent = text(info ? W.del : W.both(product));
      // with something ticked, the buttons beside it say that they delete nothing: one is easily pressed by mistake
      for (const [b, words] of info ? [[stay, W.keep], [use, W.back]] : [[use, W.use(product)]]) b.textContent = text(some.length ? W.nothing(words) : words);
      if (all) all.checked = ticks.every((t) => t.checked || t.disabled) && some.length > 0;
    };
    const line = (words, more) => { const tick = make('input', { type: 'checkbox' }); return [tick, make('label', { className: 'option' }, tick, make('span', { textContent: text(more ? `${words} · ${more}` : words) }))]; };
    const counted = (r) => (r.unread ? W.unread : !r.n ? '' : zh ? `${r.n} ${W.count[r.id]}` : `${r.n} ${W.count[r.id][r.n === 1 ? 0 : 1]}`);
    // the conversation line names everything that goes with it: all of it is what "forget everything" takes
    const name = (r) => (r.id === 'talk' ? W.withGlasses(['talk', ...(r.more ?? []).map(([k]) => k)].map((k) => W.also[k](r.more?.find(([x]) => x === k)?.[1]))) : W[r.id]);
    async function draw() {
      try { rows = await holdings({ get, post }); } catch { rows = []; }
      ticks = []; all = null;
      if (!rows.length) return part.replaceChildren();
      const lines = rows.map((r) => { const [tick, label] = line(name(r), counted(r)); tick.disabled = Boolean(r.unread); tick.dataset.id = r.id; tick.onchange = drawButtons; ticks.push(tick); return label; });
      const [every, label] = line(W.all); all = every; all.dataset.id = 'all';
      all.onchange = () => { for (const t of ticks) if (!t.disabled) t.checked = all.checked; drawButtons(); };
      part.replaceChildren(make('h4', { textContent: text(info ? W.already : W.first) }), ...lines, label, make('p', { className: 'small soft', textContent: text(W.gone) }));
      drawButtons();
    }
    const end = (answer) => { if (ended) return; ended = true; box.onclose = null; box.close?.(); box.remove(); done(answer); };
    async function wipe() {
      const failed = [];
      let talk = false;
      for (const r of picked()) {
        try { await r.wipe(); if (r.id === 'talk') talk = true; } catch { failed.push(name(r)); }
      }
      if (talk) forgotten?.();
      return failed;
    }
    async function go(answer, deleting) {
      if (busy) return;
      busy = true; for (const b of [stay, use, both]) b.setAttribute('aria-disabled', 'true');
      let failed = [];
      if (deleting) {
        note.hidden = false; note.textContent = text(W.wait);
        try { await check?.(); failed = await wipe(); } catch (e) { note.textContent = e.message; busy = false; for (const b of [stay, use, both]) b.removeAttribute('aria-disabled'); return; }
      }
      busy = false; for (const b of [stay, use, both]) b.removeAttribute('aria-disabled');
      if (!failed.length) return end(answer);
      note.hidden = false; note.textContent = text((info ? W.left : W.failed)(failed.join(W.and)));      // nothing is switched
      await draw();
    }
    stay.onclick = () => go(info ? 'keep' : false);
    use.onclick = (e) => { if (!(e?.detail > 1)) go(info ? 'back' : true); };
    both.onclick = (e) => { if (!(e?.detail > 1)) go(info ? 'keep' : true, true); };
    box.oncancel = (e) => { e?.preventDefault?.(); if (!busy) end(info ? null : false); };
    box.onclose = () => end(info ? null : false);
    const way = !local ? (builds ? 'moves' : 'other') : builds ? 'builds' : 'goes', more = to === 'copilot' ? W.copilot : null;
    const said = make('p', { textContent: text(more ? more[way] : W[way](product, company)) });
    box.append(title, said, ...(workIq && !builds && !info ? [make('p', { textContent: text(W.workIq(company)) })] : []), ...(more ? [make('p', { textContent: text(more.costs) }), make('p', { textContent: text(more.trains) })] : []), make('p', { className: 'small soft', textContent: text(builds ? W.unsent : (more ?? W).never) }), part, note, make('div', { className: 'buttons' }, stay, use, both));
    const open = () => { document.body.append(box); box.showModal(); stay.focus(); };
    if (local) draw().then(open); else open();
  });
}
