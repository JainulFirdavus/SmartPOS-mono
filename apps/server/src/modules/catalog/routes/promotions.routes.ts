import { ADMIN_ROLES } from '@rp/shared'
import type { FastifyInstance } from 'fastify'
import { badRequest, merchantId, notFound, paramId, parse, requireMerchant, rowsToCamel, toCamel, updateSet } from '../../../core'
import { db } from '../catalog.db'
import { promoBody } from '../catalog.schemas'
import { menuChanged } from '../lib/menu'

/** Promotions shown on the QR menu, customer display and kiosk. */
export async function promotionRoutes(app: FastifyInstance) {
  const admin = { preHandler: requireMerchant({ roles: ADMIN_ROLES }) }

  app.get('/promotions', admin, async (req) => rowsToCamel(await db.query('SELECT * FROM promotions WHERE merchant_id = $1 ORDER BY sort_order, created_at DESC', [merchantId(req)])))
  app.post('/promotions', admin, async (req, reply) => {
    const mid = merchantId(req)
    const b = parse(promoBody, req.body)
    const row = await db.one('INSERT INTO promotions (merchant_id, title, description, discount_label, promo_code, image_url, emoji, color, show_on_menu, show_on_display, show_on_kiosk, starts_at, ends_at, is_active, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *', [mid, b.title, b.description ?? null, b.discountLabel ?? '', b.promoCode ?? null, b.imageUrl ?? null, b.emoji ?? '🎉', b.color ?? '#f97316', b.showOnMenu ?? true, b.showOnDisplay ?? true, b.showOnKiosk ?? true, b.startsAt ?? null, b.endsAt ?? null, b.isActive ?? true, b.sortOrder ?? 0])
    await menuChanged(mid)
    reply.code(201)
    return toCamel(row)
  })
  app.put('/promotions/:id', admin, async (req) => {
    const mid = merchantId(req)
    const set = updateSet(parse(promoBody.partial(), req.body), 3)
    if (!set.count) throw badRequest('Nothing to update')
    const row = await db.maybeOne(`UPDATE promotions SET ${set.sql} WHERE id = $1 AND merchant_id = $2 RETURNING *`, [paramId(req), mid, ...set.values])
    if (!row) throw notFound('Promotion not found')
    await menuChanged(mid)
    return toCamel(row)
  })
  app.delete('/promotions/:id', admin, async (req) => {
    const mid = merchantId(req)
    await db.query('DELETE FROM promotions WHERE id = $1 AND merchant_id = $2', [paramId(req), mid])
    await menuChanged(mid)
    return { ok: true }
  })
}
