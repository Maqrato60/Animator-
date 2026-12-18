const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('AnimatorDesktop', {
  save: (filename, bytes) => ipcRenderer.invoke('animator:save', filename, bytes)
});
