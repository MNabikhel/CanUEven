// What CanUEven can do besides answering a question. Each feature is a file of its own in this
// folder, and has a line in FEATURES. A question goes to the first one that wants it, before
// the model sees it; when none does, it is an ordinary question.
//
// A feature is an object with
//   name              its name in the log ("basics"); the log never gets the words themselves
//   match(text, ctx)  what is asked for (any object), or null when the sentence is not for this
//                     feature. Narrow on purpose: an ordinary question must stay one. May be async.
//   run(asked, ctx)   -> { reply, tool? }: reply is plain text, for a screen without the tools
//                     and for a screen reader; tool opens on the glasses (see glasses/index.js)
//                     still: true when the answer before it is still the one "keep that" means
//   says              what "help" lists for it, at most three: [{ en, zh, command, about }], or a function
//                     of ctx that answers this list. command: true for a complete sentence that works as it
//                     stands (a tap on it asks it); without it the person has to fill something in
//                     ("Remember that ..."). about: { en, zh }, one line on what it does. Leave out what
//                     these settings can't do. lines: { en: [], zh: [] }, what a tap shows instead of
//                     asking. like: { en, zh }, an example of how a sentence that ends in ... can end. May be left out.
//   group             under which heading of help they stand: an id of GROUPS in glasses/sayings.js. One sentence
//                     can have a group of its own. Without one: with the questions
//   lacks(ctx)        the ids of its examples in glasses/sayings.js that cannot be used yet, such as with nothing connected
//   ready(ctx)        false while these settings switch it off: then "help" leaves its sentences out
//   claims(text, ctx) true when a sentence that touch.mjs would answer is meant for this feature after all
//   onDisplay(text, ctx)  true when a sentence is a command for what is on the display now ("continue" on a step):
//                     then no other feature is asked, nor the last answer changed
//   held(ctx, why)    { en, zh, few }: one line about what it keeps on this computer and where to delete it,
//                     or null: for "what do you hold?" and "forget everything". May be async, and left out.
//                     For something in memory only: { en, zh, memory: true, gone: { en, zh }, questions },
//                     with what to say once it is forgotten (why: 'everything' or 'new' when that is about to happen), and how many questions it holds outside the conversation
//   quiet             true: its sentences are left out of the log, also with LOG_TEXT=1
//   passed()          another feature took the question; forget(): the conversation was forgotten
//   phone             { 'GET name': fn, 'POST name': fn }: addresses for the page on the phone, at
//                     "do/name". fn(ctx, { query, body }) answers an object, sent as JSON.
//   pc                the same, only for CanUEven's own screens on this computer. fn.most: how many
//                     bytes it takes, when that is more than 2 MB (a file the owner adds)
//   comesNext(text, about)  a new question has come in, before anything is done with it (text can be '', about: what is
//                     on the display): what still writes for an earlier one ends. May be left out.
//   forget(why)       the conversation is forgotten: forget what the feature holds in memory about it. why: 'idle' (its
//                     time ran out, at once with FORGET_AFTER_MIN=0), 'new' (a new conversation), 'everything' or
//                     'settings' (another model, Work IQ). What the page is about to fetch, or a tap is to confirm,
//                     has a short time of its own and outlives 'idle'. May be left out.
//   talks: true       the two of talk.mjs, which ask the others
//   last: true        asked after all the others, wherever its line stands
//
// ctx, made by server.mjs for each request:
//   text, zh, lang    the question; is it Chinese; 'en', 'zh' or 'zh-Hant'
//   tools             true when the screen that asked can open a tool (the phone page), not only show text
//   about             what is on the glasses while the question is asked, when a tool said so (about() in
//                     glasses/index.js): { kind, ... }, or null. It comes from the page: only words, never an order
//   has               the kinds of tools the page still holds behind the display (a timer that runs, a list): ['timer']
//   last              the question before this one: { text, timers, answered }, or null
//   since             a mark that is new after a start and after another model, service or Work IQ switch. A tool
//                     whose words the page sends back for a model gets it (COMES_BACK in server.mjs) and has to
//                     bring it back (settingsChanged in said.mjs)
//   zone              the time zone the phone says it is in ("Europe/Berlin"), or ''. Not checked
//   typed             true when it was typed, false when it was spoken
//   cfg               the settings now (cfg.provider.cloud, cfg.workIq, cfg.chinese ...)
//   mark              '(not from Work IQ)' while Work IQ is on, for words the model makes up; else ''
//   write({ system, want, enough, most, history })  asks the model, in turn with other questions; does not start
//                     the idle time again, which keepInTalk and stay do;
//                     answers its text. enough(sofar): true stops it early, a small model rambles on.
//                     picture: a data: address that goes with the first message, never to a cloud
//                     service. show: true lets the phone show the answer while it is written;
//                     show(sofar) says which words of it, '' for none yet.
//                     unless: an AbortSignal that calls it off, also while it waits for its turn
//                     asIs: true leaves out the note "answer in Chinese" and keeps the characters as written
//                     whole: true answers '' when the length limit cut the reply off, not half of it
//                     free: a promise: once it is there, the next question no longer waits for the rest of this answer
//   hear(pcm, languages)  a recording (16 kHz, 16-bit, mono) as text, in one of these languages
//                     ("es", "en"): { text, language, ahead }; language is null when it cannot be told
//   script(text)      Chinese text in the characters chosen in Settings
//   talk()            the conversation so far, a copy: [{ role, content }]
//   keepInTalk(q, a, seen)  makes a question and its answer part of the conversation, unless that was forgotten since.
//                     Answers a function that puts more words in the answer's place while it is still being written
//                     seen: { id, turn, note } of an answer from a picture (photo.mjs), so that "tell me more" looks again
//   aside             true when the last thing answered is not in the conversation (a list, a timer)
//   before            what that was, for "put that on my computer" (deskSaw in desk.mjs), or null
//   features          FEATURES, for the one that lists what can be said
//   forget(why), apps()  forget the conversation ('new' or 'everything'); how many apps are under Apps, those being built too
//   model()           the name of the model that answers now; fails when there is none
//   here              did the request come from this computer itself (the simulator, Try it)
//   stay(atLeast)     starts the idle time before the conversation is forgotten again (at least so many ms)
//   folder            the folder for what the person asks to keep (made when first written to)
//   appsFolder        the folder with the apps
//   later(more)       a ctx like this one that outlives the request (no cancel), with the settings as they are when it is called
//   hears(pcm)        the words in a recording (16 kHz, 16-bit, mono), '' when there are none
//   encrypted, cancel did the request come over an encrypted connection; the phone has gone away
import crypto from 'node:crypto';
import builder from './builder.mjs';
import assistant, { partOff, several, everywhere, offPart, withOff, switchedOff, wholly } from './assistant.mjs';
import { onlyAsks, cleaned } from '../assistant/whole.mjs';
import { notUsed, inParts } from '../assistant/nothing.mjs';
import { words } from '../assistant/say.mjs';
import touch from './touch.mjs';
import basics, { stopsOnly, listSaidWhole } from './basics.mjs';
import { saidWhole } from '../talk/again.mjs';
import stopAt from './stop-at.mjs';
import drawn from './drawn.mjs';
import shape, { aboutShape } from './shape.mjs';
import captions from './captions.mjs';
import steps, { aboutStep } from './steps.mjs';
import walk from './walk.mjs';
import stage from './stage.mjs';
import along from './along.mjs';
import carried from './carried.mjs';
import practice from './practice.mjs';
import cards from './cards.mjs';
import brief from './brief.mjs';
import papers from './papers.mjs';
import sure from './sure.mjs';
import interpreter from './interpreter.mjs';
import connect, { connectedTodos, waitingQuestion } from './connect.mjs';
import kept, { keptWords } from './kept.mjs';
import older from './older.mjs';
import hears from './hears.mjs';
import reminders, { calledByName } from './reminders.mjs';
import { lostReminder } from './timers.mjs';
import photo from './photo.mjs';
import speech from './speech.mjs';
import glassapps, { byName } from './glassapps.mjs';
import shortcut from './shortcut.mjs';
import { inPlainChinese, simplifier } from './chinese.mjs';
import { asks, onlyReads, orderFirst, remarked, timesSomething, toldOfEarlier } from './chinese-question.mjs';
import { sameBreath } from './calledoff.mjs';
import { toolOff } from './off.mjs';
import { onlyTold, acts, askedToAdd, wished, unjoined } from './told.mjs';
import { keptAfterAll } from './reminders.mjs';
import size from './size.mjs';
import desk from './desk.mjs';
import talk, { surely } from './talk.mjs';
import cant from './cant.mjs';
import takeback from './takeback.mjs';
import { closesCard } from './closes-card.mjs';
import { onLine } from './on-line.mjs';
import bare from '../assistant/bare.mjs';
import thread from './thread.mjs';
import { stopwatch, counter } from './counting.mjs';
import day from './day.mjs';

export const FEATURES = [
  closesCard,                              // "no thanks" to a card on the display: before what runs behind it hears a "cancel" in that
  onLine,                                  // "pause", "five more minutes": what the lowest line of the open app offers
  older,                                   // timers and a list kept from before: only their number is known here
  sameBreath,                              // "三点提醒我开会，算了": first of all, before what would set it
  wholly,                                  // a sentence with several orders and a take-back in it: before anything sees a half of it
  takeback,                                // "never mind" right after an order: that order, and no older one
  partOff,                                 // one part is switched off: the rest is done, and that part named
  bare,                                    // "add three hundred": nothing for a shopping list
  surely,                                  // before all: two wishes in one sentence, and what nobody else can mean
  builder,                                 // first: it may be waiting for the answer to its question
  thread,                                  // "make it longer", "is it done yet": what was last spoken of
  several,                                 // "... and ...": only when each part is surely an order (assistant/)
  byName,                                  // "open Tea Timer" is the app of that name, not the timer
  stopwatch, counter,                      // before touch: "start counting again" is not a new conversation
  size,                                    // bigger letters: before the AI, which would say that it did it
  touch,
  along,                                   // whole sentences only: "done with these" is no list and no app
  desk,                                    // before the others: "put that on my computer" is a whole sentence of its own
  walk,                                    // before steps: what stands in the wearer's own papers is shown, not made up
  steps,
  stopAt,                                  // "cancel my 9:30 alarm": before reminders and basics, which would take the time for a name
  reminders,                               // before basics: a reminder for another day; times within today stay timers
  waitingQuestion,                         // connect-more: only held() and forget(), for a question that waits for a connection
  connectedTodos,                          // before basics: "add milk to my to-do list" is for the list the owner connected, when there is one
  basics,
  drawn,
  shape,                                   // "how does rain form" as a picture; with a tool on the display it is a question about that
  glassapps,
  captions,
  stage,
  practice,
  cards,
  sure,                                    // before kept: "what is 15 plus 8" is a sum, whatever was kept
  interpreter,
  brief,                                   // before papers, connect and kept: it looks in all of them for "brief me on Priya"
  papers,                                  // before kept: "in my papers" names the papers
  connect,                                 // after sure: "what day is tomorrow" is worked out, "what do I have tomorrow" is looked up
  everywhere,                              // before kept: "what do I have about ..." looks in more than the notes
  kept,                                    // after the others: a question about something kept is one only when nothing else wants it
  hears,                                   // after kept: only what none of the others wants goes to an app that listens for it
  talk,                                    // what no feature knows word for word, said the way people talk
  keptWords,                               // near the end: with a cloud service, what asks to be kept is not sent
  lostReminder,                            // after kept, which has "remind me that ..."; before the AI, which would say that it is done
  calledByName,                            // "forget the bins", when nothing else wants it
  stopsOnly,                               // "cancel timer 930" that nobody knew: stopped or said here, never started
  aboutStep,                               // after all of them: whatever else is asked while a step is on the display
  aboutShape,
  assistant,                               // what no feature for one order wanted: another way to say it, or the model picks the steps
  cant,                                    // what nothing above does: said, with the nearest thing there is
  photo,                                   // it says last: true, with a picture held it wants every question
  speech,
  shortcut,                                // no sentences: a button on Home and in Settings
  carried,                                 // no sentence: the copy of the timers and lists for the phone's next page
  day,                                     // the day on the first screen: only what the page asks for, no sentence
];

/** The first feature that wants this question: { feature, asked }, or null. */
const ORDERS = ['talk', 'basics', 'reminders', 'takeback', 'calledoff', 'assistant'];
const TEXT_EN = /^(?:(?:please|pls|can you|could you|would you|will you|help me(?: to)?|i need you to|hey|ok(?:ay)?)[, ]+)*(?:write|draft|compose|rewrite|rephrase|reword|proofread|translate|explain|summari[sz]e)\b/i;
const TEXT_ZH = /^(?:请|請|麻烦|麻煩|帮我|幫我|帮忙|幫忙|给我|給我|你|能不能|可以)*(?:写|寫|起草|撰写|撰寫|翻译|翻譯|解释|解釋|总结|總結|改写|改寫|润色|潤色|概括)/u;
// still an order: "write milk on my list", "write down: call Sam", "write a shopping list", 写下, 写到清单上
const STILL_EN = /\bwrite (?:(?:this|that|it) )?down\b|^(?![^,]*\b(?:message|note|e-?mail|letter|apology|reply|poem|story|because|saying|asking|telling)\b)[^,]*\bwrite\b.{0,60}\b(?:on|to|onto|in|into) (?:my|the|our) (?:[\w-]+ )?list(?: please)?[.!]*$|\bwrite (?:(?:me|us) )?(?:a|my|the) (?:[\w-]+ ){0,2}list\b(?! of (?:reasons|ideas))/i;
const STILL_ZH = /(?:写|寫)(?:下|到|进|進|在|上)|(?:写|寫)(?:一)?(?:个|個|张|張|份)[^，,。]{0,8}(?:清单|清單|单子|單子)/u;
function asksForText(text) {
  const s = String(text ?? '').trim();
  if (TEXT_EN.test(s)) return !STILL_EN.test(s);
  return TEXT_ZH.test(s) && !STILL_ZH.test(s);
}
// "can I see the water counter for a sec": the second is how one asks, and no length of time
const A_LOOK = /^((?:(?:can|could|may) (?:i|we|you) |(?:please |just )*(?:let me )?)(?:just |please )?(?:see|show(?: me)?|open|view|check|look at|peek at|have a (?:look|peek) at|bring up|pull up)\b(?![^,]*\b(?:timer|countdown|alarm)\b).*?) (?:just )?(?:for )?(?:a|one) (?:quick )?(?:sec|second|mo|moment|minute|bit)(?= please\b|[?.!]*$)/i;
// "a timer for the concrete, no, the kettle": the name that was taken back goes with its "no"
const NOT_A_THING = /\d|\b(?:seconds?|minutes?|hours?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|half|no|not|don't|stop|cancel|wait|please|thanks|thank you|never ?mind|set|start|add|and)\b/i;
const RENAMED = /(\b(?:timer|countdown)\b[^,]*?\bfor )((?:(?:the|my) )?[a-z' -]{2,30}?), ?(?:(?:no|nope|sorry|i mean|i meant|actually|or rather|make that)(?:[, ]+wait)?[, ]+)+(?:for )?((?:(?:the|my) )?[a-z' -]{2,30}?)(?=[.!]*$|,)/i;
const ZH_RENAMED = /给([^，,。]{1,8}?)[，, ]+(?:(?:不对|不是|说错了|不)[，, ]*)+(?:是)?(?:给)?(?=[^，,。定设开]{1,8}(?:定|设|开|[。！!]*$))/u;
const renamed = (text) => {
  const zh = /定|计时|计時/u.test(text) && !/提醒/u.test(text) ? text.replace(ZH_RENAMED, '给') : text;
  return zh.replace(RENAMED, (all, head, was, is) => (NOT_A_THING.test(was) || NOT_A_THING.test(is) ? all : `${head}${is}`));
};
export async function featureFor(text, ctx, features = FEATURES) {
  ctx.features ??= FEATURES;                                              // talk.mjs asks them again, in plain words
  // a long run of spaces says nothing, and holds several rules for long: none of them sees it
  const close = text.replace(/\s{20,}/g, ' ');
  if (close !== text) { text = close; ctx.text = close; }
  // Chinese: a question changes nothing, and a length of time only told about starts no timer (chinese-question.mjs)
  const question = !ctx.maker?.answering?.() && await asks(text), remark = await remarked(text), order = question && await orderFirst(text);
  const earlier = await toldOfEarlier(text);
  // what is only told ("he set a timer", "the box says ...", "no need to ...") does nothing, in either language (told.mjs)
  const told = !ctx.maker?.answering?.() && await onlyTold(text, (clause) => takes(clause, ctx, features));
  const offer = !ctx.maker?.answering?.() && await offered(text, ctx, features);
  const stays = !ctx.maker?.answering?.() && !asksForText(text) && keptAfterAll(text);       // "cancel that reminder, it can stay"
  if (offer) return offer;
  // "stop the timer, it can stay", 把面包删掉，别: said here for every feature, before any of them sees the order
  if (stays === 'all') { for (const feature of features) feature.passed?.(); return { feature: leftAlone, asked: { do: 'nothing' } }; }
  const builds = features.find((f) => f.name === 'builder'), shaping = builds?.keeps?.(text, ctx) === true;
  const may = (got) => (shaping && got.feature.name === 'builder') || got.feature === keptWords || got.feature === older || !(earlier && !onlyReads(got)) && !(question && !onlyReads(got) && !(order && (got.asked.two || got.feature.talks))) && !(remark && timesSomething(got)) && !((told || stays) && acts(got.feature) && !saysOnly(got));
  // the one cleaning step, for every way in: from here on every rule sees the bare order
  const bare = renamed(unjoined(cleaned(text)).replace(A_LOOK, '$1'));
  if (bare !== text) { text = bare; ctx.text = bare; }
  // "write a message because I forgot to add Sam to the list" asks for a text: its later words order nothing
  if (asksForText(text)) features = features.filter((f) => !ORDERS.includes(f.name));
  const here = features.filter((f) => f.onDisplay?.(text, ctx));           // what the wearer looks at comes first
  // Chinese said in many ways (chinese.mjs): a wish it knows is asked for in plain words, else the sentence as it is
  const plain = !here.length && !ctx.maker?.answering?.() && !listSaidWhole(text) && await inPlainChinese(text, ctx);
  // "should I add milk and set a timer?" changes nothing: the model answers it. A wish chinese.mjs knows is one.
  // (the builder keeps a question about the app being shaped: "what could we add?")
  if (!plain && onlyAsks(text) && !ctx.maker?.answering?.() && !here.some((f) => f.name === 'builder') && !shaping) {
    builds?.passed?.();
    features.find((f) => f.name === 'kept')?.passed?.();                  // "forget that" no longer means the note from before it
    // a question about one's own notes is one too, and is still not for a cloud service
    const held = features.includes(keptWords) ? keptWords.match(text, ctx) : null;
    if (held) return { feature: keptWords, asked: held };
    // "do I have any timers?" with one kept from before: this computer answers, never "none"
    const old = features.find((f) => f.name === 'older'), about = old?.match(text, ctx);
    if (about) return { feature: old, asked: about };
    // "do I have any reminders?": the model is not told of them, so the saved ones are listed, those that run on the glasses
    // are opened there, or it is said that there are none
    if (!/\breminders?\b|提醒/iu.test(text)) return null;
    const reminding = features.find((f) => f.name === 'reminders'), listed = reminding?.match(text, ctx);
    if (listed?.do === 'list') return { feature: reminding, asked: listed };
    const timing = features.includes(basics) ? basics.match(text, ctx) : null;
    return timing?.kind === 'timer' && timing.do === 'show' ? { feature: basics, asked: timing } : null;
  }
  if (plain) { const got = await first(plain, { ...ctx, text: plain, typed: true, unplain: text }, here, features, may); if (got) return got; }
  // the builder alone was asked and had nothing: the others are asked after all ("make it bigger")
  const got = await first(text, ctx, here, features, may) ?? (here.length === 1 && here[0].name === 'builder' ? await first(text, ctx, [], features.filter((f) => f !== here[0]), may) : null);
  if (got) return got;
  const off = await offPart(text, ctx);
  return off ? { feature: switchedOff, asked: off } : null;
}
// The features that read an order out of the words alone. Not takeback: "never mind" after something told takes nothing back.
const TAKERS = new Set(['basics', 'talk', 'reminders', 'stopwatch', 'counter']);
/** Would this clause, said by itself, be an order that changes something? A question, or a card to tap, is none. */
async function takes(clause, ctx, features) {
  const said = cleaned(clause), at = { ...ctx, text: said };
  if (await asks(said) || await toldOfEarlier(said)) return false;
  for (const text of [await inPlainChinese(said, at), said]) {
    if (!text) continue;
    for (const feature of features) {
      const asked = TAKERS.has(feature.name) && await feature.match?.(text, { ...at, text });
      if (asked) return !onlyReads({ feature, asked }) && asked.tool?.kind !== 'meant';
    }
  }
  return false;
}
// "can I add bread to my list?" and "my wife wants me to set a timer": nothing is done, and the order stands there
// to be tapped (glasses/meant.js)
async function offered(text, ctx, features) {
  // the rules for asking read one kind of characters; ctx.script writes the order in the chosen ones
  const add = askedToAdd(ctx.zh ? (await simplifier())(text) : text), order = add || wished(text), would = add ? await adds(add, ctx, features) : '';
  if (!order || !(add ? would : await does(order, ctx, features))) return null;
  // "could I add cumin to this?" with a list on the display: is it about the dish, or the list? It is a question, and answered
  if (would === 'line' && !SAYS_LIST.test(add)) {
    const to = TO_THIS.exec(add), line = to ? add.slice(0, to.index) : add;
    if (to && await adds(line, ctx, features) !== 'line') return null;
    // the tap comes from this card, where no list is on the display: the line names the list, and is read as such there
    const named = ctx.zh ? `把${line.replace(/^(?:添加|加)(?:一?[点點些])?/u, '')}加到清单` : `${line} to my list`;
    return await adds(named, { ...ctx, about: null }, features) ? answeredToo(text, named, ctx, features) : null;
  }
  for (const other of features) other.passed?.();
  const say = await ctx.script(order), reply = await ctx.script(ctx.zh ? `什么都还没有做。要做，请轻点，或说“${order}”。` : `Nothing is done yet. Tap for it, or say “${order}”.`);
  return { feature: { name: 'offer', run: () => ({ reply, tool: { kind: 'meant', do: 'show', lang: ctx.lang, offers: [{ say, label: say }] } }) }, asked: { do: 'ask' } };
}
const SAYS_LIST = /\b(?:list|task|to-?do|item)s?\b|清单|单子|列表|待办|任务/iu, TO_THIS = / (?:in(?:to)?|to|on(?:to)?) (?:this|that|it|these|those|them)$/i;
/** The question goes to the model, and the line it may also mean stands under the answer, to be tapped. */
async function answeredToo(text, line, ctx, features) {
  for (const other of features) other.passed?.();
  const say = await ctx.script(line), reply = await ctx.script(ctx.zh ? `要加到清单上，请轻点，或说“${line}”。` : `To put it on the list, tap, or say “${line}”.`);
  return { feature: { name: 'offer', run: () => ({ reply, ask: text, under: true, tool: { kind: 'meant', do: 'show', lang: ctx.lang, offers: [{ say, label: say }] } }) }, asked: { do: 'ask' } };
}
async function does(order, ctx, features) {
  const basics = features.find((f) => f.name === 'basics'), would = await basics?.match(order, { ...ctx, text: order });
  return Boolean(would) && !onlyReads({ feature: basics, asked: would });
}
// What makes something that can be taken back. A list on the display takes "add olive oil" as it stands (talk.mjs)
const MAKERS = ['reminders', 'basics', 'stopwatch', 'counter', 'talk'], MAKES = new Set(['add', 'start', 'make', 'set', 'clock']);
async function adds(order, ctx, features) {
  for (const feature of MAKERS.flatMap((name) => features.filter((f) => f.name === name))) {      // talk.mjs has two
    let got = await feature.match?.(order, { ...ctx, text: order });
    if (!got) continue;
    if (got.feature && got.asked) got = got.asked;                        // talk.mjs hands on to another
    const would = got.tool ?? got;
    // a change of a list: only lines added, by the word for it ("put the kettle on" is no line)
    if (toolOff(ctx, { kind: feature.name === 'reminders' ? 'timer' : would.kind, do: would.do })) return '';          // switched off: the tap could not do it
    if (would.do === 'change') return would.add?.length && !would.done && !would.remove && /^(?:add\b|添加|加)/iu.test(order) ? 'line' : '';
    return MAKES.has(would.do) ? 'own' : '';
  }
  return '';
}

const leftAlone = { name: 'takeback', quiet: true, run: async (asked, ctx) => ({ reply: await ctx.script(ctx.zh ? '你收回了，所以什么都没有做。' : 'You took that back, so nothing was done.') }) };
// opening an app changes nothing, but "no need to open it" turns that down too
const saysOnly = (got) => onlyReads(got) && !(got.asked.do === 'open' || got.asked.asked?.do === 'open');
async function first(text, ctx, here, features, may) {
  for (const feature of here.length ? here : [...features.filter((f) => !f.last), ...features.filter((f) => f.last)]) {
    const asked = await feature.match?.(text, ctx);
    if (asked && (here.length || may({ feature, asked }))) {          // what is on the display keeps its own commands
      for (const other of features) if (other !== feature) other.passed?.();
      // "What the assistant may use": the one place every way in passes for a sentence that is not one plain order (spoken, typed, the computer's chat)
      const off = feature.talks ? await offPart(text, ctx) : null;
      return { feature: whole(off ? withOff(feature, off) : feature, text), asked };
    }
  }
  return null;
}

// The one place at the end: a timer or a list was started, and a part of the sentence is in nothing that was done.
// A take-back and a correction change the words on purpose, and the assistant names its own rest.
const STARTED = { timer: ['start'], list: ['start', 'add'] };
function whole(feature, said) {
  // only these start a timer or a list from a whole sentence; and one part alone leaves nothing over
  if (!['basics', 'talk', 'reminders'].includes(feature.name) || !inParts(said) || listSaidWhole(said) || saidWhole(said)) return feature;
  return {
    ...feature,
    async run(asked, ctx) {
      const got = await feature.run(asked, ctx);
      if (!STARTED[got?.tool?.kind]?.includes(got.tool.do) || asked.redo || asked.two?.order?.redo) return got;
      const left = notUsed(said, got);
      if (!left.length) return got;
      const line = await ctx.script(words(ctx).left(left.join(ctx.zh ? '，' : ', '))), reply = [got.reply, line].filter(Boolean).join('\n');
      if (!ctx.tools) return { ...got, reply };
      // on the glasses the words stand with what was started, as with the assistant's own results
      return { ...got, reply, tool: { kind: 'did', id: crypto.randomUUID(), lines: [{ from: '', text: line, no: true }], also: [got.tool], next: [], open: null, undo: true } };
    },
  };
}

/** The conversation is forgotten: features drop what they hold in memory of it. */
export const forgetFeatures = (why) => { for (const feature of FEATURES) feature.forget?.(why); };

/** The feature address asked for ("POST do/name"): fn, or null. where: 'phone' or 'pc'. */
export function featureRoute(where, method, name, features = FEATURES) {
  for (const feature of features) if (Object.hasOwn(feature[where] ?? {}, `${method} ${name}`)) return feature[where][`${method} ${name}`];
  return null;
}
