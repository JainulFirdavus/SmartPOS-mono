'use client'

/**
 * Bridge to the Smart POS desktop app (apps/desktop). When the web app runs inside it, `window.smartpos` exists and
 * receipts, kitchen tickets and the cash drawer go straight to the printers set up on that computer.
 */
export type DesktopBridge = {
  isDesktop: true
  info(): Promise<{ version: string; platform: string; screen: string; receiptPrinter: string; kitchenPrinter: string; rawReceipts: boolean }>
  print(target: 'receipt' | 'kitchen', bytes: Uint8Array, opts?: { fallbackToPage?: boolean }): Promise<void>
  setDisplayCode(code: string): Promise<void>
  openSettings(): Promise<void>
}

declare global {
  interface Window {
    smartpos?: DesktopBridge
  }
}

/** The desktop app's bridge, or null in a normal browser. */
export const desktop = (): DesktopBridge | null => (typeof window !== 'undefined' && window.smartpos?.isDesktop ? window.smartpos : null)

/** Turns the desktop app's "Error invoking remote method …" into the plain message. */
export const desktopError = (e: unknown) => new Error(String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
