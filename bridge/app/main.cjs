// The application: one window that runs the bridge and shows its screen.
//
// It starts the bridge (start.mjs) as its own process, shows what that prints while it
// gets ready, and then shows the bridge's own screen (Home, Try it, Settings). Closing
// the window stops the bridge. The window can only show this bridge: any other link opens
// in the normal web browser, and the page gets no access to this computer beyond what
// the bridge offers it.
const { app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, session, shell, utilityProcess } = require('electron');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

const bridgeFolder = path.join(__dirname, '..');
const NAME = 'CanUEven';
app.setName(NAME);

// Everything stays inside the project folder: the window's own data (which would
// otherwise go to the user's profile) is kept under ".local" next to the settings.
const local = path.join(process.env.DATA_DIR || bridgeFolder, '.local');
app.setPath('userData', path.join(local, 'app-data'));
app.setPath('sessionData', path.join(local, 'app-data'));
app.setPath('crashDumps', path.join(local, 'app-data', 'crashes'));
app.setAppLogsPath(path.join(local, 'logs'));

// The window shows only this computer's own pages. Without this, where the system looks for a proxy by itself
// (usual on Windows), it would ask the network for a computer named "wpad".
app.commandLine.appendSwitch('no-proxy-server');

let win = null, bridge = null, screenUrl = '', problem = '', quitting = false;
// The window's own words in the computer's language (say.mjs). English until they are read, a moment after the start.
let say = (english) => english;
const worded = import('./say.mjs').then((m) => { say = m.say; }).catch(() => {});
// what the starting screen puts in that language (splash.html)
const SPLASH = ['Starting CanUEven', 'Getting the model and speech-to-text ready. The first start downloads a speech model, which can take a minute.', 'Starting', 'Try again', 'Quit',
  "CanUEven couldn't start", 'Another copy seems to be running already, perhaps in a terminal window. Close it, then try again.'];
const lines = [];

const toSplash = (channel, value) => { if (win && !win.isDestroyed() && !screenUrl) win.webContents.send(channel, value); };

function startBridge() {
  lines.length = 0; problem = ''; screenUrl = '';
  const env = { ...process.env, APP_WINDOW: '1', OPEN_BROWSER: '0' };
  const child = utilityProcess.fork(path.join(bridgeFolder, 'start.mjs'), [], { env, stdio: 'pipe', serviceName: 'G2 bridge' });
  bridge = child;
  const take = (chunk) => {
    for (const line of String(chunk).split(/\r?\n/)) {
      if (!line.trim() || /█|▀|▄|Warning:|trace-warnings|sharp\.pixelplumbing/.test(line)) continue;   // skip blank lines, QR art, library notices
      lines.push(line.replace(/\/k\/[\w-]{16,}(?:\/?#[\w-]+)?/g, '/k/...'));            // the bridge key is not for the screen
      if (lines.length > 60) lines.shift();
      toSplash('line', lines.at(-1));
    }
  };
  child.stdout?.on('data', take);
  child.stderr?.on('data', take);
  child.on('message', (m) => {
    if (m?.type !== 'ready' || bridge !== child) return;
    screenUrl = String(m.screen);
    win?.loadURL(screenUrl);
  });
  child.on('exit', (code) => {
    if (bridge !== child) return;
    bridge = null;
    if (quitting) return;
    screenUrl = '';
    problem = lines.findLast((l) => /Refusing to start|already in use|needs Node/.test(l)) || `${say('CanUEven stopped.')}${code ? ` (code ${code})` : ''}`;
    win?.loadFile(path.join(__dirname, 'splash.html'));
  });
}

/** Ask the bridge to stop (so it can close the simulator), then make sure it is gone. */
function stopBridge() {
  return new Promise((resolve) => {
    const child = bridge;
    if (!child) return resolve();
    const timer = setTimeout(() => { try { child.kill(); } catch { /* already gone */ } resolve(); }, 2000);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
    try { child.postMessage({ type: 'quit' }); } catch { child.kill(); }
  });
}

// The start page is the only file the window may show: any other file would get the start
// page's buttons too. Paths are compared, not text, so a ?query or #part, a drive letter's case
// or %-encoding make no difference; Windows and macOS ignore case in file names.
const splashPath = path.resolve(__dirname, 'splash.html');
const samePath = (a, b) => (process.platform === 'linux' ? a === b : a.toLowerCase() === b.toLowerCase());
function isSplash(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'file:' && samePath(path.resolve(fileURLToPath(u)), splashPath);
  } catch { return false; }                                               // not an address, or not a file on this computer
}
const ours = (url) => isSplash(url) || (screenUrl && url.startsWith(new URL(screenUrl).origin + '/k/'));
function openOutside(url) {
  if (/^https:\/\//i.test(url)) shell.openExternal(url);                  // web links open in the normal browser
}

function createWindow() {
  win = new BrowserWindow({
    width: 1080, height: 780, minWidth: 640, minHeight: 520, show: false, title: NAME, backgroundColor: nativeTheme?.shouldUseDarkColors ? '#15191c' : '#e9ecee',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.once('ready-to-show', () => win.show());
  win.on('page-title-updated', (e) => { e.preventDefault(); win.setTitle(NAME); });
  win.webContents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!ours(url)) { e.preventDefault(); openOutside(url); } });
  win.on('close', (e) => {
    if (quitting || !screenUrl || process.env.G2_NO_CONFIRM === '1') return;
    const choice = dialog.showMessageBoxSync(win, {
      type: 'question', buttons: [say('Quit'), say('Keep running')], defaultId: 1, cancelId: 1,
      message: say('Quit CanUEven?'), detail: say('The glasses stop getting answers until you start it again.'),
    });
    if (choice === 1) e.preventDefault();
  });
  // Something on the screen is not saved (panel.js, panel/): the window would otherwise stay as it is and not say why.
  // While CanUEven stops, or has stopped, nothing can be saved any more: then it goes on without asking.
  win.webContents.on('will-prevent-unload', (e) => {
    if (quitting || !bridge || process.env.G2_NO_CONFIRM === '1' || dialog.showMessageBoxSync(win, {
      type: 'question', buttons: [say('Leave without saving'), say('Go back')], defaultId: 1, cancelId: 1,
      message: say('Settings has a change that is not saved.'), detail: say('Go back and press Save to keep it.'),
    }) === 0) e.preventDefault();
  });
  win.on('closed', () => { win = null; });
  win.loadFile(path.join(__dirname, 'splash.html'));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', (e) => {
    if (quitting) return;
    quitting = true;
    if (!bridge) return;
    e.preventDefault();
    stopBridge().then(() => app.quit());
  });

  ipcMain.handle('state', async () => { await worded; return { lines: [...lines], problem, words: Object.fromEntries(SPLASH.map((english) => [english, say(english)])) }; });
  ipcMain.on('retry', () => { if (!bridge) { startBridge(); win?.loadFile(path.join(__dirname, 'splash.html')); } });
  ipcMain.on('quit', () => app.quit());

  app.whenReady().then(() => {
    // Before the window is made, or it fetches a spelling list from Google. spellcheck: false and
    // setSpellCheckerEnabled(false) do not stop that. A Mac has its own list and fetches none.
    if (process.platform !== 'darwin') session.defaultSession.setSpellCheckerLanguages([]);
    // The screen needs no camera, microphone, location or notifications: refuse them all.
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, done) => done(false));
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
      { role: 'editMenu' },                                               // copy and paste, for the API key field
      { label: 'View', submenu: [{ role: 'reload' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
      { role: 'windowMenu' },
    ]));
    createWindow();
    startBridge();
  });
}
