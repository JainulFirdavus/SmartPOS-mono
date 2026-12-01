import { round2 } from '@rp/shared'
import { db } from '../orders.db'
import { PAID } from './range'

/** Preset reports (all plans): totals, series, top items, payments, hours, order types (ported from POS stats.js). */
export async function summary(mid: string, from: Date, to: Date, tz: string, outletId?: string | null) {
  const days = (to.getTime() - from.getTime()) / 864e5
  const bucket = days <= 1.01 ? 'HH24:00' : days > 62 ? 'YYYY-MM' : 'YYYY-MM-DD'
  const where = `merchant_id = $1 AND created_at BETWEEN $2 AND $3 AND ($5::uuid IS NULL OR outlet_id = $5)`
  const p = [mid, from, to, tz, outletId ?? null]
  const [totals, series, items, payments, hours, types, voids, openBills, categories] = await Promise.all([
    db.one(`SELECT count(*)::int AS invoices, COALESCE(sum(total),0) AS revenue, COALESCE(sum(subtotal),0) AS gross, COALESCE(sum(discount),0) AS discount, COALESCE(sum(tax),0) AS tax, COALESCE(sum(service_charge),0) AS service_charge, COALESCE(sum(cost),0) AS cost, COALESCE(avg(total),0) AS avg_ticket FROM invoices WHERE ${where} AND ${PAID} AND $4::text IS NOT NULL`, p),
    db.query(`SELECT to_char(created_at AT TIME ZONE $4, '${bucket}') AS label, count(*)::int AS invoices, sum(total) AS revenue FROM invoices WHERE ${where} AND ${PAID} GROUP BY 1 ORDER BY 1`, p),
    db.query(`SELECT li->>'name' AS name, sum((li->>'qty')::int)::int AS qty, sum((li->>'total')::numeric) AS revenue, sum(COALESCE((li->>'cost')::numeric,0)) AS cost FROM invoices, jsonb_array_elements(items) li WHERE ${where} AND ${PAID} AND $4::text IS NOT NULL GROUP BY 1 ORDER BY revenue DESC LIMIT 50`, p),
    db.query(`SELECT payment_method AS method, count(*)::int AS count, sum(total) AS total FROM invoices WHERE ${where} AND ${PAID} AND $4::text IS NOT NULL GROUP BY 1 ORDER BY total DESC`, p),
    db.query(`SELECT extract(hour FROM created_at AT TIME ZONE $4)::int AS hour, count(*)::int AS invoices, sum(total) AS revenue FROM invoices WHERE ${where} AND ${PAID} GROUP BY 1`, p),
    db.query(`SELECT order_type AS type, count(*)::int AS count, sum(total) AS total FROM invoices WHERE ${where} AND ${PAID} AND $4::text IS NOT NULL GROUP BY 1`, p),
    db.one(`SELECT count(*)::int AS count, COALESCE(sum(total),0) AS total FROM invoices WHERE ${where} AND status = 'void' AND $4::text IS NOT NULL`, p),
    db.one(`SELECT count(*)::int AS count FROM bills WHERE merchant_id = $1 AND status = 'open' AND ($2::uuid IS NULL OR outlet_id = $2)`, [mid, outletId ?? null]),
    db.query(`SELECT li->>'categoryId' AS category_id, sum((li->>'qty')::int)::int AS qty, sum((li->>'total')::numeric) AS revenue FROM invoices, jsonb_array_elements(items) li WHERE ${where} AND ${PAID} AND $4::text IS NOT NULL GROUP BY 1 ORDER BY revenue DESC`, p),
  ])
  const byHour = new Map(hours.map((h) => [h.hour, h]))
  return {
    range: { from, to, tz },
    totals: { ...totals, revenue: round2(totals.revenue), avgTicket: round2(totals.avg_ticket), profit: round2(totals.revenue - totals.tax - totals.service_charge - totals.cost), serviceCharge: totals.service_charge },
    series: series.map((s) => ({ label: s.label, invoices: s.invoices, revenue: round2(s.revenue) })),
    items: items.map((i) => ({ ...i, revenue: round2(i.revenue), cost: round2(i.cost) })),
    payments: payments.map((x) => ({ ...x, total: round2(x.total) })),
    hours: Array.from({ length: 24 }, (_, h) => ({ hour: h, label: `${String(h).padStart(2, '0')}:00`, invoices: byHour.get(h)?.invoices ?? 0, revenue: round2(byHour.get(h)?.revenue ?? 0) })),
    orderTypes: types.map((x) => ({ ...x, total: round2(x.total) })),
    categories: categories.map((c) => ({ categoryId: c.category_id, qty: c.qty, revenue: round2(c.revenue) })),
    voids: { count: voids.count, total: round2(voids.total) },
    openBills: openBills.count,
  }
}
