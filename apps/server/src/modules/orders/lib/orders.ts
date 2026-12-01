import { type OrderStatus, round2 } from '@rp/shared'
import { notFound, publish, randomToken, rooms, rowsToCamel, toCamel, type Tx } from '../../../core'
import { db } from '../orders.db'
import type { CreateOrderInput, OrderLine } from '../orders.types'
import { attachBill } from './bills'
import { upsertCustomer } from './customers'
import { billChanged, scope } from './events'
import { returnStock, takeStock } from './lines'
import { nextOrderNumber } from './numbering'
import { getSettings } from './settings'

/**
 * Creates an order. Accepted orders take stock now and join a bill (the table's open bill, a given bill, or a new
 * takeaway bill). Pending orders (QR / kiosk waiting for staff) join a bill when accepted.
 */
export async function createOrder(input: CreateOrderInput) {
  const settings = await getSettings(input.mid)
  if (input.accept) await takeStock(input.mid, input.lines)
  try {
    const result = await db.tx(async (t) => {
      let table: any = null
      if (input.tableId) {
        table = await t.maybeOne('SELECT * FROM tables WHERE id = $1 AND merchant_id = $2 AND is_active', [input.tableId, input.mid])
        if (!table) throw notFound('Table not found')
      }
      const number = await nextOrderNumber(t, input.mid, input.channel, settings.timezone)
      let bill: any = null
      if (input.accept) bill = await attachBill(t, input, number, table)
      const subtotal = round2(input.lines.reduce((s, l) => s + l.total, 0))
      const customerId = input.customerPhone ? await upsertCustomer(t, input.mid, input.customerName ?? '', input.customerPhone) : null
      const order = await t.one(
        `INSERT INTO orders (merchant_id, outlet_id, bill_id, number, channel, type, table_id, table_name, status, customer_name, customer_phone, customer_id, note, subtotal, tracking_token, device_id, created_by, stock_reserved, accepted_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING *`,
        [input.mid, table?.outlet_id ?? input.oid, bill?.id ?? null, number, input.channel, input.type, table?.id ?? null, table?.name ?? null, input.accept ? 'accepted' : 'pending', input.customerName ?? null, input.customerPhone ?? null, customerId, input.note ?? null, subtotal, randomToken(12), input.deviceId ?? null, input.createdBy, input.accept, input.accept ? new Date() : null],
      )
      await insertItems(t, input.mid, order.id, input.lines)
      if (bill) await t.query('UPDATE bills SET version = version + 1 WHERE id = $1', [bill.id])
      return order
    })
    const full = await orderWithItems(result.id)
    await publish('order.created', { merchantId: input.mid, order: full }, [...scope(input.mid, full.outletId), rooms.track(full.trackingToken)])
    if (full.billId) await billChanged(input.mid, full.outletId, full.billId)
    return full
  } catch (err) {
    if (input.accept) await returnStock(input.mid, input.lines)
    throw err
  }
}

export async function insertItems(t: Tx, mid: string, orderId: string, lines: OrderLine[]) {
  for (const l of lines) {
    await t.query(
      'INSERT INTO order_items (order_id, merchant_id, item_id, name, category_id, qty, base_price, unit_price, modifiers, total, cost, station, note, track_stock, custom) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)',
      [orderId, mid, l.itemId, l.name, l.categoryId, l.qty, l.basePrice, l.unitPrice, JSON.stringify(l.modifiers), l.total, l.cost, l.station, l.note, l.trackStock, l.custom],
    )
  }
}

export async function orderWithItems(orderId: string) {
  const order = await db.maybeOne('SELECT * FROM orders WHERE id = $1', [orderId])
  if (!order) throw notFound('Order not found')
  const items = await db.query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY created_at, name', [orderId])
  return { ...toCamel(order), items: rowsToCamel(items) } as Record<string, any> & { id: string; outletId: string; billId: string | null; trackingToken: string; status: OrderStatus; items: any[] }
}

export async function ordersWithItems(where: string, params: unknown[], orderBy = 'o.created_at') {
  const orders = await db.query(`SELECT o.* FROM orders o WHERE ${where} ORDER BY ${orderBy}`, params)
  if (!orders.length) return []
  const items = await db.query('SELECT * FROM order_items WHERE order_id = ANY($1::uuid[]) ORDER BY created_at, name', [orders.map((o) => o.id)])
  const byOrder = new Map<string, any[]>()
  for (const it of items) byOrder.set(it.order_id, [...(byOrder.get(it.order_id) ?? []), toCamel(it)])
  return orders.map((o) => ({ ...toCamel(o), items: byOrder.get(o.id) ?? [] }))
}
