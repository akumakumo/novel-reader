const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  storeGet: (key) => ipcRenderer.invoke('store:get', key),
  storeSet: (key, value) => ipcRenderer.invoke('store:set', key, value),
  storeDelete: (key) => ipcRenderer.invoke('store:delete', key),
  storeAll: () => ipcRenderer.invoke('store:all'),
  openFile: (filters) => ipcRenderer.invoke('dialog:openFile', { filters }),
  readText: (filePath) => ipcRenderer.invoke('file:readText', filePath),
  readBase64: (filePath) => ipcRenderer.invoke('file:readBase64', filePath),
  getFileInfo: (filePath) => ipcRenderer.invoke('file:info', filePath),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggleFullscreen'),
})
