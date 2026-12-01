'use client'

import type { PrinterMode } from './devices'

/** Per-device printer override (a mobile POS may use Bluetooth while the counter uses the network printer). */
export function localPrinterMode(fallback: PrinterMode): PrinterMode {
  try {
    return (localStorage.getItem('rp.printer.mode') as PrinterMode) || fallback
  } catch {
    return fallback
  }
}
export function setLocalPrinterMode(mode: PrinterMode | null) {
  try {
    if (mode) localStorage.setItem('rp.printer.mode', mode)
    else localStorage.removeItem('rp.printer.mode')
  } catch { /* ignore */ }
}
