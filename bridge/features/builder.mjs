// "Make me an app that ...", "make the text shorter", "undo that": apps for the glasses, asked for by
// voice. The work is done in builder/maker.mjs, in the background; the tool "builder" on the
// glasses (glasses/builder.js) asks how it goes and says when the app is ready.
import { wishFor, changeFor, whereFor } from '../builder/wish.mjs';
import { glassApps } from './glassapps.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { IDEAS } from '../builder/ideas.mjs';
import { isChinese } from '../lib.mjs';


const WORDS = {
  en: {
    building: (cloud) => `Building your app. It takes ${cloud ? 'a minute or two' : 'a few minutes'}, and the glasses say when it is ready.`, changing: (n) => `Changing "${n}". The glasses say when it is ready.`,
    going: 'Thank you. Building it now.', what: (n) => `What should change in "${n}"? Say it like this: change ${n} so that ...`, undone: (n) => `"${n}" is as it was before the last change.`, stopped: 'All right. No app is built.',
  },
  zh: {
    building: (cloud) => `正在制作应用。需要${cloud ? '一两分钟' : '几分钟'}，做好后眼镜会告诉你。`, changing: (n) => `正在修改“${n}”。改好后眼镜会告诉你。`,
    going: '谢谢，现在开始制作。', what: (n) => `“${n}”要改什么？可以说：把${n}改成……`, undone: (n) => `“${n}”已恢复到上次修改之前。`, stopped: '好的，不做了。',
  },
  'zh-Hant': {
    building: (cloud) => `正在製作應用。需要${cloud ? '一兩分鐘' : '幾分鐘'}，做好後眼鏡會告訴你。`, changing: (n) => `正在修改「${n}」。改好後眼鏡會告訴你。`,
    going: '謝謝，現在開始製作。', what: (n) => `「${n}」要改什麼？可以說：把${n}改成……`, undone: (n) => `「${n}」已恢復到上次修改之前。`, stopped: '好的，不做了。',
  },
};
const languageOf = (text, ctx) => (!isChinese(String(text ?? '')) ? 'en' : ctx.cfg.chinese === 'traditional' ? 'zh-Hant' : 'zh');
const words = (ctx) => WORDS[ctx.lang] ?? WORDS.en;

export default {
  name: 'builder',
  says: [{ en: 'Make me an app that counts my push-ups', zh: '给我做一个记俯卧撑的应用', command: true, about: { en: 'The AI builds it, and the glasses say when it is ready.', zh: '由 AI 来做，做好了眼镜会告诉你。' } }],
  async match(text, ctx) {
    const { maker } = ctx;
    if (!maker) return null;
    if (maker.answering()) return { do: 'answer', id: maker.answering(), text };
    const names = maker.names(), named = changeFor(text, { names });
    if (named) return { do: 'change', ...named };
    const wish = wishFor(text);
    if (wish) return wish.where === 'glasses' ? { do: 'build', ...wish } : null;
    const change = changeFor(text, { names, current: maker.currentId() });
    if (!change) return null;
    // "add butter to the list" said while an app is open is still about the list
    for (const other of ctx.features ?? []) if (['basics', 'touch'].includes(other.name) && await other.match?.(text, ctx)) return null;
    return { do: 'change', ...change };
  },
  async run(asked, ctx) {
    const { maker } = ctx, w = words(ctx), watch = (id) => ({ kind: 'builder', do: 'watch', id, lang: ctx.lang });
    try {
      if (asked.do === 'answer') {
        maker.answer(asked.id, asked.text);
        return { reply: w.going, tool: watch(asked.id) };
      }
      if (asked.do === 'build') {
        const job = maker.begin(asked.wish, { lang: ctx.lang, unclear: asked.unclear, from: 'glasses' });
        if (job.state === 'asking') maker.expect(job.id);
        return { reply: job.question || w.building(ctx.cfg.builder?.provider.cloud), tool: watch(job.id) };
      }
      const name = maker.names().find((a) => a.id === asked.id)?.name ?? '';
      if (asked.undo) { maker.undo(asked.id); return { reply: w.undone(name), tool: { kind: 'builder', do: 'changed', id: asked.id, name, text: w.undone(name) } }; }
      if (asked.unclear) return { reply: w.what(name) };
      maker.begin(asked.change, { id: asked.id, lang: ctx.lang, from: 'glasses' });
      return { reply: w.changing(name), tool: watch(asked.id) };
    } catch (e) { if (e.status) return { reply: e.message }; throw e; }
  },
  /** The screen Apps on the computer. */
  pc: {
    'GET own-apps': (ctx) => ({ apps: ctx.maker.list(), jobs: ctx.maker.jobs(), putAway: glassApps(ctx).store.putAway().length, builder: ctx.builderView(), ideas: IDEAS,
      connectors: connectorsFor(ctx.folder).list().map(({ id, name }) => ({ id, name })) }),
    'POST own-apps-build': (ctx, { body }) => {
      const asked = wishFor(String(body?.request ?? ''));
      if (!body?.where && whereFor(String(body?.request ?? '')) === 'computer') return { computer: true };   // Enter in the field: where such an app belongs
      return { id: ctx.maker.begin(body?.request, { lang: languageOf(body?.request, ctx), unclear: asked?.unclear }).id };
    },
    'POST own-apps-change': (ctx, { body }) => ({ id: ctx.maker.begin(body?.request, { id: String(body?.id), lang: languageOf(body?.request, ctx) }).id }),
    'POST own-apps-answer': (ctx, { body }) => { ctx.maker.answer(String(body?.id), body?.text); },
    'POST own-apps-repair': (ctx, { body }) => ({ id: ctx.maker.repair(String(body?.id)).id }),
    'POST own-apps-undo': (ctx, { body }) => { ctx.maker.undo(String(body?.id)); },
    'POST own-apps-drop': (ctx, { body }) => { ctx.maker.drop(String(body?.id)); },
    'POST own-apps-delete': (ctx, { body }) => { ctx.maker.remove(String(body?.id)); },
  },
  phone: {
    'GET builder-news': (ctx, { query }) => ctx.maker.news(String(query.get('id') ?? '')),
    /** The question is on the display: the next thing said is its answer. */
    'POST builder-asked': (ctx, { body }) => ctx.maker.expect(String(body?.id)),
    /** "You decide", from a double tap on the question. */
    'POST builder-decide': (ctx, { body }) => { ctx.maker.answer(String(body?.id), ''); return ctx.maker.news(String(body?.id)); },
  },
};
