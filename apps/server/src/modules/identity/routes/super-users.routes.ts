import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, notFound, parse, requireSuperAdmin, rowsToCamel, updateSet } from '../../../core'
import { db } from '../identity.db'
import { email, password } from '../identity.schemas'
import { audit } from '../lib/audit'
import { hashSecret } from '../lib/secrets'
import { publicUser, type UserRow } from '../lib/users'

/** Super admin: every user, platform admins, every device and the global audit log. */
export async function superUserRoutes(app: FastifyInstance) {
  const sa = { preHandler: requireSuperAdmin }

  app.get('/super/users', sa, async (req) => {
    const q = (req.query as { q?: string; role?: string })
    const rows = await db.query<UserRow & { merchant_name: string }>(
      `SELECT u.*, m.name AS merchant_name FROM users u LEFT JOIN merchants m ON m.id = u.merchant_id
       WHERE ($1::text IS NULL OR u.name ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%')
         AND ($2::text IS NULL OR u.role = $2)
       ORDER BY u.created_at DESC LIMIT 500`,
      [q.q?.trim() || null, q.role || null],
    )
    return rows.map((r) => ({ ...publicUser(r), merchantName: r.merchant_name }))
  })

  app.post('/super/admins', sa, async (req, reply) => {
    const body = parse(z.object({ name: z.string().trim().min(2).max(60), email, password }), req.body)
    const row = await db.one<UserRow>("INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'super_admin') RETURNING *", [body.name, body.email, await hashSecret(body.password)])
    await audit(req, 'super.admin_created', { target: body.email })
    reply.code(201)
    return publicUser(row)
  })

  app.patch('/super/users/:id', sa, async (req) => {
    const id = (req.params as { id: string }).id
    const body = parse(z.object({ isActive: z.boolean().optional(), password: password.optional(), name: z.string().trim().min(2).max(60).optional() }), req.body)
    if (id === req.auth?.sub && body.isActive === false) throw badRequest('You cannot disable your own account')
    const data: Record<string, unknown> = { isActive: body.isActive, name: body.name }
    if (body.password) data.passwordHash = await hashSecret(body.password)
    const set = updateSet(data, 2)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.maybeOne<UserRow>(`UPDATE users SET ${set.sql}, updated_at = now() WHERE id = $1 RETURNING *`, [id, ...set.values])
    if (!row) throw notFound('User not found')
    await audit(req, 'super.user_updated', { merchantId: row.merchant_id, target: row.email ?? row.name, meta: { isActive: body.isActive, passwordReset: !!body.password } })
    return publicUser(row)
  })

  app.get('/super/devices', sa, async () =>
    rowsToCamel(await db.query('SELECT d.*, m.name AS merchant_name, o.name AS outlet_name FROM devices d JOIN merchants m ON m.id = d.merchant_id JOIN outlets o ON o.id = d.outlet_id ORDER BY d.last_seen_at DESC NULLS LAST LIMIT 1000')),
  )

  app.get('/super/audit', sa, async (req) => {
    const q = req.query as { merchantId?: string; limit?: string }
    return rowsToCamel(await db.query('SELECT a.*, m.name AS merchant_name FROM audit_logs a LEFT JOIN merchants m ON m.id = a.merchant_id WHERE ($1::uuid IS NULL OR a.merchant_id = $1) ORDER BY a.id DESC LIMIT $2', [q.merchantId || null, Math.min(Number(q.limit) || 200, 1000)]))
  })
}
