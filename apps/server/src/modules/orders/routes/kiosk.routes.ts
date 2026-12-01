import { POS_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { actorName, badRequest, merchantId, parse, requireMerchant } from '../../../core'
import { assertFeature } from '../../billing/plan-guard'
import { priceOrderLines } from '../lib/lines'
import { createOrder } from '../lib/orders'
import { outletOf } from '../lib/request'
import { getSettings } from '../lib/settings'
import { line } from '../orders.schemas'
import type { LineInput } from '../orders.types'

/** Self-ordering kiosk: place an order. */
export async function kioskRoutes(app: FastifyInstance) {
  const kiosk = { preHandler: requireMerchant({ roles: POS_ROLES, devices: ['KIOSK'] }) }
  app.post('/kiosk/orders', kiosk, async (req, reply) => {
    const mid = merchantId(req)
    await assertFeature(req, 'kiosk')
    const b = parse(z.object({ type: z.enum(['dine_in', 'takeaway']), lines: z.array(line.omit({ custom: true, name: true, price: true })).min(1).max(60), customerName: z.string().trim().max(40).optional(), note: z.string().trim().max(300).optional(), tableId: z.string().uuid().nullish() }), req.body)
    const settings = await getSettings(mid)
    if (b.type === 'dine_in' && !settings.kiosk_dine_in) throw badRequest('Dine-in is not available on the kiosk')
    const resolved = await priceOrderLines(mid, 'KIOSK', b.lines as LineInput[], false)
    const a = req.auth!
    const order = await createOrder({ mid, oid: await outletOf(req), channel: 'KIOSK', type: b.type, tableId: b.tableId, lines: resolved, customerName: b.customerName, note: b.note || null, createdBy: a.typ === 'device' ? a.name : actorName(req), deviceId: a.typ === 'device' ? a.sub : null, accept: settings.kiosk_auto_accept })
    reply.code(201)
    return { number: order.number, trackingToken: order.trackingToken, total: order.subtotal, status: order.status }
  })
}
