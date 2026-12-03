import { hasFeature } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { actorName, badRequest, merchantId, parse, toCamel } from '../../../core'
import { assertFeature, entitlementsFor } from '../../billing/plan-guard'
import { anyScreen, cashierRoles, pos } from '../lib/access'
import { billDetail } from '../lib/bills'
import { checkoutBill } from '../lib/checkout'
import { priceOrderLines } from '../lib/lines'
import { setOrderStatus } from '../lib/order-status'
import { createOrder, ordersWithItems, orderWithItems } from '../lib/orders'
import { channelOf, outletOf, userRef } from '../lib/request'
import { getSettings, settingsOut } from '../lib/settings'
import { db } from '../orders.db'
import { lines } from '../orders.schemas'
import type { LineInput } from '../orders.types'

/** POS: everything a screen needs at start, new orders, and order-and-pay in one step. */
export async function posRoutes(app: FastifyInstance) {
  /** Everything a POS screen needs in one call. */
  app.get('/pos/bootstrap', anyScreen, async (req) => {
    const mid = merchantId(req)
    const oid = await outletOf(req)
    const [settings, openBills, pending, ent] = await Promise.all([
      getSettings(mid),
      db.query("SELECT id FROM bills WHERE merchant_id = $1 AND outlet_id = $2 AND status = 'open' ORDER BY opened_at", [mid, oid]),
      ordersWithItems("o.merchant_id = $1 AND o.outlet_id = $2 AND o.status = 'pending'", [mid, oid]),
      entitlementsFor(req),
    ])
    const bills = await Promise.all(openBills.map((b) => billDetail(b.id)))
    const shift = await db.maybeOne('SELECT * FROM shifts WHERE merchant_id = $1 AND outlet_id = $2 AND closed_at IS NULL ORDER BY opened_at DESC LIMIT 1', [mid, oid])
    return { outletId: oid, settings: settingsOut(settings), bills, pendingOrders: pending, entitlements: ent, shift: shift ? toCamel(shift) : null }
  })

  /** New order from the POS / mobile POS (accepted immediately → kitchen). */
  app.post('/orders', pos, async (req, reply) => {
    const mid = merchantId(req)
    const b = parse(z.object({ type: z.enum(['dine_in', 'takeaway', 'delivery']), tableId: z.string().uuid().nullish(), billId: z.string().uuid().nullish(), cardId: z.string().uuid().nullish(), lines, note: z.string().max(300).nullish(), customerName: z.string().max(60).nullish(), customerPhone: z.string().max(20).nullish(), guests: z.number().int().min(1).max(99).optional() }), req.body)
    if (b.type === 'dine_in' && !b.tableId && !b.billId && !b.cardId) throw badRequest('Choose a table (or tap a card) for dine-in orders')
    const channel = channelOf(req)
    if (channel === 'MOBILE') await assertFeature(req, 'mobile_pos')
    const resolved = await priceOrderLines(mid, channel, b.lines as LineInput[], true)
    const order = await createOrder({ mid, oid: await outletOf(req), channel, type: b.type, tableId: b.tableId, billId: b.billId, cardId: b.cardId, lines: resolved, customerName: b.customerName, customerPhone: b.customerPhone, note: b.note, deviceId: req.auth?.typ === 'user' ? req.auth.did : null, createdBy: actorName(req), accept: true, guests: b.guests })
    reply.code(201)
    return { order, bill: order.billId ? await billDetail(order.billId) : null }
  })

  /** Order and pay in one step (counter takeaway). */
  app.post('/pos/sale', { preHandler: cashierRoles }, async (req, reply) => {
    const mid = merchantId(req)
    const b = parse(z.object({ type: z.enum(['dine_in', 'takeaway', 'delivery']).default('takeaway'), tableId: z.string().uuid().nullish(), lines, note: z.string().max(300).nullish(), customerName: z.string().max(60).nullish(), customerPhone: z.string().max(20).nullish(), discount: z.number().min(0).optional(), paymentMethod: z.enum(['cash', 'card', 'qr', 'online']), paid: z.number().min(0).optional(), redeemPoints: z.number().int().min(0).optional() }), req.body)
    const channel = channelOf(req)
    const resolved = await priceOrderLines(mid, channel, b.lines as LineInput[], true)
    const order = await createOrder({ mid, oid: await outletOf(req), channel, type: b.type, tableId: b.type === 'dine_in' ? b.tableId : null, lines: resolved, customerName: b.customerName, note: b.note, deviceId: req.auth?.typ === 'user' ? req.auth.did : null, createdBy: actorName(req), accept: true })
    const ent = await entitlementsFor(req)
    try {
      const invoice = await checkoutBill(mid, order.billId!, { discount: b.discount, paymentMethod: b.paymentMethod, paid: b.paid, customerPhone: b.customerPhone, customerName: b.customerName, redeemPoints: b.redeemPoints }, userRef(req), hasFeature(ent, 'crm'))
      reply.code(201)
      return { order: await orderWithItems(order.id), invoice }
    } catch (err) {
      // Payment failed validation: undo the order so the cashier can fix the payment and try again.
      await setOrderStatus(mid, order.id, 'cancelled', actorName(req), 'Payment not completed').catch(() => {})
      await db.query("UPDATE bills SET status = 'cancelled', closed_at = now() WHERE id = $1 AND status = 'open'", [order.billId])
      throw err
    }
  })
}
