import { app, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { DEFAULT_CONFIG, saveConfig, serverOrigin, type DesktopConfig, type PrinterTarget, type ScreenKind } from './config'
import { listSystemPrinters, print, type PrintJob } from './printing/print-service'
import { sendRaw, takesRawBytes } from './printing/raw-printer'
import { drawerKickBytes, testPageBytes } from './printing/test-page'
import { state } from './state'
import { isServerUrl } from './windows/guard'
import { closeCustomerDisplay, openCustomerDisplay, syncDisplayCode } from './windows/customer-display'
import { applyToMainWindow, createMainWindow } from './windows/main-window'
import { openSettings } from './windows/settings-window'

/** Only Smart POS pages loaded from the configured server may use the device bridge. */
function fromServer(event: IpcMainInvokeEvent) {
  const url = event.senderFrame?.url ?? ''
  if (!isServerUrl(url)) throw new Error('Not allowed')
}
/** Only the local settings page may change settings. */
function fromSettings(event: IpcMainInvokeEvent) {
  if (!state.settings || event.sender !== state.settings.webContents) throw new Error('Not allowed')
}
function unlockedSettings(event: IpcMainInvokeEvent) {
  fromSettings(event)
  if (state.config.adminPin && !state.unlocked) throw new Error('Enter the admin PIN first')
}

const SCREENS: ScreenKind[] = ['pos', 'kiosk', 'kds', 'ods', 'display', 'admin']
function cleanTarget(t: Partial<PrinterTarget> | undefined): PrinterTarget {
  if (t?.kind === 'network') return { kind: 'network', host: String((t as { host?: string }).host ?? '').trim(), port: Number((t as { port?: number }).port) || 9100 }
  if (t?.kind === 'system' && (t as { name?: string }).name) return { kind: 'system', name: String((t as { name: string }).name) }
  return { kind: 'none' }
}

/** Starts or restarts windows after settings change. */
export function applyConfig() {
  if (app.getLoginItemSettings().openAtLogin !== state.config.autoStart) app.setLoginItemSettings({ openAtLogin: state.config.autoStart })
  if (!serverOrigin(state.config)) return
  if (!state.main) createMainWindow(openSettings)
  else applyToMainWindow()
  if (state.config.screen === 'pos' && state.config.customerDisplay) openCustomerDisplay()
  else closeCustomerDisplay()
}

export function registerIpc() {
  /* ---- for the Smart POS web app (window.smartpos) ---- */
  ipcMain.handle('smartpos:info', (event) => {
    fromServer(event)
    const { receiptPrinter, kitchenPrinter, screen } = state.config
    return {
      version: app.getVersion(),
      platform: process.platform,
      screen,
      receiptPrinter: receiptPrinter.kind,
      kitchenPrinter: kitchenPrinter.kind,
      /** Receipts print as ESC/POS bytes (and can open the drawer); otherwise as a page. */
      rawReceipts: takesRawBytes(receiptPrinter),
    }
  })
  ipcMain.handle('smartpos:print', async (event, job: PrintJob) => {
    fromServer(event)
    if (!job || !(job.bytes instanceof Uint8Array) || job.bytes.length > 512 * 1024) throw new Error('Nothing to print')
    await print(state.config, { target: job.target === 'kitchen' ? 'kitchen' : 'receipt', bytes: job.bytes, fallbackToPage: !!job.fallbackToPage }, event.sender)
  })
  ipcMain.handle('smartpos:display-code', async (event, code: unknown) => {
    fromServer(event)
    if (typeof code !== 'string' || !/^[\w-]{1,20}$/.test(code)) return
    state.displayCode = code
    await syncDisplayCode()
  })
  ipcMain.handle('smartpos:open-settings', (event) => {
    fromServer(event)
    openSettings()
  })

  /* ---- for the local settings page ---- */
  ipcMain.handle('settings:get', (event) => {
    fromSettings(event)
    const { adminPin, ...rest } = state.config
    return { config: rest, hasPin: !!adminPin, unlocked: !adminPin || state.unlocked, firstRun: !serverOrigin(state.config), platform: process.platform, screens: SCREENS }
  })
  ipcMain.handle('settings:unlock', (event, pin: unknown) => {
    fromSettings(event)
    state.unlocked = !state.config.adminPin || pin === state.config.adminPin
    return state.unlocked
  })
  ipcMain.handle('settings:printers', async (event) => {
    fromSettings(event)
    return listSystemPrinters(event.sender)
  })
  ipcMain.handle('settings:save', (event, input: Partial<DesktopConfig> & { newPin?: string }) => {
    unlockedSettings(event)
    const next: DesktopConfig = {
      ...DEFAULT_CONFIG,
      ...state.config,
      serverUrl: String(input.serverUrl ?? state.config.serverUrl).trim(),
      screen: SCREENS.includes(input.screen as ScreenKind) ? (input.screen as ScreenKind) : state.config.screen,
      kioskLock: !!input.kioskLock,
      autoStart: !!input.autoStart,
      customerDisplay: !!input.customerDisplay,
      receiptPrinter: cleanTarget(input.receiptPrinter),
      kitchenPrinter: cleanTarget(input.kitchenPrinter),
      adminPin: typeof input.newPin === 'string' ? input.newPin.trim() : state.config.adminPin,
    }
    if (!serverOrigin(next)) throw new Error('Enter the Smart POS address, e.g. https://pos.example.com or http://192.168.1.20:3100')
    if (next.adminPin && !/^\d{4,8}$/.test(next.adminPin)) throw new Error('The admin PIN must be 4 to 8 digits')
    if (next.kioskLock && !next.adminPin) throw new Error('Set an admin PIN before turning on the kiosk lock, or staff cannot get back to settings')
    state.config = next
    saveConfig(next)
    // Close settings first: macOS cannot make a window full screen (kiosk lock) while a settings sheet is attached to it.
    const win = state.settings
    if (win) {
      win.once('closed', () => setTimeout(applyConfig, 100))
      win.close()
    } else applyConfig()
  })
  ipcMain.handle('settings:test-print', async (event, which: 'receipt' | 'kitchen', target: Partial<PrinterTarget>) => {
    unlockedSettings(event)
    const t = cleanTarget(target)
    await sendRaw(t, testPageBytes(which === 'kitchen' ? 'kitchen printer' : 'receipt printer'))
  })
  ipcMain.handle('settings:test-drawer', async (event, target: Partial<PrinterTarget>) => {
    unlockedSettings(event)
    await sendRaw(cleanTarget(target), drawerKickBytes())
  })
  ipcMain.handle('settings:quit', (event) => {
    unlockedSettings(event)
    state.quitting = true
    app.quit()
  })
  ipcMain.handle('settings:close', (event) => {
    fromSettings(event)
    state.settings?.close()
  })
}
