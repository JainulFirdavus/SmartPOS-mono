import path from 'node:path'
import { BrowserWindow } from 'electron'
import { state } from '../state'

const SETTINGS_PAGE = path.join(__dirname, '..', '..', 'static', 'settings.html')
const SETTINGS_PRELOAD = path.join(__dirname, '..', 'preload', 'settings-preload.js')

/** Device settings: server, screen, kiosk lock, start with the computer, printers, admin PIN. */
export function openSettings() {
  if (state.settings) return state.settings.focus()
  // Under the kiosk lock (full screen), macOS will not keep a sheet attached to the kiosk window,
  // so settings float above it as their own window instead.
  const locked = state.config.kioskLock && !!state.main?.isKiosk()
  const win = new BrowserWindow({
    width: 640,
    height: 780,
    title: 'Smart POS settings',
    parent: locked ? undefined : state.main ?? undefined,
    modal: !locked && !!state.main,
    alwaysOnTop: locked,
    fullscreenable: false,
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
    webPreferences: { preload: SETTINGS_PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  state.settings = win
  if (locked) {
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  }
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.on('closed', () => {
    state.settings = null
    state.unlocked = false
  })
  void win.loadFile(SETTINGS_PAGE)
}
