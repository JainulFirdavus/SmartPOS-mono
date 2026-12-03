import { contextBridge, ipcRenderer, webFrame } from 'electron'

/**
 * window.smartpos — what the Smart POS web app can ask of this computer.
 * The web app checks for it and uses it instead of the browser's print dialog / Bluetooth / USB.
 */
contextBridge.exposeInMainWorld('smartpos', {
  isDesktop: true,
  info: () => ipcRenderer.invoke('smartpos:info'),
  /** ESC/POS bytes to the receipt or kitchen printer. With fallbackToPage, a Windows printer prints the page's receipt instead. */
  print: (target: 'receipt' | 'kitchen', bytes: Uint8Array, opts: { fallbackToPage?: boolean } = {}) => ipcRenderer.invoke('smartpos:print', { target, bytes, fallbackToPage: !!opts.fallbackToPage }),
  /** The POS tells the app its customer display code, so the second monitor joins it. */
  setDisplayCode: (code: string) => ipcRenderer.invoke('smartpos:display-code', code),
  openSettings: () => ipcRenderer.invoke('smartpos:open-settings'),
})

// A page cannot close the app window by itself (staff close it from settings).
void webFrame.executeJavaScript('window.close = () => {}')
