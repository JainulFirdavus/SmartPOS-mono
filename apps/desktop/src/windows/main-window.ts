import path from 'node:path'
import { app, BrowserWindow } from 'electron'
import { screenUrl } from '../config'
import { state } from '../state'
import { guardNavigation } from './guard'
import { showOfflineOnFailure } from './offline'

export const APP_PRELOAD = path.join(__dirname, '..', 'preload', 'app-preload.js')

/** Ctrl+Shift+, (⌘⇧, on a Mac) opens Smart POS settings, even in kiosk lock. */
const isSettingsShortcut = (input: Electron.Input) => input.type === 'keyDown' && input.shift && (input.control || input.meta) && (input.key === ',' || input.key === '<')

/** The one full-size window showing the chosen screen (POS, kiosk, kitchen …). */
export function createMainWindow(onOpenSettings: () => void) {
  const { config } = state
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    title: 'Smart POS',
    backgroundColor: '#0f1115',
    autoHideMenuBar: true,
    kiosk: config.kioskLock,
    fullscreen: config.kioskLock,
    webPreferences: {
      preload: APP_PRELOAD,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      devTools: !app.isPackaged || !config.kioskLock,
    },
  })
  state.main = win
  guardNavigation(win.webContents, { allowFiles: true })
  showOfflineOnFailure(win, () => screenUrl(state.config))

  win.webContents.on('before-input-event', (event, input) => {
    if (isSettingsShortcut(input)) {
      event.preventDefault()
      onOpenSettings()
    }
    // Kiosk lock: no reload / zoom / dev tools / close shortcuts.
    if (state.config.kioskLock && (input.control || input.meta || input.alt) && ['r', 'w', 'q', 'F4', 'i', '+', '-', '='].includes(input.key)) event.preventDefault()
  })
  win.on('close', (event) => {
    if (state.config.kioskLock && !state.quitting) event.preventDefault()
  })
  win.on('closed', () => {
    state.main = null
    if (state.quitting) return
    // Kiosk lock: a window closed some other way (e.g. a page calling window.close) comes straight back.
    if (state.config.kioskLock) setTimeout(() => { if (!state.main && !state.quitting) createMainWindow(onOpenSettings) }, 300)
    else app.quit()
  })
  win.once('ready-to-show', () => win.show())
  void win.loadURL(screenUrl(config)).catch(() => {}) // a failed load shows the reconnecting page
  return win
}

/** Applies changed settings: kiosk lock, and the screen / server to show. */
export function applyToMainWindow() {
  const win = state.main
  if (!win) return
  if (state.config.kioskLock) win.setKiosk(true) // kiosk is full screen with no way out
  else {
    win.setKiosk(false)
    if (win.isFullScreen()) win.setFullScreen(false)
  }
  void win.loadURL(screenUrl(state.config)).catch(() => {}) // a failed load shows the reconnecting page
}
