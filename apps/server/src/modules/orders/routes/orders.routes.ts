import type { OrderStatus } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { actorName, conflict, forbidden, merchantId, notFound, paramId, parse } from '../../../core'
import { reserveStock } from '../../catalog/catalog.api'
import { recordAudit } from '../../identity/identity.api'
import { admin, anyScreen, kitchen, pos } from '../lib/access'
import { orderUpdated } from '../lib/events'
import { returnStock } from '../lib/lines'
import { acceptOrder, setOrderStatus } from '../lib/order-status'
import { ordersWithItems, orderWithItems } from '../lib/orders'
import { branchOf } from '../lib/request'
import { getSettings } from '../lib/settings'
import { db } from '../orders.db'
import { parseRange } from '../reports/range'

/** Orders: lists, history, accept / reject / status, and changing a line's quantity. */
export async function orderRoutes(app: FastifyInstance) {
  app.get('/orders', anyScreen, async (req) => {
    const mid = merchantId(req)
    const q = req.query as { status?: string; scope?: string; limit?: string; channel?: string }
    const outlet = branchOf(req)
    if (q.scope === 'today' || !q.status) {
      return ordersWithItems(`o.merchant_id = $1 AND ($2::uuid IS NULL OR o.outlet_id = $2) AND o.created_at > now() - interval '24 hours' AND ($3::text IS NULL OR o.channel = $3)`, [mid, outlet, q.channel || null], 'o.created_at DESC')
    }
    const statuses = q.status.split(',').filter(Boolean)
    return ordersWithItems(`o.merchant_id = $1 AND ($2::uuid IS NULL OR o.outlet_id = $2) AND o.status = ANY($3::text[])`, [mid, outlet, statuses], 'o.created_at')
  })

  app.get('/orders/history', admin, async (req) => {
    const q = req.query as { from?: string; to?: string; channel?: string; status?: string; limit?: string }
    const s = await getSettings(merchantId(req))
    const r = parseRange(q, s.timezone)
    return ordersWithItems('o.merchant_id = $1 AND o.created_at BETWEEN $2 AND $3 AND ($4::text IS NULL OR o.channel = $4) AND ($5::text IS NULL OR o.status = $5) AND ($6::uuid IS NULL OR o.outlet_id = $6)', [merchantId(req), r.from, r.to, q.channel || null, q.status || null, branchOf(req)], 'o.created_at DESC LIMIT 500')
  })

  app.get('/orders/:id', anyScreen, async (req) => {
    const o = await orderWithItems(paramId(req))
    if (o.merchantId !== merchantId(req)) throw notFound('Order not found')
    return o
  })

  app.post('/orders/:id/accept', pos, async (req) => acceptOrder(merchantId(req), paramId(req), actorName(req)))
  app.post('/orders/:id/reject', pos, async (req) => {
    const b = parse(z.object({ reason: z.string().trim().max(200).optional() }), req.body)
    return setOrderStatus(merchantId(req), paramId(req), 'rejected', actorName(req), b.reason || 'Rejected by staff')
  })
  app.post('/orders/:id/status', kitchen, async (req) => {
    const b = parse(z.object({ status: z.enum(['preparing', 'ready', 'served', 'completed', 'cancelled']), reason: z.string().max(200).optional() }), req.body)
    if (b.status === 'cancelled') {
      const a = req.auth!
      if (a.typ !== 'user' || !['owner', 'manager', 'super_admin', 'cashier'].includes(a.role)) throw forbidden('Ask a cashier or manager to cancel orders')
    }
    return setOrderStatus(merchantId(req), paramId(req), b.status as OrderStatus, actorName(req), b.reason)
  })

  /** Change the quantity of a line (0 = void). Stock is given back. */
  app.patch('/order-items/:id', pos, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ qty: z.number().int().min(0).max(999), reason: z.string().max(200).optional() }), req.body)
    const item = await db.maybeOne('SELECT oi.*, o.status AS order_status, o.bill_id, o.outlet_id, o.stock_reserved FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.id = $1 AND oi.merchant_id = $2', [paramId(req), mid])
    if (!item) throw notFound('Item not found')
    if (item.bill_id) {
      const bill = await db.one('SELECT status FROM bills WHERE id = $1', [item.bill_id])
      if (bill.status !== 'open') throw conflict('This bill is already closed')
    }
    const delta = b.qty - item.qty
    if (delta === 0) return orderWithItems(item.order_id)
    const a = req.auth!
    if (delta < 0 && a.typ === 'user' && a.role === 'waiter') throw forbidden('Ask a cashier or manager to remove items')
    if (delta > 0 && item.stock_reserved && item.track_stock && item.item_id) await reserveStock({ merchantId: mid, lines: [{ itemId: item.item_id, qty: delta }] })
    await db.query('UPDATE order_items SET qty = $2, total = round(unit_price * $2, 2), voided_qty = voided_qty + GREATEST(0, $3) WHERE id = $1', [item.id, b.qty, -delta])
    await db.query('UPDATE orders SET subtotal = (SELECT COALESCE(sum(total),0) FROM order_items WHERE order_id = $1), updated_at = now() WHERE id = $1', [item.order_id])
    if (item.bill_id) await db.query('UPDATE bills SET version = version + 1 WHERE id = $1', [item.bill_id])
    if (delta < 0 && item.stock_reserved) await returnStock(mid, [{ itemId: item.item_id, qty: -delta, trackStock: item.track_stock }])
    if (delta < 0) await recordAudit({ merchantId: mid, actorName: actorName(req), action: 'order.item_voided', target: `${-delta} × ${item.name}`, meta: { reason: b.reason } })
    return orderUpdated(mid, item.order_id)
  })
}
