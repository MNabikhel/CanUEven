// "Make me an app that ...", "make the text shorter", "undo that": apps for the glasses, asked for by
// voice. The work is done in builder/maker.mjs, in the background; the tool "builder" on the
// glasses (glasses/builder.js) asks how it goes and says when the app is ready.
import { wishFor, changeFor, answerKind, whereFor } from '../builder/wish.mjs';
import { glassApps } from './glassapps.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { IDEAS } from '../builder/ideas.mjs';
import { isChinese } from '../lib.mjs';


const WORDS = {
  en: {
    building: (cloud) => `Building your app. It takes ${cloud ? 'a minute or two' : 'a few minutes'}, and the glasses say when it is ready.`, changing: (n) => `Changing "${n}". The glasses say when it is ready.`,
    going: 'Thank you. Building it now.', what: (n) => `What should change in "${n}"? Say it like this: change ${n} so that ...`, undone: (n) => `"${n}" is as it was before the last change. Say "redo that" to put the change back.`, redone: (n) => `"${n}" has the change again.`, copy: (n) => `Making your own version of "${n}". The one that came with CanUEven stays.`, stopped: 'All right. No app is built.', then: (c) => `Then: ${c}. It is offered when the app is ready.`,
    here: 'It was made or changed while Work IQ was on, so the model on this computer does it.', stays: (n) => `"${n}" was made or changed while Work IQ was on. Only a model on this computer may change it. Choose LM Studio on the screen Apps.`,
  },
  zh: {
    building: (cloud) => `正在制作应用。需要${cloud ? '一两分钟' : '几分钟'}，做好后眼镜会告诉你。`, changing: (n) => `正在修改“${n}”。改好后眼镜会告诉你。`,
    going: '谢谢，现在开始制作。', what: (n) => `“${n}”要改什么？可以说：把${n}改成……`, undone: (n) => `“${n}”已恢复到上次修改之前。说“恢复修改”可以改回来。`, redone: (n) => `“${n}”又改回来了。`, copy: (n) => `正在为你另做一个“${n}”。原来的那个不变。`, stopped: '好的，不做了。', then: (c) => `然后：${c}。应用做好后会问你。`,
    here: '它是在 Work IQ 开着时制作或修改的，所以由这台电脑上的模型来改。', stays: (n) => `“${n}”是在 Work IQ 开着时制作或修改的，只能由这台电脑上的模型来改。请在 Apps 页面选择 LM Studio。`,
  },
  'zh-Hant': {
    building: (cloud) => `正在製作應用。需要${cloud ? '一兩分鐘' : '幾分鐘'}，做好後眼鏡會告訴你。`, changing: (n) => `正在修改「${n}」。改好後眼鏡會告訴你。`,
    going: '謝謝，現在開始製作。', what: (n) => `「${n}」要改什麼？可以說：把${n}改成……`, undone: (n) => `「${n}」已恢復到上次修改之前。說「恢復修改」可以改回來。`, redone: (n) => `「${n}」又改回來了。`, copy: (n) => `正在為你另做一個「${n}」。原來的那個不變。`, stopped: '好的，不做了。', then: (c) => `然後：${c}。應用做好後會問你。`,
    here: '它是在 Work IQ 開著時製作或修改的，所以由這台電腦上的模型來改。', stays: (n) => `「${n}」是在 Work IQ 開著時製作或修改的，只能由這台電腦上的模型來改。請在 Apps 頁面選擇 LM Studio。`,
  },
};
const languageOf = (text, ctx) => (!isChinese(String(text ?? '')) ? 'en' : ctx.cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh');
const words = (ctx) => WORDS[ctx.lang] ?? WORDS.en;

export default {
  name: 'builder',
  async match(text, ctx) {
    const { maker } = ctx;
    if (!maker) return null;
    const said = await this.finds(text, ctx);
    if (!said) maker.passed();                                              // something else was talked about
    return said;
  },
  async finds(text, ctx) {
    const { maker } = ctx, asking = maker.answering();
    /** Would another feature take this sentence? */
    const others = async (names) => { for (const other of ctx.features ?? []) if (other.name !== 'builder' && (!names || names.includes(other.name)) && await other.match?.(text, ctx)) return true; return false; };
    if (asking) {
      const kind = answerKind(text);
      if (kind === 'stop') return { do: 'stop', id: asking };
      // "what time is it", "set a timer": the question stays, and comes back on the display
      if (kind === 'answer' && (maker.job(asking).open || !await others(['touch', 'basics', 'app']))) return { do: 'answer', id: asking, text };
    }
    const names = maker.names(), named = changeFor(text, { names });
    if (named) return { do: 'change', ...named };
    const wish = wishFor(text);
    if (wish) return wish.where === 'glasses' ? { do: 'build', ...wish } : null;
    // said while an app is being made and on the display: the change waits until that app is ready
    const making = maker.showing(), then = making && changeFor(text, { names, current: making, open: true });
    if (then?.change && !await others()) return { do: 'then', id: making, change: then.change };
    const { id: current, open } = maker.current(), change = changeFor(text, { names, current, open });
    // "add butter to the list" said while an app is open is still about the list, "add a meeting" about the calendar
    return change && !await others() ? { do: 'change', ...change } : null;
  },
  /** For "what do you know about me?": wishes that are no app yet. "Forget everything" drops them (maker.forget). */
  held({ maker }, why) {
    const jobs = maker?.jobs() ?? [], all = jobs.length, n = (state) => jobs.filter((j) => j.state === state).length, asks = n('asking'), builds = n('building'), failed = n('failed');
    if (!all) return maker?.waits?.() ? { en: 'In memory: a change you asked for, for an app that is ready.', zh: '内存里：你想对一个做好的应用做的修改。', memory: true } : null;
    const en = [asks && `${asks} waiting for your answer`, builds && `${builds} being built`, failed && `${failed} that did not work`].filter(Boolean).join(', ');
    const zh = [asks && `${asks} 个在等你回答`, builds && `${builds} 个正在制作`, failed && `${failed} 个没有做成`].filter(Boolean).join('，');
    return { en: `In memory: what you asked for in ${all === 1 ? 'an app' : `${all} apps`} (${en}).`, zh: `内存里：你想要的 ${all} 个应用（${zh}）。`, memory: true,
      ...(why === 'everything' ? { gone: { en: builds ? 'The app being built is stopped, and what you asked for is gone.' : 'What you asked for in an app that is not finished is gone.', zh: builds ? '正在制作的应用已停止，你的要求也清除了。' : '没有做完的应用，你的要求也清除了。' } } : {}) };
  },
  /** Is what was said about an app whose words stay out of the log? */
  secret: (asked, ctx) => Boolean(asked.id) && ctx.maker.marked(asked.id),
  async run(asked, ctx) {
    const { maker } = ctx, w = words(ctx), watch = (id) => ({ kind: 'builder', do: 'watch', id, lang: ctx.lang });
    try {
      if (asked.do === 'stop') { maker.drop(asked.id); return { reply: w.stopped }; }
      if (asked.do === 'answer') {
        const wish = maker.job(asked.id)?.open ? wishFor(asked.text) : null;  // "an app that counts laps", as the answer to "what should it do?"
        maker.answer(asked.id, wish && !wish.unclear ? wish.wish : asked.text);
        return { reply: w.going, tool: watch(asked.id) };
      }
      if (asked.do === 'then') { maker.later(asked.id, asked.change, ctx.lang); return { reply: w.then(asked.change.replace(/[.。]$/, '')), tool: { ...watch(asked.id), then: asked.change } }; }
      if (asked.do === 'build') {
        const job = maker.begin(asked.wish, { lang: ctx.lang, unclear: asked.unclear, from: 'glasses' });
        if (job.state === 'asking') maker.expect(job.id);
        return { reply: job.question || w.building(ctx.cfg.builder?.provider.cloud), tool: watch(job.id) };
      }
      const name = maker.names().find((a) => a.id === asked.id)?.name ?? '';
      if (asked.undo || asked.redo) {
        maker[asked.undo ? 'undo' : 'redo'](asked.id);
        const called = maker.names().find((a) => a.id === asked.id)?.name ?? name, text = w[asked.undo ? 'undone' : 'redone'](called);     // the change may have given it another name
        return { reply: text, tool: { kind: 'builder', do: 'changed', id: asked.id, name: called, text } };
      }
      if (asked.unclear) return { reply: w.what(name) };
      const job = maker.begin(asked.change, { id: asked.id, lang: ctx.lang, from: 'glasses' });
      const said = w[job.id === asked.id ? 'changing' : 'copy'](name);
      return { reply: job.stays && ctx.cfg.builder?.provider.cloud ? `${said} ${w.here}` : said, tool: watch(job.id) };
    } catch (e) { if (e.code === 'stays') return { reply: w.stays(maker.names().find((a) => a.id === asked.id)?.name || maker.job(asked.id)?.wish || '') }; if (e.status) return { reply: e.message }; throw e; }
  },
  /** The screen Apps on the computer. */
  pc: {
    'GET own-apps': (ctx) => ({ apps: ctx.maker.list(), jobs: ctx.maker.jobs(), putAway: glassApps(ctx).store.putAway().length, builder: ctx.builderView(), ideas: IDEAS,
      connectors: connectorsFor(ctx.folder).list().map(({ id, name }) => ({ id, name })),
      has: ['calendar', 'todos'].filter((kind) => connectorsFor(ctx.folder).find(kind).length) }),
    /** The first screen of an app that is being made, as far as it is there: { sketch: { n, shapes, last } or null }. */
    'GET own-apps-sketch': (ctx, { query }) => ({ sketch: ctx.maker.sketch(String(query.get('id') ?? '')) }),
    /** How the apps that came with CanUEven look, by id. They do not change, so the screen asks once. */
    'GET own-apps-samples': (ctx) => { const { store } = glassApps(ctx); return { samples: Object.fromEntries(store.list().filter((a) => a.included).map(({ id }) => [id, store.sample(id)])) }; },
    'POST own-apps-build': (ctx, { body }) => {
      const asked = wishFor(String(body?.request ?? ''));
      if (!body?.where && whereFor(String(body?.request ?? '')) === 'computer') return { computer: true };   // Enter in the field: where such an app belongs
      return { id: ctx.maker.begin(body?.request, { lang: languageOf(body?.request, ctx), unclear: asked?.unclear, stays: body?.stays === true }).id };
    },
    'POST own-apps-change': (ctx, { body }) => ({ id: ctx.maker.begin(body?.request, { id: String(body?.id), lang: languageOf(body?.request, ctx) }).id }),
    'POST own-apps-answer': (ctx, { body }) => { ctx.maker.answer(String(body?.id), body?.text); },
    'POST own-apps-repair': (ctx, { body }) => ({ id: ctx.maker.repair(String(body?.id)).id }),
    'POST own-apps-redo': (ctx, { body }) => { ctx.maker.redo(String(body?.id)); },
    'POST own-apps-undo': (ctx, { body }) => { ctx.maker.undo(String(body?.id)); },
    'POST own-apps-drop': (ctx, { body }) => { ctx.maker.drop(String(body?.id)); },
    'POST own-apps-delete': (ctx, { body }) => { ctx.maker.remove(String(body?.id)); },
  },
  phone: {
    'GET builder-news': (ctx, { query }) => ctx.maker.news(String(query.get('id') ?? ''), { sketch: Number(query.get('sketch')) || 0, shown: query.get('shown') === '1' }),
    /** The change that was said while the app was made: start it, from a swipe on the ready screen; off: forget it. */
    'POST builder-then': (ctx, { body }) => {
      const id = String(body?.id);
      try { return { id: ctx.maker.goOn(id, body?.off !== true)?.id ?? '' }; } catch (e) {
        if (e.code === 'stays') e.message = (WORDS[body?.lang] ?? WORDS.en).stays(ctx.maker.names().find((a) => a.id === id)?.name ?? '');
        throw e;
      }
    },
    /** The question is on the display: the next thing said is its answer. off: it is not any more. */
    'POST builder-asked': (ctx, { body }) => ctx.maker.expect(String(body?.id), body?.off !== true),
    /** "You decide", from a double tap on the question. */
    'POST builder-decide': (ctx, { body }) => { ctx.maker.answer(String(body?.id), ''); return ctx.maker.news(String(body?.id)); },
  },
};
