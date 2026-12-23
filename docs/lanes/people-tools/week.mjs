// A computer that already lived a week with the app: the data folder of a made-up person, Robin Vale, made by
// really using the app through rig.mjs on each of the seven days before today (clock moved back, one day a session).
//
// How to use it
//   make the folder (about 6 minutes; it is made anew each time):
//     env -u ORT_DISABLE_TELEMETRY REPO=/path/to/app node docs/lanes/people-tools/week.mjs /tmp/robin-week
//   start on a COPY of it, in a test script (the folder itself is not changed):
//     const r = await startRig({ from: '/tmp/robin-week', name: 'robin' });
//   or from another script: import { makeWeek } from './week.mjs'; await makeWeek('/tmp/robin-week');
//   QUIET=1 leaves out the screens; a folder that lacks something it should hold ends with an error.
//
// In the folder: keeping switched on; notes (one forgotten again); reminders that rang and were seen, two still
// to come (tomorrow and in five days), one cancelled, one taken back before the tap; Home By used on several days,
// with yesterday's leaving time; My Habits, Last Time, Fridge Shelf, Promises; an app deleted and brought back.
// NOT in it, because the app keeps these only while its page is open: checklists, timers and Score's running
// match are gone. They are used during the week all the same, but a new start does not show them.
// Make it on the day of the test: "yesterday" is the day before the folder was made.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

process.env.TZ ||= 'Europe/London';                  // the app's time zone in the rig; the days are counted in it
const { startRig } = await import('./rig.mjs');

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const day = (n, h = 0, m = 0) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d; };
const spoken = (d) => `the ${d.getDate()}${['th', 'st', 'nd', 'rd'][d.getDate() % 10 < 4 && (d.getDate() % 100 < 11 || d.getDate() % 100 > 13) ? d.getDate() % 10 : 0]} of ${MONTHS[d.getMonth()]}`;

// What is done: a string is said from the first screen; { tap }, { down }, { up } are touches, { hold } is said
// holding (where a tap would do something else), { here } is said by tapping on the screen that is up; { pc } is the
// computer's own screen. A tap after "remember", "remind me" and the like is what keeps it.
const tap = { tap: true }, down = { down: true }, up = { up: true };
function week() {
  const soon = spoken(day(1)), later = spoken(day(5));
  return [
    { ago: 7, at: [8, 40], do: [
      { pc: 'kept-switch', body: { on: true } },
      'remember that I parked on level 3, row F', tap,
      'remember that the bike lock code is 4471', tap,
      'remind me tomorrow at nine to water the ficus', tap,
      'shopping list with milk, eggs, bread and coffee', tap, down, tap,
      'I need 45 minutes for the budget', 'leave at six', 'open home by',
    ] },
    { ago: 6, at: [9, 5], do: [                       // the ficus reminder is due: it shows, and is put away
      tap,
      'open my habits', { here: 'read ten pages' }, tap,
      'I just watered the plants', tap,
      'I put tomato soup in the fridge', tap,
      'remind me tomorrow at ten to call Sam', tap,
      'set a pasta timer for ten minutes',
    ] },
    { ago: 5, at: [10, 10], do: [
      tap,
      'I need 30 minutes for email', 'leave at half past five', 'open home by',
      'I promised Priya the budget by Friday', tap,
      'remind me on ' + later + ' at three to book the dentist', { hold: 'never mind' },       // taken back before the tap
      'remember that Priya takes oat milk', tap,
    ] },
    { ago: 4, at: [13, 20], do: [
      'open score', tap, up, up, down, up,
      'make a packing list with socks, charger, passport and raincoat', tap, 'remove socks from the list', { hold: 'take that back' },
      'I read ten pages', tap,
      'I just fed the cat', tap,
    ] },
    { ago: 3, at: [9, 30], do: [
      'remember that the spare key is with Jo', tap, 'forget that', { tap: true, still: 3000, most: 10000 },   // kept, then deleted
      'remind me on ' + later + ' at two to renew the library card', tap,
      'I put rice in the fridge', tap,
      'set a timer for two minutes',
    ] },
    { ago: 2, at: [17, 45], do: [
      'cancel the reminder to renew the library card', tap,                          // deleted
      'I just watered the plants', tap,
      'I read ten pages', tap,
      { pc: 'glassapp-delete', body: { id: 'paper-kites' } }, { pc: 'glassapps-back', body: {} },
    ] },
    { ago: 1, at: [8, 55], do: [
      'I need 60 minutes for the report', 'I need 20 minutes for expenses', 'leave at quarter past five', 'open home by',
      'remind me on ' + soon + ' at eleven to send the parcel', tap,
      'remind me on ' + later + ' at nine to ring the garage', tap,
      'shopping list with apples, rice and soap', tap,
    ] },
  ];
}

/** Makes the folder `dir` (removed first). Returns what was found in it. */
export async function makeWeek(dir, { log = process.env.QUIET ? () => {} : console.log } = {}) {
  dir = path.resolve(dir);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length && !fs.existsSync(path.join(dir, 'phone-storage.json'))) throw new Error(`${dir} holds something else: it is not removed. Name a new folder.`);
  const work = `${dir}.making`;
  fs.rmSync(work, { recursive: true, force: true });
  let first = true;
  for (const d of week()) {
    const r = await startRig({ name: 'week', from: first ? undefined : work, at: day(-d.ago, ...d.at) });
    first = false;
    /** back to the first screen; a double tap there would leave the app, so it is never made there */
    const home = async () => { for (let i = 0; i < 5 && !/\[bottom\] Tap: talk +(Double tap: leave|Down: (apps|open))/.test(r.screen()); i++) await r.doubleTap(); };
    try {
      await r.settle({ still: 1500, least: 2500 });
      log(`\n######## ${day(-d.ago).toDateString()}\n${r.screen()}`);
      for (const step of d.do) {
        let out;
        if (typeof step === 'string') {
          if (step !== 'forget that') await home();        // it is about what was just kept: said where that stands
          out = await r.say(step);
        } else if (step.here) out = await r.say(step.here);
        else if (step.hold) out = await r.say(step.hold, { hold: true });
        else if (step.pc) out = JSON.stringify(await r.api(`pc/${step.pc}`, step.body));
        else out = await (step.tap ? r.tap(step) : step.down ? r.swipeDown() : r.swipeUp());
        log(`--- ${JSON.stringify(step)}\n${out}`);
      }
      await home();
      if (r.errors.length) throw new Error(`the page failed: ${r.errors.join('; ')}`);
    } catch (e) { await r.close(); throw e; }
    await r.close({ keep: work });
  }
  fs.rmSync(dir, { recursive: true, force: true });
  fs.renameSync(work, dir);
  return check(dir);
}

function check(dir) {
  const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } };
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.json'));
  const one = (name) => files.find((f) => f === name || f.endsWith(path.sep + name));
  const found = {
    notes: read(one('remembered.json') ?? '')?.items?.map((i) => i.text) ?? [],
    reminders: read(one('reminders.json') ?? '')?.items?.map((i) => `${new Date(i.at).toDateString()}: ${i.label}${i.seen ? ' (seen)' : ''}`) ?? [],
    apps: Object.fromEntries(files.filter((f) => /^apps[\\/].+[\\/]data\.json$/.test(f)).map((f) => [f.split(/[\\/]/)[1], read(f)])),
  };
  const missing = ['home-by', 'habits', 'last-time', 'fridge-shelf', 'promises'].filter((a) => !found.apps[a]);
  if (found.notes.length < 3) missing.push('notes');
  if (found.notes.some((t) => /spare key/.test(t))) missing.push('the deleted note is still there');
  if (!found.reminders.some((t) => /parcel/.test(t)) || !found.reminders.some((t) => /garage/.test(t))) missing.push('reminders to come');
  if (found.reminders.some((t) => /library|dentist/.test(t))) missing.push('a cancelled reminder is still there');
  if (found.apps['home-by'] && found.apps['home-by'].day?.leave !== 17 * 60 + 15) missing.push("yesterday's leaving time");
  if (missing.length) throw Object.assign(new Error(`the week in ${dir} is not as it should be: ${missing.join(', ')}\n${JSON.stringify(found, null, 1)}`), { found });
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dir = process.argv[2];
  if (!dir) { console.error('Name the folder to make: node week.mjs /tmp/robin-week'); process.exit(1); }
  const found = await makeWeek(dir);
  console.log(`\nMade ${path.resolve(dir)}\n${JSON.stringify(found, null, 1)}`);
}
