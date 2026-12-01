import { ADMIN_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { merchantId, paramId, parse, requireMerchant, toCamel } from '../../../core'
import { db } from '../catalog.db'
import { groupBody } from '../catalog.schemas'
import { menuChanged, modifierGroups } from '../lib/menu'
import { saveGroup } from '../lib/modifier-groups'

/** Modifier groups ("Size", "Add-ons") and their options. */
export async function modifierGroupRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  app.get('/modifier-groups', admin, async (req) => modifierGroups(merchantId(req)))
  app.post('/modifier-groups', admin, async (req, reply) => {
    const mid = merchantId(req)
    const g = await saveGroup(mid, null, parse(groupBody, req.body))
    await menuChanged(mid)
    reply.code(201)
    return toCamel(g)
  })
  app.put('/modifier-groups/:id', admin, async (req) => {
    const mid = merchantId(req)
    const g = await saveGroup(mid, paramId(req), parse(groupBody, req.body))
    await menuChanged(mid)
    return toCamel(g)
  })
  app.delete('/modifier-groups/:id', admin, async (req) => {
    const mid = merchantId(req)
    await db.query('DELETE FROM modifier_groups WHERE id = $1 AND merchant_id = $2', [paramId(req), mid])
    await menuChanged(mid)
    return { ok: true }
  })
}
