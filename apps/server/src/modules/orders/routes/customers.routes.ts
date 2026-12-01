import { hasFeature, round2 } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, merchantId, notFound, paramId, parse, rowsToCamel, toCamel, updateSet } from '../../../core'
import { assertFeature, entitlementsFor } from '../../billing/plan-guard'
import { admin, pos } from '../lib/access'
import { db } from '../orders.db'

/** Connect add-on: customers, loyalty points and guest feedback. */
export async function customerRoutes(app: FastifyInstance) {
  /* Connect add-on: customers, loyalty, feedback */
  app.get('/customers', admin, async (req) => {
    const mid = merchantId(req)
    await assertFeature(req, 'crm', 'Customers & loyalty come with the Connect Premium add-on.')
    const q = (req.query as { q?: string }).q?.trim()
    return rowsToCamel(await db.query("SELECT * FROM customers WHERE merchant_id = $1 AND ($2::text IS NULL OR name ILIKE '%' || $2 || '%' OR phone ILIKE '%' || $2 || '%') ORDER BY last_visit_at DESC NULLS LAST LIMIT 500", [mid, q || null]))
  })
  app.get('/customers/lookup', pos, async (req) => {
    const mid = merchantId(req)
    const ent = await entitlementsFor(req)
    if (!hasFeature(ent, 'crm')) return null
    const phone = String((req.query as { phone?: string }).phone ?? '').replace(/[^\d+]/g, '')
    if (phone.length < 6) return null
    const c = await db.maybeOne('SELECT * FROM customers WHERE merchant_id = $1 AND phone = $2', [mid, phone])
    return c ? toCamel(c) : null
  })
  app.put('/customers/:id', admin, async (req) => {
    const mid = merchantId(req)
    await assertFeature(req, 'crm')
    const b = parse(z.object({ name: z.string().max(80), email: z.string().email().nullish().or(z.literal('')), notes: z.string().max(500).nullish(), points: z.number().int().min(0) }).partial(), req.body)
    const set = updateSet(b, 3)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.maybeOne(`UPDATE customers SET ${set.sql} WHERE id = $1 AND merchant_id = $2 RETURNING *`, [paramId(req), mid, ...set.values])
    if (!row) throw notFound('Customer not found')
    return toCamel(row)
  })
  app.get('/feedback', admin, async (req) => {
    const mid = merchantId(req)
    await assertFeature(req, 'crm', 'Feedback comes with the Connect Premium add-on.')
    const rows = await db.query('SELECT f.*, o.number AS order_number, o.table_name FROM feedback f LEFT JOIN orders o ON o.id = f.order_id WHERE f.merchant_id = $1 ORDER BY f.created_at DESC LIMIT 300', [mid])
    const avg = await db.one('SELECT COALESCE(avg(rating),0) AS avg, count(*)::int AS n FROM feedback WHERE merchant_id = $1', [mid])
    return { items: rowsToCamel(rows), average: round2(avg.avg), count: avg.n }
  })
}
