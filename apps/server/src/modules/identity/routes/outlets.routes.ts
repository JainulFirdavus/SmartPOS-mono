import { STAFF_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, merchantId, notFound, parse, requireMerchant, rowsToCamel, toCamel, updateSet } from '../../../core'
import { assertFeature, assertLimit } from '../../billing/plan-guard'
import { db } from '../identity.db'
import { audit } from '../lib/audit'

/** Outlets (branches) of the signed-in restaurant. */
export async function outletRoutes(app: FastifyInstance) {
  const owner = { preHandler: requireMerchant({ roles: ['owner'] }) }

  app.get('/outlets', { preHandler: requireMerchant({ roles: STAFF_ROLES, devices: [] }) }, async (req) => rowsToCamel(await db.query('SELECT * FROM outlets WHERE merchant_id = $1 ORDER BY created_at', [merchantId(req)])))

  app.post('/outlets', owner, async (req, reply) => {
    const mid = merchantId(req)
    const body = parse(z.object({ name: z.string().trim().min(2).max(80), address: z.string().max(300).optional(), phone: z.string().max(30).optional() }), req.body)
    const count = (await db.one<{ n: number }>('SELECT count(*)::int AS n FROM outlets WHERE merchant_id = $1 AND is_active', [mid])).n
    if (count >= 1) await assertFeature(req, 'multi_outlet', 'More than one outlet needs the Premium plan.')
    await assertLimit(req, 'outlets', count, 'outlets')
    const row = await db.one('INSERT INTO outlets (merchant_id, name, address, phone) VALUES ($1,$2,$3,$4) RETURNING *', [mid, body.name, body.address ?? null, body.phone ?? null])
    await audit(req, 'outlet.created', { target: body.name })
    reply.code(201)
    return toCamel(row)
  })

  app.put('/outlets/:id', owner, async (req) => {
    const body = parse(z.object({ name: z.string().trim().min(2).max(80), address: z.string().max(300).nullish(), phone: z.string().max(30).nullish(), isActive: z.boolean() }).partial(), req.body)
    const set = updateSet(body, 3)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.maybeOne(`UPDATE outlets SET ${set.sql} WHERE id = $1 AND merchant_id = $2 RETURNING *`, [(req.params as { id: string }).id, merchantId(req), ...set.values])
    if (!row) throw notFound('Outlet not found')
    return toCamel(row)
  })
}
