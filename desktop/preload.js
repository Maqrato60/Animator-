const { contextBridge, ipcRenderer } = require('electron');
const withProgress = (onProgress, run) => {
  const h = (_e, p) => { try { onProgress?.(p); } catch {} };
  ipcRenderer.on('animator:progress', h);
  return run().finally(() => ipcRenderer.removeListener('animator:progress', h));
};
contextBridge.exposeInMainWorld('AnimatorDesktop', {
  save: (filename, bytes) => ipcRenderer.invoke('animator:save', filename, bytes),
  openExternal: url => ipcRenderer.invoke('animator:open', url),
  downloadUpdate: (url, version, onProgress) => withProgress(onProgress, () => ipcRenderer.invoke('animator:download', url, version)),
  applyUpdate: () => ipcRenderer.invoke('animator:apply'),
  installUpdate: (url, onProgress) => withProgress(onProgress, () => ipcRenderer.invoke('animator:update', url))
});
