// Stands in for Electron, so the app window's code (app/main.cjs) can be loaded and its
// guards checked without the program that draws the window. Nothing is drawn, nothing is
// started and nothing is written: every call is only noted in `seen`, for the check to read.
const { EventEmitter } = require('node:events');

const seen = { paths: [], windows: [], loaded: [], opened: [], forks: [], permissionHandler: null, order: [] };

const app = Object.assign(new EventEmitter(), {
  setName() {},
  commandLine: { appendSwitch(name) { seen.order.push(`switch ${name}`); } },
  setPath(name, value) { seen.paths.push(value); },
  setAppLogsPath(value) { seen.paths.push(value); },
  requestSingleInstanceLock: () => true,
  whenReady: () => { seen.order.push('ready'); return Promise.resolve(); },
  quit() {},
});

class BrowserWindow extends EventEmitter {
  constructor(options) {
    super();
    this.options = options;
    this.webContents = Object.assign(new EventEmitter(), {
      setWindowOpenHandler: (handler) => { this.openHandler = handler; },
      send() {},
    });
    seen.windows.push(this); seen.order.push('window');
  }
  loadFile(file) { seen.loaded.push(`file:${file}`); }
  loadURL(url) { seen.loaded.push(url); }
  isDestroyed() { return false; }
  isMinimized() { return false; }
  show() {} setTitle() {} restore() {} focus() {}
}

module.exports = {
  seen,
  app,
  BrowserWindow,
  Menu: { setApplicationMenu() {}, buildFromTemplate: (template) => template },
  dialog: { showMessageBoxSync: () => 1 },
  ipcMain: { handle() {}, on() {} },
  session: { defaultSession: {
    setPermissionRequestHandler(handler) { seen.permissionHandler = handler; },
    setSpellCheckerLanguages(list) { seen.order.push(`spelling ${JSON.stringify(list)}`); },
  } },
  shell: { openExternal(url) { seen.opened.push(url); return Promise.resolve(); } },
  utilityProcess: {
    fork(file, args, options) {
      const child = Object.assign(new EventEmitter(), { file, options, postMessage() {}, kill() {} });
      seen.forks.push(child);
      return child;
    },
  },
};
