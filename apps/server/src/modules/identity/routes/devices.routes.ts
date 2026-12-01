import { ADMIN_ROLES, DEVICE_TYPES, type DeviceType } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, merchantId, notFound, parse, publish, randomDigits, requireMerchant, rooms, rowsToCamel, toCamel, updateSet } from '../../../core'
import { assertFeature, assertLimit } from '../../billing/plan-guard'
import { db } from '../identity.db'
import { deviceType } from '../identity.schemas'
import { audit } from '../lib/audit'
import { deviceUsage } from '../lib/devices'

/** Paired screens (POS, kiosk, KDS, displays) and their pairing codes. */
export async function deviceRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  app.get('/devices', admin, async (req) => {
    const mid = merchantId(req)
    const [devices, codes] = await Promise.all([
      db.query('SELECT d.*, o.name AS outlet_name FROM devices d JOIN outlets o ON o.id = d.outlet_id WHERE d.merchant_id = $1 ORDER BY d.paired_at DESC', [mid]),
      db.query('SELECT * FROM pairing_codes WHERE merchant_id = $1 AND used_at IS NULL AND expires_at > now() ORDER BY expires_at DESC', [mid]),
    ])
    return { devices: rowsToCamel(devices), pendingCodes: rowsToCamel(codes), usage: await deviceUsage(mid) }
  })

  app.post('/pairing-codes', admin, async (req, reply) => {
    const mid = merchantId(req)
    const body = parse(z.object({ type: deviceType, name: z.string().trim().min(1).max(40), outletId: z.string().uuid() }), req.body)
    const outlet = await db.maybeOne('SELECT id FROM outlets WHERE id = $1 AND merchant_id = $2', [body.outletId, mid])
    if (!outlet) throw notFound('Outlet not found')
    const def = DEVICE_TYPES.find((d) => d.type === body.type)!
    await assertFeature(req, def.feature, `${def.label} is not included in your plan.`)
    if (def.limit) {
      const usage = await deviceUsage(mid)
      const pending = (await db.one<{ n: number }>("SELECT count(*)::int AS n FROM pairing_codes WHERE merchant_id = $1 AND used_at IS NULL AND expires_at > now() AND type = ANY($2)", [mid, DEVICE_TYPES.filter((d) => d.limit === def.limit).map((d) => d.type)])).n
      await assertLimit(req, def.limit, usage[def.limit as keyof typeof usage] + pending, def.label.toLowerCase() + 's')
    }
    let code = randomDigits(6)
    for (let i = 0; i < 5 && (await db.maybeOne('SELECT 1 FROM pairing_codes WHERE code = $1', [code])); i++) code = randomDigits(6)
    const row = await db.one("INSERT INTO pairing_codes (code, merchant_id, outlet_id, type, name, created_by, expires_at) VALUES ($1,$2,$3,$4,$5,$6, now() + interval '15 minutes') RETURNING *", [code, mid, body.outletId, body.type, body.name, req.auth?.typ === 'user' ? req.auth.name : null])
    await audit(req, 'device.code_created', { target: `${body.type} ${body.name}` })
    reply.code(201)
    return toCamel(row)
  })

  app.put('/devices/:id', admin, async (req) => {
    const body = parse(z.object({ name: z.string().trim().min(1).max(40), isActive: z.boolean(), settings: z.record(z.string(), z.unknown()) }).partial(), req.body)
    const mid = merchantId(req)
    if (body.isActive) {
      const dev = await db.maybeOne<{ type: DeviceType; is_active: boolean }>('SELECT type, is_active FROM devices WHERE id = $1 AND merchant_id = $2', [(req.params as { id: string }).id, mid])
      const def = dev && DEVICE_TYPES.find((d) => d.type === dev.type)
      if (dev && !dev.is_active && def?.limit) {
        const usage = await deviceUsage(mid)
        await assertLimit(req, def.limit, usage[def.limit as keyof typeof usage], def.label.toLowerCase() + 's')
      }
    }
    const set = updateSet(body, 3)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.maybeOne(`UPDATE devices SET ${set.sql} WHERE id = $1 AND merchant_id = $2 RETURNING *`, [(req.params as { id: string }).id, mid, ...set.values])
    if (!row) throw notFound('Device not found')
    await audit(req, 'device.updated', { target: row.name, meta: body })
    await publish('device.changed', { merchantId: mid, deviceId: row.id, isActive: row.is_active }, [rooms.merchant(mid)])
    return toCamel(row)
  })

  app.delete('/devices/:id', admin, async (req) => {
    const mid = merchantId(req)
    const row = await db.maybeOne('DELETE FROM devices WHERE id = $1 AND merchant_id = $2 RETURNING *', [(req.params as { id: string }).id, mid])
    if (!row) throw notFound('Device not found')
    await audit(req, 'device.removed', { target: row.name })
    await publish('device.changed', { merchantId: mid, deviceId: row.id, isActive: false }, [rooms.merchant(mid)])
    return { ok: true }
  })

  app.delete('/pairing-codes/:code', admin, async (req) => {
    await db.query('DELETE FROM pairing_codes WHERE code = $1 AND merchant_id = $2 AND used_at IS NULL', [(req.params as { code: string }).code, merchantId(req)])
    return { ok: true }
  })
}
