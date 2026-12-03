import { contextBridge, ipcRenderer } from 'electron'

/** window.desktopSettings — used only by the local settings page (static/settings.html). */
contextBridge.exposeInMainWorld('desktopSettings', {
  get: () => ipcRenderer.invoke('settings:get'),
  unlock: (pin: string) => ipcRenderer.invoke('settings:unlock', pin),
  printers: () => ipcRenderer.invoke('settings:printers'),
  save: (config: unknown) => ipcRenderer.invoke('settings:save', config),
  testPrint: (which: 'receipt' | 'kitchen', target: unknown) => ipcRenderer.invoke('settings:test-print', which, target),
  testDrawer: (target: unknown) => ipcRenderer.invoke('settings:test-drawer', target),
  quit: () => ipcRenderer.invoke('settings:quit'),
  close: () => ipcRenderer.invoke('settings:close'),
})
