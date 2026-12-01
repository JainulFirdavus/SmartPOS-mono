import { round2 } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { actorName, badRequest, conflict, merchantId, paramId, parse, publish, rowsToCamel, toCamel } from '../../../core'
import { admin, cashierRoles } from '../lib/access'
import { scope } from '../lib/events'
import { outletOf } from '../lib/request'
import { db } from '../orders.db'

/** Cash drawer openings and cashier shifts (float in, cash count out). */
export async function cashRoutes(app: FastifyInstance) {
  app.post('/drawer/open', { preHandler: cashierRoles }, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ reason: z.enum(['sale', 'no_sale', 'test']), note: z.string().max(160).optional(), invoiceNumber: z.string().max(40).optional(), amount: z.number().optional() }), req.body)
    if (b.reason === 'no_sale' && !b.note) throw badRequest('Say why you are opening the drawer')
    await db.query('INSERT INTO drawer_events (merchant_id, outlet_id, reason, note, invoice_number, amount, user_name, device) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [mid, await outletOf(req), b.reason, b.note ?? null, b.invoiceNumber ?? null, b.amount ?? null, actorName(req), req.auth?.typ === 'user' ? req.auth.did ?? null : null])
    return { ok: true }
  })
  app.get('/drawer', admin, async (req) => rowsToCamel(await db.query('SELECT * FROM drawer_events WHERE merchant_id = $1 ORDER BY created_at DESC LIMIT 300', [merchantId(req)])))

  /* Shifts: open with a float, close with a cash count. */
  app.get('/shifts', admin, async (req) => rowsToCamel(await db.query('SELECT * FROM shifts WHERE merchant_id = $1 ORDER BY opened_at DESC LIMIT 200', [merchantId(req)])))
  app.post('/shifts/open', { preHandler: cashierRoles }, async (req, reply) => {
    const mid = merchantId(req)
    const oid = await outletOf(req)
    const b = parse(z.object({ openingCash: z.number().min(0).max(1_000_000) }), req.body)
    if (await db.maybeOne('SELECT 1 FROM shifts WHERE merchant_id = $1 AND outlet_id = $2 AND closed_at IS NULL', [mid, oid])) throw conflict('A shift is already open. Close it first.')
    const row = await db.one('INSERT INTO shifts (merchant_id, outlet_id, device_id, opened_by, opening_cash) VALUES ($1,$2,$3,$4,$5) RETURNING *', [mid, oid, req.auth?.typ === 'user' ? req.auth.did ?? null : null, actorName(req), b.openingCash])
    await publish('shift.changed', { merchantId: mid }, scope(mid, oid))
    reply.code(201)
    return toCamel(row)
  })
  app.post('/shifts/:id/close', { preHandler: cashierRoles }, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ countedCash: z.number().min(0).max(10_000_000), notes: z.string().max(500).optional() }), req.body)
    const shift = await db.maybeOne('SELECT * FROM shifts WHERE id = $1 AND merchant_id = $2 AND closed_at IS NULL', [paramId(req), mid])
    if (!shift) throw conflict('This shift is already closed')
    const sales = await db.one(
      `SELECT COALESCE(sum(total) FILTER (WHERE payment_method = 'cash'),0) AS cash, COALESCE(sum(total) FILTER (WHERE payment_method = 'card'),0) AS card, COALESCE(sum(total) FILTER (WHERE payment_method = 'qr'),0) AS qr, count(*)::int AS n
       FROM invoices WHERE merchant_id = $1 AND outlet_id = $2 AND status = 'paid' AND created_at >= $3`,
      [mid, shift.outlet_id, shift.opened_at],
    )
    const expected = round2(Number(shift.opening_cash) + sales.cash)
    const row = await db.one('UPDATE shifts SET closed_at = now(), closed_by = $2, counted_cash = $3, expected_cash = $4, cash_sales = $5, card_sales = $6, qr_sales = $7, invoice_count = $8, notes = $9 WHERE id = $1 RETURNING *', [shift.id, actorName(req), b.countedCash, expected, sales.cash, sales.card, sales.qr, sales.n, b.notes ?? null])
    await publish('shift.changed', { merchantId: mid }, scope(mid, shift.outlet_id))
    return { ...toCamel(row), difference: round2(b.countedCash - expected) }
  })
}
