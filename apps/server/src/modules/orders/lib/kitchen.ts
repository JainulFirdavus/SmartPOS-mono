import type { FastifyRequest } from 'fastify'
import { actorName, merchantId, notFound } from '../../../core'
import { db } from '../orders.db'
import { orderUpdated } from './events'
import { setOrderStatus } from './order-status'

/**
 * Kitchen item actions, each timed and signed: start (cooking), done, or reset (back to waiting).
 * The first started/finished item moves the order to "preparing"; the last finished one makes it ready.
 */
export async function kitchenItem(req: FastifyRequest, itemId: string, action: 'start' | 'done' | 'reset') {
  const mid = merchantId(req)
  const by = actorName(req)
  const sql = {
    start: 'UPDATE order_items SET kds_started_at = COALESCE(kds_started_at, now()), kds_started_by = COALESCE(kds_started_by, $3), kds_done = false, kds_done_at = NULL, kds_done_by = NULL WHERE id = $1 AND merchant_id = $2 RETURNING order_id',
    done: 'UPDATE order_items SET kds_done = true, kds_done_at = now(), kds_done_by = $3 WHERE id = $1 AND merchant_id = $2 RETURNING order_id',
    reset: 'UPDATE order_items SET kds_done = false, kds_done_at = NULL, kds_done_by = NULL, kds_started_at = NULL, kds_started_by = NULL WHERE id = $1 AND merchant_id = $2 RETURNING order_id',
  }[action]
  const item = await db.maybeOne(sql, action === 'reset' ? [itemId, mid] : [itemId, mid, by])
  if (!item) throw notFound('Item not found')
  const order = await db.one('SELECT status FROM orders WHERE id = $1', [item.order_id])
  if (action !== 'reset' && order.status === 'accepted') await db.query("UPDATE orders SET status = 'preparing', kitchen_started_at = COALESCE(kitchen_started_at, now()), updated_at = now() WHERE id = $1", [item.order_id])
  if (action === 'done') {
    const left = await db.one<{ n: number }>('SELECT count(*)::int AS n FROM order_items WHERE order_id = $1 AND NOT kds_done AND qty > 0', [item.order_id])
    if (!left.n && ['accepted', 'preparing'].includes(order.status)) return setOrderStatus(mid, item.order_id, 'ready', by)
  }
  return orderUpdated(mid, item.order_id)
}
