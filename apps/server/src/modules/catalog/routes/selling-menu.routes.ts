import { type Channel, STAFF_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { merchantId, requireMerchant, toCamel } from '../../../core'
import { db } from '../catalog.db'
import { activePromotions, menuTree } from '../lib/menu'

/** Menu for selling screens (POS, mobile POS, kiosk): items for that channel plus active promotions. */
export async function sellingMenuRoutes(app: FastifyInstance) {
  /** Menu for selling screens. Devices (kiosk) and signed-in staff can read it. */
  app.get('/menu', { preHandler: requireMerchant({ roles: STAFF_ROLES, devices: [] }) }, async (req) => {
    const mid = merchantId(req)
    const q = req.query as { channel?: string }
    const a = req.auth!
    const channel = (q.channel as Channel) ?? (a.typ === 'device' && a.dtype === 'KIOSK' ? 'KIOSK' : 'POS')
    const [restaurant, tree, promotions] = await Promise.all([db.one('SELECT * FROM restaurants WHERE merchant_id = $1', [mid]), menuTree(mid, { channel }), activePromotions(mid, channel === 'KIOSK' ? 'kiosk' : 'display')])
    return { restaurant: toCamel(restaurant), ...tree, promotions }
  })
}
