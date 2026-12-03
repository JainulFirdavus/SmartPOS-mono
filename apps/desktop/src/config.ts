import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'

/** Which Smart POS screen this machine shows. */
export type ScreenKind = 'pos' | 'kiosk' | 'kds' | 'ods' | 'display' | 'admin'

/** Where receipts or kitchen tickets go. "system" is a printer installed in the operating system. */
export type PrinterTarget =
  | { kind: 'none' }
  | { kind: 'network'; host: string; port: number }
  | { kind: 'system'; name: string }

export type DesktopConfig = {
  /** The Smart POS web app, e.g. https://pos.example.com or http://192.168.1.20:3100 */
  serverUrl: string
  screen: ScreenKind
  /** Full screen, no way to leave or close it without the admin PIN. */
  kioskLock: boolean
  /** Start this app when the computer starts. */
  autoStart: boolean
  /** Open the customer display on a second monitor (POS only). */
  customerDisplay: boolean
  receiptPrinter: PrinterTarget
  kitchenPrinter: PrinterTarget
  /** Needed to open settings or quit while the kiosk lock is on. Empty = no PIN. */
  adminPin: string
}

export const DEFAULT_CONFIG: DesktopConfig = {
  serverUrl: '',
  screen: 'pos',
  kioskLock: false,
  autoStart: false,
  customerDisplay: false,
  receiptPrinter: { kind: 'none' },
  kitchenPrinter: { kind: 'none' },
  adminPin: '',
}

/** Path of each screen in the web app. */
export const SCREEN_PATHS: Record<ScreenKind, string> = {
  pos: '/pos',
  kiosk: '/kiosk',
  kds: '/kds',
  ods: '/ods',
  display: '/pos/display',
  admin: '/portal', // the restaurant portal
}

const file = () => path.join(app.getPath('userData'), 'smartpos-desktop.json')

export function loadConfig(): DesktopConfig {
  try {
    return { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(file(), 'utf8')) }
  } catch {
    return { ...DEFAULT_CONFIG }
  }
}

export function saveConfig(next: DesktopConfig) {
  fs.mkdirSync(path.dirname(file()), { recursive: true })
  fs.writeFileSync(file(), JSON.stringify(next, null, 2))
}

/** The server URL without a trailing slash, or null when not set / not http(s). */
export function serverOrigin(config: DesktopConfig): string | null {
  try {
    const u = new URL(config.serverUrl)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.origin : null
  } catch {
    return null
  }
}

export const screenUrl = (config: DesktopConfig, screen: ScreenKind = config.screen) => `${serverOrigin(config)}${SCREEN_PATHS[screen]}`
