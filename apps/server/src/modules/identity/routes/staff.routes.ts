import { ADMIN_ROLES, STAFF_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { merchantId, requireMerchant, rowsToCamel } from '../../../core'
import { db } from '../identity.db'
import { createStaff, deleteStaff, updateStaff } from '../lib/staff'
import { publicUser, type UserRow } from '../lib/users'

/** Staff accounts of the signed-in restaurant, and the names-only directory POS screens use. */
export async function staffRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  app.get('/staff', admin, async (req) => (await db.query<UserRow>('SELECT * FROM users WHERE merchant_id = $1 ORDER BY role, name', [merchantId(req)])).map(publicUser))

  app.post('/staff', admin, async (req, reply) => {
    const row = await createStaff(req, merchantId(req), req.body)
    reply.code(201)
    return row
  })

  app.put('/staff/:id', admin, async (req) => updateStaff(req, merchantId(req), (req.params as { id: string }).id, req.body))

  app.delete('/staff/:id', admin, async (req) => deleteStaff(req, merchantId(req), (req.params as { id: string }).id))
  /** Staff list visible on POS for "who served" pickers (names only). */
  app.get('/staff/directory', { preHandler: requireMerchant({ roles: STAFF_ROLES, devices: ['POS', 'MOBILE_POS', 'KDS'] }) }, async (req) =>
    rowsToCamel(await db.query("SELECT id, name, role, color FROM users WHERE merchant_id = $1 AND is_active AND role <> 'super_admin' ORDER BY name", [merchantId(req)])),
  )
}
