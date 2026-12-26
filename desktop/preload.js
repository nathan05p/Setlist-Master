const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('setlistMasterDesktop', {
  isDesktop: true,
  platform: process.platform,
  getServerUrl: () => ipcRenderer.invoke('desktop:get-server-url'),
  getDefaultServerUrl: () => ipcRenderer.invoke('desktop:get-default-server-url'),
  setServerUrl: (url) => ipcRenderer.invoke('desktop:set-server-url', url),
  resetServerUrl: () => ipcRenderer.invoke('desktop:reset-server-url'),
  retryConnection: () => ipcRenderer.invoke('desktop:retry-connection'),
  openExternal: (url) => ipcRenderer.invoke('desktop:open-external', url),
  toggleFullscreen: () => ipcRenderer.invoke('desktop:toggle-fullscreen'),
  closePrompt: () => ipcRenderer.send('desktop:close-prompt'),
  getAppInfo: () => ipcRenderer.invoke('desktop:get-app-info'),
})
