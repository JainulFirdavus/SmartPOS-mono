import { kitchenTicketBytes, receiptBytes } from '@rp/shared'
import { badRequest, HttpError } from '../../../core'
import { getInvoiceForPrint, getOrderForPrint } from '../../orders/orders.api'
import { db } from '../print.db'
import { sendNetwork } from './network-printer'

/** Every print attempt is logged (Restaurant portal → PrintSettings → Printers shows the last 100). */
export async function logJob(mid: string, kind: string, target: string, ref: string | null, ok: boolean, error?: string) {
  await db.query('INSERT INTO print_jobs (merchant_id, kind, target, ref, ok, error) VALUES ($1,$2,$3,$4,$5,$6)', [mid, kind, target, ref, ok, error ?? null]).catch(() => {})
}

/** Prints a receipt on the restaurant's network receipt printer (and opens the cash drawer for cash sales). */
export async function printInvoice(mid: string, invoiceId: string, opts: { reprint?: boolean } = {}) {
  const { invoice, settings } = await getInvoiceForPrint(invoiceId)
  if (invoice.merchantId !== mid) throw new HttpError(404, 'Invoice not found')
  const p = settings.printer
  if (p.mode !== 'network') throw badRequest('Receipts print from this screen (browser, Bluetooth or USB). Network printing is off.')
  const bytes = receiptBytes(
    { ...invoice, cashierName: invoice.cashierName, tableName: invoice.tableName, orderNumbers: invoice.orderNumbers, items: (invoice.items as any[]).map((i) => ({ ...i, modifiers: i.modifiers })) },
    { ...settings, paperWidth: p.width },
    { kickDrawer: !opts.reprint && invoice.paymentMethod === 'cash' && p.openDrawerOnCash, drawerPin: p.drawerPin },
  )
  try {
    await sendNetwork(p.host, p.port || 9100, bytes)
    await logJob(mid, opts.reprint ? 'receipt_reprint' : 'receipt', `${p.host}:${p.port}`, invoice.number, true)
  } catch (err) {
    await logJob(mid, 'receipt', `${p.host}:${p.port}`, invoice.number, false, (err as Error).message)
    throw err
  }
}

/** Prints a kitchen ticket on the network kitchen printer. */
export async function printKitchen(mid: string, orderId: string) {
  const { order, settings } = await getOrderForPrint(orderId)
  if (order.merchantId !== mid) throw new HttpError(404, 'Order not found')
  const p = settings.printer
  if (p.kitchenMode !== 'network') throw badRequest('Kitchen printing is not set to a network printer')
  const items = (order.items as any[]).filter((i) => i.qty > 0).map((i) => ({ name: i.name, qty: i.qty, modifiers: (i.modifiers ?? []).map((m: any) => m.name), note: i.note }))
  const bytes = kitchenTicketBytes({ number: order.number, channel: order.channel, orderType: order.type, tableName: order.tableName, customerName: order.customerName, note: order.note, createdAt: order.createdAt, items }, p.width)
  try {
    await sendNetwork(p.kitchenHost, p.kitchenPort || 9100, bytes)
    await logJob(mid, 'kitchen', `${p.kitchenHost}:${p.kitchenPort}`, order.number, true)
  } catch (err) {
    await logJob(mid, 'kitchen', `${p.kitchenHost}:${p.kitchenPort}`, order.number, false, (err as Error).message)
    throw err
  }
}
