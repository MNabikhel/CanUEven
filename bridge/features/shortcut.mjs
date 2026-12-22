// The button that puts CanUEven on the desktop, in Applications or in the app menu (app/shortcut.mjs does it). Only for
// CanUEven's own screens on this computer. The page says which button was pressed, never a place or a name.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataPaths } from '../settings.mjs';
import { possible, shortcutState, makeShortcut, removeShortcut, leaveShortcut } from '../app/shortcut.mjs';

const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const here = () => ({ platform: process.platform, project: path.dirname(bridge), system: process.env, local: dataPaths(bridge).local });
// with a data folder of its own it was started by hand, with settings a shortcut would not have
const offered = (o) => !process.env.DATA_DIR && possible(o);
const PRESSED = { make: (o) => makeShortcut(o), point: (o) => makeShortcut(o, { point: true }), remove: removeShortcut, no: leaveShortcut };
const view = (o) => (offered(o) ? { offered: true, platform: o.platform, ...shortcutState(o) } : { offered: false });

let turn = Promise.resolve();                                               // a second press waits for the first
export default {
  name: 'shortcut',
  pc: {
    'GET shortcut': () => view(here()),
    'POST shortcut': (ctx, { body }) => (turn = turn.catch(() => {}).then(async () => {
      const o = here(), pressed = typeof body?.do === 'string' && Object.hasOwn(PRESSED, body.do) ? PRESSED[body.do] : null;
      if (!pressed || !offered(o)) throw new Error('This copy of CanUEven cannot make a shortcut.');
      const { said } = await pressed(o);
      return { ...view(o), said };
    })),
  },
};
