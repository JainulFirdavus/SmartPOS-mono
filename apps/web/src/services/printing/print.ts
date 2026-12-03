'use client'

/**
 * Printing from the browser, all web-based:
 *  - browser:   the OS print dialog with a 58/80 mm receipt layout (works everywhere)
 *  - bluetooth: Web Bluetooth ESC/POS (Chrome on Android / desktop) — "mobile POS prints at the table"
 *  - usb:       WebUSB ESC/POS (Chrome desktop / Android OTG)
 *  - network:   the print service sends ESC/POS to the printer's IP (when the server is on the restaurant LAN)
 *  - desktop:   the Smart POS desktop app prints to the receipt / kitchen printers set up on this computer
 * The ESC/POS bytes come from the same builder the server uses (@rp/shared/escpos).
 */
import { drawerKick, kitchenTicketBytes, receiptBytes, testPageBytes, type KitchenTicket, type ReceiptInvoice, type ReceiptStore } from '@rp/shared/escpos'
import { api } from '@/services/api'
import { printEndpoints } from '@/services/endpoints/print'
import { desktop, desktopError } from '@/services/desktop'
import { sendBytes, sendsBytes, type PrinterMode } from './devices'

export type InvoiceForPrint = ReceiptInvoice & { id: string }

/** Prints a receipt the way this device is set up. Returns false when the browser dialog was used. */
export async function printReceipt(opts: { invoice: InvoiceForPrint; store: ReceiptStore; mode: PrinterMode; token: string; kickDrawer?: boolean; drawerPin?: number; reprint?: boolean }) {
  if (opts.mode === 'network') {
    await api(printEndpoints.printInvoice(opts.invoice.id, opts.reprint), { method: 'POST', token: opts.token })
    return true
  }
  const bytes = () => receiptBytes(opts.invoice, opts.store, { kickDrawer: opts.kickDrawer, drawerPin: opts.drawerPin })
  if (opts.mode === 'desktop') {
    // A Windows printer installed in the system prints the on-screen receipt as a page instead of raw bytes.
    await desktop()?.print('receipt', bytes(), { fallbackToPage: true }).catch((e) => { throw desktopError(e) })
    return true
  }
  if (opts.mode === 'bluetooth' || opts.mode === 'usb') {
    await sendBytes(opts.mode, bytes())
    return true
  }
  printBrowser()
  return false
}

export async function printKitchenTicket(mode: PrinterMode, ticket: KitchenTicket, width = 80) {
  if (sendsBytes(mode)) return sendBytes(mode, kitchenTicketBytes(ticket, width), 'kitchen')
}

/** Opens the cash drawer through the receipt printer (Bluetooth, USB or the desktop app). Returns false when this device cannot. */
export async function openCashDrawer(mode: PrinterMode, pin = 0) {
  if (!sendsBytes(mode)) return false
  await sendBytes(mode, drawerKick(pin))
  return true
}

export async function printTest(mode: PrinterMode, storeName: string, width = 80) {
  if (sendsBytes(mode)) return sendBytes(mode, testPageBytes(storeName, width, mode))
  printBrowser()
}

/** Prints whatever is inside `.print-area` on the page. */
export function printBrowser() {
  setTimeout(() => window.print(), 50)
}
