import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { actorName, badRequest, conflict, forbidden, merchantId, notFound, paramId, parse, randomToken } from '../../../core'
import { recordAudit } from '../../identity/identity.api'
import { pos } from '../lib/access'
import { billDetail, openBillForTable } from '../lib/bills'
import { billChanged, orderUpdated } from '../lib/events'
import { nextOrderNumber } from '../lib/numbering'
import { setOrderStatus } from '../lib/order-status'
import { db } from '../orders.db'

/** Bill actions: merge two tables, split a bill, move an order, cancel a bill. */
export async function billActionRoutes(app: FastifyInstance) {
  /** Join two tables: every order on the other bill moves here. */
  app.post('/bills/:id/merge', pos, async (req) => {
    const mid = merchantId(req)
    const { fromBillId } = parse(z.object({ fromBillId: z.string().uuid() }), req.body)
    if (fromBillId === paramId(req)) throw badRequest('Choose a different bill to merge')
    const target = await db.tx(async (t) => {
      const target = await t.maybeOne("SELECT * FROM bills WHERE id = $1 AND merchant_id = $2 AND status = 'open' FOR UPDATE", [paramId(req), mid])
      const source = await t.maybeOne("SELECT * FROM bills WHERE id = $1 AND merchant_id = $2 AND status = 'open' FOR UPDATE", [fromBillId, mid])
      if (!target || !source) throw conflict('One of the bills was closed meanwhile')
      await t.query('UPDATE orders SET bill_id = $2, table_id = COALESCE($3, table_id), table_name = COALESCE($4, table_name) WHERE bill_id = $1', [source.id, target.id, target.table_id, target.table_id ? target.label : null])
      await t.query("UPDATE bills SET status = 'merged', merged_into = $2, closed_at = now(), closed_by = $3 WHERE id = $1", [source.id, target.id, actorName(req)])
      await t.query('UPDATE bills SET guests = LEAST(99, guests + $2), version = version + 1 WHERE id = $1', [target.id, source.guests])
      return { target, source }
    })
    await billChanged(mid, target.source.outlet_id, target.source.id)
    await billChanged(mid, target.target.outlet_id, target.target.id)
    return billDetail(target.target.id)
  })

  /** Split: move chosen quantities to a new bill on the same table (each part is paid separately). */
  app.post('/bills/:id/split', pos, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ items: z.array(z.object({ orderItemId: z.string().uuid(), qty: z.number().int().min(1) })).min(1).max(200) }), req.body)
    const result = await db.tx(async (t) => {
      const source = await t.maybeOne("SELECT * FROM bills WHERE id = $1 AND merchant_id = $2 AND status = 'open' FOR UPDATE", [paramId(req), mid])
      if (!source) throw conflict('This bill is closed')
      const settings = await t.one('SELECT timezone FROM settings WHERE merchant_id = $1', [mid])
      const splits = (await t.one<{ n: number }>("SELECT count(*)::int AS n FROM bills WHERE table_id IS NOT DISTINCT FROM $1 AND is_split AND opened_at > now() - interval '1 day'", [source.table_id])).n
      const target = await t.one('INSERT INTO bills (merchant_id, outlet_id, table_id, label, type, guests, is_split, opened_by, customer_id) VALUES ($1,$2,$3,$4,$5,1,true,$6,$7) RETURNING *', [mid, source.outlet_id, source.table_id, `${source.label} · split ${splits + 2}`, source.type, actorName(req), source.customer_id])
      const number = await nextOrderNumber(t, mid, 'POS', settings.timezone)
      const splitOrder = await t.one(
        "INSERT INTO orders (merchant_id, outlet_id, bill_id, number, channel, type, table_id, table_name, status, subtotal, tracking_token, created_by, stock_reserved, accepted_at, note) VALUES ($1,$2,$3,$4,'POS',$5,$6,$7,'served',0,$8,$9,true, now(), 'Split from bill') RETURNING *",
        [mid, source.outlet_id, target.id, number, source.type, source.table_id, source.table_id ? source.label : null, randomToken(12), actorName(req)],
      )
      for (const m of b.items) {
        const it = await t.maybeOne('SELECT oi.* FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.id = $1 AND o.bill_id = $2 FOR UPDATE', [m.orderItemId, source.id])
        if (!it || m.qty > it.qty) throw badRequest('Some items to split are no longer on this bill')
        if (m.qty === it.qty) {
          await t.query('UPDATE order_items SET order_id = $2 WHERE id = $1', [it.id, splitOrder.id])
        } else {
          await t.query('UPDATE order_items SET qty = qty - $2, total = round(unit_price * (qty - $2), 2) WHERE id = $1', [it.id, m.qty])
          await t.query('INSERT INTO order_items (order_id, merchant_id, item_id, name, category_id, qty, base_price, unit_price, modifiers, total, cost, station, note, track_stock, custom, kds_done) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,round($8 * $6, 2),$10,$11,$12,$13,$14,true)', [splitOrder.id, mid, it.item_id, it.name, it.category_id, m.qty, it.base_price, it.unit_price, JSON.stringify(it.modifiers), it.cost, it.station, it.note, it.track_stock, it.custom])
        }
      }
      await t.query('UPDATE orders o SET subtotal = (SELECT COALESCE(sum(total),0) FROM order_items WHERE order_id = o.id) WHERE bill_id = ANY($1::uuid[])', [[source.id, target.id]])
      await t.query('UPDATE bills SET version = version + 1 WHERE id = ANY($1::uuid[])', [[source.id, target.id]])
      return { source, target }
    })
    await billChanged(mid, result.source.outlet_id, result.source.id)
    await billChanged(mid, result.target.outlet_id, result.target.id)
    return { source: await billDetail(result.source.id), target: await billDetail(result.target.id) }
  })

  /** Move one order to another table's bill. */
  app.post('/orders/:id/move', pos, async (req) => {
    const mid = merchantId(req)
    const { tableId } = parse(z.object({ tableId: z.string().uuid() }), req.body)
    const order = await db.maybeOne('SELECT * FROM orders WHERE id = $1 AND merchant_id = $2', [paramId(req), mid])
    if (!order) throw notFound('Order not found')
    const res = await db.tx(async (t) => {
      const target = await openBillForTable(t, mid, order.outlet_id, tableId, actorName(req))
      if (target.id === order.bill_id) throw badRequest('The order is already on that table')
      await t.query('UPDATE orders SET bill_id = $2, table_id = $3, table_name = $4, updated_at = now() WHERE id = $1', [order.id, target.id, tableId, target.label])
      await t.query('UPDATE bills SET version = version + 1 WHERE id = ANY($1::uuid[])', [[target.id, order.bill_id].filter(Boolean)])
      if (order.bill_id) {
        const left = await t.one<{ n: number }>("SELECT count(*)::int AS n FROM orders WHERE bill_id = $1 AND status NOT IN ('rejected','cancelled')", [order.bill_id])
        if (!left.n) await t.query("UPDATE bills SET status = 'cancelled', closed_at = now(), closed_by = $2 WHERE id = $1 AND status = 'open'", [order.bill_id, actorName(req)])
      }
      return target
    })
    if (order.bill_id) await billChanged(mid, order.outlet_id, order.bill_id)
    return orderUpdated(mid, order.id).then(async () => billDetail(res.id))
  })

  /** Cancel a bill. Cashiers may only cancel empty bills; managers may cancel bills with orders (stock is returned). */
  app.post('/bills/:id/cancel', pos, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ reason: z.string().max(200).optional() }), req.body)
    const detail = await billDetail(paramId(req))
    if (detail.merchantId !== mid) throw notFound('Bill not found')
    if (detail.status !== 'open') throw conflict('This bill is already closed')
    const a = req.auth!
    const live = detail.orders.filter((o: any) => !['rejected', 'cancelled'].includes(o.status))
    if (live.length && a.typ === 'user' && !['owner', 'manager', 'super_admin'].includes(a.role)) throw forbidden('Only a manager can cancel a bill that has orders')
    await db.query("UPDATE bills SET status = 'cancelled', closed_at = now(), closed_by = $2, note = COALESCE($3, note) WHERE id = $1 AND status = 'open'", [detail.id, actorName(req), b.reason ?? null])
    for (const o of live) await setOrderStatus(mid, o.id, 'cancelled', actorName(req), b.reason ?? 'Bill cancelled').catch(() => {})
    if (live.length) await recordAudit({ merchantId: mid, actorName: actorName(req), action: 'bill.cancelled', target: detail.label, meta: { reason: b.reason, orders: live.map((o: any) => o.number) } })
    await billChanged(mid, detail.outletId, detail.id)
    return { ok: true }
  })
}
