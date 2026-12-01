import { ADMIN_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { merchantId, requireMerchant, rowsToCamel } from '../../../core'
import { db } from '../identity.db'

/** The restaurant's audit log (who did what). */
export async function auditRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  app.get('/audit', admin, async (req) => {
    const q = req.query as { limit?: string; before?: string }
    const limit = Math.min(Number(q.limit) || 100, 500)
    return rowsToCamel(await db.query('SELECT * FROM audit_logs WHERE merchant_id = $1 AND ($2::bigint IS NULL OR id < $2) ORDER BY id DESC LIMIT $3', [merchantId(req), q.before ?? null, limit]))
  })
}
