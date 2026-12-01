import { z } from 'zod'
import { notFound, parse, toCamel } from '../../core'
import { orderWithItems } from './lib/orders'
import { getSettings, settingsOut } from './lib/settings'
import { db } from './orders.db'
import { parseRange } from './reports/range'
import { summary } from './reports/summary'

/**
 * What other modules may ask of orders. In the microservice version these were /internal/* HTTP calls;
 * here they are plain function calls.
 */

export type NewMerchantSettings = { merchantId: string; outletId: string; storeName: string; address?: string; phone?: string }

/** Default settings for a new restaurant. */
export async function setupMerchantOrders(input: NewMerchantSettings) {
  const b = parse(z.object({ merchantId: z.string().uuid(), outletId: z.string().uuid(), storeName: z.string(), address: z.string().default(''), phone: z.string().default('') }), input)
  await db.query('INSERT INTO settings (merchant_id, store_name, address, phone) VALUES ($1,$2,$3,$4) ON CONFLICT (merchant_id) DO NOTHING', [b.merchantId, b.storeName, b.address, b.phone])
}

/** Clean-up when creating a restaurant failed half way. */
export async function removeMerchantOrders(merchantId: string) {
  for (const table of ['feedback', 'shifts', 'drawer_events', 'counters', 'invoices', 'order_items', 'orders', 'bills', 'customers', 'tables', 'settings']) {
    await db.query(`DELETE FROM ${table} WHERE merchant_id = $1`, [merchantId])
  }
}

/** Restaurant settings in API shape (printing, email reports). */
export const getMerchantSettings = async (merchantId: string) => settingsOut(await getSettings(merchantId))

/** An invoice and its restaurant's settings, for printing a receipt. */
export async function getInvoiceForPrint(invoiceId: string) {
  const inv = await db.maybeOne('SELECT * FROM invoices WHERE id = $1', [invoiceId])
  if (!inv) throw notFound('Invoice not found')
  return { invoice: toCamel(inv), settings: await getMerchantSettings(inv.merchant_id) }
}

/** An order with its items and its restaurant's settings, for printing a kitchen ticket. */
export async function getOrderForPrint(orderId: string) {
  const order = await orderWithItems(orderId)
  return { order, settings: await getMerchantSettings(order.merchantId) }
}

/** The day's sales summary (today, or `day` as YYYY-MM-DD) in the restaurant's time zone. */
export async function getDailyReport(merchantId: string, day?: string) {
  const s = await getSettings(merchantId)
  const r = day ? parseRange({ from: `${day}T00:00:00`, to: `${day}T23:59:59` }, s.timezone) : parseRange({}, s.timezone)
  return { settings: settingsOut(s), summary: await summary(merchantId, r.from, r.to, r.tz) }
}
