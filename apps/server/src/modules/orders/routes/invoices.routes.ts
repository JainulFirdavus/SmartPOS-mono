import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { actorName, conflict, merchantId, notFound, paramId, parse, publish, rowsToCamel, toCamel } from '../../../core'
import { recordAudit } from '../../identity/identity.api'
import { anyScreen, manager } from '../lib/access'
import { scope } from '../lib/events'
import { branchOf } from '../lib/request'
import { getSettings } from '../lib/settings'
import { db } from '../orders.db'
import { parseRange } from '../reports/range'

/** Invoices (receipts): list, view, void. */
export async function invoiceRoutes(app: FastifyInstance) {
  app.get('/invoices', anyScreen, async (req) => {
    const mid = merchantId(req)
    const q = req.query as { from?: string; to?: string; q?: string; status?: string; limit?: string }
    const s = await getSettings(mid)
    const r = parseRange(q, s.timezone)
    const a = req.auth!
    const recentOnly = a.typ === 'device' || (a.typ === 'user' && !['owner', 'manager', 'super_admin'].includes(a.role))
    return rowsToCamel(await db.query(
      `SELECT * FROM invoices WHERE merchant_id = $1 AND created_at BETWEEN $2 AND $3 AND ($4::text IS NULL OR number ILIKE '%' || $4 || '%' OR table_name ILIKE '%' || $4 || '%') AND ($5::text IS NULL OR status = $5) AND ($7::uuid IS NULL OR outlet_id = $7) ORDER BY created_at DESC LIMIT $6`,
      [mid, recentOnly ? new Date(Date.now() - 864e5) : r.from, r.to, q.q?.trim() || null, q.status || null, Math.min(Number(q.limit) || 200, 1000), branchOf(req)],
    ))
  })

  app.get('/invoices/:id', anyScreen, async (req) => {
    const mid = merchantId(req)
    const inv = await db.maybeOne('SELECT * FROM invoices WHERE id = $1 AND merchant_id = $2', [paramId(req), mid])
    if (!inv) throw notFound('Invoice not found')
    const s = await getSettings(mid)
    return { invoice: toCamel(inv), store: { storeName: s.store_name, address: s.address, phone: s.phone, taxLabel: s.tax_label, taxNumber: s.tax_number, receiptFooter: s.receipt_footer, currency: s.currency, paperWidth: s.printer.width } }
  })

  app.post('/invoices/:id/void', { preHandler: manager }, async (req) => {
    const mid = merchantId(req)
    const b = parse(z.object({ reason: z.string().trim().min(3, 'Give a reason').max(200) }), req.body)
    const inv = await db.maybeOne("UPDATE invoices SET status = 'void', void_reason = $3, voided_at = now(), voided_by = $4 WHERE id = $1 AND merchant_id = $2 AND status = 'paid' RETURNING *", [paramId(req), mid, b.reason, actorName(req)])
    if (!inv) throw conflict('Invoice not found or already void')
    if (inv.customer_id) await db.query('UPDATE customers SET points = GREATEST(0, points - $2), total_spent = GREATEST(0, total_spent - $3) WHERE id = $1', [inv.customer_id, inv.points_earned, inv.total])
    await recordAudit({ merchantId: mid, actorName: actorName(req), action: 'invoice.voided', target: inv.number, meta: { reason: b.reason, total: inv.total } })
    await publish('invoice.voided', { merchantId: mid, invoiceId: inv.id }, scope(mid, inv.outlet_id))
    return toCamel(inv)
  })
}
