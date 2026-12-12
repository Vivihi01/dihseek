const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('dihseekDesktop', {
  isDesktop: true,
  updates: {
    check: () => ipcRenderer.invoke('dihseek:update-check'),
    download: () => ipcRenderer.invoke('dihseek:update-download'),
    install: () => ipcRenderer.invoke('dihseek:update-install'),
    onStatus: (listener) => {
      const handler = (_event, status) => listener(status)
      ipcRenderer.on('dihseek:update-status', handler)
      return () => ipcRenderer.removeListener('dihseek:update-status', handler)
    },
  },
})
