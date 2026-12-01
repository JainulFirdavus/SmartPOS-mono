import { hasFeature } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { notFound, toCamel } from '../../../core'
import { getEntitlements } from '../../billing/plan-guard'
import { db } from '../catalog.db'
import { activePromotions, menuTree } from '../lib/menu'

/** Public: the guest QR menu for a restaurant's slug. */
export async function publicMenuRoutes(app: FastifyInstance) {
  app.get('/public/menu/:slug', async (req, reply) => {
    const slug = (req.params as { slug: string }).slug
    const r = await db.maybeOne('SELECT * FROM restaurants WHERE slug = $1', [slug])
    if (!r || !r.published) throw notFound('This menu is not available')
    const ent = await getEntitlements(r.merchant_id).catch(() => null)
    if (!ent?.active || !hasFeature(ent, 'qr_menu_view')) throw notFound('This menu is not available right now')
    const [tree, promotions] = await Promise.all([menuTree(r.merchant_id, { channel: 'QR' }), activePromotions(r.merchant_id, 'menu')])
    reply.header('cache-control', 'public, max-age=15')
    const { merchant_id, created_at, updated_at, ...rest } = r
    return {
      ...toCamel(rest),
      merchantId: merchant_id,
      menuViewMode: 'CARDS',
      embedPdfMenus: false,
      categories: tree.categories.filter((c) => c.items.length),
      modifierGroups: tree.modifierGroups,
      promotions: promotions.map((p: any) => ({ id: p.id, title: p.title, description: p.description, discountLabel: p.discountLabel || p.emoji, promoCode: p.promoCode, endsAt: p.endsAt })),
      ordering: { qrOrdering: hasFeature(ent, 'qr_ordering'), onlinePayments: hasFeature(ent, 'online_payments'), crm: hasFeature(ent, 'crm') },
    }
  })
}
