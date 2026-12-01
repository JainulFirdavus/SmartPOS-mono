import { hasFeature } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { actorName, conflict, merchantId, notFound, paramId, parse, rowsToCamel } from '../../../core'
import { entitlementsFor } from '../../billing/plan-guard'
import { anyScreen, cashierRoles, pos } from '../lib/access'
import { billDetail, openBillForTable } from '../lib/bills'
import { checkoutBill } from '../lib/checkout'
import { upsertCustomer } from '../lib/customers'
import { billChanged } from '../lib/events'
import { priceOrderLines } from '../lib/lines'
import { createOrder } from '../lib/orders'
import { channelOf, outletOf, userRef } from '../lib/request'
import { db } from '../orders.db'
import { lines } from '../orders.schemas'
import type { LineInput } from '../orders.types'

/** Bills (tabs): open bills, seat guests, edit, add a round, and checkout. */
export async function billRoutes(app: FastifyInstance) {
  app.get('/bills', anyScreen, async (req) => {
    const mid = merchantId(req)
    const oid = await outletOf(req)
    const q = req.query as { status?: string }
    if (q.status === 'closed') {
      return rowsToCamel(await db.query("SELECT * FROM bills WHERE merchant_id = $1 AND status <> 'open' ORDER BY closed_at DESC NULLS LAST LIMIT 100", [mid]))
    }
    const open = await db.query("SELECT id FROM bills WHERE merchant_id = $1 AND outlet_id = $2 AND status = 'open' ORDER BY opened_at", [mid, oid])
    return Promise.all(open.map((b) => billDetail(b.id)))
  })

  app.get('/bills/:id', anyScreen, async (req) => {
    const bill = await billDetail(paramId(req))
    if (bill.merchantId !== merchantId(req)) throw notFound('Bill not found')
    return bill
  })

  /** Seat guests at a table before ordering. */
  app.post('/bills', pos, async (req, reply) => {
    const mid = merchantId(req)
    const b = parse(z.object({ tableId: z.string().uuid(), guests: z.number().int().min(1).max(99).default(1), note: z.string().max(160).optional() }), req.body)
    const oid = await outletOf(req)
    const bill = await db.tx((t) => openBillForTable(t, mid, oid, b.tableId, actorName(req), b.guests))
    if (b.note) await db.query('UPDATE bills SET note = $2 WHERE id = $1', [bill.id, b.note])
    await billChanged(mid, bill.outlet_id, bill.id)
    reply.code(201)
    return billDetail(bill.id)
  })

  app.patch('/bills/:id', pos, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ guests: z.number().int().min(1).max(99).optional(), note: z.string().max(160).nullish(), tableId: z.string().uuid().optional(), customerPhone: z.string().max(20).optional(), customerName: z.string().max(60).optional() }), req.body)
    const bill = await db.maybeOne("SELECT * FROM bills WHERE id = $1 AND merchant_id = $2 AND status = 'open'", [paramId(req), mid])
    if (!bill) throw notFound('Open bill not found')
    await db.tx(async (t) => {
      if (b.tableId && b.tableId !== bill.table_id) {
        // Move the whole bill to another (free) table.
        const target = await t.maybeOne('SELECT * FROM tables WHERE id = $1 AND merchant_id = $2', [b.tableId, mid])
        if (!target) throw notFound('Table not found')
        if (await t.maybeOne("SELECT 1 FROM bills WHERE table_id = $1 AND status = 'open' AND NOT is_split", [b.tableId])) throw conflict(`${target.name} already has a bill. Use "Merge" instead.`)
        await t.query("UPDATE bills SET table_id = $2, label = $3, type = 'dine_in' WHERE id = $1", [bill.id, target.id, target.name])
        await t.query('UPDATE orders SET table_id = $2, table_name = $3 WHERE bill_id = $1', [bill.id, target.id, target.name])
      }
      if (b.guests !== undefined) await t.query('UPDATE bills SET guests = $2 WHERE id = $1', [bill.id, b.guests])
      if (b.note !== undefined) await t.query('UPDATE bills SET note = $2 WHERE id = $1', [bill.id, b.note])
      if (b.customerPhone) {
        const ent = await entitlementsFor(req)
        if (hasFeature(ent, 'crm')) {
          const cid = await upsertCustomer(t, mid, b.customerName ?? '', b.customerPhone)
          await t.query('UPDATE bills SET customer_id = $2 WHERE id = $1', [bill.id, cid])
        }
      }
      await t.query('UPDATE bills SET version = version + 1 WHERE id = $1', [bill.id])
    })
    await billChanged(mid, bill.outlet_id, bill.id)
    return billDetail(bill.id)
  })

  /** Add a round to an existing bill. */
  app.post('/bills/:id/orders', pos, async (req, reply) => {
    const mid = merchantId(req)
    const b = parse(z.object({ lines, note: z.string().max(300).nullish() }), req.body)
    const bill = await db.maybeOne("SELECT * FROM bills WHERE id = $1 AND merchant_id = $2 AND status = 'open'", [paramId(req), mid])
    if (!bill) throw conflict('This bill is closed')
    const channel = channelOf(req)
    const resolved = await priceOrderLines(mid, channel, b.lines as LineInput[], true)
    const order = await createOrder({ mid, oid: bill.outlet_id, channel, type: bill.type, tableId: bill.table_id, billId: bill.id, lines: resolved, note: b.note, deviceId: req.auth?.typ === 'user' ? req.auth.did : null, createdBy: actorName(req), accept: true })
    reply.code(201)
    return { order, bill: await billDetail(bill.id) }
  })

  app.post('/bills/:id/checkout', { preHandler: cashierRoles }, async (req, reply) => {
    const mid = merchantId(req)
    const b = parse(z.object({ discount: z.number().min(0).optional(), paymentMethod: z.enum(['cash', 'card', 'qr', 'online']), paid: z.number().min(0).optional(), version: z.number().int().optional(), customerPhone: z.string().max(20).nullish(), customerName: z.string().max(60).nullish(), redeemPoints: z.number().int().min(0).optional() }), req.body)
    const ent = await entitlementsFor(req)
    const invoice = await checkoutBill(mid, paramId(req), b, userRef(req), hasFeature(ent, 'crm'))
    reply.code(201)
    return invoice
  })
}
