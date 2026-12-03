import './profile' // first: may change where settings are stored
import { app, BrowserWindow, Menu, powerSaveBlocker } from 'electron'
import { serverOrigin } from './config'
import { applyConfig, registerIpc } from './ipc'
import { state } from './state'
import { openSettings } from './windows/settings-window'

/**
 * Smart POS desktop app. Opens one Smart POS screen from the restaurant's server (POS, kiosk, kitchen display,
 * order display or customer display) and adds what a browser cannot: printing straight to the receipt and kitchen
 * printers, the cash drawer, kiosk lock, starting with the computer, and the customer display on a second monitor.
 */

// One copy per profile; opening it again brings the running one forward.
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    const win = state.main ?? state.settings
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    registerIpc()
    // Kitchen, order and customer displays and kiosks must never sleep.
    if (state.config.screen !== 'admin') powerSaveBlocker.start('prevent-display-sleep')
    if (serverOrigin(state.config)) applyConfig()
    else openSettings() // first run: ask for the server address
  })

  app.on('before-quit', () => { state.quitting = true })
  app.on('window-all-closed', () => {
    // The settings window closing on first run (nothing saved) ends the app.
    if (!BrowserWindow.getAllWindows().length) app.quit()
  })
}
