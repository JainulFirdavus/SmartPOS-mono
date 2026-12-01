import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, forbidden, notFound, parse, publish, requireSuperAdmin, rooms, rowsToCamel, signToken, toCamel, updateSet } from '../../../core'
import { setSubscriptionSuspended } from '../../billing/billing.api'
import { renameRestaurant } from '../../catalog/catalog.api'
import { db } from '../identity.db'
import { email, password } from '../identity.schemas'
import { audit } from '../lib/audit'
import { createMerchant } from '../lib/merchants'
import { publicUser, type UserRow } from '../lib/users'

/** Super admin: every restaurant — list, create, edit, suspend and "Log in as". */
export async function superMerchantRoutes(app: FastifyInstance) {
  const sa = { preHandler: requireSuperAdmin }

  app.get('/super/merchants', sa, async (req) => {
    const q = (req.query as { q?: string }).q?.trim()
    const rows = await db.query(
      `SELECT m.*,
        (SELECT count(*)::int FROM outlets o WHERE o.merchant_id = m.id) AS outlet_count,
        (SELECT count(*)::int FROM users u WHERE u.merchant_id = m.id) AS user_count,
        (SELECT count(*)::int FROM devices d WHERE d.merchant_id = m.id AND d.is_active) AS device_count,
        (SELECT u.name FROM users u WHERE u.merchant_id = m.id AND u.role = 'owner' ORDER BY u.created_at LIMIT 1) AS owner_name
       FROM merchants m
       WHERE $1::text IS NULL OR m.name ILIKE '%' || $1 || '%' OR m.email ILIKE '%' || $1 || '%' OR m.slug ILIKE '%' || $1 || '%'
       ORDER BY m.created_at DESC`,
      [q || null],
    )
    return rowsToCamel(rows)
  })

  app.post('/super/merchants', sa, async (req, reply) => {
    const body = parse(
      z.object({
        restaurantName: z.string().trim().min(2).max(80),
        ownerName: z.string().trim().min(2).max(80),
        email,
        password,
        phone: z.string().max(30).optional(),
        address: z.string().max(300).optional(),
        planCode: z.string().default('lite'),
        cycle: z.enum(['monthly', 'yearly']).default('monthly'),
        status: z.enum(['trial', 'active']).default('trial'),
      }),
      req.body,
    )
    const created = await createMerchant(body, req)
    reply.code(201)
    return { merchant: toCamel(created.merchant), owner: publicUser(created.owner) }
  })

  app.get('/super/merchants/:id', sa, async (req) => {
    const id = (req.params as { id: string }).id
    const merchant = await db.maybeOne('SELECT * FROM merchants WHERE id = $1', [id])
    if (!merchant) throw notFound('Merchant not found')
    const [outlets, users, devices, auditRows] = await Promise.all([
      db.query('SELECT * FROM outlets WHERE merchant_id = $1 ORDER BY created_at', [id]),
      db.query<UserRow>('SELECT * FROM users WHERE merchant_id = $1 ORDER BY role, name', [id]),
      db.query('SELECT d.*, o.name AS outlet_name FROM devices d JOIN outlets o ON o.id = d.outlet_id WHERE d.merchant_id = $1 ORDER BY paired_at DESC', [id]),
      db.query('SELECT * FROM audit_logs WHERE merchant_id = $1 ORDER BY id DESC LIMIT 50', [id]),
    ])
    return { merchant: toCamel(merchant), outlets: rowsToCamel(outlets), users: users.map(publicUser), devices: rowsToCamel(devices), audit: rowsToCamel(auditRows) }
  })

  app.patch('/super/merchants/:id', sa, async (req) => {
    const id = (req.params as { id: string }).id
    const body = parse(z.object({ name: z.string().trim().min(2).max(80), status: z.enum(['active', 'suspended']), notes: z.string().max(2000).nullish(), email: z.string().email().nullish(), phone: z.string().max(30).nullish(), address: z.string().max(300).nullish() }).partial(), req.body)
    const set = updateSet(body, 2)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.maybeOne(`UPDATE merchants SET ${set.sql}, updated_at = now() WHERE id = $1 RETURNING *`, [id, ...set.values])
    if (!row) throw notFound('Merchant not found')
    if (body.status) await setSubscriptionSuspended(id, body.status === 'suspended')
    if (body.name) await renameRestaurant(id, body.name).catch(() => {})
    await audit(req, body.status === 'suspended' ? 'merchant.suspended' : body.status === 'active' ? 'merchant.reactivated' : 'merchant.updated', { merchantId: id, target: row.name, meta: body })
    await publish('merchant.changed', { merchantId: id, status: row.status }, [rooms.merchant(id), rooms.superAdmin()])
    return toCamel(row)
  })

  /** "Log in as": a 12-hour owner token for the merchant, marked with the super admin's id. */
  app.post('/super/merchants/:id/impersonate', sa, async (req) => {
    const id = (req.params as { id: string }).id
    const a = req.auth!
    if (a.typ !== 'user') throw forbidden()
    const merchant = await db.maybeOne('SELECT id, name FROM merchants WHERE id = $1', [id])
    if (!merchant) throw notFound('Merchant not found')
    const ownerUser = await db.maybeOne<UserRow>("SELECT * FROM users WHERE merchant_id = $1 AND role = 'owner' AND is_active ORDER BY created_at LIMIT 1", [id])
    await audit(req, 'super.impersonate', { merchantId: id, target: merchant.name })
    const token = signToken({ typ: 'user', sub: ownerUser?.id ?? a.sub, name: `${a.name} (support)`, role: 'owner', mid: id, oid: null, imp: a.sub }, '12h')
    return { token, merchant: toCamel(merchant) }
  })
}
