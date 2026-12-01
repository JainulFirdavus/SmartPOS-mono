import type { FastifyInstance } from 'fastify'
import { merchantId } from '../../../core'
import { assertFeature } from '../../billing/plan-guard'
import { admin } from '../lib/access'
import { ordersWithItems } from '../lib/orders'
import { branchOf } from '../lib/request'
import { getSettings } from '../lib/settings'
import { db } from '../orders.db'
import { advanced } from '../reports/advanced'
import { branches } from '../reports/branches'
import { exportReport } from '../reports/export'
import { kitchenTimes } from '../reports/kitchen-times'
import { parseRange } from '../reports/range'
import { summary } from '../reports/summary'

/** Dashboard and reports, plus Excel / CSV exports. */
export async function reportRoutes(app: FastifyInstance) {
  app.get('/dashboard', admin, async (req) => {
    const mid = merchantId(req)
    const s = await getSettings(mid)
    const today = parseRange({}, s.timezone)
    const outlet = branchOf(req)
    const [sum, live, recent] = await Promise.all([
      summary(mid, today.from, today.to, today.tz, outlet),
      db.one("SELECT count(*) FILTER (WHERE status = 'pending')::int AS pending, count(*) FILTER (WHERE status IN ('accepted','preparing'))::int AS cooking, count(*) FILTER (WHERE status = 'ready')::int AS ready, count(*) FILTER (WHERE created_at > $2)::int AS today FROM orders WHERE merchant_id = $1 AND ($3::uuid IS NULL OR outlet_id = $3) AND created_at > now() - interval '24 hours'", [mid, today.from, outlet]),
      ordersWithItems('o.merchant_id = $1 AND ($2::uuid IS NULL OR o.outlet_id = $2)', [mid, outlet], 'o.created_at DESC LIMIT 12'),
    ])
    return { ...sum, live, recentOrders: recent, currency: s.currency }
  })

  app.get('/reports/summary', admin, async (req) => {
    const mid = merchantId(req)
    const s = await getSettings(mid)
    const r = parseRange(req.query as Record<string, string>, s.timezone)
    return summary(mid, r.from, r.to, r.tz, branchOf(req))
  })

  /** Kitchen times: how long orders wait and cook, per station and per dish, plus each order's timeline. */
  app.get('/reports/kitchen', admin, async (req) => {
    const mid = merchantId(req)
    await assertFeature(req, 'kds', 'Kitchen times come with the kitchen display.')
    const s = await getSettings(mid)
    const r = parseRange(req.query as Record<string, string>, s.timezone)
    return kitchenTimes(mid, r.from, r.to, branchOf(req))
  })

  /** Every branch side by side (sales in the range + live orders and open bills). Defaults to today. */
  app.get('/reports/branches', admin, async (req) => {
    const mid = merchantId(req)
    const s = await getSettings(mid)
    const r = parseRange(req.query as Record<string, string>, s.timezone)
    return branches(mid, r.from, r.to, branchOf(req))
  })

  app.get('/reports/advanced', admin, async (req) => {
    const mid = merchantId(req)
    await assertFeature(req, 'advanced_reports', 'Advanced reports are part of the Premium plan.')
    const s = await getSettings(mid)
    const r = parseRange(req.query as Record<string, string>, s.timezone)
    return advanced(mid, r.from, r.to, branchOf(req))
  })

  app.get('/reports/export', admin, async (req, reply) => {
    const mid = merchantId(req)
    const q = req.query as Record<string, string>
    const format = q.format === 'csv' ? 'csv' : 'xlsx'
    if (format === 'xlsx') await assertFeature(req, 'accounting_export', 'Excel exports for accounting are part of the Standard plan. CSV is available on every plan.')
    const s = await getSettings(mid)
    const r = parseRange(q, s.timezone)
    const out = await exportReport(mid, q.type || 'invoices', r.from, r.to, r.tz, s.currency, branchOf(req))
    const name = `${(q.type || 'invoices')}_${new Intl.DateTimeFormat('en-CA', { timeZone: r.tz }).format(r.from)}_${new Intl.DateTimeFormat('en-CA', { timeZone: r.tz }).format(r.to)}`
    if (format === 'csv') {
      reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', `attachment; filename="${name}.csv"`)
      return out.csv
    }
    const buf = await out.workbook.xlsx.writeBuffer()
    reply.header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').header('content-disposition', `attachment; filename="${name}.xlsx"`)
    return reply.send(Buffer.from(buf as ArrayBuffer))
  })
}
