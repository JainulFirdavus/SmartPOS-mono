import { hasFeature } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, conflict, notFound, parse, publish, rooms } from '../../../core'
import { assertFeature, getEntitlements } from '../../billing/plan-guard'
import { getRestaurantSummary } from '../../catalog/catalog.api'
import { scope } from '../lib/events'
import { priceOrderLines } from '../lib/lines'
import { createOrder, orderWithItems } from '../lib/orders'
import { getSettings } from '../lib/settings'
import { db } from '../orders.db'
import { line } from '../orders.schemas'
import type { LineInput } from '../orders.types'

/** Public guest QR ordering: table info, place an order, track it, call a waiter, leave feedback. */
export async function guestRoutes(app: FastifyInstance) {
  async function tableByToken(token: string) {
    const t = await db.maybeOne('SELECT t.*, s.store_name, s.qr_auto_accept, s.qr_require_name, s.qr_allow_takeaway, s.currency FROM tables t JOIN settings s ON s.merchant_id = t.merchant_id WHERE t.qr_token = $1 AND t.is_active', [token])
    if (!t) throw notFound('This QR code is no longer valid. Please ask our staff.')
    return t
  }

  app.get('/public/tables/:token', async (req) => {
    const t = await tableByToken((req.params as { token: string }).token)
    const [restaurant, ent] = await Promise.all([getRestaurantSummary(t.merchant_id), getEntitlements(t.merchant_id).catch(() => null)])
    return {
      table: { id: t.id, name: t.name, area: t.area },
      restaurant: { slug: restaurant.slug, name: restaurant.name },
      ordering: { enabled: !!ent && hasFeature(ent, 'qr_ordering'), requireName: t.qr_require_name, allowTakeaway: t.qr_allow_takeaway, autoAccept: t.qr_auto_accept, crm: !!ent && hasFeature(ent, 'crm') },
    }
  })

  app.post('/public/tables/:token/orders', async (req, reply) => {
    const t = await tableByToken((req.params as { token: string }).token)
    await assertFeature(t.merchant_id, 'qr_ordering', 'Ordering from the table is not available. Please order with our staff.')
    const b = parse(z.object({ lines: z.array(line.omit({ custom: true, name: true, price: true })).min(1).max(60), customerName: z.string().trim().max(60).optional(), customerPhone: z.string().trim().max(20).optional(), note: z.string().trim().max(300).optional(), type: z.enum(['dine_in', 'takeaway']).default('dine_in') }), req.body)
    if (t.qr_require_name && !b.customerName) throw badRequest('Please enter your name')
    if (b.type === 'takeaway' && !t.qr_allow_takeaway) throw badRequest('Takeaway orders are not available from the table')
    const ent = await getEntitlements(t.merchant_id)
    const resolved = await priceOrderLines(t.merchant_id, 'QR', b.lines as LineInput[], false)
    const order = await createOrder({ mid: t.merchant_id, oid: t.outlet_id, channel: 'QR', type: b.type, tableId: t.id, lines: resolved, customerName: b.customerName, customerPhone: hasFeature(ent, 'crm') ? b.customerPhone : null, note: b.note, createdBy: b.customerName ? `Guest ${b.customerName}` : 'Guest', accept: t.qr_auto_accept })
    reply.code(201)
    return { number: order.number, trackingToken: order.trackingToken, status: order.status }
  })

  app.get('/public/orders/:token', async (req) => {
    const order = await db.maybeOne('SELECT * FROM orders WHERE tracking_token = $1', [(req.params as { token: string }).token])
    if (!order) throw notFound('Order not found')
    const full = await orderWithItems(order.id)
    const settings = await getSettings(order.merchant_id)
    const bill = order.bill_id ? await db.maybeOne('SELECT status, invoice_id FROM bills WHERE id = $1', [order.bill_id]) : null
    const table = order.table_id ? await db.maybeOne('SELECT qr_token FROM tables WHERE id = $1', [order.table_id]) : null
    const feedback = await db.maybeOne('SELECT rating FROM feedback WHERE order_id = $1', [order.id])
    const { merchantId: _m, deviceId: _d, customerPhone: _p, createdBy: _c, ...safe } = full
    return { ...safe, storeName: settings.store_name, currency: settings.currency, paid: bill?.status === 'closed', tableToken: table?.qr_token ?? null, feedbackGiven: !!feedback }
  })

  /** Guests at a table can call a waiter or ask for the bill; the POS shows a toast. */
  app.post('/public/tables/:token/call', async (req) => {
    const t = await tableByToken((req.params as { token: string }).token)
    const b = parse(z.object({ reason: z.enum(['waiter', 'bill', 'water']).default('waiter') }), req.body)
    await publish('table.call', { merchantId: t.merchant_id, tableId: t.id, tableName: t.name, reason: b.reason, at: new Date().toISOString() }, scope(t.merchant_id, t.outlet_id))
    return { ok: true }
  })

  app.post('/public/orders/:token/feedback', async (req, reply) => {
    const order = await db.maybeOne('SELECT * FROM orders WHERE tracking_token = $1', [(req.params as { token: string }).token])
    if (!order) throw notFound('Order not found')
    const b = parse(z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional() }), req.body)
    if (await db.maybeOne('SELECT 1 FROM feedback WHERE order_id = $1', [order.id])) throw conflict('Thanks, we already have your feedback')
    await db.query('INSERT INTO feedback (merchant_id, order_id, customer_name, rating, comment) VALUES ($1,$2,$3,$4,$5)', [order.merchant_id, order.id, order.customer_name, b.rating, b.comment ?? null])
    await publish('feedback.created', { merchantId: order.merchant_id, rating: b.rating }, [rooms.merchant(order.merchant_id)])
    reply.code(201)
    return { ok: true }
  })
}
