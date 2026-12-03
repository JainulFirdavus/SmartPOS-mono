import { BrowserWindow, screen } from 'electron'
import { screenUrl } from '../config'
import { state } from '../state'
import { guardNavigation } from './guard'
import { showOfflineOnFailure } from './offline'
import { APP_PRELOAD } from './main-window'

/**
 * The customer display on the second monitor (POS only). It keeps its own sign-in (a separate storage partition),
 * so it is paired once as a "Customer display" and then joins this POS automatically.
 */
export function openCustomerDisplay() {
  closeCustomerDisplay()
  const primary = screen.getPrimaryDisplay()
  const second = screen.getAllDisplays().find((d) => d.id !== primary.id)
  const win = new BrowserWindow({
    ...(second ? { ...second.bounds, frame: false } : { width: 1024, height: 640 }),
    title: 'Smart POS — Customer display',
    backgroundColor: '#0f1115',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { preload: APP_PRELOAD, partition: 'persist:customer-display', contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  state.display = win
  guardNavigation(win.webContents, { allowFiles: true })
  showOfflineOnFailure(win, () => screenUrl(state.config, 'display'))
  win.once('ready-to-show', () => {
    win.show()
    if (second) win.setFullScreen(true)
  })
  win.webContents.on('did-finish-load', () => void syncDisplayCode())
  win.on('closed', () => { if (state.display === win) state.display = null })
  void win.loadURL(screenUrl(state.config, 'display')).catch(() => {}) // a failed load shows the reconnecting page
}

export function closeCustomerDisplay() {
  state.display?.destroy()
  state.display = null
}

/** Gives the display the POS's code (the same thing staff would type on it) and reloads it when the code changed. */
export async function syncDisplayCode() {
  const win = state.display
  const code = state.displayCode
  if (!win || !code || !win.webContents.getURL().startsWith('http')) return
  const js = `(() => { const c = ${JSON.stringify(code)}; if (localStorage.getItem('rp.display.code') !== c) { localStorage.setItem('rp.display.code', c); location.reload() } })()`
  await win.webContents.executeJavaScript(js).catch(() => {})
}
