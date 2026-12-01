import { round2 } from '@rp/shared'
import { db } from '../orders.db'

/** Advanced reports (Premium): channels, staff, outlets, order speed. */
export async function advanced(mid: string, from: Date, to: Date, outletId?: string | null) {
  const p = [mid, from, to, outletId ?? null]
  const where = 'merchant_id = $1 AND created_at BETWEEN $2 AND $3 AND ($4::uuid IS NULL OR outlet_id = $4)'
  const [channels, staff, outlets, speed, rejected] = await Promise.all([
    db.query(`SELECT channel, count(*)::int AS orders, sum(subtotal) AS value FROM orders WHERE ${where} AND status NOT IN ('rejected','cancelled','pending') GROUP BY 1 ORDER BY value DESC`, p),
    db.query(`SELECT COALESCE(cashier_name, '—') AS name, count(*)::int AS invoices, sum(total) AS revenue, sum(discount) AS discounts FROM invoices WHERE ${where} AND status = 'paid' GROUP BY 1 ORDER BY revenue DESC`, p),
    db.query(`SELECT outlet_id, count(*)::int AS invoices, sum(total) AS revenue FROM invoices WHERE ${where} AND status = 'paid' GROUP BY 1 ORDER BY revenue DESC`, p),
    db.one(`SELECT COALESCE(avg(extract(epoch FROM accepted_at - created_at)) FILTER (WHERE channel IN ('QR','KIOSK')), 0) AS accept_seconds, COALESCE(avg(extract(epoch FROM ready_at - accepted_at)), 0) AS prep_seconds FROM orders WHERE ${where} AND accepted_at IS NOT NULL`, p),
    db.one(`SELECT count(*)::int AS count FROM orders WHERE ${where} AND status = 'rejected'`, p),
  ])
  return {
    channels: channels.map((c) => ({ ...c, value: round2(c.value) })),
    staff: staff.map((s) => ({ ...s, revenue: round2(s.revenue), discounts: round2(s.discounts) })),
    outlets: outlets.map((o) => ({ outletId: o.outlet_id, invoices: o.invoices, revenue: round2(o.revenue) })),
    speed: { acceptSeconds: Math.round(speed.accept_seconds), prepSeconds: Math.round(speed.prep_seconds) },
    rejectedOrders: rejected.count,
  }
}
