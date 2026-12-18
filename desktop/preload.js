const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('AnimatorDesktop', {
  save: (filename, bytes) => ipcRenderer.invoke('animator:save', filename, bytes),
  openExternal: url => ipcRenderer.invoke('animator:open', url),
  installUpdate: (url, onProgress) => {
    const h = (_e, p) => { try { onProgress?.(p); } catch {} };
    ipcRenderer.on('animator:progress', h);
    return ipcRenderer.invoke('animator:update', url).finally(() => ipcRenderer.removeListener('animator:progress', h));
  }
});
