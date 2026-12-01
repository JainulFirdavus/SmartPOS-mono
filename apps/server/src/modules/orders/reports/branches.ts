import { round2 } from '@rp/shared'
import { db } from '../orders.db'

/** Branches side by side: sales in the period plus what is happening right now, one row per outlet. */
export async function branches(mid: string, from: Date, to: Date, outletId?: string | null) {
  const p = [mid, from, to, outletId ?? null]
  const recent = "created_at > now() - interval '24 hours'"
  const [sales, live, bills] = await Promise.all([
    db.query(`SELECT outlet_id, count(*)::int AS invoices, COALESCE(sum(total),0) AS revenue, COALESCE(avg(total),0) AS avg_ticket, COALESCE(sum(discount),0) AS discount FROM invoices WHERE merchant_id = $1 AND created_at BETWEEN $2 AND $3 AND ($4::uuid IS NULL OR outlet_id = $4) AND status = 'paid' GROUP BY 1`, p),
    db.query(`SELECT outlet_id, count(*) FILTER (WHERE status = 'pending' AND ${recent})::int AS pending, count(*) FILTER (WHERE status IN ('accepted','preparing') AND ${recent})::int AS cooking, count(*) FILTER (WHERE status = 'ready' AND ${recent})::int AS ready, count(*) FILTER (WHERE created_at BETWEEN $2 AND $3 AND status NOT IN ('rejected','cancelled'))::int AS orders FROM orders WHERE merchant_id = $1 AND ($4::uuid IS NULL OR outlet_id = $4) AND created_at > LEAST($2, now() - interval '24 hours') GROUP BY 1`, p),
    db.query(`SELECT outlet_id, count(*)::int AS open_bills FROM bills WHERE merchant_id = $1 AND ($2::uuid IS NULL OR outlet_id = $2) AND status = 'open' GROUP BY 1`, [mid, outletId ?? null]),
  ])
  const ids = new Set([...sales, ...live, ...bills].map((r) => r.outlet_id as string))
  return [...ids].map((id) => {
    const s = sales.find((r) => r.outlet_id === id)
    const l = live.find((r) => r.outlet_id === id)
    return {
      outletId: id,
      invoices: s?.invoices ?? 0,
      revenue: round2(s?.revenue ?? 0),
      avgTicket: round2(s?.avg_ticket ?? 0),
      discount: round2(s?.discount ?? 0),
      orders: l?.orders ?? 0,
      pending: l?.pending ?? 0,
      cooking: l?.cooking ?? 0,
      ready: l?.ready ?? 0,
      openBills: bills.find((r) => r.outlet_id === id)?.open_bills ?? 0,
    }
  })
}
