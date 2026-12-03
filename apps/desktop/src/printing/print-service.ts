import type { WebContents } from 'electron'
import type { DesktopConfig, PrinterTarget } from '../config'
import { sendRaw, takesRawBytes } from './raw-printer'

export type PrintJob = {
  /** receipt: the receipt printer (also opens the cash drawer). kitchen: the kitchen printer. */
  target: 'receipt' | 'kitchen'
  /** ESC/POS bytes built by the web app (same builder the server uses). */
  bytes: Uint8Array
  /** When the printer cannot take raw bytes (a Windows printer), print the page's receipt area instead. */
  fallbackToPage?: boolean
}

const targetOf = (config: DesktopConfig, job: Pick<PrintJob, 'target'>): PrinterTarget => (job.target === 'kitchen' ? config.kitchenPrinter : config.receiptPrinter)

/** Silent print of the page (its `.print-area`, like the browser print) to an installed printer, without a dialog. */
function printPage(contents: WebContents, deviceName: string) {
  return new Promise<void>((resolve, reject) => {
    contents.print({ silent: true, printBackground: false, deviceName, margins: { marginType: 'none' } }, (ok, reason) => (ok ? resolve() : reject(new Error(reason || 'Printing failed'))))
  })
}

/** Prints a job the way this device is set up. */
export async function print(config: DesktopConfig, job: PrintJob, sender: WebContents) {
  const target = targetOf(config, job)
  if (takesRawBytes(target)) return sendRaw(target, job.bytes)
  if (target.kind === 'system' && job.fallbackToPage) return printPage(sender, target.name)
  return sendRaw(target, job.bytes) // throws a helpful message
}

/** Printers installed on this computer, for the settings screen. */
export async function listSystemPrinters(contents: WebContents) {
  const printers = await contents.getPrintersAsync()
  return printers.map((p) => ({ name: p.name, displayName: p.displayName || p.name, isDefault: !!(p as { isDefault?: boolean }).isDefault }))
}
