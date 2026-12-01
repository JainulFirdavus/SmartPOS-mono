import { ADMIN_ROLES, STAFF_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { badRequest, merchantId, notFound, parse, requireMerchant, toCamel, updateSet } from '../../../core'
import { db } from '../catalog.db'
import { appearance } from '../catalog.schemas'
import { menuChanged, menuTree } from '../lib/menu'

/** The restaurant's menu profile and look, and the full menu tree for the admin editor. */
export async function restaurantRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  app.get('/restaurant', { preHandler: requireMerchant({ roles: STAFF_ROLES, devices: [] }) }, async (req) => {
    const r = await db.maybeOne('SELECT * FROM restaurants WHERE merchant_id = $1', [merchantId(req)])
    if (!r) throw notFound('Restaurant profile missing')
    return toCamel(r)
  })

  app.put('/restaurant', admin, async (req) => {
    const mid = merchantId(req)
    const body = parse(appearance, req.body)
    const set = updateSet(body, 2)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.one(`UPDATE restaurants SET ${set.sql}, updated_at = now() WHERE merchant_id = $1 RETURNING *`, [mid, ...set.values])
    await menuChanged(mid)
    return toCamel(row)
  })

  app.get('/admin/menu', admin, async (req) => menuTree(merchantId(req), { channel: 'ALL', includeHidden: true }))
}
