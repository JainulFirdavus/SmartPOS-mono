import { DEVICE_TYPES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { badRequest, type DeviceClaims, parse, publish, rooms, signToken, toCamel } from '../../../core'
import { db } from '../identity.db'
import { audit } from '../lib/audit'
import { merchantStatus } from '../lib/merchants'

/** A screen enters the 6-digit code shown in the admin portal and becomes a paired device. */
export async function pairingRoutes(app: FastifyInstance) {
  app.post('/devices/pair', async (req) => {
    const body = parse(z.object({ code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'), userAgent: z.string().max(300).optional() }), req.body)
    const result = await db.tx(async (t) => {
      const code = await t.maybeOne('SELECT * FROM pairing_codes WHERE code = $1 FOR UPDATE', [body.code])
      if (!code || code.used_at || new Date(code.expires_at) < new Date()) throw badRequest('This code is wrong or has expired. Create a new one in the admin portal.')
      const device = await t.one(
        'INSERT INTO devices (merchant_id, outlet_id, type, name, user_agent, last_seen_at) VALUES ($1,$2,$3,$4,$5, now()) RETURNING *',
        [code.merchant_id, code.outlet_id, code.type, code.name, body.userAgent ?? null],
      )
      await t.query('UPDATE pairing_codes SET used_at = now(), device_id = $2 WHERE code = $1', [body.code, device.id])
      return device
    })
    await merchantStatus(result.merchant_id)
    const claims: DeviceClaims = { typ: 'device', sub: result.id, name: result.name, dtype: result.type, mid: result.merchant_id, oid: result.outlet_id }
    await audit(null, 'device.paired', { merchantId: result.merchant_id, actorName: result.name, target: result.type })
    await publish('device.changed', { merchantId: result.merchant_id }, [rooms.merchant(result.merchant_id)])
    return { token: signToken(claims, '3650d'), device: toCamel(result), path: DEVICE_TYPES.find((d) => d.type === result.type)?.path ?? '/pos' }
  })
}
