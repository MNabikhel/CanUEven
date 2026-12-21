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
//   says              what "help" lists for it, at most three: [{ en, zh, command, about }], or a function
//                     of ctx that answers this list. command: true for a complete sentence that works as it
//                     stands (a tap on it asks it); without it the person has to fill something in
//                     ("Remember that ..."). about: { en, zh }, one line on what it does. Leave out what
//                     these settings can't do. May be left out.
//   held(ctx)         { en, zh }: one line about what it keeps on this computer and where to delete it,
//                     or null: for "what do you hold?" and "forget everything". May be async, and left out.
//   phone             { 'GET name': fn, 'POST name': fn }: addresses for the page on the phone, at
//                     "do/name". fn(ctx, { query, body }) answers an object, sent as JSON.
//   pc                the same, only for CanUEven's own screens on this computer.
//
// ctx, made by server.mjs for each request:
//   text, zh, lang    the question; is it Chinese; 'en', 'zh' or 'zh-Hant'
//   typed             true when it was typed, false when it was spoken
//   cfg               the settings now (cfg.provider.cloud, cfg.workIq, cfg.chinese ...)
//   mark              '(not from Work IQ)' while Work IQ is on, for words the model makes up; else ''
//   write({ system, want, enough, most, history })  asks the model, in turn with other questions;
//                     answers its text. enough(sofar): true stops it early, a small model rambles on
//   script(text)      Chinese text in the characters chosen in Settings
//   talk()            the conversation so far, a copy: [{ role, content }]
//   keepInTalk(q, a)  makes a question and its answer part of the conversation
//   features          FEATURES, for the one that lists what can be said
//   forget(), apps()  forget the conversation; how many apps are under Apps, those being built too
//   model()           the name of the model that answers now; fails when there is none
//   here              did the request come from this computer itself (the simulator, Try it)
//   folder            the folder for what the person asks to keep (made when first written to)
//   encrypted, cancel did the request come over an encrypted connection; the phone has gone away
import touch from './touch.mjs';
import basics from './basics.mjs';

export const FEATURES = [
  touch,
  basics,
];

/** The first feature that wants this question: { feature, asked }, or null. */
export async function featureFor(text, ctx, features = FEATURES) {
  for (const feature of features) {
    const asked = await feature.match?.(text, ctx);
    if (asked) return { feature, asked };
  }
  return null;
}

/** The feature address asked for ("POST do/name"): fn, or null. where: 'phone' or 'pc'. */
export function featureRoute(where, method, name, features = FEATURES) {
  for (const feature of features) if (Object.hasOwn(feature[where] ?? {}, `${method} ${name}`)) return feature[where][`${method} ${name}`];
  return null;
}
