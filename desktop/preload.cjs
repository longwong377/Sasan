const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { saves: ipcRenderer.sendSync('saves'), save: (k, v) => ipcRenderer.send('save', k, v), quit: () => ipcRenderer.send('quit'), full: () => ipcRenderer.send('full'), failed: (f) => ipcRenderer.on('unsaved', () => f()) });
