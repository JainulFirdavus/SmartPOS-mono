import { round2 } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { requireSuperAdmin } from '../../../core'
import { db } from '../billing.db'
import { DAY, type SubRow } from '../billing.types'
import { effective } from '../lib/subscription-status'
import { monthlyValue } from '../lib/subscriptions'

/** Super admin: MRR, ARR, subscriptions by plan and status, revenue by month. */
export async function superBillingStatsRoutes(app: FastifyInstance) {
  const sa = { preHandler: requireSuperAdmin }

  app.get('/super/stats', sa, async () => {
    const subs = await db.query<SubRow>('SELECT * FROM subscriptions')
    let mrr = 0
    const byPlan: Record<string, number> = {}
    const byStatus: Record<string, number> = {}
    for (const s of subs) {
      const eff = effective(s)
      byStatus[eff.status] = (byStatus[eff.status] ?? 0) + 1
      byPlan[s.plan_code] = (byPlan[s.plan_code] ?? 0) + 1
      if (eff.status === 'active' || (eff.status === 'past_due' && eff.active)) mrr += await monthlyValue(s)
    }
    const revenue = await db.query<{ month: string; total: number }>("SELECT to_char(date_trunc('month', paid_at), 'YYYY-MM') AS month, sum(amount) AS total FROM payments WHERE paid_at > now() - interval '12 months' GROUP BY 1 ORDER BY 1")
    const openRequests = (await db.one<{ n: number }>("SELECT count(*)::int AS n FROM change_requests WHERE status = 'open'")).n
    const newLeads = (await db.one<{ n: number }>("SELECT count(*)::int AS n FROM leads WHERE status = 'new'")).n
    const dueSoon = subs.filter((s) => s.status === 'active' && s.current_period_end && s.current_period_end.getTime() - Date.now() < 7 * DAY && s.current_period_end.getTime() > Date.now()).length
    return { mrr: round2(mrr), arr: round2(mrr * 12), byPlan, byStatus, revenue, openRequests, newLeads, dueSoon, total: subs.length }
  })
}
