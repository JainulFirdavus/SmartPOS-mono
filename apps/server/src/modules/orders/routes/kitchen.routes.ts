import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { actorName, conflict, merchantId, notFound, paramId, parse, rowsToCamel } from '../../../core'
import { kitchen } from '../lib/access'
import { orderUpdated } from '../lib/events'
import { kitchenItem } from '../lib/kitchen'
import { ordersWithItems } from '../lib/orders'
import { paidBills } from '../lib/request'
import { getSettings } from '../lib/settings'
import { db } from '../orders.db'

/** Kitchen display (KDS) tickets and item actions, and the order display (ODS) pickup screen. */
export async function kitchenRoutes(app: FastifyInstance) {
  app.get('/kds', kitchen, async (req) => {
    const mid = merchantId(req)
    const a = req.auth!
    const outlet = a.typ === 'device' ? a.oid : a.oid ?? null
    const station = (req.query as { station?: string }).station
    const list = await ordersWithItems("o.merchant_id = $1 AND ($2::uuid IS NULL OR o.outlet_id = $2) AND (o.status IN ('accepted','preparing') OR (o.status = 'ready' AND o.ready_at > now() - interval '20 minutes'))", [mid, outlet])
    const paid = await paidBills(list.map((o) => o.billId))
    return list
      .map((o) => ({ ...o, paid: !!o.billId && paid.has(o.billId), items: o.items.filter((i: any) => i.qty > 0 && (!station || station === 'all' || i.station === station)) }))
      .filter((o) => o.items.length)
  })

  app.post('/order-items/:id/kds', kitchen, async (req) => kitchenItem(req, paramId(req), parse(z.object({ action: z.enum(['start', 'done', 'reset']) }), req.body).action))

  /**
   * Batch cooking from the KDS "All day" panel: start or finish the same dish across several tickets at once.
   * Each ticket item is still timed and signed on its own; items whose order already left the kitchen are skipped.
   */
  app.post('/order-items/kds-batch', kitchen, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ ids: z.array(z.string().uuid()).min(1).max(200), action: z.enum(['start', 'done']) }), req.body)
    const rows = await db.query<{ id: string }>(
      `SELECT i.id FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE i.id = ANY($1::uuid[]) AND i.merchant_id = $2 AND i.qty > 0 AND NOT i.kds_done AND o.status IN ('accepted','preparing')
         AND ($3::text = 'done' OR i.kds_started_at IS NULL)
       ORDER BY o.created_at, i.created_at`,
      [b.ids, mid, b.action],
    )
    for (const r of rows) await kitchenItem(req, r.id, b.action)
    return { ok: true, count: rows.length, skipped: b.ids.length - rows.length }
  })

  /** Older screens: { done: true | false }. */
  app.post('/order-items/:id/done', kitchen, async (req) => kitchenItem(req, paramId(req), parse(z.object({ done: z.boolean() }), req.body).done ? 'done' : 'reset'))

  /** "Start all": starts every waiting item of the order (optionally only one station's). */
  app.post('/orders/:id/kds-start', kitchen, async (req) => {
    const mid = merchantId(req)
    const station = parse(z.object({ station: z.string().max(30).optional() }), req.body ?? {}).station
    const order = await db.maybeOne('SELECT id, status FROM orders WHERE id = $1 AND merchant_id = $2', [paramId(req), mid])
    if (!order) throw notFound('Order not found')
    if (!['accepted', 'preparing'].includes(order.status)) throw conflict('This order is not in the kitchen')
    await db.query("UPDATE order_items SET kds_started_at = now(), kds_started_by = $3 WHERE order_id = $1 AND qty > 0 AND kds_started_at IS NULL AND NOT kds_done AND ($2::text IS NULL OR $2 = 'all' OR station = $2)", [order.id, station ?? null, actorName(req)])
    await db.query("UPDATE orders SET status = 'preparing', kitchen_started_at = COALESCE(kitchen_started_at, now()), updated_at = now() WHERE id = $1", [order.id])
    return orderUpdated(mid, order.id)
  })

  app.get('/ods', kitchen, async (req) => {
    const mid = merchantId(req)
    const a = req.auth!
    const outlet = a.typ === 'device' ? a.oid : a.oid ?? null
    const rows = await db.query("SELECT o.id, o.number, o.status, o.type, o.channel, o.customer_name, o.table_name, o.ready_at, o.created_at, (b.status = 'closed') AS paid FROM orders o LEFT JOIN bills b ON b.id = o.bill_id WHERE o.merchant_id = $1 AND ($2::uuid IS NULL OR o.outlet_id = $2) AND ((o.status IN ('accepted','preparing') AND o.created_at > now() - interval '6 hours') OR (o.status = 'ready' AND o.ready_at > now() - interval '30 minutes')) ORDER BY o.created_at", [mid, outlet])
    const settings = await getSettings(mid)
    return { storeName: settings.store_name, preparing: rowsToCamel(rows.filter((r) => r.status !== 'ready')), ready: rowsToCamel(rows.filter((r) => r.status === 'ready')) }
  })
}
