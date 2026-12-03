import type { BrowserWindow } from 'electron'
import { loadConfig, type DesktopConfig } from './config'

/** Everything the app keeps while running. */
export const state: {
  config: DesktopConfig
  main: BrowserWindow | null
  display: BrowserWindow | null
  settings: BrowserWindow | null
  /** The POS's customer display code, so the second-monitor display joins it automatically. */
  displayCode: string | null
  /** Set when the app is really quitting (the kiosk lock blocks other closes). */
  quitting: boolean
  /** Settings were unlocked with the admin PIN in this session. */
  unlocked: boolean
} = {
  config: loadConfig(),
  main: null,
  display: null,
  settings: null,
  displayCode: null,
  quitting: false,
  unlocked: false,
}
