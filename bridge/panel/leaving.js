// The one screen before the AI changes from LM Studio to a company's: what that means, and whether to
// delete something here first. Nothing is changed until a button is pressed; Esc stays with LM Studio.
// It answers true only when "Use ..." was pressed and everything that was ticked is gone.
import { make } from './rows.js';
import { traditional } from '../glasses/traditional.js';

const PRODUCT = { openai: ['ChatGPT', 'OpenAI'], anthropic: ['Claude', 'Anthropic'] };

const WORDS = {
  en: {
    title: (p) => `With ${p}, assume nothing is private`,
    goes: (p, c) => `LM Studio keeps your questions on this computer. ${p} does not: what you ask or say to it goes to ${c} over the internet, and ${c}'s terms decide what it keeps.`,
    builds: (p, c) => `LM Studio builds your apps on this computer. ${p} does not: what you say an app should do, and its code, go to ${c} over the internet, and ${c}'s terms decide what it keeps.`,
    other: (p, c) => `What you ask or say now goes to ${c} over the internet, and ${c}'s terms decide what it keeps.`,
    never: 'Papers and pictures are never sent. What your apps saved is sent only if you allow it.',
    first: 'Delete personal info first?', already: 'Delete personal info?', all: 'All of it', gone: 'Deleted from this computer. This cannot be undone.',
    stay: 'Stay with LM Studio', use: (p) => `Use ${p}`, both: (p) => `Delete what I ticked and use ${p}`, nothing: (words) => `${words}, delete nothing`,
    del: 'Delete what I ticked', keep: 'Keep it as it is', back: 'Back to LM Studio',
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
    never: '文件和图片绝不会发送。应用里保存的内容，只有在你允许时才会发送。',
    first: '要先删除个人信息吗？', already: '要删除个人信息吗？', all: '全部', gone: '从这台电脑上删除，无法恢复。',
    stay: '继续用 LM Studio', use: (p) => `使用 ${p}`, both: (p) => `删除勾选的并使用 ${p}`, nothing: (words) => `${words}，什么都不删`,
    del: '删除勾选的', keep: '保持原样', back: '改回 LM Studio',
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
    get('holding').then((h) => ({ id: 'talk', n: h.questions, wipe: () => post('holding/forget', {}) })),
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

/** to: 'openai' | 'anthropic'. local: the AI is LM Studio now (else: from one company to another, the warning only).
 *  builds: only the model that builds apps changes. info: it is already so (chosen in the settings file).
 *  check(): tried before anything is deleted, such as the key. Answers true, false (stay), or in info mode 'back' | 'keep'. */
export function leaving({ to, local = true, builds = false, info = false, language = 'en', get, post, check, forgotten }) {
  const zh = language !== 'en', W = WORDS[zh ? 'zh' : 'en'], text = (s) => (language === 'zh-Hant' ? traditional(s) : s);
  const [product, company] = PRODUCT[to];
  return new Promise((done) => {
    const box = make('dialog', { className: 'leaving' }), title = make('h3', { id: 'leaving-title', textContent: text(W.title(product)) });
    box.setAttribute('aria-labelledby', 'leaving-title'); box.translate = false;
    const button = (words, className = 'btn') => make('button', { type: 'button', className, textContent: text(words) });
    const stay = button(info ? W.keep : W.stay, 'btn next'), use = info ? button(W.back) : button(W.use(product)), both = button('');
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
    async function draw() {
      try { rows = await holdings({ get, post }); } catch { rows = []; }
      ticks = []; all = null;
      if (!rows.length) return part.replaceChildren();
      const lines = rows.map((r) => { const [tick, label] = line(W[r.id], counted(r)); tick.disabled = Boolean(r.unread); tick.dataset.id = r.id; tick.onchange = drawButtons; ticks.push(tick); return label; });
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
        try { await r.wipe(); if (r.id === 'talk') talk = true; } catch { failed.push(W[r.id]); }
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
    const said = make('p', { textContent: text(local ? (builds ? W.builds : W.goes)(product, company) : W.other(product, company)) });
    box.append(title, said, make('p', { className: 'small soft', textContent: text(W.never) }), part, note, make('div', { className: 'buttons' }, stay, use, both));
    const open = () => { document.body.append(box); box.showModal(); stay.focus(); };
    if (local) draw().then(open); else open();
  });
}
