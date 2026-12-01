import type { FastifyInstance } from 'fastify'
import { requireSuperAdmin, toCamel } from '../../../core'
import { db } from '../identity.db'

/** Super admin: platform totals for the overview page. */
export async function superStatsRoutes(app: FastifyInstance) {
  const sa = { preHandler: requireSuperAdmin }

  app.get('/super/stats', sa, async () => {
    const r = await db.one(`SELECT
      (SELECT count(*)::int FROM merchants) AS merchants,
      (SELECT count(*)::int FROM merchants WHERE status = 'suspended') AS suspended,
      (SELECT count(*)::int FROM merchants WHERE created_at > now() - interval '30 days') AS new_30d,
      (SELECT count(*)::int FROM outlets) AS outlets,
      (SELECT count(*)::int FROM users WHERE role <> 'super_admin') AS users,
      (SELECT count(*)::int FROM devices WHERE is_active) AS devices,
      (SELECT count(*)::int FROM devices WHERE is_active AND last_seen_at > now() - interval '10 minutes') AS devices_online`)
    return toCamel(r)
  })
}
