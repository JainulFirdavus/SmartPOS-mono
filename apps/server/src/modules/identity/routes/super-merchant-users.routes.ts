import type { FastifyInstance, FastifyRequest } from 'fastify'
import { notFound, requireSuperAdmin } from '../../../core'
import { db } from '../identity.db'
import { createStaff, deleteStaff, updateStaff } from '../lib/staff'
import { publicUser, type UserRow } from '../lib/users'

/** Super admin → Restaurants → (restaurant) → Users. */
export async function superMerchantUserRoutes(app: FastifyInstance) {
  const sa = { preHandler: requireSuperAdmin }

  const merchantOf = async (req: FastifyRequest) => {
    const id = (req.params as { id: string }).id
    const m = await db.maybeOne<{ id: string }>('SELECT id FROM merchants WHERE id = $1', [id])
    if (!m) throw notFound('Merchant not found')
    return m.id
  }
  app.get('/super/merchants/:id/users', sa, async (req) => (await db.query<UserRow>('SELECT * FROM users WHERE merchant_id = $1 ORDER BY role, name', [await merchantOf(req)])).map(publicUser))
  app.post('/super/merchants/:id/users', sa, async (req, reply) => {
    const row = await createStaff(req, await merchantOf(req), req.body)
    reply.code(201)
    return row
  })
  app.put('/super/merchants/:id/users/:uid', sa, async (req) => updateStaff(req, await merchantOf(req), (req.params as { uid: string }).uid, req.body))
  app.delete('/super/merchants/:id/users/:uid', sa, async (req) => deleteStaff(req, await merchantOf(req), (req.params as { uid: string }).uid))
}
