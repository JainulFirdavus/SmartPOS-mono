import { ADMIN_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, merchantId, parse, publish, requireMerchant, rooms, toCamel, updateSet } from '../../../core'
import { renameRestaurant } from '../../catalog/catalog.api'
import { db } from '../identity.db'
import { audit } from '../lib/audit'

/** The restaurant's own business details. */
export async function merchantRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }
  const owner = { preHandler: requireMerchant({ roles: ['owner'] }) }

  app.get('/merchant', admin, async (req) => toCamel(await db.one('SELECT * FROM merchants WHERE id = $1', [merchantId(req)])))

  app.put('/merchant', owner, async (req) => {
    const body = parse(z.object({ name: z.string().trim().min(2).max(80), legalName: z.string().max(120).nullish(), registrationNo: z.string().max(40).nullish(), email: z.string().email().nullish().or(z.literal('')), phone: z.string().max(30).nullish(), address: z.string().max(300).nullish(), timezone: z.string().max(60).optional() }).partial(), req.body)
    const set = updateSet(body, 2)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.one(`UPDATE merchants SET ${set.sql}, updated_at = now() WHERE id = $1 RETURNING *`, [merchantId(req), ...set.values])
    await audit(req, 'merchant.updated', { meta: body })
    await publish('merchant.changed', { merchantId: row.id, name: row.name }, [rooms.merchant(row.id), rooms.superAdmin()])
    if (body.name) await renameRestaurant(row.id, body.name).catch(() => {})
    return toCamel(row)
  })
}
