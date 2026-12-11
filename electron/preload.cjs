const { contextBridge } = require('electron')

contextBridge.exposeInMainWorld('dihseekDesktop', {
  isDesktop: true,
})
