// The only bridge between the window and the application, and only for the starting
// screen (a file inside the app). The bridge's own screen gets nothing from here.
const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('app', {
    state: () => ipcRenderer.invoke('state'),
    onLine: (show) => ipcRenderer.on('line', (_e, line) => show(String(line))),
    retry: () => ipcRenderer.send('retry'),
    quit: () => ipcRenderer.send('quit'),
  });
}
