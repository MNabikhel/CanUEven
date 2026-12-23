// Where can words stay? Every file that holds something in memory or writes to disk is named here, with why deleting from
// the memory leaves nothing of it there. A new variable or a new writer fails this check: look at it, have it cleared
// (memory/holders.mjs, or the feature's forget()), then name it here. It reads the top of each file only: something held
// inside a function's closure is not seen.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLACES } from '../memory/holders.mjs';

const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['.', 'features', 'features/chinese', 'features/sure', 'features/strokes', 'assistant', 'chat', 'memory', 'builder', 'talk', 'glassapps', 'connectors'];

const HOLDS = {
  "apps.mjs": ["patient", "no words of the person: settings, clocks, states or tables"],
  "lmstudio.mjs": ["starting forHere", "no words of the person: settings, clocks, states or tables"],
  "mcp.mjs": ["viaShells stopping", "no words of the person: settings, clocks, states or tables"],
  "providers.mjs": ["didLoad", "no words of the person: settings, clocks, states or tables"],
  "server.mjs": ["cfg oldKey history usedInTalk toldInTalk lastAsked workIqError forgotten since forgetAt longestHold clockSeen wiped workIqProgram workIqChanged workIqLeftAt aside jobs buildQueue workIqKnown tickets loading loadFailed roomTried lmFetch lmStartWhy lmWas speechModels downloadStarts downloading stillComing translated betterChoice fileError whisperRepaired scripts recordingsWaiting nextLook sttTrouble recordings stillAsking phoneSeenAt phoneSeenSafelyAt phoneOldCodeAt phoneRefusedAt autoLoadFailedAt newestSave savesUnderWay fetchingUpdate simulator openScreen", "cleared: conversation (history, lastAsked), app maker; the rest is settings, clocks, downloads; jobs: an app asked for (on purpose)"],
  "settings.mjs": ["told", "no words of the person: settings, clocks, states or tables"],
  "start.mjs": ["lmStarting", "no words of the person: settings, clocks, states or tables"],
  "features/brief.mjs": ["regions", "no words of the person: settings, clocks, states or tables"],
  "features/builder.mjs": ["offers passOn", "cleared: forget()"],
  "features/chinese.mjs": ["map", "no words of the person: settings, clocks, states or tables"],
  "features/connect-service.mjs": ["held dropping", "titles a service gave, not words said; cleared with connect.mjs forget()"],
  "features/connect-slots.mjs": ["made silentUntil last", "cleared with features/connect.mjs forget()"],
  "features/connect.mjs": ["want followable offers", "cleared: forget()"],
  "features/desk.mjs": ["texts copied offed drafts seen era sweeping", "cleared: texts for the computer"],
  "features/drawn.mjs": ["table", "no words of the person: settings, clocks, states or tables"],
  "features/glassapps.mjs": ["store deletions opened turns", "no words: apps opened and deletions waiting"],
  "features/hears.mjs": ["held", "cleared: forget()"],
  "features/kept.mjs": ["offers undo last fixable passOn sweeping taiwan", "cleared: forget() (notes themselves: on purpose)"],
  "features/papers.mjs": ["heads apart loadingSimple shown writing", "the person's papers (on purpose) and no words said"],
  "features/photo.mjs": ["held made LOOKS", "cleared: forget()"],
  "features/readings.mjs": ["chars", "no words of the person: settings, clocks, states or tables"],
  "features/reminders.mjs": ["latest offers", "cleared: forget() (reminders set: on purpose)"],
  "features/shape.mjs": ["jobs", "lists asked for (on purpose)"],
  "features/shortcut.mjs": ["turn", "no words of the person: settings, clocks, states or tables"],
  "features/stage.mjs": ["sent", "a talk sent from this computer (on purpose)"],
  "features/steps.mjs": ["jobs", "steps asked for (on purpose)"],
  "features/sure.mjs": ["converter mine", "cleared: forget()"],
  "features/taiwan.mjs": ["turn", "no words of the person: settings, clocks, states or tables"],
  "features/takeback.mjs": ["just", "cleared: forget()"],
  "features/touch.mjs": ["pages answered met browser", "no words of the person: settings, clocks, states or tables"],
  "features/walk.mjs": ["places last", "numbers only"],
  "assistant/apps.mjs": ["read", "no words of the person: settings, clocks, states or tables"],
  "assistant/index.mjs": ["done last", "cleared: forget()"],
  "assistant/phrases.mjs": ["turned", "no words of the person: settings, clocks, states or tables"],
  "assistant/pick.mjs": ["roots known", "no words of the person: settings, clocks, states or tables"],
  "chat/engine.mjs": ["turn", "cleared: chat window"],
  "chat/understand.mjs": ["back", "no words of the person: settings, clocks, states or tables"],
  "memory/find.mjs": ["sets alike prepared frame", "word tables"],
  "memory/holders.mjs": ["forgetters", "the list itself"],
  "memory/note.mjs": ["latest", "an id"],
  "memory/shown.mjs": ["offers pending last", "ids of lines"],
  "memory/store.mjs": ["cache deleted takenOut wiped", "the memory itself"],
  "builder/prompt.mjs": ["api", "no words of the person: settings, clocks, states or tables"],
  "talk/things.mjs": ["NUMBER zhWords", "no words of the person: settings, clocks, states or tables"],
  "glassapps/box-worker.mjs": ["skew screen changed formats guarded guardWords until turnMs inside ringing paused", "an app's own turn, ended with it"],
  "glassapps/heard-names.mjs": ["patterns", "no words of the person: settings, clocks, states or tables"],
  "glassapps/hears.mjs": ["simple known read", "no words of the person: settings, clocks, states or tables"],
  "glassapps/runner.mjs": ["bare", "no words of the person: settings, clocks, states or tables; open apps with lines are closed (store.removals)"],
  "connectors/ics.mjs": ["lastMoment clocks", "no words of the person: settings, clocks, states or tables"],
  "connectors/index.mjs": ["made", "no words of the person: settings, clocks, states or tables"],
  "features/sure/cities.mjs": ["EN", "no words of the person: settings, clocks, states or tables"],
  "features/sure/times.mjs": ["formats known", "no words of the person: settings, clocks, states or tables"],
  "features/strokes/make.mjs": ["said out", "no words of the person: settings, clocks, states or tables"],
};
const WRITES = {
  "apps.mjs": "pages the person had built (on purpose)",
  "lib.mjs": "the writers themselves",
  "server.mjs": "the key, a mark of \"forget everything\", settings",
  "settings.mjs": "settings",
  "speech.mjs": "the speech model",
  "update.mjs": "the program",
  "features/cards.mjs": "cards (on purpose)",
  "features/kept.mjs": "notes (on purpose)",
  "features/papers.mjs": "papers (on purpose)",
  "features/reminders.mjs": "reminders (on purpose)",
  "features/speech.mjs": "own words for hearing (on purpose)",
  "features/stage.mjs": "talks (on purpose)",
  "assistant/allowed.mjs": "switches",
  "memory/store.mjs": "the memory itself",
  "glassapps/store.mjs": "apps and what they keep (on purpose)",
  "connectors/store.mjs": "connected services",
};

const files = () => DIRS.flatMap((d) => (fs.existsSync(path.join(bridge, d)) ? fs.readdirSync(path.join(bridge, d)).filter((n) => n.endsWith('.mjs')).map((n) => (d === '.' ? n : `${d}/${n}`)) : []));
const read = (f) => fs.readFileSync(path.join(bridge, f), 'utf8').replace(/\r\n/g, '\n');

test('everything a file holds in memory has been looked at', () => {
  const found = {};
  for (const f of files()) {
    const names = [...read(f).matchAll(/^(?:export )?let ([^=;\n]+)|^(?:export )?const (\w+) = (?:new (?:Map|Set|WeakMap)\(\)|\[\])/gm)].flatMap((m) => (m[2] ? [m[2]] : [...m[0].replace(/^(export )?let /, '').matchAll(/(?:^|, )([A-Za-z_]\w*)(?=\s*(?:=|,|$|;))/g)].map((x) => x[1])));
    if (names.length) found[f] = names.join(' ');
  }
  assert.deepEqual(found, Object.fromEntries(Object.entries(HOLDS).map(([f, [names]]) => [f, names])));
});

test('every file that writes to disk has been looked at', () => {
  const found = files().filter((f) => /\b(?:writeFileSync|writeFile|appendFileSync|appendFile|createWriteStream|writeText|writeWhole)\(/.test(read(f)));
  assert.deepEqual(found.sort(), Object.keys(WRITES).sort());
});

test('every place on the list is cleared by somebody', () => {
  const all = files().map(read).join('\n');
  for (const place of Object.keys(PLACES)) assert.match(all, new RegExp(`holds(?:Words)?\\('${place}'`), place);
});
