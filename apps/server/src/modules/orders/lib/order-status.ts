import type { OrderStatus } from '@rp/shared'
import { conflict, notFound } from '../../../core'
import { db } from '../orders.db'
import { attachBill } from './bills'
import { orderUpdated } from './events'
import { returnStock, takeStock } from './lines'
import { orderWithItems } from './orders'

/** Accept a pending QR / kiosk order: take stock, join the table's bill (or a new takeaway bill). */
export async function acceptOrder(mid: string, orderId: string, by: string) {
  const order = await db.maybeOne('SELECT * FROM orders WHERE id = $1 AND merchant_id = $2', [orderId, mid])
  if (!order) throw notFound('Order not found')
  if (order.status !== 'pending') throw conflict(`This order is already ${order.status}`)
  const items = await db.query('SELECT * FROM order_items WHERE order_id = $1', [orderId])
  const lines = items.map((i) => ({ itemId: i.item_id, qty: i.qty, trackStock: i.track_stock }))
  await takeStock(mid, lines)
  try {
    await db.tx(async (t) => {
      const locked = await t.maybeOne("SELECT * FROM orders WHERE id = $1 AND status = 'pending' FOR UPDATE", [orderId])
      if (!locked) throw conflict('This order was already handled on another screen')
      const table = locked.table_id ? await t.maybeOne('SELECT * FROM tables WHERE id = $1', [locked.table_id]) : null
      const bill = await attachBill(t, { mid, oid: locked.outlet_id, type: locked.type, createdBy: by, billId: null }, locked.number, table)
      await t.query("UPDATE orders SET status = 'accepted', bill_id = $2, accepted_at = now(), stock_reserved = true, updated_at = now(), created_by = COALESCE(created_by, $3) WHERE id = $1", [orderId, bill.id, by])
      if (locked.customer_id && !bill.customer_id) await t.query('UPDATE bills SET customer_id = $2 WHERE id = $1', [bill.id, locked.customer_id])
      await t.query('UPDATE bills SET version = version + 1 WHERE id = $1', [bill.id])
    })
  } catch (err) {
    await returnStock(mid, lines)
    throw err
  }
  return orderUpdated(mid, orderId, 'order.accepted')
}

/** Allowed status moves (anything may go to cancelled while in the kitchen). */
export const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  accepted: ['preparing', 'ready', 'served', 'completed', 'cancelled'],
  preparing: ['ready', 'served', 'completed', 'cancelled'],
  ready: ['served', 'completed', 'preparing'],
  served: ['completed', 'ready'],
  completed: ['served'],
}

export async function setOrderStatus(mid: string, orderId: string, status: OrderStatus, by: string, reason?: string) {
  const order = await db.maybeOne('SELECT * FROM orders WHERE id = $1 AND merchant_id = $2', [orderId, mid])
  if (!order) throw notFound('Order not found')
  if (order.status === status) return orderWithItems(orderId)
  if (status === 'rejected' || (status === 'cancelled' && order.status === 'pending')) {
    if (order.status !== 'pending') throw conflict('Only waiting orders can be rejected')
    await db.query("UPDATE orders SET status = $2, reject_reason = $3, updated_at = now() WHERE id = $1 AND status = 'pending'", [orderId, status, reason ?? null])
    return orderUpdated(mid, orderId, 'order.rejected')
  }
  if (!NEXT[order.status as OrderStatus]?.includes(status)) throw conflict(`Cannot move an order from ${order.status} to ${status}`)
  if (status === 'cancelled') {
    const items = await db.query('SELECT * FROM order_items WHERE order_id = $1', [orderId])
    await db.query("UPDATE orders SET status = 'cancelled', reject_reason = $2, updated_at = now() WHERE id = $1", [orderId, reason ?? `Cancelled by ${by}`])
    if (order.stock_reserved) await returnStock(mid, items.map((i) => ({ itemId: i.item_id, qty: i.qty, trackStock: i.track_stock })))
    return orderUpdated(mid, orderId, 'order.cancelled')
  }
  const stamp = status === 'ready' ? ', ready_at = now()' : status === 'served' ? ', served_at = now()' : status === 'completed' ? ', completed_at = now()' : ''
  await db.query(`UPDATE orders SET status = $2, updated_at = now()${stamp} WHERE id = $1`, [orderId, status])
  // Bumping a whole order finishes any item not tapped yet (timed now, by whoever bumped); a recall reopens them.
  if (status === 'ready' || status === 'served' || status === 'completed') await db.query('UPDATE order_items SET kds_done = true, kds_done_at = COALESCE(kds_done_at, now()), kds_done_by = COALESCE(kds_done_by, $2) WHERE order_id = $1', [orderId, by])
  if (status === 'preparing') await db.query('UPDATE order_items SET kds_done = false, kds_done_at = NULL, kds_done_by = NULL WHERE order_id = $1', [orderId])
  if (status === 'preparing' || status === 'ready') await db.query('UPDATE orders SET kitchen_started_at = COALESCE(kitchen_started_at, now()) WHERE id = $1', [orderId])
  return orderUpdated(mid, orderId, status === 'ready' ? 'order.ready' : 'order.updated')
}
