import { priceBill, round2 } from '@rp/shared'
import { badRequest, conflict, notFound, publish, rooms, toCamel } from '../../../core'
import { db } from '../orders.db'
import type { CheckoutInput } from '../orders.types'
import { billDetail, BILLABLE } from './bills'
import { upsertCustomer } from './customers'
import { billChanged, scope } from './events'
import { nextInvoiceNumber } from './numbering'
import { getSettings } from './settings'

/** Pays a bill: prices it from its billable orders, writes the invoice and closes the bill (ported from POS tabs checkout). */
export async function checkoutBill(mid: string, billId: string, input: CheckoutInput, cashier: { id: string | null; name: string }, hasCrm: boolean) {
  const settings = await getSettings(mid)
  if (!settings.payment_methods[input.paymentMethod]) throw badRequest('This payment method is turned off in settings')
  const detail = await billDetail(billId)
  if (detail.merchantId !== mid) throw notFound('Bill not found')
  if (detail.status !== 'open') throw conflict('This bill is already closed')
  if (input.version !== undefined && input.version !== detail.version) throw conflict('The bill changed meanwhile. Please review it and pay again.')
  if (detail.orders.some((o: any) => o.status === 'pending')) throw conflict('Accept or reject the waiting orders on this bill first')
  const billable = detail.orders.filter((o: any) => BILLABLE.includes(o.status))
  if (!billable.length || detail.subtotal <= 0) throw badRequest('This bill has nothing to pay. Cancel it instead.')

  // Merge identical lines from separate rounds into one invoice line.
  const lines = new Map<string, { name: string; qty: number; price: number; total: number; cost: number; modifiers: string[]; itemId: string | null; categoryId: string | null }>()
  for (const o of billable) for (const i of o.items) {
    if (i.qty <= 0) continue
    const mods = (i.modifiers ?? []).map((m: any) => m.name)
    const key = `${i.itemId ?? `c:${i.name}`}:${i.unitPrice}:${mods.join('|')}`
    const line = lines.get(key)
    if (line) { line.qty += i.qty; line.total = round2(line.price * line.qty); line.cost = round2(line.cost + Number(i.cost) * i.qty) }
    else lines.set(key, { name: i.name, qty: i.qty, price: Number(i.unitPrice), total: round2(Number(i.unitPrice) * i.qty), cost: round2(Number(i.cost) * i.qty), modifiers: mods, itemId: i.itemId, categoryId: i.categoryId })
  }
  const items = [...lines.values()]

  let customerId: string | null = detail.customerId ?? null
  let redeem = 0
  const invoice = await db.tx(async (t) => {
    if (hasCrm && input.customerPhone) customerId = await upsertCustomer(t, mid, input.customerName ?? '', input.customerPhone)
    let discount = Number(input.discount) || 0
    if (hasCrm && customerId && input.redeemPoints && settings.loyalty.enabled) {
      const c = await t.one('SELECT points FROM customers WHERE id = $1 FOR UPDATE', [customerId])
      const pts = Math.min(Math.floor(input.redeemPoints), c.points)
      redeem = pts
      discount = round2(discount + pts * settings.loyalty.redeemValue)
    }
    const pricing = priceBill(detail.subtotal, { discount, paymentMethod: input.paymentMethod, paid: input.paid }, { taxRate: Number(settings.tax_rate), taxLabel: settings.tax_label, serviceChargeRate: Number(settings.service_charge_rate), cashRounding: settings.cash_rounding })
    if (pricing.paid < pricing.total) throw badRequest('Paid amount is less than the total')
    const locked = await t.maybeOne("UPDATE bills SET status = 'closed', closed_at = now(), closed_by = $3, version = version + 1 WHERE id = $1 AND status = 'open' AND version = $2 RETURNING *", [billId, detail.version, cashier.name])
    if (!locked) throw conflict('The bill changed meanwhile. Please review it and pay again.')
    const number = await nextInvoiceNumber(t, mid, settings.timezone)
    const points = hasCrm && customerId && settings.loyalty.enabled ? Math.floor(pricing.total * settings.loyalty.pointsPerCurrency) : 0
    const inv = await t.one(
      `INSERT INTO invoices (merchant_id, outlet_id, number, bill_id, order_type, table_name, order_numbers, channels, items, subtotal, discount, service_charge, tax_rate, tax_label, tax, rounding, total, cost, payment_method, paid, change, cashier_id, cashier_name, customer_id, points_earned)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25) RETURNING *`,
      [mid, detail.outletId, number, billId, detail.type, detail.type === 'dine_in' ? detail.label : null, billable.map((o: any) => o.number), [...new Set(billable.map((o: any) => o.channel))], JSON.stringify(items), pricing.subtotal, pricing.discount, pricing.serviceCharge, pricing.taxRate, pricing.taxLabel, pricing.tax, pricing.rounding, pricing.total, round2(items.reduce((s, i) => s + i.cost, 0)), pricing.paymentMethod, pricing.paid, pricing.change, cashier.id, cashier.name, customerId, points],
    )
    await t.query('UPDATE bills SET invoice_id = $2, customer_id = COALESCE(customer_id, $3) WHERE id = $1', [billId, inv.id, customerId])
    await t.query("UPDATE orders SET status = 'completed', completed_at = now(), updated_at = now() WHERE bill_id = $1 AND status IN ('served')", [billId])
    if (customerId) await t.query('UPDATE customers SET points = points - $2 + $3, visits = visits + 1, total_spent = total_spent + $4, last_visit_at = now() WHERE id = $1', [customerId, redeem, points, pricing.total])
    return inv
  })
  await publish('invoice.created', { merchantId: mid, invoiceId: invoice.id, total: Number(invoice.total), number: invoice.number }, scope(mid, detail.outletId))
  await billChanged(mid, detail.outletId, billId)
  for (const o of billable) await publish('order.updated', { merchantId: mid, order: { ...o, billPaid: true } }, [rooms.track(o.trackingToken)])
  return toCamel(invoice)
}
